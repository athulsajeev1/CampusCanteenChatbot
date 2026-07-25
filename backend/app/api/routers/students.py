from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from uuid import UUID
from typing import List
from app.database.connection import get_db
from app.api.dependencies import get_current_admin
from app.database.models import Student, Admin
from app.schemas.student import StudentResponse, StudentUpdate, StudentCreate
from app.core.security import get_password_hash
from app.repositories.student_repo import student_repo

router = APIRouter(prefix="/students", tags=["Students"])

@router.post("/", response_model=StudentResponse, status_code=status.HTTP_201_CREATED)
def create_student(
    student_in: StudentCreate,
    db: Session = Depends(get_db),
    current_admin: Admin = Depends(get_current_admin)
):
    """Create a new student record (Admin only)."""
    # Check if student already exists by registration number, phone number or email
    existing_reg = db.query(Student).filter(Student.registration_number == student_in.registration_number).first()
    if existing_reg:
        raise HTTPException(status_code=400, detail="Registration number already registered")
        
    existing_phone = db.query(Student).filter(Student.phone_number == student_in.phone_number).first()
    if existing_phone:
        raise HTTPException(status_code=400, detail="Phone number already registered")
        
    existing_email = db.query(Student).filter(Student.email == student_in.email).first()
    if existing_email:
        raise HTTPException(status_code=400, detail="Email already registered")
        
    db_student = Student(
        registration_number=student_in.registration_number,
        name=student_in.name,
        phone_number=student_in.phone_number,
        email=student_in.email,
        password_hash=get_password_hash(student_in.password),
        status="Active"
    )
    db.add(db_student)
    db.commit()
    db.refresh(db_student)
    return db_student

@router.get("/", response_model=List[StudentResponse])
def read_students(
    skip: int = 0,
    limit: int = 100,
    db: Session = Depends(get_db)
):
    """Retrieve list of student records."""
    return student_repo.get_multi(db, skip=skip, limit=limit)

@router.get("/{student_id}", response_model=StudentResponse)
def read_student(
    student_id: UUID,
    db: Session = Depends(get_db)
):
    """Retrieve a single student record."""
    student = student_repo.get(db, student_id)
    if not student:
        raise HTTPException(status_code=404, detail="Student not found")
    return student

@router.put("/{student_id}", response_model=StudentResponse)
def update_student(
    student_id: UUID,
    student_update: StudentUpdate,
    db: Session = Depends(get_db),
    current_admin: Admin = Depends(get_current_admin)
):
    """Update student status or detail fields (Admin only)."""
    student = student_repo.get(db, student_id)
    if not student:
        raise HTTPException(status_code=404, detail="Student not found")
    
    # Update fields manually
    update_data = student_update.model_dump(exclude_unset=True)
    for field, value in update_data.items():
        setattr(student, field, value)
        
    db.commit()
    db.refresh(student)
    return student
