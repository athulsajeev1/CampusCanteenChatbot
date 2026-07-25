from sqlalchemy.orm import Session
from fastapi import HTTPException, status
from uuid import UUID
from datetime import date
from typing import List, Dict, Any
from app.database.models import Order, OrderItem, MenuItem, Student, FoodStall, Notification, AnalyticsLog
from app.schemas.order import OrderCreate, OrderUpdate
from app.services.slot_service import slot_service
from app.services.queue_service import queue_service
from app.services.notification_service import notification_service

class OrderService:
    def calculate_order_prep_time(self, db: Session, items_in: List[Dict[str, Any]]) -> int:
        """
        Calculate prep time for a single order.
        Formula: max prep time among items + 1.5 minutes for each additional unit of quantity.
        """
        if not items_in:
            return 0
        
        max_prep = 0
        extra_items_count = 0
        for item in items_in:
            menu_item = db.query(MenuItem).filter(MenuItem.id == item["menu_item_id"]).first()
            if menu_item:
                if menu_item.preparation_time > max_prep:
                    max_prep = menu_item.preparation_time
                extra_items_count += (item["quantity"] - 1)
        
        return int(max_prep + (extra_items_count * 1.5))

    def calculate_estimated_waiting_time(self, db: Session, stall_id: str, current_prep_time: int) -> int:
        """
        Estimate waiting time in minutes.
        Formula: sum prep times of all existing orders in the queue (Pending, Accepted, Preparing)
        plus the current order's prep time.
        """
        active_orders = db.query(Order).filter(
            Order.stall_id == stall_id,
            Order.status.in_(["Pending", "Accepted", "Preparing"])
        ).all()

        preceding_wait = 0
        for o in active_orders:
            # We fetch the items for this order to calculate its prep time
            order_items = db.query(OrderItem).filter(OrderItem.order_id == o.id).all()
            items_list = [{"menu_item_id": item.menu_item_id, "quantity": item.quantity} for item in order_items]
            preceding_wait += self.calculate_order_prep_time(db, items_list)

        # Average prep velocity adjustment: divide by 2 if the stall has multiple chefs/lanes,
        # but let's keep it straight as a conservative estimate.
        return preceding_wait + current_prep_time

    def create_order(self, db: Session, order_in: OrderCreate) -> Order:
        """Create a new pre-booking food order."""
        # 1. Resolve student by registration number
        student = db.query(Student).filter(Student.registration_number == order_in.registration_number).first()
        if not student:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=f"Student with registration number {order_in.registration_number} not found."
            )

        if student.status != "Active":
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Student account is suspended."
            )

        # 2. Check if stall exists and is open
        stall = db.query(FoodStall).filter(FoodStall.id == order_in.stall_id).first()
        if not stall:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Food stall not found."
            )
        if not stall.is_open:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Food stall is currently closed."
            )

        # 3. Check and reserve slot capacity
        slot_reserved = slot_service.reserve_slot_capacity(
            db, str(stall.id), order_in.pickup_date, order_in.pickup_time_slot
        )
        if not slot_reserved:
            # Get alternative slots
            alternatives = slot_service.get_alternative_slots(
                db, str(stall.id), order_in.pickup_date, order_in.pickup_time_slot
            )
            # Raise exception with slot recommendation info
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail={
                    "message": f"Requested slot '{order_in.pickup_time_slot}' is full or unavailable.",
                    "alternatives": alternatives
                }
            )

        # 4. Process order items & calculate total price
        total_price = 0
        items_db_ready = []
        
        for item in order_in.items:
            menu_item = db.query(MenuItem).filter(
                MenuItem.id == item.menu_item_id,
                MenuItem.stall_id == stall.id
            ).first()
            if not menu_item:
                # Release reserved slot capacity before raising error
                slot_service.release_slot_capacity(db, str(stall.id), order_in.pickup_date, order_in.pickup_time_slot)
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail=f"Menu item {item.menu_item_id} not found at this stall."
                )
            if not menu_item.is_available:
                slot_service.release_slot_capacity(db, str(stall.id), order_in.pickup_date, order_in.pickup_time_slot)
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail=f"Menu item '{menu_item.name}' is out of stock."
                )
            
            total_price += (menu_item.price * item.quantity)
            items_db_ready.append({
                "menu_item_id": menu_item.id,
                "quantity": item.quantity,
                "price_at_order": menu_item.price
            })

        # 5. Calculate waiting time
        current_prep = self.calculate_order_prep_time(
            db, [{"menu_item_id": i["menu_item_id"], "quantity": i["quantity"]} for i in items_db_ready]
        )
        ewt = self.calculate_estimated_waiting_time(db, str(stall.id), current_prep)

        # 6. Calculate priority score
        p_score = queue_service.calculate_priority_score(order_in.pickup_date, order_in.pickup_time_slot)

        # 7. Create Order record
        import random
        v_code = f"{random.randint(100000, 999999)}"
        new_order = Order(
            student_id=student.id,
            stall_id=stall.id,
            status="Pending",
            pickup_date=order_in.pickup_date,
            pickup_time_slot=order_in.pickup_time_slot,
            estimated_waiting_time=ewt,
            queue_priority=p_score,
            total_price=total_price,
            verification_code=v_code
        )
        db.add(new_order)
        db.flush()  # get order ID

        # 8. Create OrderItem records
        for item_data in items_db_ready:
            order_item = OrderItem(
                order_id=new_order.id,
                menu_item_id=item_data["menu_item_id"],
                quantity=item_data["quantity"],
                price_at_order=item_data["price_at_order"]
            )
            db.add(order_item)

        db.commit()

        # 9. Rebuild priority queue for this stall
        queue_service.rebuild_stall_queue(db, str(stall.id))
        
        # Reload order with relationships
        db.refresh(new_order)

        # 10. Log notification
        notification_service.create_notification(
            db,
            student_id=student.id,
            message=f"Your order at {stall.name} for {order_in.pickup_time_slot} has been pre-booked successfully! Total: ₹{total_price:.2f}. Verification Code: {v_code}",
            noti_type="ORDER_STATUS"
        )

        # 11. Log analytics
        anal_log = AnalyticsLog(
            event_type="ORDER_PLACE",
            data={
                "order_id": str(new_order.id),
                "stall_id": str(stall.id),
                "student_id": str(student.id),
                "total_price": float(total_price),
                "pickup_time_slot": order_in.pickup_time_slot,
                "pickup_date": str(order_in.pickup_date)
            }
        )
        db.add(anal_log)
        db.commit()

        return new_order

    def update_order_status(self, db: Session, order_id: UUID, status_in: str, verification_code: str | None = None) -> Order:
        """Update an existing order status."""
        order = db.query(Order).filter(Order.id == order_id).first()
        if not order:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Order not found."
            )

        if status_in == "Collected":
            if order.verification_code and order.verification_code != verification_code:
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail="Invalid verification code. Order collection denied."
                )

        old_status = order.status
        if old_status == status_in:
            return order

        order.status = status_in
        db.commit()

        # Re-build queue if status transitions out of active states
        if status_in in ["Collected", "Cancelled"] or old_status in ["Pending", "Accepted", "Preparing"]:
            queue_service.rebuild_stall_queue(db, str(order.stall_id))

        # Handle Capacity release on Cancel
        if status_in == "Cancelled":
            slot_service.release_slot_capacity(
                db, str(order.stall_id), order.pickup_date, order.pickup_time_slot
            )

        # Log notifications
        message = ""
        if status_in == "Accepted":
            message = f"Your order at {order.stall.name} has been accepted and is added to the prep queue!"
        elif status_in == "Preparing":
            message = f"Your order at {order.stall.name} is currently being prepared in the kitchen."
        elif status_in == "Ready":
            message = f"Your order at {order.stall.name} is ready for pickup! Please head to the counter."
        elif status_in == "Collected":
            message = f"Thank you for collecting your food pre-booking! Enjoy your meal."
        elif status_in == "Cancelled":
            message = f"Your pre-booking order at {order.stall.name} was cancelled."

        if message:
            notification_service.create_notification(db, student_id=order.student_id, message=message, noti_type="ORDER_STATUS")

        # Log analytics
        anal_log = AnalyticsLog(
            event_type=f"ORDER_{status_in.upper()}",
            data={
                "order_id": str(order.id),
                "stall_id": str(order.stall_id),
                "student_id": str(order.student_id),
                "total_price": float(order.total_price)
            }
        )
        db.add(anal_log)
        db.commit()

        db.refresh(order)
        return order

    def modify_order_pickup_slot(self, db: Session, order_id: UUID, new_slot: str) -> Order:
        """Modify pickup time slot of a pending order."""
        order = db.query(Order).filter(Order.id == order_id).first()
        if not order:
            raise HTTPException(status_code=404, detail="Order not found")
        if order.status not in ["Pending", "Accepted"]:
            raise HTTPException(status_code=400, detail="Cannot modify order slot at this stage")

        # Release old slot
        slot_service.release_slot_capacity(db, str(order.stall_id), order.pickup_date, order.pickup_time_slot)
        
        # Reserve new slot
        success = slot_service.reserve_slot_capacity(db, str(order.stall_id), order.pickup_date, new_slot)
        if not success:
            # Re-reserve old slot
            slot_service.reserve_slot_capacity(db, str(order.stall_id), order.pickup_date, order.pickup_time_slot)
            alternatives = slot_service.get_alternative_slots(db, str(order.stall_id), order.pickup_date, new_slot)
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail={
                    "message": f"Requested slot '{new_slot}' is full.",
                    "alternatives": alternatives
                }
            )

        order.pickup_time_slot = new_slot
        # Update priority score and waiting time
        order.queue_priority = queue_service.calculate_priority_score(order.pickup_date, new_slot)
        db.commit()

        # Rebuild queue
        queue_service.rebuild_stall_queue(db, str(order.stall_id))
        
        # Notify
        notification_service.create_notification(
            db, order.student_id, f"Your pickup slot for order at {order.stall.name} was changed to {new_slot}.", "ORDER_STATUS"
        )
        
        db.refresh(order)
        return order

order_service = OrderService()
