from typing import Any, Dict, List

from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.metrics.pairwise import cosine_similarity
from sqlalchemy.orm import Session

from .database import Product, Supplier


def build_knowledge_docs(db: Session) -> List[Dict[str, str]]:
    docs: List[Dict[str, str]] = [
        {
            "id": "POLICY-01",
            "title": "Reorder & Safety Stock Policy",
            "content": (
                "Reorder when current stock falls below the dynamic reorder point "
                "(lead time demand + safety stock). Critical stockout risk occurs when "
                "days of supply is less than or equal to supplier lead time."
            ),
        },
        {
            "id": "POLICY-02",
            "title": "Overstock & Working Capital Policy",
            "content": (
                "Items with 90 or more days of supply are flagged as overstock. "
                "Pause reorders on overstocked SKUs and consider bundle promotions or markdowns "
                "to free locked working capital."
            ),
        },
    ]

    for sup in db.query(Supplier).all():
        docs.append(
            {
                "id": sup.id,
                "title": f"Supplier {sup.name} ({sup.id})",
                "content": (
                    f"Supplier {sup.name} ({sup.id}), email {sup.contact_email}. "
                    f"Lead time: {sup.lead_time_days} days, reliability: {sup.reliability_score:.0%}, "
                    f"MOQ: {sup.min_order_qty} units. Notes: {sup.notes}"
                ),
            }
        )

    for prod in db.query(Product).all():
        docs.append(
            {
                "id": prod.sku,
                "title": f"{prod.sku} - {prod.name}",
                "content": (
                    f"SKU {prod.sku} ({prod.name}), category {prod.category}, warehouse {prod.warehouse}. "
                    f"Current stock: {prod.current_stock}, reorder point: {prod.reorder_point}, "
                    f"safety stock: {prod.safety_stock}, lead time: {prod.lead_time_days} days, "
                    f"cost ₹{prod.unit_cost:,.2f}, price ₹{prod.unit_price:,.2f}. Notes: {prod.notes}"
                ),
            }
        )

    return docs


def retrieve_relevant_docs(db: Session, query: str, top_k: int = 3) -> List[Dict[str, Any]]:
    docs = build_knowledge_docs(db)
    if not docs or not query.strip():
        return []

    corpus = [f"{d['title']} {d['content']}" for d in docs]
    vectorizer = TfidfVectorizer(stop_words="english")
    matrix = vectorizer.fit_transform(corpus + [query])
    sims = cosine_similarity(matrix[-1], matrix[:-1]).flatten()

    ranked_indices = sims.argsort()[::-1][:top_k]
    results = []
    for idx in ranked_indices:
        score = float(sims[idx])
        if score > 0.05:
            results.append(
                {
                    "id": docs[idx]["id"],
                    "title": docs[idx]["title"],
                    "content": docs[idx]["content"],
                    "score": round(score, 3),
                }
            )
    return results
