from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from uuid import UUID
from typing import List, Dict, Any
from app.database.connection import get_db
from app.api.dependencies import get_current_admin
from app.database.models import MenuItem, FoodStall, Category, Admin
from app.schemas.menu import MenuItemResponse, MenuItemCreate, MenuItemUpdate
from app.repositories.stall_repo import menu_item_repo

router = APIRouter(prefix="/menu", tags=["Menu Items"])

@router.get("/", response_model=List[MenuItemResponse])
def read_menu_items(
    stall_id: UUID | None = None,
    available_only: bool = False,
    db: Session = Depends(get_db)
):
    """Retrieve menu items, with optional stall_id and availability filters."""
    if stall_id:
        return menu_item_repo.get_by_stall(db, str(stall_id), available_only=available_only)
    
    query = db.query(MenuItem)
    if available_only:
        query = query.filter(MenuItem.is_available == True)
    return query.all()

@router.post("/bulk-import")
def bulk_import_menu(
    payload: List[Dict[str, Any]],
    db: Session = Depends(get_db),
    current_admin: Admin = Depends(get_current_admin)
):
    """
    Bulk import menu items into the database.
    Item format: { stall_name: str, category_name: str, name: str, price: float, is_veg: bool, ... }
    Or { stall_id: UUID, category: str, name: str, price: float, ... }
    """
    imported_count = 0
    stalls_cache = {s.name: s for s in db.query(FoodStall).all()}
    categories_cache = {(c.stall_id, c.name.lower()): c for c in db.query(Category).all()}

    for item in payload:
        stall = None
        if item.get("stall_id"):
            stall = db.query(FoodStall).filter(FoodStall.id == item["stall_id"]).first()
        elif item.get("stall_name"):
            stall = stalls_cache.get(item["stall_name"])
            if not stall:
                stall = FoodStall(name=item["stall_name"], is_open=True)
                db.add(stall)
                db.flush()
                stalls_cache[stall.name] = stall

        if not stall:
            continue

        category_name = item.get("category") or item.get("category_name") or "General"
        cat_key = (stall.id, category_name.lower())
        cat_obj = categories_cache.get(cat_key)
        if not cat_obj:
            cat_obj = Category(stall_id=stall.id, name=category_name)
            db.add(cat_obj)
            db.flush()
            categories_cache[cat_key] = cat_obj

        # Check if menu item already exists for this stall
        existing = db.query(MenuItem).filter(
            MenuItem.stall_id == stall.id,
            MenuItem.name.ilike(item["name"])
        ).first()

        price_val = float(item.get("price", 0))

        if existing:
            existing.price = price_val
            existing.category = category_name
            existing.category_id = cat_obj.id
            if "description" in item:
                existing.description = item["description"]
            if "is_veg" in item:
                existing.is_veg = bool(item["is_veg"])
            if "is_available" in item:
                existing.is_available = bool(item["is_available"])
            if "preparation_time" in item:
                existing.preparation_time = int(item["preparation_time"])
        else:
            new_item = MenuItem(
                stall_id=stall.id,
                category_id=cat_obj.id,
                name=item["name"],
                description=item.get("description", ""),
                price=price_val,
                image_url=item.get("image_url", ""),
                is_available=item.get("is_available", True),
                is_veg=item.get("is_veg", False),
                category=category_name,
                preparation_time=item.get("preparation_time", 10)
            )
            db.add(new_item)
        imported_count += 1

    db.commit()
    return {"status": "success", "imported_count": imported_count}

@router.get("/bulk-export")
def bulk_export_menu(
    stall_id: UUID | None = None,
    db: Session = Depends(get_db),
    current_admin: Admin = Depends(get_current_admin)
):
    """Bulk export all menu items with stall and category details as JSON."""
    query = db.query(MenuItem)
    if stall_id:
        query = query.filter(MenuItem.stall_id == stall_id)
    items = query.all()

    export_data = []
    for item in items:
        export_data.append({
            "id": str(item.id),
            "stall_id": str(item.stall_id),
            "stall_name": item.stall.name if item.stall else "",
            "category": item.category,
            "name": item.name,
            "description": item.description,
            "price": float(item.price),
            "is_veg": item.is_veg,
            "is_available": item.is_available,
            "preparation_time": item.preparation_time,
            "image_url": item.image_url
        })
    return export_data

@router.post("/", response_model=MenuItemResponse, status_code=status.HTTP_201_CREATED)
def create_menu_item(
    item_in: MenuItemCreate,
    db: Session = Depends(get_db),
    current_admin: Admin = Depends(get_current_admin)
):
    """Create a new food menu item (Admin only)."""
    # Verify stall exists
    stall = db.query(FoodStall).filter(FoodStall.id == item_in.stall_id).first()
    if not stall:
        raise HTTPException(status_code=404, detail="Parent Food Stall not found")

    # Ensure category exists in Category table
    cat = db.query(Category).filter(
        Category.stall_id == item_in.stall_id,
        Category.name.ilike(item_in.category)
    ).first()
    if not cat:
        cat = Category(stall_id=item_in.stall_id, name=item_in.category)
        db.add(cat)
        db.flush()

    new_item = MenuItem(
        stall_id=item_in.stall_id,
        category_id=cat.id,
        name=item_in.name,
        description=item_in.description,
        price=item_in.price,
        image_url=item_in.image_url,
        is_available=item_in.is_available,
        is_veg=item_in.is_veg,
        category=item_in.category,
        preparation_time=item_in.preparation_time
    )
    db.add(new_item)
    db.commit()
    db.refresh(new_item)
    return new_item

@router.get("/{item_id}", response_model=MenuItemResponse)
def read_menu_item(item_id: UUID, db: Session = Depends(get_db)):
    """Retrieve details of a specific menu item."""
    item = menu_item_repo.get(db, item_id)
    if not item:
        raise HTTPException(status_code=404, detail="Menu item not found")
    return item

@router.put("/{item_id}", response_model=MenuItemResponse)
def update_menu_item(
    item_id: UUID,
    item_update: MenuItemUpdate,
    db: Session = Depends(get_db),
    current_admin: Admin = Depends(get_current_admin)
):
    """Modify a menu item detail (Admin only)."""
    item = menu_item_repo.get(db, item_id)
    if not item:
        raise HTTPException(status_code=404, detail="Menu item not found")
        
    update_data = item_update.model_dump(exclude_unset=True)

    if "category" in update_data and update_data["category"]:
        cat = db.query(Category).filter(
            Category.stall_id == item.stall_id,
            Category.name.ilike(update_data["category"])
        ).first()
        if not cat:
            cat = Category(stall_id=item.stall_id, name=update_data["category"])
            db.add(cat)
            db.flush()
        item.category_id = cat.id

    for field, value in update_data.items():
        setattr(item, field, value)
        
    db.commit()
    db.refresh(item)
    return item

@router.delete("/{item_id}", response_model=MenuItemResponse)
def delete_menu_item(
    item_id: UUID,
    db: Session = Depends(get_db),
    current_admin: Admin = Depends(get_current_admin)
):
    """Delete a menu item from the database (Admin only)."""
    item = menu_item_repo.get(db, item_id)
    if not item:
        raise HTTPException(status_code=404, detail="Menu item not found")
    db.delete(item)
    db.commit()
    return item
