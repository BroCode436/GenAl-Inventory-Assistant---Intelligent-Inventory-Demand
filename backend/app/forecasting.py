import math
from datetime import date, timedelta
from typing import Any, Dict, List

import numpy as np
import pandas as pd
from sklearn.ensemble import HistGradientBoostingRegressor
from sqlalchemy.orm import Session

try:
    from xgboost import XGBRegressor
    HAS_XGBOOST = True
except ImportError:
    HAS_XGBOOST = False

from .database import Product, SalesHistory


def _build_features(df: pd.DataFrame) -> pd.DataFrame:
    feat = pd.DataFrame(index=df.index)
    dates = pd.to_datetime(df["date"])
    feat["dow"] = dates.dt.dayofweek
    feat["dom"] = dates.dt.day
    feat["is_weekend"] = (feat["dow"] >= 5).astype(int)
    feat["trend_idx"] = np.arange(len(df), dtype=float)
    feat["promo_flag"] = df["promo_flag"].astype(int)

    units = df["units_sold"].astype(float)
    feat["lag_1"] = units.shift(1).bfill()
    feat["lag_7"] = units.shift(7).bfill()
    feat["lag_14"] = units.shift(14).bfill()
    feat["roll_7"] = units.rolling(7, min_periods=1).mean()
    feat["roll_14"] = units.rolling(14, min_periods=1).mean()
    feat["roll_30"] = units.rolling(30, min_periods=1).mean()
    return feat


def forecast_product(db: Session, sku: str, horizon_days: int = 14) -> Dict[str, Any]:
    product = db.query(Product).filter(Product.sku == sku).first()
    if not product:
        raise ValueError(f"Product '{sku}' not found.")

    rows = (
        db.query(SalesHistory)
        .filter(SalesHistory.sku == sku)
        .order_by(SalesHistory.date.asc())
        .all()
    )

    if not rows:
        # Fallback when no sales history exists
        avg_daily = 1.0
        model_used = "fallback_baseline"
        history_series: List[Dict[str, Any]] = []
        forecast_series: List[Dict[str, Any]] = []
        today = date.today()
        for i in range(1, horizon_days + 1):
            d = today + timedelta(days=i)
            forecast_series.append(
                {
                    "date": d.isoformat(),
                    "predicted_units": round(avg_daily, 1),
                    "lower_bound": 0.0,
                    "upper_bound": round(avg_daily * 1.5, 1),
                }
            )
        residual_std = 0.5
        trend_pct = 0.0
    else:
        raw_df = pd.DataFrame(
            [
                {
                    "date": r.date,
                    "units_sold": r.units_sold,
                    "promo_flag": r.promo_flag,
                }
                for r in rows
            ]
        )
        # Aggregate if duplicate dates exist (e.g. from CSV uploads)
        df = (
            raw_df.groupby("date", as_index=False)
            .agg({"units_sold": "sum", "promo_flag": "max"})
            .sort_values("date")
            .reset_index(drop=True)
        )

        history_series = [
            {
                "date": r["date"].isoformat(),
                "units_sold": int(r["units_sold"]),
                "promo_flag": bool(r["promo_flag"]),
            }
            for _, r in df.tail(45).iterrows()
        ]

        last_date = df["date"].iloc[-1]
        units_arr = df["units_sold"].astype(float).tolist()

        if len(df) >= 28:
            X = _build_features(df)
            y = df["units_sold"].astype(float)

            if HAS_XGBOOST:
                model_used = "xgboost_ts"
                model = XGBRegressor(
                    n_estimators=80,
                    max_depth=3,
                    learning_rate=0.08,
                    subsample=0.9,
                    random_state=42,
                    verbosity=0,
                )
            else:
                model_used = "gradient_boosting_ts"
                model = HistGradientBoostingRegressor(
                    max_iter=80,
                    max_depth=3,
                    learning_rate=0.08,
                    random_state=42,
                )
            model.fit(X, y)
            preds_in_sample = model.predict(X)
            residual_std = float(np.std(y - preds_in_sample))

            # Recursive multi-step forecast
            forecast_series = []
            rolling_units = list(units_arr)
            base_trend_idx = len(df)

            for step in range(1, horizon_days + 1):
                next_date = last_date + timedelta(days=step)
                dow = next_date.weekday()
                dom = next_date.day
                is_weekend = 1 if dow >= 5 else 0
                lag_1 = rolling_units[-1]
                lag_7 = rolling_units[-7] if len(rolling_units) >= 7 else rolling_units[0]
                lag_14 = rolling_units[-14] if len(rolling_units) >= 14 else rolling_units[0]
                roll_7 = float(np.mean(rolling_units[-7:]))
                roll_14 = float(np.mean(rolling_units[-14:]))
                roll_30 = float(np.mean(rolling_units[-30:]))

                row_X = pd.DataFrame(
                    [
                        {
                            "dow": dow,
                            "dom": dom,
                            "is_weekend": is_weekend,
                            "trend_idx": float(base_trend_idx + step - 1),
                            "promo_flag": 0,
                            "lag_1": lag_1,
                            "lag_7": lag_7,
                            "lag_14": lag_14,
                            "roll_7": roll_7,
                            "roll_14": roll_14,
                            "roll_30": roll_30,
                        }
                    ]
                )
                pred = max(0.0, float(model.predict(row_X)[0]))
                rolling_units.append(pred)
                margin = 1.64 * residual_std * math.sqrt(1 + step * 0.04)
                forecast_series.append(
                    {
                        "date": next_date.isoformat(),
                        "predicted_units": round(pred, 1),
                        "lower_bound": round(max(0.0, pred - margin), 1),
                        "upper_bound": round(pred + margin, 1),
                    }
                )
        else:
            # Statistical fallback for short history (<28 days)
            model_used = "moving_avg_fallback"
            avg = float(np.mean(units_arr[-14:]))
            residual_std = float(np.std(units_arr[-14:])) if len(units_arr) > 1 else avg * 0.2
            forecast_series = []
            for step in range(1, horizon_days + 1):
                next_date = last_date + timedelta(days=step)
                margin = 1.64 * residual_std
                forecast_series.append(
                    {
                        "date": next_date.isoformat(),
                        "predicted_units": round(avg, 1),
                        "lower_bound": round(max(0.0, avg - margin), 1),
                        "upper_bound": round(avg + margin, 1),
                    }
                )

        # Compute recent 14d vs prior 30d trend
        recent_14 = float(np.mean(units_arr[-14:]))
        prior_30 = float(np.mean(units_arr[-44:-14])) if len(units_arr) >= 44 else float(np.mean(units_arr))
        trend_pct = ((recent_14 - prior_30) / prior_30 * 100.0) if prior_30 > 0 else 0.0

    predicted_total = round(sum(pt["predicted_units"] for pt in forecast_series), 1)
    avg_daily_demand = round(predicted_total / max(1, horizon_days), 2)
    days_of_supply = round(product.current_stock / avg_daily_demand, 1) if avg_daily_demand > 0 else 999.0

    lead_time_demand = avg_daily_demand * product.lead_time_days
    dynamic_reorder_point = int(math.ceil(lead_time_demand + product.safety_stock))

    # Determine stock health status
    if days_of_supply <= product.lead_time_days or product.current_stock <= product.safety_stock:
        status = "critical"
    elif product.current_stock <= max(product.reorder_point, dynamic_reorder_point):
        status = "warning"
    elif days_of_supply >= 90:
        status = "overstock"
    else:
        status = "healthy"

    # Recommended reorder quantity (cover 21 days of demand + safety stock - current stock, rounded to supplier MOQ)
    target_stock = math.ceil(avg_daily_demand * (product.lead_time_days + 21) + product.safety_stock)
    raw_reorder = max(0, target_stock - product.current_stock)
    moq = product.supplier.min_order_qty if product.supplier else 10
    if raw_reorder > 0 and status in ("critical", "warning"):
        recommended_reorder_qty = int(math.ceil(raw_reorder / moq) * moq)
    else:
        recommended_reorder_qty = 0

    reasons: List[str] = []
    if status == "critical":
        reasons.append(
            f"Only {days_of_supply} days of supply left vs {product.lead_time_days}-day supplier lead time."
        )
    elif status == "warning":
        reasons.append(
            f"Current stock ({product.current_stock}) is near/below dynamic reorder point ({dynamic_reorder_point})."
        )
    elif status == "overstock":
        reasons.append(
            f"Excess stock ({days_of_supply} days of supply) tying up ₹{round(product.current_stock * product.unit_cost, 2):,.2f} in working capital."
        )
    else:
        reasons.append(f"Healthy coverage with {days_of_supply} days of supply.")

    if abs(trend_pct) >= 3.0:
        direction = "up" if trend_pct > 0 else "down"
        reasons.append(f"Recent 14-day demand is trending {direction} {abs(trend_pct):.1f}% vs prior 30-day average.")
    else:
        reasons.append("Demand velocity is stable compared to the 30-day baseline.")

    return {
        "sku": product.sku,
        "name": product.name,
        "category": product.category,
        "warehouse": product.warehouse,
        "supplier_id": product.supplier_id,
        "supplier_name": product.supplier.name if product.supplier else product.supplier_id,
        "model_used": model_used,
        "horizon_days": horizon_days,
        "current_stock": product.current_stock,
        "reorder_point": product.reorder_point,
        "dynamic_reorder_point": dynamic_reorder_point,
        "safety_stock": product.safety_stock,
        "lead_time_days": product.lead_time_days,
        "unit_cost": product.unit_cost,
        "unit_price": product.unit_price,
        "predicted_demand_total": predicted_total,
        "avg_daily_demand": avg_daily_demand,
        "days_of_supply": days_of_supply,
        "trend_pct": round(trend_pct, 1),
        "status": status,
        "recommended_reorder_qty": recommended_reorder_qty,
        "estimated_reorder_cost": round(recommended_reorder_qty * product.unit_cost, 2),
        "reasons": reasons,
        "history": history_series,
        "forecast": forecast_series,
    }


def get_all_forecasts_summary(db: Session, horizon_days: int = 14) -> List[Dict[str, Any]]:
    products = db.query(Product).order_by(Product.sku.asc()).all()
    summaries = []
    for p in products:
        fc = forecast_product(db, p.sku, horizon_days=horizon_days)
        # Strip heavy series for list view
        fc.pop("history", None)
        fc.pop("forecast", None)
        summaries.append(fc)
    return summaries


def detect_overstock(
    db: Session,
    threshold_days: int = 90,
    horizon_days: int = 14,
) -> Dict[str, Any]:
    """Detect SKUs whose days of supply meet or exceed threshold_days."""
    if not isinstance(threshold_days, int) or isinstance(threshold_days, bool):
        raise ValueError("threshold_days must be an integer.")
    if threshold_days < 1 or threshold_days > 3650:
        raise ValueError("threshold_days must be between 1 and 3650.")
    if horizon_days < 7 or horizon_days > 60:
        raise ValueError("horizon_days must be between 7 and 60.")

    summaries = get_all_forecasts_summary(db, horizon_days=horizon_days)
    overstock_items: List[Dict[str, Any]] = []

    for s in summaries:
        if s["days_of_supply"] >= threshold_days:
            if s["model_used"] == "fallback_baseline":
                data_quality = "missing"
            elif s["model_used"] == "moving_avg_fallback":
                data_quality = "partial"
            else:
                data_quality = "complete"

            item = dict(s)
            item["locked_capital"] = round(s["current_stock"] * s["unit_cost"], 2)
            item["data_quality"] = data_quality
            overstock_items.append(item)

    overstock_items.sort(key=lambda x: x["locked_capital"], reverse=True)
    total_locked = round(sum(i["locked_capital"] for i in overstock_items), 2)

    return {
        "threshold_days": threshold_days,
        "horizon_days": horizon_days,
        "count": len(overstock_items),
        "locked_capital": total_locked,
        "items": overstock_items,
    }
