from pydantic import BaseModel
from decimal import Decimal
from uuid import UUID
from datetime import date, time, datetime
from typing import List

# Order Item Schemas
class OrderItemCreate(BaseModel):
    menu_item_id: UUID
    quantity: int

class OrderItemResponse(BaseModel):
    id: UUID
    menu_item_id: UUID
    menu_item_name: str | None = None
    quantity: int
    price_at_order: Decimal

    class Config:
        from_attributes = True

# Order Schemas
class OrderCreate(BaseModel):
    registration_number: str
    stall_id: UUID
    items: List[OrderItemCreate]
    pickup_date: date
    pickup_time_slot: str

class OrderUpdate(BaseModel):
    status: str | None = None
    pickup_time_slot: str | None = None
    estimated_waiting_time: int | None = None
    verification_code: str | None = None

# Nested details for Admin Panel lists
class StudentShortResponse(BaseModel):
    id: UUID
    registration_number: str
    name: str
    phone_number: str

    class Config:
        from_attributes = True

class StallShortResponse(BaseModel):
    id: UUID
    name: str

    class Config:
        from_attributes = True

class OrderResponse(BaseModel):
    id: UUID
    student: StudentShortResponse
    stall: StallShortResponse
    status: str
    pickup_date: date
    pickup_time_slot: str
    estimated_waiting_time: int
    queue_priority: int
    total_price: Decimal
    verification_code: str | None = None
    created_at: datetime
    updated_at: datetime
    items: List[OrderItemResponse]

    class Config:
        from_attributes = True

# Pickup Slot Schemas
class SlotCreate(BaseModel):
    stall_id: UUID
    date: date
    start_time: time
    end_time: time
    max_orders: int = 15

class SlotResponse(BaseModel):
    id: UUID
    stall_id: UUID
    date: date
    start_time: time
    end_time: time
    current_orders: int
    max_orders: int
    status: str

    class Config:
        from_attributes = True

class SlotUpdate(BaseModel):
    max_orders: int | None = None
    status: str | None = None  # Open, Closed, Full
