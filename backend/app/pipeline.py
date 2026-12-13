import csv
import io
import math
import random
from datetime import date, timedelta
from typing import Any, Dict, List

import pandas as pd
from sqlalchemy.orm import Session

from .database import AuditLog, Product, SalesHistory, Supplier


SUPPLIERS_SEED = [
    {
        "id": "SUP-01",
        "name": "Apex Electronics Supply",
        "contact_email": "orders@apexelectronics.example.com",
        "lead_time_days": 7,
        "reliability_score": 0.96,
        "min_order_qty": 20,
        "notes": "Preferred electronics vendor. Express air freight available in 3 days (+12% cost).",
    },
    {
        "id": "SUP-02",
        "name": "Nordic Home & Living",
        "contact_email": "fulfillment@nordichome.example.com",
        "lead_time_days": 10,
        "reliability_score": 0.92,
        "min_order_qty": 15,
        "notes": "Bulk pallet discounts above 100 units. Bi-weekly dispatch schedule.",
    },
    {
        "id": "SUP-03",
        "name": "Metro Office & Paper Co.",
        "contact_email": "b2b@metrooffice.example.com",
        "lead_time_days": 4,
        "reliability_score": 0.98,
        "min_order_qty": 25,
        "notes": "Fast regional warehouse. Reliable 4-day SLA for North & Central hubs.",
    },
    {
        "id": "SUP-04",
        "name": "Vanguard Apparel Textiles",
        "contact_email": "supply@vanguardapparel.example.com",
        "lead_time_days": 14,
        "reliability_score": 0.88,
        "min_order_qty": 30,
        "notes": "Longer overseas lead time (14 days). Seasonal demand spikes in Q4.",
    },
]

PRODUCTS_SEED = [
    # Critical stockout risk items
    {
        "sku": "SKU-101",
        "name": "Wireless Ergonomic Mouse",
        "category": "Electronics",
        "warehouse": "WH-North",
        "unit_cost": 18.50,
        "unit_price": 39.99,
        "current_stock": 22,
        "reorder_point": 65,
        "safety_stock": 35,
        "lead_time_days": 7,
        "supplier_id": "SUP-01",
        "base_demand": 11.0,
        "trend": 0.015,
        "notes": "Top-selling office peripheral; corporate bulk orders spike on Mondays and Wednesdays.",
    },
    {
        "sku": "SKU-102",
        "name": "USB-C 65W GaN Fast Charger",
        "category": "Electronics",
        "warehouse": "WH-North",
        "unit_cost": 14.00,
        "unit_price": 34.99,
        "current_stock": 14,
        "reorder_point": 80,
        "safety_stock": 40,
        "lead_time_days": 7,
        "supplier_id": "SUP-01",
        "base_demand": 14.0,
        "trend": 0.02,
        "notes": "High velocity item bundled with laptops. Recent upward demand trend.",
    },
    {
        "sku": "SKU-103",
        "name": "Thermal Shipping Labels (500-pack)",
        "category": "Office Supplies",
        "warehouse": "WH-Central",
        "unit_cost": 6.20,
        "unit_price": 15.50,
        "current_stock": 38,
        "reorder_point": 75,
        "safety_stock": 40,
        "lead_time_days": 4,
        "supplier_id": "SUP-03",
        "base_demand": 16.0,
        "trend": 0.01,
        "notes": "Essential fulfillment consumable; stockout halts warehouse dispatch.",
    },
    # Warning / approaching reorder point
    {
        "sku": "SKU-104",
        "name": "Noise-Cancelling Headset Pro",
        "category": "Electronics",
        "warehouse": "WH-North",
        "unit_cost": 48.00,
        "unit_price": 119.00,
        "current_stock": 58,
        "reorder_point": 60,
        "safety_stock": 25,
        "lead_time_days": 7,
        "supplier_id": "SUP-01",
        "base_demand": 6.5,
        "trend": 0.01,
        "notes": "Higher margin item; steady remote-work demand.",
    },
    {
        "sku": "SKU-105",
        "name": "Stainless Insulated Bottle 1L",
        "category": "Home & Kitchen",
        "warehouse": "WH-South",
        "unit_cost": 9.50,
        "unit_price": 24.99,
        "current_stock": 74,
        "reorder_point": 70,
        "safety_stock": 30,
        "lead_time_days": 10,
        "supplier_id": "SUP-02",
        "base_demand": 7.5,
        "trend": 0.005,
        "notes": "Weekend retail peaks; 10-day supplier lead time requires early reorder.",
    },
    {
        "sku": "SKU-106",
        "name": "Merino Crewneck Sweater",
        "category": "Apparel",
        "warehouse": "WH-North",
        "unit_cost": 26.00,
        "unit_price": 68.00,
        "current_stock": 95,
        "reorder_point": 90,
        "safety_stock": 40,
        "lead_time_days": 14,
        "supplier_id": "SUP-04",
        "base_demand": 6.8,
        "trend": 0.025,
        "notes": "Winter seasonal acceleration; 14-day overseas lead time.",
    },
    # Healthy stock items
    {
        "sku": "SKU-107",
        "name": "A4 Premium Copy Paper (5-Ream)",
        "category": "Office Supplies",
        "warehouse": "WH-Central",
        "unit_cost": 16.00,
        "unit_price": 32.00,
        "current_stock": 210,
        "reorder_point": 95,
        "safety_stock": 45,
        "lead_time_days": 4,
        "supplier_id": "SUP-03",
        "base_demand": 10.0,
        "trend": 0.0,
        "notes": "Stable weekday office consumption; fast 4-day replenishment.",
    },
    {
        "sku": "SKU-108",
        "name": "Bamboo Desk Organizer",
        "category": "Home & Kitchen",
        "warehouse": "WH-South",
        "unit_cost": 11.20,
        "unit_price": 29.50,
        "current_stock": 145,
        "reorder_point": 55,
        "safety_stock": 25,
        "lead_time_days": 10,
        "supplier_id": "SUP-02",
        "base_demand": 4.8,
        "trend": 0.003,
        "notes": "Consistent baseline demand with low variance.",
    },
    # Overstock items (locked cash / slow movers)
    {
        "sku": "SKU-109",
        "name": "Ceramic Pour-Over Kettle",
        "category": "Home & Kitchen",
        "warehouse": "WH-South",
        "unit_cost": 22.00,
        "unit_price": 49.00,
        "current_stock": 420,
        "reorder_point": 45,
        "safety_stock": 20,
        "lead_time_days": 10,
        "supplier_id": "SUP-02",
        "base_demand": 2.4,
        "trend": -0.008,
        "notes": "Overstocked after Q3 promo; consider markdown or bundle campaign.",
    },
    {
        "sku": "SKU-110",
        "name": "Heavyweight Canvas Tote",
        "category": "Apparel",
        "warehouse": "WH-Central",
        "unit_cost": 7.50,
        "unit_price": 19.99,
        "current_stock": 510,
        "reorder_point": 60,
        "safety_stock": 25,
        "lead_time_days": 14,
        "supplier_id": "SUP-04",
        "base_demand": 3.0,
        "trend": -0.005,
        "notes": "Excess inventory (>150 days of supply). Pause reorders until stock normalizes.",
    },
]


def seed_database_if_empty(db: Session) -> bool:
    if db.query(Product).count() > 0:
        return False

    for sup_data in SUPPLIERS_SEED:
        db.add(Supplier(**sup_data))
    db.flush()

    rng = random.Random(42)
    today = date.today()
    history_days = 150

    for prod_data in PRODUCTS_SEED:
        base_demand = prod_data.pop("base_demand")
        trend = prod_data.pop("trend")
        product = Product(**prod_data)
        db.add(product)
        db.flush()

        for offset in range(history_days, 0, -1):
            d = today - timedelta(days=offset)
            day_idx = history_days - offset
            # Weekly seasonality: office/electronics peak Tue-Thu, home/apparel peak Fri-Sun
            dow = d.weekday()
            if product.category in ("Electronics", "Office Supplies"):
                seasonal = 1.0 + 0.18 * math.sin((dow / 7.0) * 2 * math.pi)
            else:
                seasonal = 1.0 + 0.22 * (1 if dow >= 4 else -0.08)

            promo = (day_idx % 35 in (10, 11)) and rng.random() < 0.7
            promo_mult = 1.45 if promo else 1.0
            trend_mult = 1.0 + trend * (day_idx / 30.0)
            noise = rng.gauss(1.0, 0.12)

            units = max(0, int(round(base_demand * seasonal * trend_mult * promo_mult * noise)))
            revenue = round(units * product.unit_price, 2)
            db.add(
                SalesHistory(
                    sku=product.sku,
                    date=d,
                    units_sold=units,
                    revenue=revenue,
                    promo_flag=promo,
                )
            )

    db.add(
        AuditLog(
            role="system",
            action="seed_database",
            details=f"Seeded {len(SUPPLIERS_SEED)} suppliers, {len(PRODUCTS_SEED)} products, and {history_days} days of sales history.",
        )
    )
    db.commit()
    return True


def ingest_sales_csv(db: Session, csv_bytes: bytes, role: str = "planner") -> Dict[str, Any]:
    """
    Clean, validate, and ingest uploaded CSV sales or inventory data.
    Expected columns: sku, date, units_sold (optional: promo_flag, current_stock)
    Applies fallback rules for missing/negative/malformed rows.
    """
    text = csv_bytes.decode("utf-8", errors="replace")
    reader = csv.DictReader(io.StringIO(text))
    if not reader.fieldnames:
        raise ValueError("CSV file is empty or missing a header row.")

    df = pd.DataFrame(list(reader))
    required_cols = {"sku", "date", "units_sold"}
    missing_cols = required_cols - set(c.strip().lower() for c in df.columns)
    if missing_cols:
        raise ValueError(f"Missing required CSV columns: {', '.join(sorted(missing_cols))}")

    df.columns = [c.strip().lower() for c in df.columns]

    existing_products = {p.sku: p for p in db.query(Product).all()}
    rows_ingested = 0
    rows_cleaned = 0
    rows_skipped = 0
    warnings: List[str] = []

    for idx, row in df.iterrows():
        sku = str(row.get("sku", "")).strip().upper()
        if sku not in existing_products:
            rows_skipped += 1
            if len(warnings) < 5:
                warnings.append(f"Row {idx + 2}: unknown SKU '{sku}' skipped.")
            continue

        parsed_date = pd.to_datetime(row.get("date"), errors="coerce")
        if pd.isna(parsed_date):
            rows_skipped += 1
            if len(warnings) < 5:
                warnings.append(f"Row {idx + 2}: invalid date '{row.get('date')}' skipped.")
            continue

        raw_units = pd.to_numeric(row.get("units_sold"), errors="coerce")
        if pd.isna(raw_units) or raw_units < 0:
            # Fallback rule: impute 0 for missing/negative units_sold and flag as cleaned
            units = 0
            rows_cleaned += 1
            if len(warnings) < 5:
                warnings.append(f"Row {idx + 2}: invalid units_sold '{row.get('units_sold')}' cleaned to 0.")
        else:
            units = int(round(float(raw_units)))

        promo_raw = str(row.get("promo_flag", "false")).strip().lower()
        promo = promo_raw in {"1", "true", "yes", "y"}

        product = existing_products[sku]
        revenue = round(units * product.unit_price, 2)
        db.add(
            SalesHistory(
                sku=sku,
                date=parsed_date.date(),
                units_sold=units,
                revenue=revenue,
                promo_flag=promo,
            )
        )

        # Optional stock update column
        if "current_stock" in df.columns and pd.notna(row.get("current_stock")):
            stock_val = pd.to_numeric(row.get("current_stock"), errors="coerce")
            if pd.notna(stock_val) and stock_val >= 0:
                product.current_stock = int(round(float(stock_val)))

        rows_ingested += 1

    db.add(
        AuditLog(
            role=role,
            action="ingest_csv",
            details=f"Ingested {rows_ingested} rows ({rows_cleaned} cleaned, {rows_skipped} skipped).",
        )
    )
    db.commit()

    return {
        "rows_ingested": rows_ingested,
        "rows_cleaned": rows_cleaned,
        "rows_skipped": rows_skipped,
        "warnings": warnings,
    }
