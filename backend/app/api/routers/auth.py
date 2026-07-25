from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.security import OAuth2PasswordRequestForm
from sqlalchemy.orm import Session
from app.database.connection import get_db
from app.schemas.auth import LoginRequest, AdminCreate, Token, AdminResponse
from app.schemas.student import StudentCreate, StudentResponse
from app.services.auth_service import auth_service

router = APIRouter(prefix="/auth", tags=["Authentication"])

@router.post("/register/admin", response_model=AdminResponse, status_code=status.HTTP_201_CREATED)
def register_admin(admin_in: AdminCreate, db: Session = Depends(get_db)):
    """Register a new admin user."""
    return auth_service.register_admin(db, admin_in)

@router.post("/register/student", response_model=StudentResponse, status_code=status.HTTP_201_CREATED)
def register_student(student_in: StudentCreate, db: Session = Depends(get_db)):
    """Register a new student user."""
    return auth_service.register_student(db, student_in)

@router.post("/login", response_model=Token)
def login_admin(
    form_data: OAuth2PasswordRequestForm = Depends(), db: Session = Depends(get_db)
):
    """Admin Login endpoint matching OAuth2 Password Flow."""
    login_data = LoginRequest(email=form_data.username, password=form_data.password)
    return auth_service.authenticate_admin(db, login_data)

@router.post("/login/json", response_model=Token)
def login_admin_json(login_data: LoginRequest, db: Session = Depends(get_db)):
    """Admin Login endpoint via JSON body."""
    return auth_service.authenticate_admin(db, login_data)

@router.post("/student/login", response_model=Token)
def login_student(login_data: LoginRequest, db: Session = Depends(get_db)):
    """Student Login endpoint via JSON body."""
    return auth_service.authenticate_student(db, login_data)
