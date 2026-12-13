from datetime import datetime, timedelta, timezone
from sqlalchemy import (
    Boolean,
    Column,
    Date,
    DateTime,
    Float,
    ForeignKey,
    Integer,
    String,
    Text,
    create_engine,
)
from sqlalchemy.orm import declarative_base, relationship, sessionmaker

from .config import settings

connect_args = {"check_same_thread": False} if settings.database_url.startswith("sqlite") else {}
engine = create_engine(settings.database_url, connect_args=connect_args)
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
Base = declarative_base()


IST = timezone(timedelta(hours=5, minutes=30))


def utcnow() -> datetime:
    return datetime.now(IST)


class Supplier(Base):
    __tablename__ = "suppliers"

    id = Column(String, primary_key=True, index=True)
    name = Column(String, nullable=False)
    contact_email = Column(String, nullable=False)
    lead_time_days = Column(Integer, nullable=False, default=7)
    reliability_score = Column(Float, nullable=False, default=0.95)
    min_order_qty = Column(Integer, nullable=False, default=10)
    notes = Column(Text, default="")

    products = relationship("Product", back_populates="supplier")


class Product(Base):
    __tablename__ = "products"

    sku = Column(String, primary_key=True, index=True)
    name = Column(String, nullable=False)
    category = Column(String, nullable=False, index=True)
    warehouse = Column(String, nullable=False, default="WH-North")
    unit_cost = Column(Float, nullable=False)
    unit_price = Column(Float, nullable=False)
    current_stock = Column(Integer, nullable=False, default=0)
    reorder_point = Column(Integer, nullable=False, default=20)
    safety_stock = Column(Integer, nullable=False, default=15)
    lead_time_days = Column(Integer, nullable=False, default=7)
    supplier_id = Column(String, ForeignKey("suppliers.id"), nullable=False)
    notes = Column(Text, default="")
    updated_at = Column(DateTime, default=utcnow, onupdate=utcnow)

    supplier = relationship("Supplier", back_populates="products")
    sales = relationship("SalesHistory", back_populates="product", cascade="all, delete-orphan")


class SalesHistory(Base):
    __tablename__ = "sales_history"

    id = Column(Integer, primary_key=True, autoincrement=True)
    sku = Column(String, ForeignKey("products.sku"), nullable=False, index=True)
    date = Column(Date, nullable=False, index=True)
    units_sold = Column(Integer, nullable=False)
    revenue = Column(Float, nullable=False)
    promo_flag = Column(Boolean, default=False)

    product = relationship("Product", back_populates="sales")


class PurchaseOrderDraft(Base):
    __tablename__ = "purchase_order_drafts"

    id = Column(Integer, primary_key=True, autoincrement=True)
    sku = Column(String, ForeignKey("products.sku"), nullable=False)
    supplier_id = Column(String, ForeignKey("suppliers.id"), nullable=False)
    quantity = Column(Integer, nullable=False)
    estimated_cost = Column(Float, nullable=False)
    status = Column(String, nullable=False, default="draft")  # draft | approved | cancelled
    reason = Column(Text, nullable=False)
    created_by = Column(String, nullable=False, default="planner")
    created_at = Column(DateTime, default=utcnow)


class AuditLog(Base):
    __tablename__ = "audit_logs"

    id = Column(Integer, primary_key=True, autoincrement=True)
    role = Column(String, nullable=False)
    action = Column(String, nullable=False)
    details = Column(Text, nullable=False)
    created_at = Column(DateTime, default=utcnow)


class User(Base):
    __tablename__ = "users"

    id = Column(Integer, primary_key=True, autoincrement=True)
    full_name = Column(String, nullable=False)
    email = Column(String, unique=True, index=True, nullable=False)
    password_hash = Column(String, nullable=False)
    role = Column(String, nullable=False, default="planner")  # admin | planner | viewer
    title = Column(String, nullable=False, default="Inventory Planner")
    created_at = Column(DateTime, default=utcnow)


def init_db() -> None:
    Base.metadata.create_all(bind=engine)


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
