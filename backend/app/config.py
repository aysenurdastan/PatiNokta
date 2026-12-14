import os
import secrets
from pathlib import Path
from dotenv import load_dotenv

BASE_DIR = Path(__file__).resolve().parent.parent
load_dotenv(BASE_DIR / ".env")


def _normalize_database_url(url: str) -> str:
    if url.startswith("postgres://"):
        return url.replace("postgres://", "postgresql://", 1)
    return url


def _parse_cors_origins(raw_origins: str) -> list[str]:
    return [origin.strip() for origin in raw_origins.split(",") if origin.strip()]


class Config:
    FLASK_ENV = os.getenv("FLASK_ENV", "development").strip().lower()
    DEBUG = FLASK_ENV == "development"

    SECRET_KEY = os.getenv("SECRET_KEY") or (
        None if FLASK_ENV == "production" else secrets.token_hex(32)
    )

    SQLALCHEMY_DATABASE_URI = _normalize_database_url(
        os.getenv("DATABASE_URL", "sqlite:///patinokta_dev.db")
    )
    SQLALCHEMY_TRACK_MODIFICATIONS = False

    CORS_ORIGINS = _parse_cors_origins(
        os.getenv("CORS_ORIGINS", "http://localhost:5173")
    )

    FEEDING_RESET_HOURS = int(os.getenv("FEEDING_RESET_HOURS", "12"))
    ADMIN_TOKEN_MAX_AGE = int(os.getenv("ADMIN_TOKEN_MAX_AGE", "86400"))
    MAX_CONTENT_LENGTH = 1 * 1024 * 1024  # 1 MB istek boyutu sınırı

    RATELIMIT_STORAGE_URI = os.getenv("RATELIMIT_STORAGE_URI", "memory://")
    RATELIMIT_HEADERS_ENABLED = True
