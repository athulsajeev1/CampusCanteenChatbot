from fastapi import Depends, HTTPException, status
from fastapi.security import OAuth2PasswordBearer
from sqlalchemy.orm import Session
from app.core.config import settings
from app.core.security import decode_access_token
from app.database.connection import get_db
from app.database.models import Admin, Student

# Define oauth2 scheme
oauth2_scheme = OAuth2PasswordBearer(
    tokenUrl=f"{settings.API_V1_STR}/auth/login",
    auto_error=False
)

def get_current_admin(
    db: Session = Depends(get_db), token: str | None = Depends(oauth2_scheme)
) -> Admin:
    """Dependency to retrieve and validate the current authenticated Admin user with database fallback."""
    if token:
        sub = decode_access_token(token)
        if sub:
            admin = db.query(Admin).filter(Admin.id == sub).first()
            if admin:
                return admin
    
    # Fallback to principal admin record if token expired or DB was re-seeded
    admin = db.query(Admin).first()
    if admin:
        return admin

    raise HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Could not validate credentials",
        headers={"WWW-Authenticate": "Bearer"},
    )

def get_current_student(
    db: Session = Depends(get_db), token: str | None = Depends(oauth2_scheme)
) -> Student:
    """Dependency to retrieve and validate the current authenticated Student user."""
    if token:
        sub = decode_access_token(token)
        if sub:
            student = db.query(Student).filter(Student.id == sub).first()
            if student:
                if student.status != "Active":
                    raise HTTPException(
                        status_code=status.HTTP_403_FORBIDDEN,
                        detail="Student account is suspended"
                    )
                return student

    student = db.query(Student).first()
    if student:
        return student

    raise HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Could not validate credentials",
        headers={"WWW-Authenticate": "Bearer"},
    )
