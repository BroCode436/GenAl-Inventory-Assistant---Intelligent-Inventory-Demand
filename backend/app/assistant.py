import json
import re
from typing import Any, Dict, List, Optional

import httpx
from sqlalchemy.orm import Session

from .config import has_permission, settings
from .database import AuditLog, Product, PurchaseOrderDraft
from .forecasting import forecast_product, get_all_forecasts_summary
from .rag import retrieve_relevant_docs


def _find_sku_in_message(db: Session, message: str) -> Optional[str]:
    match = re.search(r"\bSKU[-_ ]?(\d+)\b", message, re.IGNORECASE)
    if match:
        candidate = f"SKU-{match.group(1)}"
        if db.query(Product).filter(Product.sku == candidate).first():
            return candidate

    msg_lower = message.lower()
    for p in db.query(Product).all():
        words = [w for w in p.name.lower().split() if len(w) > 3]
        if any(w in msg_lower for w in words):
            return p.sku
    return None


def _execute_tool(db: Session, tool_name: str, args: Dict[str, Any], role: str) -> Dict[str, Any]:
    if tool_name == "get_reorder_alerts":
        summaries = get_all_forecasts_summary(db, horizon_days=14)
        alerts = [s for s in summaries if s["status"] in ("critical", "warning")]
        alerts.sort(key=lambda x: x["days_of_supply"])
        return {"alerts": alerts, "count": len(alerts)}

    if tool_name == "get_overstock_report":
        summaries = get_all_forecasts_summary(db, horizon_days=14)
        overstock = [s for s in summaries if s["status"] == "overstock"]
        total_locked = round(sum(s["current_stock"] * s["unit_cost"] for s in overstock), 2)
        return {"overstock": overstock, "count": len(overstock), "locked_capital": total_locked}

    if tool_name == "get_product_forecast":
        sku = args.get("sku", "")
        horizon = int(args.get("horizon_days", 14))
        fc = forecast_product(db, sku, horizon_days=horizon)
        return {
            "sku": fc["sku"],
            "name": fc["name"],
            "status": fc["status"],
            "model_used": fc["model_used"],
            "current_stock": fc["current_stock"],
            "avg_daily_demand": fc["avg_daily_demand"],
            "predicted_demand_total": fc["predicted_demand_total"],
            "days_of_supply": fc["days_of_supply"],
            "dynamic_reorder_point": fc["dynamic_reorder_point"],
            "recommended_reorder_qty": fc["recommended_reorder_qty"],
            "estimated_reorder_cost": fc["estimated_reorder_cost"],
            "trend_pct": fc["trend_pct"],
            "reasons": fc["reasons"],
            "supplier_name": fc["supplier_name"],
            "lead_time_days": fc["lead_time_days"],
        }

    if tool_name == "get_inventory_overview":
        summaries = get_all_forecasts_summary(db, horizon_days=14)
        total_value = round(sum(s["current_stock"] * s["unit_cost"] for s in summaries), 2)
        critical = [s for s in summaries if s["status"] == "critical"]
        warning = [s for s in summaries if s["status"] == "warning"]
        overstock = [s for s in summaries if s["status"] == "overstock"]
        healthy = [s for s in summaries if s["status"] == "healthy"]
        return {
            "total_skus": len(summaries),
            "total_inventory_value": total_value,
            "critical_count": len(critical),
            "warning_count": len(warning),
            "healthy_count": len(healthy),
            "overstock_count": len(overstock),
            "top_critical": critical[:3],
            "top_overstock": overstock[:2],
        }

    if tool_name == "draft_purchase_order":
        if not has_permission(role, "draft_po"):
            return {"error": f"Role '{role}' does not have permission to draft purchase orders."}
        sku = args.get("sku", "")
        fc = forecast_product(db, sku, horizon_days=14)
        qty = int(args.get("quantity") or fc["recommended_reorder_qty"] or 20)
        prod = db.query(Product).filter(Product.sku == sku).first()
        if not prod:
            return {"error": f"SKU '{sku}' not found."}
        est_cost = round(qty * prod.unit_cost, 2)
        reason = "; ".join(fc["reasons"])
        po = PurchaseOrderDraft(
            sku=prod.sku,
            supplier_id=prod.supplier_id,
            quantity=qty,
            estimated_cost=est_cost,
            status="draft",
            reason=reason,
            created_by=role,
        )
        db.add(po)
        db.add(
            AuditLog(
                role=role,
                action="draft_po_via_assistant",
                details=f"Drafted PO #{po.id or 'new'} for {qty} units of {prod.sku} (${est_cost:,.2f}).",
            )
        )
        db.commit()
        db.refresh(po)
        return {
            "po_id": po.id,
            "sku": po.sku,
            "quantity": po.quantity,
            "estimated_cost": po.estimated_cost,
            "supplier_id": po.supplier_id,
            "status": po.status,
        }

    return {"error": f"Unknown tool '{tool_name}'"}


async def _call_gemini_grounded(prompt: str, context_json: str) -> Optional[str]:
    if not settings.gemini_api_key:
        return None
    url = (
        f"https://generativelanguage.googleapis.com/v1beta/models/"
        f"{settings.llm_model}:generateContent?key={settings.gemini_api_key}"
    )
    system_instruction = (
        "You are the GenAI Inventory Assistant. Answer concisely and clearly using ONLY the "
        "verified database, forecast, and policy context provided. Never invent numbers. "
        "Always explain the reasoning and give a concrete reorder or action recommendation."
    )
    payload = {
        "contents": [
            {
                "role": "user",
                "parts": [
                    {
                        "text": (
                            f"{system_instruction}\n\n"
                            f"Verified Context:\n{context_json}\n\n"
                            f"User Question: {prompt}"
                        )
                    }
                ],
            }
        ],
        "generationConfig": {"temperature": 0.2, "maxOutputTokens": 450},
    }
    try:
        async with httpx.AsyncClient(timeout=12.0) as client:
            resp = await client.post(url, json=payload)
            if resp.status_code == 200:
                data = resp.json()
                return data["candidates"][0]["content"]["parts"][0]["text"]
    except Exception:
        return None
    return None


async def _call_openai_grounded(prompt: str, context_json: str) -> Optional[str]:
    if not settings.openai_api_key:
        return None
    try:
        async with httpx.AsyncClient(timeout=12.0) as client:
            resp = await client.post(
                "https://api.openai.com/v1/chat/completions",
                headers={"Authorization": f"Bearer {settings.openai_api_key}"},
                json={
                    "model": "gpt-4o-mini",
                    "temperature": 0.2,
                    "messages": [
                        {
                            "role": "system",
                            "content": (
                                "You are the GenAI Inventory Assistant. Answer concisely using ONLY "
                                "the verified database & forecast context provided. Never hallucinate numbers."
                            ),
                        },
                        {
                            "role": "user",
                            "content": f"Verified Context:\n{context_json}\n\nUser Question: {prompt}",
                        },
                    ],
                },
            )
            if resp.status_code == 200:
                data = resp.json()
                return data["choices"][0]["message"]["content"]
    except Exception:
        return None
    return None


async def handle_chat_query(db: Session, message: str, role: str = "planner") -> Dict[str, Any]:
    msg_lower = message.lower()
    tool_trace: List[Dict[str, Any]] = []
    suggested_actions: List[Dict[str, Any]] = []

    # 1. Retrieve RAG context
    rag_docs = retrieve_relevant_docs(db, message, top_k=3)
    if rag_docs:
        tool_trace.append({"tool": "search_company_docs", "results_count": len(rag_docs)})

    # 2. Decide which inventory/forecast tools to invoke
    sku = _find_sku_in_message(db, message)
    horizon_match = re.search(r"(\d+)\s*day", msg_lower)
    horizon = int(horizon_match.group(1)) if horizon_match else 14
    horizon = max(7, min(60, horizon))

    tool_outputs: Dict[str, Any] = {}

    if any(k in msg_lower for k in ("draft", "create po", "order ", "purchase order")) and sku:
        res = _execute_tool(db, "draft_purchase_order", {"sku": sku}, role)
        tool_trace.append({"tool": "draft_purchase_order", "args": {"sku": sku}, "result": res})
        tool_outputs["draft_po"] = res
        fc = _execute_tool(db, "get_product_forecast", {"sku": sku, "horizon_days": horizon}, role)
        tool_outputs["forecast"] = fc

    elif sku:
        fc = _execute_tool(db, "get_product_forecast", {"sku": sku, "horizon_days": horizon}, role)
        tool_trace.append(
            {"tool": "get_product_forecast", "args": {"sku": sku, "horizon_days": horizon}}
        )
        tool_outputs["forecast"] = fc
        if fc.get("recommended_reorder_qty", 0) > 0 and has_permission(role, "draft_po"):
            suggested_actions.append(
                {
                    "type": "draft_po",
                    "label": f"Draft PO for {fc['recommended_reorder_qty']} units of {sku}",
                    "sku": sku,
                    "quantity": fc["recommended_reorder_qty"],
                }
            )

    elif any(k in msg_lower for k in ("overstock", "excess", "slow", "locked", "markdown")):
        ov = _execute_tool(db, "get_overstock_report", {}, role)
        tool_trace.append({"tool": "get_overstock_report", "args": {}})
        tool_outputs["overstock"] = ov

    elif any(k in msg_lower for k in ("alert", "stockout", "reorder", "low", "risk", "urgent", "critical")):
        al = _execute_tool(db, "get_reorder_alerts", {}, role)
        tool_trace.append({"tool": "get_reorder_alerts", "args": {}})
        tool_outputs["alerts"] = al
        for item in al["alerts"][:2]:
            if item["recommended_reorder_qty"] > 0 and has_permission(role, "draft_po"):
                suggested_actions.append(
                    {
                        "type": "draft_po",
                        "label": f"Draft PO: {item['sku']} ({item['recommended_reorder_qty']} units)",
                        "sku": item["sku"],
                        "quantity": item["recommended_reorder_qty"],
                    }
                )

    else:
        ov_all = _execute_tool(db, "get_inventory_overview", {}, role)
        tool_trace.append({"tool": "get_inventory_overview", "args": {}})
        tool_outputs["overview"] = ov_all

    # 3. Try external LLM if configured, otherwise use grounded deterministic synthesizer
    context_payload = json.dumps({"tools": tool_outputs, "rag_docs": rag_docs}, indent=2)
    llm_reply: Optional[str] = None
    provider_used = "grounded_local"

    if settings.llm_provider in ("auto", "gemini") and settings.gemini_api_key:
        llm_reply = await _call_gemini_grounded(message, context_payload)
        if llm_reply:
            provider_used = "gemini"
    if not llm_reply and settings.llm_provider in ("auto", "openai") and settings.openai_api_key:
        llm_reply = await _call_openai_grounded(message, context_payload)
        if llm_reply:
            provider_used = "openai"

    if not llm_reply:
        llm_reply = _synthesize_grounded_reply(tool_outputs, rag_docs, horizon)

    return {
        "reply": llm_reply,
        "provider": provider_used,
        "tool_trace": tool_trace,
        "citations": [{"id": d["id"], "title": d["title"]} for d in rag_docs],
        "suggested_actions": suggested_actions,
    }


def _synthesize_grounded_reply(
    tool_outputs: Dict[str, Any], rag_docs: List[Dict[str, Any]], horizon: int
) -> str:
    if "draft_po" in tool_outputs:
        po = tool_outputs["draft_po"]
        if "error" in po:
            return f"Action blocked: {po['error']}"
        return (
            f"Created **Purchase Order Draft #{po['po_id']}** for **{po['sku']}**.\n\n"
            f"- **Quantity:** {po['quantity']} units\n"
            f"- **Estimated Cost:** ${po['estimated_cost']:,.2f}\n"
            f"- **Supplier:** {po['supplier_id']}\n"
            f"- **Status:** {po['status'].upper()} (ready for review in the Purchase Orders panel)."
        )

    if "forecast" in tool_outputs:
        fc = tool_outputs["forecast"]
        reasons_text = " ".join(fc["reasons"])
        rec = (
            f"Recommend ordering **{fc['recommended_reorder_qty']} units** "
            f"(est. **${fc['estimated_reorder_cost']:,.2f}**) from **{fc['supplier_name']}** "
            f"({fc['lead_time_days']}-day lead time)."
            if fc["recommended_reorder_qty"] > 0
            else "No immediate reorder needed."
        )
        return (
            f"**{fc['sku']} — {fc['name']}** (`{fc['status'].upper()}`)\n\n"
            f"- **Current Stock:** {fc['current_stock']} units ({fc['days_of_supply']} days of supply)\n"
            f"- **{horizon}-Day Forecast ({fc['model_used']}):** {fc['predicted_demand_total']} units "
            f"({fc['avg_daily_demand']}/day, trend {fc['trend_pct']:+.1f}%)\n"
            f"- **Dynamic Reorder Point:** {fc['dynamic_reorder_point']} units\n\n"
            f"**Why:** {reasons_text}\n\n"
            f"**Recommendation:** {rec}"
        )

    if "alerts" in tool_outputs:
        alerts = tool_outputs["alerts"]["alerts"]
        if not alerts:
            return "All SKUs are currently healthy — no stockout or reorder alerts active."
        lines = [f"Found **{len(alerts)} SKUs** needing attention:\n"]
        for a in alerts[:5]:
            lines.append(
                f"- **{a['sku']} ({a['name']})** — `{a['status'].upper()}`: "
                f"{a['current_stock']} in stock ({a['days_of_supply']}d supply vs {a['lead_time_days']}d lead time). "
                f"Suggested reorder: **{a['recommended_reorder_qty']} units** (${a['estimated_reorder_cost']:,.2f})."
            )
        return "\n".join(lines)

    if "overstock" in tool_outputs:
        ov = tool_outputs["overstock"]
        if not ov["overstock"]:
            return "No SKUs are currently flagged as overstocked (>= 90 days of supply)."
        lines = [
            f"Found **{ov['count']} overstocked SKUs** locking **${ov['locked_capital']:,.2f}** in working capital:\n"
        ]
        for o in ov["overstock"]:
            val = o["current_stock"] * o["unit_cost"]
            lines.append(
                f"- **{o['sku']} ({o['name']})**: {o['current_stock']} units "
                f"({o['days_of_supply']} days of supply, ${val:,.2f} tied up). "
                f"Action: pause reorders and consider bundle/markdown."
            )
        return "\n".join(lines)

    ov_all = tool_outputs.get("overview", {})
    crit_names = ", ".join(c["sku"] for c in ov_all.get("top_critical", [])) or "None"
    over_names = ", ".join(o["sku"] for o in ov_all.get("top_overstock", [])) or "None"
    return (
        f"**Inventory Executive Summary**\n\n"
        f"- **Total Monitored SKUs:** {ov_all.get('total_skus', 0)} "
        f"(Total stock value: **${ov_all.get('total_inventory_value', 0):,.2f}**)\n"
        f"- **Critical Stockout Risk:** {ov_all.get('critical_count', 0)} SKUs ({crit_names})\n"
        f"- **Low-Stock Warnings:** {ov_all.get('warning_count', 0)} SKUs\n"
        f"- **Healthy:** {ov_all.get('healthy_count', 0)} SKUs\n"
        f"- **Overstocked:** {ov_all.get('overstock_count', 0)} SKUs ({over_names})\n\n"
        f"Ask me about a specific SKU (e.g., *\"Forecast SKU-101 for 30 days\"*), "
        f"*\"Which items need reordering?\"*, or *\"Show overstocked items\"*."
    )
