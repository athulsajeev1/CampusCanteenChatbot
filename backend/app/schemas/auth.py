from pydantic import BaseModel, EmailStr
from uuid import UUID
from datetime import datetime

class Token(BaseModel):
    access_token: str
    token_type: str
    role: str
    name: str

class TokenPayload(BaseModel):
    sub: str | None = None

class LoginRequest(BaseModel):
    email: EmailStr
    password: str

class AdminCreate(BaseModel):
    name: str
    email: EmailStr
    password: str
    role: str = "StallManager"

class AdminResponse(BaseModel):
    id: UUID
    name: str
    email: EmailStr
    role: str
    created_at: datetime

    class Config:
        from_attributes = True
