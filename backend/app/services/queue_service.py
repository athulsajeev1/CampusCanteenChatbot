import heapq
from datetime import datetime, date, time
from sqlalchemy.orm import Session
from app.database.models import Order

class QueueService:
    def calculate_priority_score(self, pickup_date: date, slot_string: str) -> int:
        """
        Calculate priority score.
        Lower values mean higher priority (earlier pickup).
        For example: date=2026-07-16, slot="12:15-12:30".
        Start time is "12:15". We combine date and start time, then get the timestamp.
        """
        try:
            start_time_str = slot_string.split("-")[0].strip()
            # Handle formats like "12:15" or "12" or "9:00"
            if ":" in start_time_str:
                hour, minute = map(int, start_time_str.split(":"))
            else:
                hour = int(start_time_str)
                minute = 0
            
            pickup_time = time(hour=hour, minute=minute)
            combined_dt = datetime.combine(pickup_date, pickup_time)
            return int(combined_dt.timestamp())
        except Exception:
            # Fallback to far future timestamp if parsing fails
            return int(datetime.combine(pickup_date, time(23, 59)).timestamp())

    def rebuild_stall_queue(self, db: Session, stall_id: str) -> None:
        """
        Fetch all active orders for a stall (Pending, Accepted, Preparing),
        use a heap to sort them, and assign sequential queue_priority values in the database.
        """
        # Fetch active orders
        active_orders = db.query(Order).filter(
            Order.stall_id == stall_id,
            Order.status.in_(["Pending", "Accepted", "Preparing"])
        ).all()

        if not active_orders:
            return

        # Prepare list for heap. Elements: (priority_score, created_at_timestamp, order_id, order_object)
        heap = []
        for o in active_orders:
            score = self.calculate_priority_score(o.pickup_date, o.pickup_time_slot)
            # Use order creation time as tie-breaker (first booked, first served)
            created_ts = o.created_at.timestamp() if o.created_at else datetime.now().timestamp()
            heapq.heappush(heap, (score, created_ts, str(o.id), o))

        # Pop from heap and update queue_priority starting from 1
        priority = 1
        while heap:
            _, _, _, order_obj = heapq.heappop(heap)
            order_obj.queue_priority = priority
            priority += 1

        db.commit()

queue_service = QueueService()
