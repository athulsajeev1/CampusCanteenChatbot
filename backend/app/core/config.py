import os
from pydantic_settings import BaseSettings, SettingsConfigDict
from pydantic import Field

class Settings(BaseSettings):
    PROJECT_NAME: str = "Smart WhatsApp AI Canteen Chatbot"
    DEBUG: bool = True
    API_V1_STR: str = "/api/v1"

    # Database Settings
    DATABASE_URL: str = Field(
        default="postgresql://postgres:12Athul%40lpu@127.0.0.1:5432/canteen_chatbot"
    )

    # Security Settings
    SECRET_KEY: str = Field(
        default="supersecretjwtkeyforprebookingsystemdevsecrettoken"
    )
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 480
    ALGORITHM: str = "HS256"

    # Gemini settings
    GEMINI_API_KEY: str = Field(default="YOUR_GEMINI_API_KEY")
    GEMINI_MODEL: str = "gemini-flash-lite-latest"
    GEMINI_TEMPERATURE: float = 0.1
    GEMINI_MAX_OUTPUT_TOKENS: int = 1024
    GEMINI_TOP_P: float = 0.95

    # WhatsApp API
    WHATSAPP_TOKEN: str = "MOCK_WHATSAPP_TOKEN"
    WHATSAPP_PHONE_NUMBER_ID: str = "MOCK_PHONE_NUMBER_ID"
    WHATSAPP_WEBHOOK_VERIFY_TOKEN: str = "canteen_chatbot_secret_verify_token"

    # RAG Settings
    CHROMA_PERSIST_DIR: str = "./chroma_db"
    DOCUMENTS_DIR: str = "./app/ai/rag/documents"

    # Load configuration from environment file
    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore"
    )

settings = Settings()
