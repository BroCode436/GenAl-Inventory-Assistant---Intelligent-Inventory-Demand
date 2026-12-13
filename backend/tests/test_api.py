import os
import tempfile

import pytest
from fastapi.testclient import TestClient

# Use isolated temp SQLite DB for tests
_tmp_db = tempfile.NamedTemporaryFile(suffix=".db", delete=False)
_tmp_db.close()
os.environ["DATABASE_URL"] = f"sqlite:///{_tmp_db.name}"

from app.main import app  # noqa: E402


@pytest.fixture(scope="module")
def client():
    with TestClient(app) as c:
        yield c


def test_health_and_overview(client):
    r = client.get("/api/health")
    assert r.status_code == 200
    assert r.json()["status"] == "ok"

    ov = client.get("/api/overview")
    assert ov.status_code == 200
    data = ov.json()
    assert data["total_skus"] == 10
    assert data["critical_count"] >= 2
    assert data["overstock_count"] >= 2


def test_forecast_sku(client):
    r = client.get("/api/forecast/SKU-101?horizon_days=14")
    assert r.status_code == 200
    fc = r.json()
    assert fc["sku"] == "SKU-101"
    assert fc["model_used"] in ("xgboost_ts", "gradient_boosting_ts")
    assert len(fc["forecast"]) == 14
    assert fc["recommended_reorder_qty"] > 0

    r404 = client.get("/api/forecast/SKU-999")
    assert r404.status_code == 404


def test_rbac_purchase_orders(client):
    # Viewer cannot draft PO
    r_view = client.post(
        "/api/purchase-orders",
        json={"sku": "SKU-101", "quantity": 40},
        headers={"X-User-Role": "viewer"},
    )
    assert r_view.status_code == 403

    # Planner can draft PO
    r_plan = client.post(
        "/api/purchase-orders",
        json={"sku": "SKU-101", "quantity": 40},
        headers={"X-User-Role": "planner"},
    )
    assert r_plan.status_code == 200
    po_id = r_plan.json()["id"]

    # Planner cannot approve PO
    r_plan_app = client.patch(
        f"/api/purchase-orders/{po_id}",
        json={"status": "approved"},
        headers={"X-User-Role": "planner"},
    )
    assert r_plan_app.status_code == 403

    # Admin can approve PO
    r_admin_app = client.patch(
        f"/api/purchase-orders/{po_id}",
        json={"status": "approved"},
        headers={"X-User-Role": "admin"},
    )
    assert r_admin_app.status_code == 200
    assert r_admin_app.json()["status"] == "approved"


def test_csv_ingest_cleaning(client):
    csv_data = (
        "sku,date,units_sold,promo_flag\n"
        "SKU-101,2026-12-01,15,false\n"
        "SKU-101,2026-12-02,-5,true\n"
        "UNKNOWN-99,2026-12-02,10,false\n"
    )
    r = client.post(
        "/api/ingest/csv",
        files={"file": ("sales.csv", csv_data.encode("utf-8"), "text/csv")},
        headers={"X-User-Role": "planner"},
    )
    assert r.status_code == 200
    res = r.json()
    assert res["rows_ingested"] == 2
    assert res["rows_cleaned"] == 1
    assert res["rows_skipped"] == 1


def test_chat_assistant(client):
    r1 = client.post(
        "/api/chat",
        json={"message": "Which items are at risk of stockout?"},
        headers={"X-User-Role": "planner"},
    )
    assert r1.status_code == 200
    d1 = r1.json()
    assert "SKU-" in d1["reply"]
    assert any(t["tool"] == "get_reorder_alerts" for t in d1["tool_trace"])

    r2 = client.post(
        "/api/chat",
        json={"message": "Forecast SKU-102 for 30 days"},
        headers={"X-User-Role": "planner"},
    )
    assert r2.status_code == 200
    d2 = r2.json()
    assert "SKU-102" in d2["reply"]
    assert any(t["tool"] == "get_product_forecast" for t in d2["tool_trace"])
