from sqlalchemy.orm import Session
from sqlalchemy import and_, desc
from typing import List
from datetime import date
from app.repositories.base import BaseRepository
from app.database.models import Order, OrderItem, MenuItem

class OrderRepository(BaseRepository[Order]):
    def __init__(self):
        super().__init__(Order)

    def get_student_history(self, db: Session, student_id: str, limit: int = 10) -> List[Order]:
        """Fetch past orders for a student, ordered by created date."""
        return (
            db.query(self.model)
            .filter(self.model.student_id == student_id)
            .order_by(desc(self.model.created_at))
            .limit(limit)
            .all()
        )

    def get_stall_orders(
        self, db: Session, stall_id: str, status: str | None = None
    ) -> List[Order]:
        """Fetch all orders for a specific food stall, optionally filtered by status."""
        query = db.query(self.model).filter(self.model.stall_id == stall_id)
        if status:
            query = query.filter(self.model.status == status)
        return query.order_by(self.model.created_at).all()

    def get_pending_and_preparing_orders(self, db: Session, stall_id: str) -> List[Order]:
        """Fetch orders currently in queue (Pending, Accepted, Preparing)."""
        return (
            db.query(self.model)
            .filter(
                and_(
                    self.model.stall_id == stall_id,
                    self.model.status.in_(["Pending", "Accepted", "Preparing"])
                )
            )
            .order_by(self.model.queue_priority)
            .all()
        )

    def get_orders_by_date_and_slot(self, db: Session, stall_id: str, pickup_date: date, slot: str) -> List[Order]:
        """Fetch orders scheduled for a specific date and time slot."""
        return (
            db.query(self.model)
            .filter(
                and_(
                    self.model.stall_id == stall_id,
                    self.model.pickup_date == pickup_date,
                    self.model.pickup_time_slot == slot,
                    self.model.status != "Cancelled"
                )
            )
            .all()
        )

    def get_admin_orders_filtered(
        self, db: Session, stall_id: str | None = None, status: str | None = None, pickup_date: date | None = None
    ) -> List[Order]:
        """Fetch orders with flexible filters for the Admin Dashboard."""
        query = db.query(self.model)
        if stall_id:
            query = query.filter(self.model.stall_id == stall_id)
        if status:
            query = query.filter(self.model.status == status)
        if pickup_date:
            query = query.filter(self.model.pickup_date == pickup_date)
        return query.order_by(desc(self.model.created_at)).all()

order_repo = OrderRepository()
