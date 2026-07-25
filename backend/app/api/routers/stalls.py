from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from uuid import UUID
from typing import List
from datetime import date, datetime
from app.database.connection import get_db
from app.api.dependencies import get_current_admin
from app.database.models import FoodStall, Admin, PickupSlot
from app.schemas.stall import FoodStallResponse, FoodStallCreate, FoodStallUpdate
from app.schemas.order import SlotResponse, SlotUpdate
from app.services.slot_service import slot_service
from app.repositories.stall_repo import stall_repo

router = APIRouter(prefix="/stalls", tags=["Food Stalls"])

@router.get("/", response_model=List[FoodStallResponse])
def read_stalls(skip: int = 0, limit: int = 100, db: Session = Depends(get_db)):
    """Retrieve food stalls."""
    return db.query(FoodStall).offset(skip).limit(limit).all()

@router.post("/", response_model=FoodStallResponse, status_code=status.HTTP_201_CREATED)
def create_stall(
    stall_in: FoodStallCreate,
    db: Session = Depends(get_db),
    current_admin: Admin = Depends(get_current_admin)
):
    """Create a new food stall (Admin only)."""
    db_stall = stall_repo.get_stall_by_name(db, stall_in.name)
    if db_stall:
        raise HTTPException(status_code=400, detail="Food stall with this name already exists")
    
    new_stall = FoodStall(
        name=stall_in.name,
        description=stall_in.description,
        logo_url=stall_in.logo_url,
        is_open=stall_in.is_open
    )
    db.add(new_stall)
    db.commit()
    db.refresh(new_stall)
    return new_stall

@router.get("/{stall_id}", response_model=FoodStallResponse)
def read_stall(stall_id: UUID, db: Session = Depends(get_db)):
    """Retrieve a specific food stall."""
    stall = db.query(FoodStall).filter(FoodStall.id == stall_id).first()
    if not stall:
        raise HTTPException(status_code=404, detail="Food stall not found")
    return stall

@router.put("/{stall_id}", response_model=FoodStallResponse)
def update_stall(
    stall_id: UUID,
    stall_update: FoodStallUpdate,
    db: Session = Depends(get_db),
    current_admin: Admin = Depends(get_current_admin)
):
    """Update food stall details or opening status (Admin only)."""
    stall = db.query(FoodStall).filter(FoodStall.id == stall_id).first()
    if not stall:
        raise HTTPException(status_code=404, detail="Food stall not found")
        
    update_data = stall_update.model_dump(exclude_unset=True)
    for field, value in update_data.items():
        setattr(stall, field, value)
        
    db.commit()
    db.refresh(stall)
    return stall

@router.delete("/{stall_id}", response_model=FoodStallResponse)
def delete_stall(
    stall_id: UUID,
    db: Session = Depends(get_db),
    current_admin: Admin = Depends(get_current_admin)
):
    """Delete a food stall (Admin only)."""
    stall = db.query(FoodStall).filter(FoodStall.id == stall_id).first()
    if not stall:
        raise HTTPException(status_code=404, detail="Food stall not found")
    db.delete(stall)
    db.commit()
    return stall

@router.get("/{stall_id}/slots", response_model=List[SlotResponse])
def read_stall_slots(
    stall_id: UUID,
    date_query: date | None = None,
    db: Session = Depends(get_db)
):
    """Retrieve pickup slots for a specific stall and date (defaults to today)."""
    target_date = date_query or datetime.now().date()
    return slot_service.get_or_create_slots_for_date(db, str(stall_id), target_date)

@router.put("/{stall_id}/slots/{slot_id}", response_model=SlotResponse)
def update_stall_slot(
    stall_id: UUID,
    slot_id: UUID,
    slot_update: SlotUpdate,
    db: Session = Depends(get_db),
    current_admin: Admin = Depends(get_current_admin)
):
    """Update pickup slot capacity or manual status (Admin only)."""
    slot = db.query(PickupSlot).filter(
        PickupSlot.id == slot_id,
        PickupSlot.stall_id == stall_id
    ).first()
    if not slot:
        raise HTTPException(status_code=404, detail="Pickup slot not found")
    
    if slot_update.max_orders is not None:
        slot.max_orders = slot_update.max_orders
    if slot_update.status is not None:
        slot.status = slot_update.status
        
    db.commit()
    db.refresh(slot)
    return slot
