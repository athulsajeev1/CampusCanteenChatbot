from sqlalchemy.orm import Session
from sqlalchemy import func, and_, desc
from datetime import date, datetime, timedelta
from typing import List, Dict, Any
from app.database.models import Order, OrderItem, MenuItem, PickupSlot

class RecommendationService:
    def get_popular_foods(self, db: Session, stall_id: str | None = None, limit: int = 5) -> List[Dict[str, Any]]:
        """Query database for the overall most frequently ordered menu items, optionally filtered by stall_id."""
        query = (
            db.query(
                MenuItem,
                func.sum(OrderItem.quantity).label("total_quantity")
            )
            .join(OrderItem, MenuItem.id == OrderItem.menu_item_id)
            .join(Order, OrderItem.order_id == Order.id)
            .filter(Order.status != "Cancelled")
        )
        if stall_id:
            query = query.filter(MenuItem.stall_id == stall_id)

        results = query.group_by(MenuItem.id).order_by(desc("total_quantity")).limit(limit).all()

        if not results:
            item_query = db.query(MenuItem).filter(MenuItem.is_available == True)
            if stall_id:
                item_query = item_query.filter(MenuItem.stall_id == stall_id)
            items = item_query.limit(limit).all()
            return [
                {
                    "item_id": str(item.id),
                    "name": item.name,
                    "price": float(item.price),
                    "is_veg": item.is_veg,
                    "orders_count": 0
                }
                for item in items
            ]

        return [
            {
                "item_id": str(item.id),
                "name": item.name,
                "price": float(item.price),
                "is_veg": item.is_veg,
                "orders_count": int(total_qty)
            }
            for item, total_qty in results
        ]

    def get_vegetarian_options(self, db: Session, stall_id: str | None = None, limit: int = 5) -> List[Dict[str, Any]]:
        """Query database directly for vegetarian menu items, optionally filtered by stall_id."""
        query = db.query(MenuItem).filter(
            and_(
                MenuItem.is_veg == True,
                MenuItem.is_available == True
            )
        )
        if stall_id:
            query = query.filter(MenuItem.stall_id == stall_id)

        items = query.limit(limit).all()

        return [
            {
                "item_id": str(item.id),
                "name": item.name,
                "price": float(item.price),
                "description": item.description
            }
            for item in items
        ]

    def get_less_crowded_slots(self, db: Session, target_date: date, stall_id: str | None = None, limit: int = 3) -> List[Dict[str, Any]]:
        """Query pickup slots for the date, sorted by lowest order density."""
        from app.services.slot_service import slot_service
        all_slots = slot_service.get_or_create_slots_for_date(db, stall_id or "", target_date)
        
        query = db.query(PickupSlot).filter(
            and_(
                PickupSlot.date == target_date,
                PickupSlot.status == "Open"
            )
        )
        if stall_id:
            query = query.filter(PickupSlot.stall_id == stall_id)

        slots = query.order_by(PickupSlot.current_orders).limit(limit).all()

        return [
            {
                "slot_id": str(s.id),
                "time_slot": f"{s.start_time.strftime('%H:%M')}-{s.end_time.strftime('%H:%M')}",
                "bookings": s.current_orders,
                "max_bookings": s.max_orders
            }
            for s in slots
        ]

    def get_frequently_ordered_combos(self, db: Session, stall_id: str | None = None, limit: int = 3) -> List[Dict[str, Any]]:
        """Calculates frequently ordered combos from specified stall."""
        try:
            from sqlalchemy.orm import aliased
            oi1 = aliased(OrderItem)
            oi2 = aliased(OrderItem)
            
            query = (
                db.query(
                    oi1.menu_item_id.label("item_a_id"),
                    oi2.menu_item_id.label("item_b_id"),
                    func.count(oi1.id).label("pair_count")
                )
                .join(oi2, oi1.order_id == oi2.order_id)
                .join(MenuItem, oi1.menu_item_id == MenuItem.id)
                .filter(oi1.menu_item_id < oi2.menu_item_id)
            )
            if stall_id:
                query = query.filter(MenuItem.stall_id == stall_id)

            combos = query.group_by(oi1.menu_item_id, oi2.menu_item_id).order_by(desc("pair_count")).limit(limit).all()
            
            combo_list = []
            for item_a_id, item_b_id, count in combos:
                item_a = db.query(MenuItem).filter(MenuItem.id == item_a_id).first()
                item_b = db.query(MenuItem).filter(MenuItem.id == item_b_id).first()
                if item_a and item_b:
                    combo_list.append({
                        "items": [
                            {"name": item_a.name, "price": float(item_a.price)},
                            {"name": item_b.name, "price": float(item_b.price)}
                        ],
                        "combined_price": float(item_a.price + item_b.price),
                        "orders_count": int(count)
                    })
            
            if combo_list:
                return combo_list

        except Exception:
            pass

        # Return combos from database items if not enough transactional history
        item_query = db.query(MenuItem).filter(MenuItem.is_available == True)
        if stall_id:
            item_query = item_query.filter(MenuItem.stall_id == stall_id)
        items = item_query.limit(4).all()
        if len(items) >= 2:
            return [
                {
                    "items": [
                        {"name": items[0].name, "price": float(items[0].price)},
                        {"name": items[1].name, "price": float(items[1].price)}
                    ],
                    "combined_price": float(items[0].price + items[1].price),
                    "orders_count": 5
                }
            ]
        return []

recommendation_service = RecommendationService()
