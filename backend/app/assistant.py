import json
import re
from typing import Any, Dict, List, Optional

import httpx
from sqlalchemy.orm import Session

from .config import has_permission, settings
from .database import AuditLog, Product, PurchaseOrderDraft
from .forecasting import detect_overstock, forecast_product, get_all_forecasts_summary
from .rag import retrieve_relevant_docs

GROQ_API_URL = "https://api.groq.com/openai/v1/chat/completions"

TOOL_SCHEMAS = [
    {
        "type": "function",
        "function": {
            "name": "get_inventory_overview",
            "description": "Get overall inventory KPIs: total SKUs, total stock value, counts of critical, warning, healthy, and overstocked SKUs.",
            "parameters": {"type": "object", "properties": {}, "required": []},
        },
    },
    {
        "type": "function",
        "function": {
            "name": "get_reorder_alerts",
            "description": "List all SKUs that are at critical stockout risk or low-stock warning, sorted by urgency, with recommended reorder quantities and costs.",
            "parameters": {"type": "object", "properties": {}, "required": []},
        },
    },
    {
        "type": "function",
        "function": {
            "name": "get_overstock_report",
            "description": "List all overstocked SKUs (days of supply >= threshold_days, default 90) and total locked working capital.",
            "parameters": {
                "type": "object",
                "properties": {
                    "threshold_days": {
                        "type": "integer",
                        "description": "Minimum days of supply to flag overstock (1 to 3650, default 90)",
                    }
                },
                "required": [],
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "get_product_forecast",
            "description": "Run the time-series ML demand forecast for a specific SKU (e.g. SKU-101) and return current stock, predicted demand, days of supply, dynamic reorder point, and explainable drivers.",
            "parameters": {
                "type": "object",
                "properties": {
                    "sku": {"type": "string", "description": "Product SKU code, e.g. SKU-101"},
                    "horizon_days": {
                        "type": "integer",
                        "description": "Forecast horizon in days (7 to 60, default 14)",
                    },
                },
                "required": ["sku"],
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "search_company_docs",
            "description": "Search supplier contracts, product notes, and inventory/safety-stock policies using RAG retrieval.",
            "parameters": {
                "type": "object",
                "properties": {
                    "query": {"type": "string", "description": "Search query for company knowledge base"}
                },
                "required": ["query"],
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "draft_purchase_order",
            "description": "Create a purchase order draft in the database for a given SKU and quantity. Respects RBAC (only planner/admin).",
            "parameters": {
                "type": "object",
                "properties": {
                    "sku": {"type": "string", "description": "Product SKU code, e.g. SKU-101"},
                    "quantity": {"type": "integer", "description": "Number of units to order"},
                },
                "required": ["sku"],
            },
        },
    },
]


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
        raw_threshold = args.get("threshold_days", 90)
        try:
            threshold = int(90 if raw_threshold is None else raw_threshold)
            report = detect_overstock(db, threshold_days=threshold, horizon_days=14)
        except (TypeError, ValueError) as exc:
            return {"error": str(exc)}
        return {
            "overstock": report["items"],
            "count": report["count"],
            "locked_capital": report["locked_capital"],
            "threshold_days": report["threshold_days"],
        }

    if tool_name == "get_product_forecast":
        sku = str(args.get("sku", "")).strip().upper()
        horizon = int(args.get("horizon_days", 14) or 14)
        horizon = max(7, min(60, horizon))
        try:
            fc = forecast_product(db, sku, horizon_days=horizon)
        except ValueError as exc:
            return {"error": str(exc)}
        return {
            "sku": fc["sku"],
            "name": fc["name"],
            "status": fc["status"],
            "model_used": fc["model_used"],
            "horizon_days": fc["horizon_days"],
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

    if tool_name == "search_company_docs":
        query = str(args.get("query", ""))
        docs = retrieve_relevant_docs(db, query, top_k=3)
        return {"docs": docs}

    if tool_name == "draft_purchase_order":
        if not has_permission(role, "draft_po"):
            return {"error": f"Role '{role}' does not have permission to draft purchase orders."}
        sku = str(args.get("sku", "")).strip().upper()
        prod = db.query(Product).filter(Product.sku == sku).first()
        if not prod:
            return {"error": f"SKU '{sku}' not found."}
        fc = forecast_product(db, sku, horizon_days=14)
        qty = int(args.get("quantity") or fc["recommended_reorder_qty"] or 20)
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
        db.commit()
        db.refresh(po)
        db.add(
            AuditLog(
                role=role,
                action="draft_po_via_assistant",
                details=f"Drafted PO #{po.id} for {qty} units of {prod.sku} (₹{est_cost:,.2f}).",
            )
        )
        db.commit()
        return {
            "po_id": po.id,
            "sku": po.sku,
            "quantity": po.quantity,
            "estimated_cost": po.estimated_cost,
            "supplier_id": po.supplier_id,
            "status": po.status,
        }

    return {"error": f"Unknown tool '{tool_name}'"}


async def _run_groq_tool_loop(
    db: Session,
    message: str,
    history: List[Dict[str, str]],
    role: str,
    api_key: str,
) -> Optional[Dict[str, Any]]:
    system_prompt = (
        "You are the GenAI Inventory Assistant for an enterprise inventory & demand planning team in India. "
        "Always call the provided tools to inspect live inventory, ML demand forecasts, or company docs "
        "before answering. Never invent or guess stock numbers, SKUs, or costs. "
        "Format all currency values in Indian Rupees (₹ / INR, e.g. ₹1,25,000) and all times in IST (Indian Standard Time). "
        "Format your response cleanly for a narrow chat panel: use short bullet points and bold key numbers, "
        "avoid wide multi-column tables and never output raw HTML tags like <br>. "
        "Explain your reasoning clearly (stock vs lead time, demand trend) and give concrete reorder advice. "
        f"The current user's RBAC role is '{role}'."
    )

    messages: List[Dict[str, Any]] = [{"role": "system", "content": system_prompt}]
    for h in history[-8:]:
        if h.get("role") in ("user", "assistant") and h.get("content"):
            messages.append({"role": h["role"], "content": h["content"]})
    messages.append({"role": "user", "content": message})

    tool_trace: List[Dict[str, Any]] = []
    suggested_actions: List[Dict[str, Any]] = []
    citations: List[Dict[str, str]] = []

    try:
        async with httpx.AsyncClient(timeout=20.0) as client:
            for _ in range(4):
                resp = await client.post(
                    GROQ_API_URL,
                    headers={"Authorization": f"Bearer {api_key}"},
                    json={
                        "model": settings.groq_model,
                        "messages": messages,
                        "tools": TOOL_SCHEMAS,
                        "tool_choice": "auto",
                        "temperature": 0.2,
                        "max_tokens": 700,
                    },
                )
                if resp.status_code != 200:
                    return None

                choice = resp.json()["choices"][0]["message"]
                tool_calls = choice.get("tool_calls") or []

                if not tool_calls:
                    return {
                        "reply": choice.get("content") or "",
                        "provider": f"groq ({settings.groq_model})",
                        "tool_trace": tool_trace,
                        "citations": citations,
                        "suggested_actions": suggested_actions,
                    }

                messages.append(choice)
                for tc in tool_calls:
                    fn_name = tc["function"]["name"]
                    try:
                        fn_args = json.loads(tc["function"].get("arguments") or "{}")
                    except json.JSONDecodeError:
                        fn_args = {}

                    result = _execute_tool(db, fn_name, fn_args, role)
                    tool_trace.append({"tool": fn_name, "args": fn_args})

                    # Collect UI action suggestions & citations from tool outputs
                    if fn_name == "get_product_forecast" and result.get("recommended_reorder_qty", 0) > 0:
                        if has_permission(role, "draft_po"):
                            suggested_actions.append(
                                {
                                    "type": "draft_po",
                                    "label": f"Draft PO: {result['sku']} ({result['recommended_reorder_qty']} units)",
                                    "sku": result["sku"],
                                    "quantity": result["recommended_reorder_qty"],
                                }
                            )
                    elif fn_name == "get_reorder_alerts":
                        for item in result.get("alerts", [])[:2]:
                            if item.get("recommended_reorder_qty", 0) > 0 and has_permission(role, "draft_po"):
                                suggested_actions.append(
                                    {
                                        "type": "draft_po",
                                        "label": f"Draft PO: {item['sku']} ({item['recommended_reorder_qty']} units)",
                                        "sku": item["sku"],
                                        "quantity": item["recommended_reorder_qty"],
                                    }
                                )
                    elif fn_name == "search_company_docs":
                        for d in result.get("docs", []):
                            citations.append({"id": d["id"], "title": d["title"]})

                    messages.append(
                        {
                            "role": "tool",
                            "tool_call_id": tc["id"],
                            "content": json.dumps(result),
                        }
                    )
    except Exception:
        return None

    return None


def classify_query_intent(message: str) -> str:
    """
    Lightweight deterministic router to avoid unnecessary tool/LLM calls
    on greetings, capability/help questions, and static concept definitions.
    Ambiguous or data-requiring queries safely route to 'tool_required'.
    """
    text = re.sub(r"[^\w\s-]", " ", message.lower()).strip()
    tokens = text.split()
    if not tokens:
        return "tool_required"

    # Never shortcut if a SKU or live-data/action keyword is present
    if re.search(r"\bsku[-_ ]?\d+\b", text):
        return "tool_required"

    live_keywords = {
        "which", "list", "show", "check", "current", "my", "our", "today",
        "forecast", "predict", "alert", "alerts", "risk", "critical", "warning",
        "draft", "order", "po", "approve", "supplier", "warehouse", "summary",
        "overview", "how many", "left", "remaining", "stockout",
    }
    if any(k in text for k in live_keywords):
        return "tool_required"

    greetings = {
        "hi", "hello", "hey", "hii", "hola", "namaste",
        "good morning", "good afternoon", "good evening", "thanks", "thank you", "bye",
    }
    if text in greetings or (len(tokens) <= 3 and tokens[0] in {"hi", "hello", "hey", "thanks"}):
        return "direct_greeting"

    help_phrases = (
        "what can you do", "help", "how do i use", "how does this work",
        "what are the roles", "who am i", "capabilities",
    )
    if any(p in text for p in help_phrases):
        return "direct_help"

    concept_prefixes = ("what is ", "define ", "explain ", "meaning of ")
    concept_terms = (
        "safety stock", "reorder point", "moq", "minimum order quantity",
        "days of supply", "lead time", "overstock",
    )
    if text.startswith(concept_prefixes) and any(t in text for t in concept_terms):
        return "direct_concept"

    return "tool_required"


def _build_direct_response(intent: str, message: str, role: str) -> Dict[str, Any]:
    msg_lower = message.lower()
    if intent == "direct_greeting":
        if any(w in msg_lower for w in ("thank", "bye")):
            reply = "You're welcome! Let me know whenever you need a stock check, forecast, or reorder draft."
        else:
            reply = (
                f"Hello! I'm the **GenAI Inventory Assistant** (signed in as `{role}`). "
                "Ask me about stockout risks, 14/30-day SKU forecasts, overstock capital, or drafting purchase orders."
            )
    elif intent == "direct_help":
        reply = (
            f"**How I can help (current role: `{role}`):**\n\n"
            "- **Stock & Alerts:** *\"Which SKUs are at critical risk?\"*\n"
            "- **Demand Forecasts:** *\"Forecast SKU-101 for 30 days\"*\n"
            "- **Overstock Check:** *\"Show overstocked items\"*\n"
            "- **Purchase Orders:** *\"Draft a PO for SKU-102\"* *(Planner/Admin only)*"
        )
    else:
        # direct_concept: static definitions without inventing live company numbers
        if "safety stock" in msg_lower:
            reply = (
                "**Safety Stock** is extra buffer inventory kept to protect against unexpected demand spikes "
                "or supplier delivery delays. When stock drops to or below safety stock, the SKU is flagged `critical`."
            )
        elif "reorder point" in msg_lower:
            reply = (
                "**Dynamic Reorder Point** is the stock level that triggers replenishment: "
                "`ceil(avg_daily_demand × lead_time_days + safety_stock)`."
            )
        elif "moq" in msg_lower or "minimum order" in msg_lower:
            reply = (
                "**Minimum Order Quantity (MOQ)** is the smallest batch size a supplier accepts per order. "
                "Our reorder recommendations automatically round up to the supplier's MOQ."
            )
        elif "days of supply" in msg_lower:
            reply = (
                "**Days of Supply** estimates how long current stock will last at forecasted demand: "
                "`current_stock / avg_daily_demand`."
            )
        elif "lead time" in msg_lower:
            reply = (
                "**Supplier Lead Time** is the number of days between placing a purchase order and receiving stock "
                "at the warehouse."
            )
        else:
            reply = (
                "**Overstock** refers to inventory exceeding healthy coverage (90+ days of supply by default), "
                "which ties up working capital (`current_stock × unit_cost` in ₹)."
            )

    return {
        "reply": reply,
        "provider": "direct_router",
        "route": "direct",
        "tool_trace": [],
        "citations": [],
        "suggested_actions": [],
    }


async def handle_chat_query(
    db: Session,
    message: str,
    role: str = "planner",
    history: Optional[List[Dict[str, str]]] = None,
    groq_api_key: Optional[str] = None,
) -> Dict[str, Any]:
    intent = classify_query_intent(message)
    if intent != "tool_required":
        return _build_direct_response(intent, message, role)

    effective_key = (groq_api_key or settings.groq_api_key or "").strip()

    if settings.llm_provider in ("auto", "groq") and effective_key:
        groq_result = await _run_groq_tool_loop(
            db, message, history or [], role, effective_key
        )
        if groq_result:
            groq_result["route"] = "tool_loop"
            return groq_result

    # Deterministic grounded fallback when no Groq key is configured
    msg_lower = message.lower()
    tool_trace: List[Dict[str, Any]] = []
    suggested_actions: List[Dict[str, Any]] = []

    rag_docs = retrieve_relevant_docs(db, message, top_k=3)
    if rag_docs:
        tool_trace.append({"tool": "search_company_docs", "results_count": len(rag_docs)})

    sku = _find_sku_in_message(db, message)
    horizon_match = re.search(r"(\d+)\s*day", msg_lower)
    horizon = int(horizon_match.group(1)) if horizon_match else 14
    horizon = max(7, min(60, horizon))

    tool_outputs: Dict[str, Any] = {}

    if any(k in msg_lower for k in ("draft", "create po", "order ", "purchase order")) and sku:
        res = _execute_tool(db, "draft_purchase_order", {"sku": sku}, role)
        tool_trace.append({"tool": "draft_purchase_order", "args": {"sku": sku}, "result": res})
        tool_outputs["draft_po"] = res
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

    return {
        "reply": _synthesize_grounded_reply(tool_outputs, horizon),
        "provider": "grounded_local",
        "route": "grounded_local",
        "tool_trace": tool_trace,
        "citations": [{"id": d["id"], "title": d["title"]} for d in rag_docs],
        "suggested_actions": suggested_actions,
    }


def _synthesize_grounded_reply(tool_outputs: Dict[str, Any], horizon: int) -> str:
    if "draft_po" in tool_outputs:
        po = tool_outputs["draft_po"]
        if "error" in po:
            return f"Action blocked: {po['error']}"
        return (
            f"Created **Purchase Order Draft #{po['po_id']}** for **{po['sku']}**.\n\n"
            f"- **Quantity:** {po['quantity']} units\n"
            f"- **Estimated Cost:** ₹{po['estimated_cost']:,.2f}\n"
            f"- **Supplier:** {po['supplier_id']}\n"
            f"- **Status:** {po['status'].upper()} (ready for review in the Purchase Orders panel)."
        )

    if "forecast" in tool_outputs:
        fc = tool_outputs["forecast"]
        reasons_text = " ".join(fc["reasons"])
        rec = (
            f"Recommend ordering **{fc['recommended_reorder_qty']} units** "
            f"(est. **₹{fc['estimated_reorder_cost']:,.2f}**) from **{fc['supplier_name']}** "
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
                f"Suggested reorder: **{a['recommended_reorder_qty']} units** (₹{a['estimated_reorder_cost']:,.2f})."
            )
        return "\n".join(lines)

    if "overstock" in tool_outputs:
        ov = tool_outputs["overstock"]
        if not ov["overstock"]:
            return "No SKUs are currently flagged as overstocked (>= 90 days of supply)."
        lines = [
            f"Found **{ov['count']} overstocked SKUs** locking **₹{ov['locked_capital']:,.2f}** in working capital:\n"
        ]
        for o in ov["overstock"]:
            val = o["current_stock"] * o["unit_cost"]
            lines.append(
                f"- **{o['sku']} ({o['name']})**: {o['current_stock']} units "
                f"({o['days_of_supply']} days of supply, ₹{val:,.2f} tied up). "
                f"Action: pause reorders and consider bundle/markdown."
            )
        return "\n".join(lines)

    ov_all = tool_outputs.get("overview", {})
    crit_names = ", ".join(c["sku"] for c in ov_all.get("top_critical", [])) or "None"
    over_names = ", ".join(o["sku"] for o in ov_all.get("top_overstock", [])) or "None"
    return (
        f"**Inventory Executive Summary**\n\n"
        f"- **Total Monitored SKUs:** {ov_all.get('total_skus', 0)} "
        f"(Total stock value: **₹{ov_all.get('total_inventory_value', 0):,.2f}**)\n"
        f"- **Critical Stockout Risk:** {ov_all.get('critical_count', 0)} SKUs ({crit_names})\n"
        f"- **Low-Stock Warnings:** {ov_all.get('warning_count', 0)} SKUs\n"
        f"- **Healthy:** {ov_all.get('healthy_count', 0)} SKUs\n"
        f"- **Overstocked:** {ov_all.get('overstock_count', 0)} SKUs ({over_names})\n\n"
        f"*(Tip: Add your `GROQ_API_KEY` in `backend/.env` or click the key icon in Chat to enable live Groq LLM tool-calling.)*"
    )


async def generate_daily_brief(
    db: Session,
    horizon_days: int = 14,
    groq_api_key: Optional[str] = None,
) -> Dict[str, Any]:
    summaries = get_all_forecasts_summary(db, horizon_days=horizon_days)
    critical = [s for s in summaries if s["status"] == "critical"]
    warning = [s for s in summaries if s["status"] == "warning"]
    overstock = [s for s in summaries if s["status"] == "overstock"]
    reorder_items = sorted(critical + warning, key=lambda x: x["days_of_supply"])

    total_reorder_cost = round(sum(i["estimated_reorder_cost"] for i in reorder_items), 2)
    locked_capital = round(sum(o["current_stock"] * o["unit_cost"] for o in overstock), 2)

    context = {
        "horizon_days": horizon_days,
        "critical_skus": [
            {
                "sku": s["sku"],
                "name": s["name"],
                "days_of_supply": s["days_of_supply"],
                "lead_time_days": s["lead_time_days"],
                "recommended_reorder_qty": s["recommended_reorder_qty"],
                "estimated_reorder_cost": s["estimated_reorder_cost"],
            }
            for s in critical
        ],
        "warning_count": len(warning),
        "total_reorder_cost": total_reorder_cost,
        "overstock_skus": [s["sku"] for s in overstock],
        "locked_capital": locked_capital,
    }

    effective_key = (groq_api_key or settings.groq_api_key or "").strip()
    summary_text = ""
    provider = "grounded_local"

    if settings.llm_provider in ("auto", "groq") and effective_key:
        try:
            async with httpx.AsyncClient(timeout=15.0) as client:
                resp = await client.post(
                    GROQ_API_URL,
                    headers={"Authorization": f"Bearer {effective_key}"},
                    json={
                        "model": settings.groq_model,
                        "messages": [
                            {
                                "role": "system",
                                "content": (
                                    "Write a crisp 4-bullet daily inventory planning brief using ONLY the JSON data provided. "
                                    "Format all currency in Indian Rupees (₹ / INR). "
                                    "Cover urgent stockouts, total reorder budget, and overstock capital. No fluff."
                                ),
                            },
                            {"role": "user", "content": json.dumps(context)},
                        ],
                        "temperature": 0.2,
                        "max_tokens": 350,
                    },
                )
                if resp.status_code == 200:
                    summary_text = resp.json()["choices"][0]["message"].get("content", "")
                    provider = f"groq ({settings.groq_model})"
        except Exception:
            summary_text = ""

    if not summary_text:
        crit_list = ", ".join(f"{s['sku']} ({s['days_of_supply']}d)" for s in critical[:4]) or "None"
        over_list = ", ".join(s["sku"] for s in overstock) or "None"
        summary_text = (
            f"- **Immediate Reorder Priority:** {len(critical)} critical SKUs ({crit_list}) and "
            f"{len(warning)} warning SKUs.\n"
            f"- **Recommended Reorder Budget:** **₹{total_reorder_cost:,.2f}** across {len(reorder_items)} SKUs.\n"
            f"- **Working Capital Tied in Overstock:** **₹{locked_capital:,.2f}** ({over_list}) — pause reorders and run bundles/markdowns."
        )

    return {
        "summary": summary_text,
        "provider": provider,
        "critical_count": len(critical),
        "warning_count": len(warning),
        "total_reorder_cost": total_reorder_cost,
        "locked_capital": locked_capital,
        "reorder_items": reorder_items,
    }


async def generate_supplier_email(
    db: Session,
    po: PurchaseOrderDraft,
    groq_api_key: Optional[str] = None,
) -> Dict[str, Any]:
    product = db.query(Product).filter(Product.sku == po.sku).first()
    supplier = product.supplier if product else None
    to_email = supplier.contact_email if supplier else "orders@supplier.example.com"
    supplier_name = supplier.name if supplier else po.supplier_id
    lead_time = supplier.lead_time_days if supplier else 7
    product_name = product.name if product else po.sku

    subject = f"Purchase Order #{po.id}: {po.sku} ({po.quantity} units)"
    context = {
        "po_id": po.id,
        "supplier_name": supplier_name,
        "sku": po.sku,
        "product_name": product_name,
        "quantity": po.quantity,
        "estimated_cost": po.estimated_cost,
        "lead_time_days": lead_time,
        "warehouse": product.warehouse if product else "Main Warehouse",
        "reason": po.reason,
    }

    effective_key = (groq_api_key or settings.groq_api_key or "").strip()
    body = ""
    provider = "grounded_local"

    if settings.llm_provider in ("auto", "groq") and effective_key:
        try:
            async with httpx.AsyncClient(timeout=15.0) as client:
                resp = await client.post(
                    GROQ_API_URL,
                    headers={"Authorization": f"Bearer {effective_key}"},
                    json={
                        "model": settings.groq_model,
                        "messages": [
                            {
                                "role": "system",
                                "content": (
                                    "Draft a concise, professional B2B restock purchase order email to the supplier "
                                    "using ONLY the JSON details provided, with costs in Indian Rupees (₹ / INR). Do not include a Subject line in the body."
                                ),
                            },
                            {"role": "user", "content": json.dumps(context)},
                        ],
                        "temperature": 0.2,
                        "max_tokens": 350,
                    },
                )
                if resp.status_code == 200:
                    body = resp.json()["choices"][0]["message"].get("content", "")
                    provider = f"groq ({settings.groq_model})"
        except Exception:
            body = ""

    if not body:
        body = (
            f"Hello {supplier_name} Team,\n\n"
            f"Please process Purchase Order #{po.id} for replenishment:\n"
            f"- Item: {po.sku} — {product_name}\n"
            f"- Quantity: {po.quantity} units\n"
            f"- Estimated Total: ₹{po.estimated_cost:,.2f}\n"
            f"- Delivery Warehouse: {context['warehouse']}\n"
            f"- Expected Lead Time: {lead_time} days\n\n"
            f"Please confirm receipt and expected dispatch date.\n\n"
            f"Best regards,\nInventory Planning Team"
        )

    return {
        "po_id": po.id,
        "to_email": to_email,
        "supplier_name": supplier_name,
        "subject": subject,
        "body": body,
        "provider": provider,
    }
