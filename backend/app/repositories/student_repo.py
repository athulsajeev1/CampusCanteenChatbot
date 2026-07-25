from sqlalchemy.orm import Session
from app.repositories.base import BaseRepository
from app.database.models import Student

class StudentRepository(BaseRepository[Student]):
    def __init__(self):
        super().__init__(Student)

    def get_by_registration_number(self, db: Session, reg_num: str) -> Student | None:
        """Fetch student by unique registration number."""
        return db.query(self.model).filter(self.model.registration_number == reg_num).first()

    def get_by_phone_number(self, db: Session, phone_number: str) -> Student | None:
        """Fetch student by phone number."""
        return db.query(self.model).filter(self.model.phone_number == phone_number).first()

    def get_by_email(self, db: Session, email: str) -> Student | None:
        """Fetch student by email address."""
        return db.query(self.model).filter(self.model.email == email).first()

student_repo = StudentRepository()
