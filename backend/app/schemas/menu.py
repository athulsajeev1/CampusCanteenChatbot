from pydantic import BaseModel, Field
from decimal import Decimal
from uuid import UUID
from datetime import datetime

class MenuItemBase(BaseModel):
    name: str
    description: str | None = None
    price: Decimal
    image_url: str | None = None
    is_available: bool = True
    is_veg: bool = False
    category: str
    preparation_time: int = Field(default=10, description="Prep time in minutes")

class MenuItemCreate(MenuItemBase):
    stall_id: UUID

class MenuItemUpdate(BaseModel):
    name: str | None = None
    description: str | None = None
    price: Decimal | None = None
    image_url: str | None = None
    is_available: bool | None = None
    is_veg: bool | None = None
    category: str | None = None
    preparation_time: int | None = None

class MenuItemResponse(MenuItemBase):
    id: UUID
    stall_id: UUID
    created_at: datetime

    class Config:
        from_attributes = True
