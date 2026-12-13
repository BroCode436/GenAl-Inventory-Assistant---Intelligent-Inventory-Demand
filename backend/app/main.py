from contextlib import asynccontextmanager
from typing import Optional

from fastapi import Depends, FastAPI, File, Header, HTTPException, Query, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from sqlalchemy.orm import Session

from .assistant import handle_chat_query
from .config import has_permission, settings
from .database import AuditLog, Product, PurchaseOrderDraft, SessionLocal, get_db, init_db
from .forecasting import forecast_product, get_all_forecasts_summary
from .pipeline import ingest_sales_csv, seed_database_if_empty


@asynccontextmanager
async def lifespan(_app: FastAPI):
    init_db()
    db = SessionLocal()
    try:
        seed_database_if_empty(db)
    finally:
        db.close()
    yield


app = FastAPI(title=settings.app_name, version="1.0.0", lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


class ChatRequest(BaseModel):
    message: str


class CreatePORequest(BaseModel):
    sku: str
    quantity: int
    reason: Optional[str] = None


class UpdatePOStatusRequest(BaseModel):
    status: str  # approved | cancelled


def _get_role(x_user_role: str = Header(default="planner")) -> str:
    role = x_user_role.lower().strip()
    if role not in ("admin", "planner", "viewer"):
        return "viewer"
    return role


@app.get("/api/health")
def health():
    return {"status": "ok", "app": settings.app_name}


@app.get("/api/overview")
def get_overview(
    horizon_days: int = Query(default=14, ge=7, le=60),
    db: Session = Depends(get_db),
):
    summaries = get_all_forecasts_summary(db, horizon_days=horizon_days)
    total_value = round(sum(s["current_stock"] * s["unit_cost"] for s in summaries), 2)
    overstock_value = round(
        sum(s["current_stock"] * s["unit_cost"] for s in summaries if s["status"] == "overstock"),
        2,
    )
    pending_pos = db.query(PurchaseOrderDraft).filter(PurchaseOrderDraft.status == "draft").count()

    return {
        "total_skus": len(summaries),
        "total_inventory_value": total_value,
        "overstock_value": overstock_value,
        "critical_count": sum(1 for s in summaries if s["status"] == "critical"),
        "warning_count": sum(1 for s in summaries if s["status"] == "warning"),
        "healthy_count": sum(1 for s in summaries if s["status"] == "healthy"),
        "overstock_count": sum(1 for s in summaries if s["status"] == "overstock"),
        "pending_po_drafts": pending_pos,
    }


@app.get("/api/inventory")
def list_inventory(
    status: Optional[str] = None,
    category: Optional[str] = None,
    horizon_days: int = Query(default=14, ge=7, le=60),
    db: Session = Depends(get_db),
):
    summaries = get_all_forecasts_summary(db, horizon_days=horizon_days)
    if status and status != "all":
        summaries = [s for s in summaries if s["status"] == status]
    if category and category != "all":
        summaries = [s for s in summaries if s["category"] == category]
    return {"items": summaries}


@app.get("/api/forecast/{sku}")
def get_sku_forecast(
    sku: str,
    horizon_days: int = Query(default=14, ge=7, le=60),
    db: Session = Depends(get_db),
):
    try:
        return forecast_product(db, sku.upper(), horizon_days=horizon_days)
    except ValueError as exc:
        raise HTTPException(status_code=404, detail=str(exc))


@app.get("/api/purchase-orders")
def list_purchase_orders(db: Session = Depends(get_db)):
    pos = db.query(PurchaseOrderDraft).order_by(PurchaseOrderDraft.created_at.desc()).all()
    return {
        "items": [
            {
                "id": po.id,
                "sku": po.sku,
                "supplier_id": po.supplier_id,
                "quantity": po.quantity,
                "estimated_cost": po.estimated_cost,
                "status": po.status,
                "reason": po.reason,
                "created_by": po.created_by,
                "created_at": po.created_at.isoformat() if po.created_at else None,
            }
            for po in pos
        ]
    }


@app.post("/api/purchase-orders")
def create_purchase_order(
    payload: CreatePORequest,
    role: str = Depends(_get_role),
    db: Session = Depends(get_db),
):
    if not has_permission(role, "draft_po"):
        raise HTTPException(status_code=403, detail=f"Role '{role}' cannot draft purchase orders.")

    prod = db.query(Product).filter(Product.sku == payload.sku.upper()).first()
    if not prod:
        raise HTTPException(status_code=404, detail=f"SKU '{payload.sku}' not found.")
    if payload.quantity <= 0:
        raise HTTPException(status_code=400, detail="Quantity must be positive.")

    est_cost = round(payload.quantity * prod.unit_cost, 2)
    po = PurchaseOrderDraft(
        sku=prod.sku,
        supplier_id=prod.supplier_id,
        quantity=payload.quantity,
        estimated_cost=est_cost,
        status="draft",
        reason=payload.reason or "Manual reorder draft from dashboard",
        created_by=role,
    )
    db.add(po)
    db.add(
        AuditLog(
            role=role,
            action="create_po_draft",
            details=f"Drafted PO for {payload.quantity} units of {prod.sku} (${est_cost:,.2f}).",
        )
    )
    db.commit()
    db.refresh(po)
    return {
        "id": po.id,
        "sku": po.sku,
        "supplier_id": po.supplier_id,
        "quantity": po.quantity,
        "estimated_cost": po.estimated_cost,
        "status": po.status,
        "reason": po.reason,
        "created_by": po.created_by,
    }


@app.patch("/api/purchase-orders/{po_id}")
def update_purchase_order_status(
    po_id: int,
    payload: UpdatePOStatusRequest,
    role: str = Depends(_get_role),
    db: Session = Depends(get_db),
):
    if not has_permission(role, "approve_po"):
        raise HTTPException(
            status_code=403, detail=f"Only 'admin' role can approve or cancel POs (current: '{role}')."
        )
    po = db.query(PurchaseOrderDraft).filter(PurchaseOrderDraft.id == po_id).first()
    if not po:
        raise HTTPException(status_code=404, detail="Purchase order not found.")
    if payload.status not in ("approved", "cancelled"):
        raise HTTPException(status_code=400, detail="Status must be 'approved' or 'cancelled'.")

    po.status = payload.status
    db.add(
        AuditLog(
            role=role,
            action="update_po_status",
            details=f"PO #{po.id} ({po.sku}) marked as {payload.status}.",
        )
    )
    db.commit()
    return {"id": po.id, "status": po.status}


@app.post("/api/ingest/csv")
async def upload_sales_csv(
    file: UploadFile = File(...),
    role: str = Depends(_get_role),
    db: Session = Depends(get_db),
):
    if not has_permission(role, "ingest"):
        raise HTTPException(status_code=403, detail=f"Role '{role}' cannot ingest CSV data.")
    content = await file.read()
    try:
        result = ingest_sales_csv(db, content, role=role)
        return result
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))


@app.post("/api/chat")
async def chat_endpoint(
    payload: ChatRequest,
    role: str = Depends(_get_role),
    db: Session = Depends(get_db),
):
    if not payload.message.strip():
        raise HTTPException(status_code=400, detail="Message cannot be empty.")
    return await handle_chat_query(db, payload.message, role=role)


@app.get("/api/audit-logs")
def get_audit_logs(role: str = Depends(_get_role), db: Session = Depends(get_db)):
    if not has_permission(role, "view_audit"):
        raise HTTPException(status_code=403, detail="Only 'admin' role can view audit logs.")
    logs = db.query(AuditLog).order_by(AuditLog.created_at.desc()).limit(50).all()
    return {
        "items": [
            {
                "id": log.id,
                "role": log.role,
                "action": log.action,
                "details": log.details,
                "created_at": log.created_at.isoformat() if log.created_at else None,
            }
            for log in logs
        ]
    }
