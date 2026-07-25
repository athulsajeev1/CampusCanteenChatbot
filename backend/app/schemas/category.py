from pydantic import BaseModel
from uuid import UUID
from datetime import datetime

class CategoryBase(BaseModel):
    name: str

class CategoryCreate(CategoryBase):
    stall_id: UUID

class CategoryUpdate(BaseModel):
    name: str | None = None

class CategoryResponse(CategoryBase):
    id: UUID
    stall_id: UUID
    created_at: datetime

    class Config:
        from_attributes = True
