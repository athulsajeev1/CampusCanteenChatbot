from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from app.core.config import settings
from app.utils.logger import setup_logging
from app.database.connection import init_db
from app.middleware.logging_middleware import LoggingMiddleware

# Import routers
from app.api.routers import auth, students, stalls, categories, menu, orders, analytics, recommendations, whatsapp

# Initialize logging
setup_logging()

app = FastAPI(
    title=settings.PROJECT_NAME,
    description="Production-Ready Canteen Pre-Booking AI WhatsApp Chatbot Backend",
    version="1.0.0",
    docs_url="/docs" if settings.DEBUG else None,
    redoc_url=None
)

# Set up CORS middleware
# In production, specify exact domains. For dev, allow all for dashboard connectivity.
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Attach request-response logging middleware
app.add_middleware(LoggingMiddleware)

# Database startup hook
@app.on_event("startup")
def on_startup():
    init_db()

# Include REST Routers
app.include_router(auth.router, prefix=settings.API_V1_STR)
app.include_router(students.router, prefix=settings.API_V1_STR)
app.include_router(stalls.router, prefix=settings.API_V1_STR)
app.include_router(categories.router, prefix=settings.API_V1_STR)
app.include_router(menu.router, prefix=settings.API_V1_STR)
app.include_router(orders.router, prefix=settings.API_V1_STR)
app.include_router(analytics.router, prefix=settings.API_V1_STR)
app.include_router(recommendations.router, prefix=settings.API_V1_STR)
app.include_router(whatsapp.router, prefix=settings.API_V1_STR)

from fastapi.responses import HTMLResponse

@app.get("/privacy", response_class=HTMLResponse)
def read_privacy():
    return """
    <html>
        <head><title>Privacy Policy</title></head>
        <body>
            <h1>Privacy Policy</h1>
            <p>Your privacy is important to us. This app complies with Meta developer policy guidelines.</p>
        </body>
    </html>
    """

@app.get("/terms", response_class=HTMLResponse)
def read_terms():
    return """
    <html>
        <head><title>Terms of Service</title></head>
        <body>
            <h1>Terms of Service</h1>
            <p>By using this service, you agree to comply with university canteen pre-booking guidelines.</p>
        </body>
    </html>
    """

@app.get("/")
def read_root():
    return {
        "status": "online",
        "app_name": settings.PROJECT_NAME,
        "docs_url": "/docs"
    }
