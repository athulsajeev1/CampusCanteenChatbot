from pydantic import BaseModel, EmailStr
from uuid import UUID
from datetime import datetime

class StudentBase(BaseModel):
    registration_number: str
    name: str
    phone_number: str
    email: EmailStr

class StudentCreate(StudentBase):
    password: str

class StudentUpdate(BaseModel):
    name: str | None = None
    phone_number: str | None = None
    email: EmailStr | None = None
    status: str | None = None

class StudentResponse(StudentBase):
    id: UUID
    status: str
    created_at: datetime

    class Config:
        from_attributes = True
