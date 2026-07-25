from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from datetime import date
from typing import List, Dict, Any
from app.database.connection import get_db
from app.services.recommendation_service import recommendation_service

router = APIRouter(prefix="/recommendations", tags=["Recommendations"])

@router.get("/popular")
def read_popular_recommendations(db: Session = Depends(get_db)):
    """Retrieve top pre-booked foods."""
    return recommendation_service.get_popular_foods(db)

@router.get("/veg")
def read_veg_recommendations(db: Session = Depends(get_db)):
    """Retrieve available vegetarian menu items."""
    return recommendation_service.get_vegetarian_options(db)

@router.get("/slots")
def read_slot_density(target_date: date | None = None, db: Session = Depends(get_db)):
    """Retrieve open slots ordered by lowest order density (less crowded slots)."""
    t_date = target_date or date.today()
    return recommendation_service.get_less_crowded_slots(db, t_date)

@router.get("/combos")
def read_combo_recommendations(db: Session = Depends(get_db)):
    """Retrieve frequently ordered items combos."""
    return recommendation_service.get_frequently_ordered_combos(db)
