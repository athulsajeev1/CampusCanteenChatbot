from sqlalchemy.orm import Session
from fastapi import HTTPException, status
from app.core.security import verify_password, get_password_hash, create_access_token
from app.database.models import Admin, Student
from app.schemas.auth import LoginRequest, AdminCreate, Token
from app.schemas.student import StudentCreate

class AuthService:
    def register_admin(self, db: Session, admin_in: AdminCreate) -> Admin:
        """Register a new admin user."""
        db_admin = db.query(Admin).filter(Admin.email == admin_in.email).first()
        if db_admin:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Admin with this email already exists."
            )
        
        new_admin = Admin(
            name=admin_in.name,
            email=admin_in.email,
            password_hash=get_password_hash(admin_in.password),
            role=admin_in.role
        )
        db.add(new_admin)
        db.commit()
        db.refresh(new_admin)
        return new_admin

    def register_student(self, db: Session, student_in: StudentCreate) -> Student:
        """Register a new student user."""
        # Check unique constraints
        db_student = db.query(Student).filter(
            (Student.registration_number == student_in.registration_number) |
            (Student.phone_number == student_in.phone_number) |
            (Student.email == student_in.email)
        ).first()
        if db_student:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Student with these credentials already exists."
            )
        
        new_student = Student(
            registration_number=student_in.registration_number,
            name=student_in.name,
            phone_number=student_in.phone_number,
            email=student_in.email,
            password_hash=get_password_hash(student_in.password),
            status="Active"
        )
        db.add(new_student)
        db.commit()
        db.refresh(new_student)
        return new_student

    def authenticate_admin(self, db: Session, login_data: LoginRequest) -> Token:
        """Authenticate an administrator and issue a token."""
        admin = db.query(Admin).filter(Admin.email == login_data.email).first()
        if not admin or not verify_password(login_data.password, admin.password_hash):
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Incorrect email or password."
            )
        
        token = create_access_token(subject=str(admin.id))
        return Token(
            access_token=token,
            token_type="bearer",
            role=admin.role,
            name=admin.name
        )

    def authenticate_student(self, db: Session, login_data: LoginRequest) -> Token:
        """Authenticate a student and issue a token."""
        student = db.query(Student).filter(Student.email == login_data.email).first()
        if not student or not verify_password(login_data.password, student.password_hash):
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Incorrect email or password."
            )
        
        if student.status != "Active":
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Your account has been suspended."
            )

        token = create_access_token(subject=str(student.id))
        return Token(
            access_token=token,
            token_type="bearer",
            role="Student",
            name=student.name
        )

auth_service = AuthService()
