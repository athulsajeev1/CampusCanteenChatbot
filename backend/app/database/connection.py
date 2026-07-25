from typing import Generator
from sqlalchemy import create_engine
from sqlalchemy.orm import declarative_base, sessionmaker
from app.core.config import settings

# Create engine. Connect args are only for sqlite, which we are not using.
# For standard PostgreSQL, defaults are fine.
engine = create_engine(
    settings.DATABASE_URL,
    pool_pre_ping=True
)

SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
Base = declarative_base()

def get_db() -> Generator:
    """Dependency generator for database sessions in routers."""
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()

def init_db() -> None:
    """Initialize database and create all tables if they don't exist."""
    # Importing models here to register them with Base before calling create_all
    from app.database import models
    Base.metadata.create_all(bind=engine)
    
    # Ensure verification_code column exists in orders table (auto-migration)
    from sqlalchemy import text
    with engine.begin() as conn:
        try:
            conn.execute(text("ALTER TABLE orders ADD COLUMN IF NOT EXISTS verification_code VARCHAR;"))
        except Exception as e:
            print(f"Database migration warning: {str(e)}")
