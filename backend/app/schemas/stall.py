from pydantic import BaseModel
from uuid import UUID
from datetime import datetime

class FoodStallBase(BaseModel):
    name: str
    description: str | None = None
    logo_url: str | None = None
    is_open: bool = True

class FoodStallCreate(FoodStallBase):
    pass

class FoodStallUpdate(BaseModel):
    name: str | None = None
    description: str | None = None
    logo_url: str | None = None
    is_open: bool | None = None

class FoodStallResponse(FoodStallBase):
    id: UUID
    created_at: datetime

    class Config:
        from_attributes = True
