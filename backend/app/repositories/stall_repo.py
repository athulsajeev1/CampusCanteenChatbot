from sqlalchemy.orm import Session
from sqlalchemy import and_, or_
from typing import List
from app.repositories.base import BaseRepository
from app.database.models import FoodStall, MenuItem

class StallRepository(BaseRepository[FoodStall]):
    def __init__(self):
        super().__init__(FoodStall)

    def get_open_stalls(self, db: Session) -> List[FoodStall]:
        """Fetch all food stalls that are currently open."""
        return db.query(self.model).filter(self.model.is_open == True).all()

    def get_stall_by_name(self, db: Session, name: str) -> FoodStall | None:
        """Fetch stall by unique name."""
        return db.query(self.model).filter(self.model.name == name).first()


class MenuItemRepository(BaseRepository[MenuItem]):
    def __init__(self):
        super().__init__(MenuItem)

    def get_by_stall(self, db: Session, stall_id: str, available_only: bool = False) -> List[MenuItem]:
        """Fetch all menu items belonging to a food stall."""
        query = db.query(self.model).filter(self.model.stall_id == stall_id)
        if available_only:
            query = query.filter(self.model.is_available == True)
        return query.all()

    def search_menu(self, db: Session, query: str, stall_id: str | None = None) -> List[MenuItem]:
        """Search items across menus by matching name or description."""
        search_filter = or_(
            self.model.name.ilike(f"%{query}%"),
            self.model.description.ilike(f"%{query}%")
        )
        q = db.query(self.model).filter(search_filter)
        if stall_id:
            q = q.filter(self.model.stall_id == stall_id)
        return q.filter(self.model.is_available == True).all()

stall_repo = StallRepository()
menu_item_repo = MenuItemRepository()
