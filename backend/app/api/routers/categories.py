from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from uuid import UUID
from typing import List
from app.database.connection import get_db
from app.api.dependencies import get_current_admin
from app.database.models import Category, FoodStall, Admin, MenuItem
from app.schemas.category import CategoryResponse, CategoryCreate, CategoryUpdate

router = APIRouter(prefix="/categories", tags=["Categories"])

@router.get("/", response_model=List[CategoryResponse])
def read_categories(stall_id: UUID | None = None, db: Session = Depends(get_db)):
    """Retrieve categories, optionally filtered by stall_id."""
    query = db.query(Category)
    if stall_id:
        query = query.filter(Category.stall_id == stall_id)
    return query.order_by(Category.name).all()

@router.post("/", response_model=CategoryResponse, status_code=status.HTTP_201_CREATED)
def create_category(
    cat_in: CategoryCreate,
    db: Session = Depends(get_db),
    current_admin: Admin = Depends(get_current_admin)
):
    """Create a new category for a food stall (Admin only)."""
    stall = db.query(FoodStall).filter(FoodStall.id == cat_in.stall_id).first()
    if not stall:
        raise HTTPException(status_code=404, detail="Food stall not found")

    existing = db.query(Category).filter(
        Category.stall_id == cat_in.stall_id,
        Category.name.ilike(cat_in.name)
    ).first()
    if existing:
        raise HTTPException(status_code=400, detail="Category with this name already exists for this stall")

    new_cat = Category(
        stall_id=cat_in.stall_id,
        name=cat_in.name
    )
    db.add(new_cat)
    db.commit()
    db.refresh(new_cat)
    return new_cat

@router.put("/{category_id}", response_model=CategoryResponse)
def update_category(
    category_id: UUID,
    cat_update: CategoryUpdate,
    db: Session = Depends(get_db),
    current_admin: Admin = Depends(get_current_admin)
):
    """Update a category name (Admin only)."""
    cat = db.query(Category).filter(Category.id == category_id).first()
    if not cat:
        raise HTTPException(status_code=404, detail="Category not found")

    if cat_update.name:
        old_name = cat.name
        cat.name = cat_update.name
        # Also sync category string on menu items belonging to this category
        db.query(MenuItem).filter(
            MenuItem.stall_id == cat.stall_id,
            MenuItem.category == old_name
        ).update({"category": cat_update.name}, synchronize_session=False)

    db.commit()
    db.refresh(cat)
    return cat

@router.delete("/{category_id}", response_model=CategoryResponse)
def delete_category(
    category_id: UUID,
    db: Session = Depends(get_db),
    current_admin: Admin = Depends(get_current_admin)
):
    """Delete a category and its associated menu items (Admin only)."""
    cat = db.query(Category).filter(Category.id == category_id).first()
    if not cat:
        raise HTTPException(status_code=404, detail="Category not found")
    
    # Delete menu items in this category for this stall
    db.query(MenuItem).filter(
        MenuItem.stall_id == cat.stall_id,
        MenuItem.category == cat.name
    ).delete(synchronize_session=False)

    db.delete(cat)
    db.commit()
    return cat
