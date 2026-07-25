from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from uuid import UUID
from datetime import date
from typing import List
from app.database.connection import get_db
from app.api.dependencies import get_current_admin
from app.database.models import Order, Admin
from app.schemas.order import OrderResponse, OrderCreate, OrderUpdate
from app.services.order_service import order_service
from app.repositories.order_repo import order_repo

router = APIRouter(prefix="/orders", tags=["Orders"])

def serialize_order(order: Order) -> dict:
    """Helper to serialize SQLAlchemy Order model into detailed nested dict format."""
    return {
        "id": order.id,
        "student": {
            "id": order.student.id,
            "registration_number": order.student.registration_number,
            "name": order.student.name,
            "phone_number": order.student.phone_number
        },
        "stall": {
            "id": order.stall.id,
            "name": order.stall.name
        },
        "status": order.status,
        "pickup_date": order.pickup_date,
        "pickup_time_slot": order.pickup_time_slot,
        "estimated_waiting_time": order.estimated_waiting_time,
        "queue_priority": order.queue_priority,
        "total_price": order.total_price,
        "verification_code": order.verification_code,
        "created_at": order.created_at,
        "updated_at": order.updated_at,
        "items": [
            {
                "id": item.id,
                "menu_item_id": item.menu_item_id,
                "menu_item_name": item.menu_item.name if item.menu_item else "Unknown Item",
                "quantity": item.quantity,
                "price_at_order": item.price_at_order
            }
            for item in order.items
        ]
    }

@router.get("/", response_model=List[OrderResponse])
def read_orders(
    stall_id: UUID | None = None,
    status: str | None = None,
    pickup_date: date | None = None,
    db: Session = Depends(get_db)
):
    """Retrieve lists of orders with optional filters."""
    orders = order_repo.get_admin_orders_filtered(db, stall_id=stall_id, status=status, pickup_date=pickup_date)
    return [serialize_order(o) for o in orders]

@router.post("/", response_model=OrderResponse, status_code=status.HTTP_201_CREATED)
def create_new_order(order_in: OrderCreate, db: Session = Depends(get_db)):
    """Create a new pre-booking food order."""
    order = order_service.create_order(db, order_in)
    return serialize_order(order)

@router.get("/{order_id}", response_model=OrderResponse)
def read_order(order_id: UUID, db: Session = Depends(get_db)):
    """Retrieve details of a specific pre-booking order."""
    order = order_repo.get(db, order_id)
    if not order:
        raise HTTPException(status_code=404, detail="Order not found")
    return serialize_order(order)

@router.put("/{order_id}/status", response_model=OrderResponse)
def update_status(
    order_id: UUID,
    status_update: OrderUpdate,
    db: Session = Depends(get_db)
):
    """Update status of a pre-booking order."""
    if not status_update.status:
        raise HTTPException(status_code=400, detail="Status field is required")
    
    order = order_service.update_order_status(
        db, 
        order_id, 
        status_update.status, 
        verification_code=status_update.verification_code
    )
    return serialize_order(order)

@router.put("/{order_id}/reschedule", response_model=OrderResponse)
def reschedule_slot(
    order_id: UUID,
    slot_update: OrderUpdate,
    db: Session = Depends(get_db)
):
    """Reschedule the pre-booking pickup slot."""
    if not slot_update.pickup_time_slot:
        raise HTTPException(status_code=400, detail="pickup_time_slot field is required")
        
    order = order_service.modify_order_pickup_slot(db, order_id, slot_update.pickup_time_slot)
    return serialize_order(order)

@router.delete("/{order_id}", response_model=OrderResponse)
def cancel_order(order_id: UUID, db: Session = Depends(get_db)):
    """Cancel order pre-booking."""
    order = order_service.update_order_status(db, order_id, "Cancelled")
    return serialize_order(order)
