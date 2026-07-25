import uuid
from datetime import datetime
from sqlalchemy import (
    Column,
    String,
    Boolean,
    Integer,
    Numeric,
    DateTime,
    Date,
    Time,
    ForeignKey,
    Text,
    JSON,
    func
)
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import relationship
from app.database.connection import Base

class Student(Base):
    __tablename__ = "students"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    registration_number = Column(String, unique=True, index=True, nullable=False)
    name = Column(String, nullable=False)
    phone_number = Column(String, unique=True, index=True, nullable=False)
    email = Column(String, unique=True, index=True, nullable=False)
    password_hash = Column(String, nullable=False)
    status = Column(String, default="Active")  # Active, Suspended
    created_at = Column(DateTime, default=func.now())

    orders = relationship("Order", back_populates="student", cascade="all, delete-orphan")
    notifications = relationship("Notification", back_populates="student", cascade="all, delete-orphan")


class Admin(Base):
    __tablename__ = "admins"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    name = Column(String, nullable=False)
    email = Column(String, unique=True, index=True, nullable=False)
    password_hash = Column(String, nullable=False)
    role = Column(String, default="StallManager")  # SuperAdmin, StallManager
    created_at = Column(DateTime, default=func.now())


class FoodStall(Base):
    __tablename__ = "food_stalls"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    name = Column(String, unique=True, nullable=False)
    description = Column(Text, nullable=True)
    logo_url = Column(String, nullable=True)
    is_open = Column(Boolean, default=True)
    created_at = Column(DateTime, default=func.now())

    categories = relationship("Category", back_populates="stall", cascade="all, delete-orphan")
    menu_items = relationship("MenuItem", back_populates="stall", cascade="all, delete-orphan")
    orders = relationship("Order", back_populates="stall", cascade="all, delete-orphan")
    slots = relationship("PickupSlot", back_populates="stall", cascade="all, delete-orphan")


class Category(Base):
    __tablename__ = "categories"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    stall_id = Column(UUID(as_uuid=True), ForeignKey("food_stalls.id", ondelete="CASCADE"), nullable=False)
    name = Column(String, nullable=False)
    created_at = Column(DateTime, default=func.now())

    stall = relationship("FoodStall", back_populates="categories")


class MenuItem(Base):
    __tablename__ = "menu_items"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    stall_id = Column(UUID(as_uuid=True), ForeignKey("food_stalls.id", ondelete="CASCADE"), nullable=False)
    category_id = Column(UUID(as_uuid=True), ForeignKey("categories.id", ondelete="SET NULL"), nullable=True)
    name = Column(String, nullable=False)
    description = Column(Text, nullable=True)
    price = Column(Numeric(10, 2), nullable=False)
    image_url = Column(String, nullable=True)
    is_available = Column(Boolean, default=True)
    is_veg = Column(Boolean, default=False)
    category = Column(String, nullable=False)  # Drinks, Snacks, Meals, Desserts, etc.
    preparation_time = Column(Integer, default=10)  # Average prep time in minutes
    created_at = Column(DateTime, default=func.now())

    stall = relationship("FoodStall", back_populates="menu_items")
    category_rel = relationship("Category")
    order_items = relationship("OrderItem", back_populates="menu_item")


class Order(Base):
    __tablename__ = "orders"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    student_id = Column(UUID(as_uuid=True), ForeignKey("students.id", ondelete="CASCADE"), nullable=False)
    stall_id = Column(UUID(as_uuid=True), ForeignKey("food_stalls.id", ondelete="CASCADE"), nullable=False)
    status = Column(String, default="Pending")  # Pending, Accepted, Preparing, Ready, Collected, Cancelled
    pickup_date = Column(Date, nullable=False)
    pickup_time_slot = Column(String, nullable=False)  # e.g. "12:00-12:15"
    estimated_waiting_time = Column(Integer, default=0)  # minutes
    queue_priority = Column(Integer, default=0)  # calculated from pickup times
    total_price = Column(Numeric(10, 2), nullable=False)
    verification_code = Column(String, nullable=True)
    created_at = Column(DateTime, default=func.now())
    updated_at = Column(DateTime, default=func.now(), onupdate=func.now())

    student = relationship("Student", back_populates="orders")
    stall = relationship("FoodStall", back_populates="orders")
    items = relationship("OrderItem", back_populates="order", cascade="all, delete-orphan")


class OrderItem(Base):
    __tablename__ = "order_items"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    order_id = Column(UUID(as_uuid=True), ForeignKey("orders.id", ondelete="CASCADE"), nullable=False)
    menu_item_id = Column(UUID(as_uuid=True), ForeignKey("menu_items.id", ondelete="RESTRICT"), nullable=False)
    quantity = Column(Integer, default=1)
    price_at_order = Column(Numeric(10, 2), nullable=False)

    order = relationship("Order", back_populates="items")
    menu_item = relationship("MenuItem", back_populates="order_items")


class PickupSlot(Base):
    __tablename__ = "pickup_slots"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    stall_id = Column(UUID(as_uuid=True), ForeignKey("food_stalls.id", ondelete="CASCADE"), nullable=False)
    date = Column(Date, nullable=False)
    start_time = Column(Time, nullable=False)
    end_time = Column(Time, nullable=False)
    current_orders = Column(Integer, default=0)
    max_orders = Column(Integer, default=15)
    status = Column(String, default="Open")  # Open, Closed, Full

    stall = relationship("FoodStall", back_populates="slots")


class Notification(Base):
    __tablename__ = "notifications"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    student_id = Column(UUID(as_uuid=True), ForeignKey("students.id", ondelete="CASCADE"), nullable=False)
    message = Column(Text, nullable=False)
    type = Column(String, default="INFO")  # INFO, ORDER_STATUS, REMINDER
    is_read = Column(Boolean, default=False)
    created_at = Column(DateTime, default=func.now())

    student = relationship("Student", back_populates="notifications")


class AnalyticsLog(Base):
    __tablename__ = "analytics_logs"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    event_type = Column(String, nullable=False)  # SALE, ORDER_PLACE, ORDER_CANCEL, ORDER_REJECT, STALL_OPEN
    timestamp = Column(DateTime, default=func.now())
    data = Column(JSON, nullable=True)  # Detailed payload e.g. amount, items, student_id
