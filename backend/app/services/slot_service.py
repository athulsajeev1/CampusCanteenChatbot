from datetime import date, time, datetime, timedelta
from sqlalchemy.orm import Session
from sqlalchemy import and_
from typing import List, Tuple
from app.database.models import PickupSlot, Order

class SlotService:
    def get_or_create_slots_for_date(self, db: Session, stall_id: str, target_date: date) -> List[PickupSlot]:
        """
        Fetch slots for a stall on a given date.
        If no slots exist, automatically initialize standard 15-minute slots between 09:00 and 17:00.
        """
        existing = db.query(PickupSlot).filter(
            and_(
                PickupSlot.stall_id == stall_id,
                PickupSlot.date == target_date
            )
        ).order_by(PickupSlot.start_time).all()

        if existing:
            return existing

        # Generate standard slots: 9:00 AM to 5:00 PM, every 15 minutes
        generated_slots = []
        start_hour, end_hour = 9, 21
        current_dt = datetime.combine(target_date, time(start_hour, 0))
        end_dt = datetime.combine(target_date, time(end_hour, 0))

        while current_dt < end_dt:
            slot_start = current_dt.time()
            slot_end = (current_dt + timedelta(minutes=15)).time()
            
            new_slot = PickupSlot(
                stall_id=stall_id,
                date=target_date,
                start_time=slot_start,
                end_time=slot_end,
                current_orders=0,
                max_orders=15,  # default max orders per slot
                status="Open"
            )
            db.add(new_slot)
            generated_slots.append(new_slot)
            current_dt += timedelta(minutes=15)

        db.commit()
        return generated_slots

    def get_slot_string(self, slot: PickupSlot) -> str:
        """Helper to convert PickupSlot to standard string 'HH:MM-HH:MM'."""
        return f"{slot.start_time.strftime('%H:%M')}-{slot.end_time.strftime('%H:%M')}"

    def parse_time_slot_string(self, time_str: str) -> Tuple[time, time] | None:
        """Parse '12:15-12:30' into (12:15:00, 12:30:00)."""
        try:
            start_str, end_str = time_str.split("-")
            sh, sm = map(int, start_str.strip().split(":"))
            eh, em = map(int, end_str.strip().split(":"))
            return time(sh, sm), time(eh, em)
        except Exception:
            return None

    def reserve_slot_capacity(self, db: Session, stall_id: str, target_date: date, slot_string: str) -> bool:
        """
        Increment the booking count for a specific slot.
        Returns True if reservation was successful, False if slot is full or invalid.
        """
        parsed = self.parse_time_slot_string(slot_string)
        if not parsed:
            return False
        
        start_time, end_time = parsed
        
        # Ensure slots for the day are generated
        self.get_or_create_slots_for_date(db, stall_id, target_date)

        slot = db.query(PickupSlot).filter(
            and_(
                PickupSlot.stall_id == stall_id,
                PickupSlot.date == target_date,
                PickupSlot.start_time == start_time
            )
        ).first()

        if not slot:
            return False

        if slot.status == "Full" or slot.current_orders >= slot.max_orders:
            slot.status = "Full"
            db.commit()
            return False

        slot.current_orders += 1
        if slot.current_orders >= slot.max_orders:
            slot.status = "Full"
        
        db.commit()
        return True

    def release_slot_capacity(self, db: Session, stall_id: str, target_date: date, slot_string: str) -> None:
        """Decrement booking count when an order is cancelled or rescheduled."""
        parsed = self.parse_time_slot_string(slot_string)
        if not parsed:
            return
        
        start_time, _ = parsed
        slot = db.query(PickupSlot).filter(
            and_(
                PickupSlot.stall_id == stall_id,
                PickupSlot.date == target_date,
                PickupSlot.start_time == start_time
            )
        ).first()

        if slot and slot.current_orders > 0:
            slot.current_orders -= 1
            if slot.current_orders < slot.max_orders:
                slot.status = "Open"
            db.commit()

    def get_alternative_slots(self, db: Session, stall_id: str, target_date: date, requested_slot: str) -> List[str]:
        """
        If the requested slot is full, find 3 adjacent slots (within the day)
        that have the lowest order counts (less crowded slots) and return their slot strings.
        """
        # Ensure slots are initialized
        all_slots = self.get_or_create_slots_for_date(db, stall_id, target_date)
        
        available = [s for s in all_slots if s.current_orders < s.max_orders]
        if not available:
            # If all slots today are full, try tomorrow
            tomorrow = target_date + timedelta(days=1)
            all_slots = self.get_or_create_slots_for_date(db, stall_id, tomorrow)
            available = [s for s in all_slots if s.current_orders < s.max_orders]

        # Sort available slots by the difference in time from the requested slot
        parsed_req = self.parse_time_slot_string(requested_slot)
        if not parsed_req:
            # Just return the 3 least busy slots
            available.sort(key=lambda s: s.current_orders)
            return [self.get_slot_string(s) for s in available[:3]]
        
        req_start, _ = parsed_req
        req_minutes = req_start.hour * 60 + req_start.minute

        def distance_from_requested(slot: PickupSlot) -> Tuple[int, int]:
            s_minutes = slot.start_time.hour * 60 + slot.start_time.minute
            time_diff = abs(s_minutes - req_minutes)
            # Prioritize closer time first, then lower density
            return (time_diff, slot.current_orders)

        available.sort(key=distance_from_requested)
        return [self.get_slot_string(s) for s in available[:3]]

slot_service = SlotService()
