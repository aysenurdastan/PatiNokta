import os
import secrets
from datetime import timedelta
from pathlib import Path
from dotenv import load_dotenv

BASE_DIR = Path(__file__).resolve().parent.parent
load_dotenv(BASE_DIR / ".env")


def _normalize_database_url(url: str) -> str:
    cleaned = url.strip()
    if cleaned.startswith("postgres://"):
        return cleaned.replace("postgres://", "postgresql://", 1)
    return cleaned


def _parse_cors_origins(raw_origins: str) -> list[str]:
    return [
        origin.strip().rstrip("/")
        for origin in raw_origins.split(",")
        if origin.strip()
    ]


def _env_bool(name: str, default: bool = False) -> bool:
    raw = os.getenv(name)
    if raw is None:
        return default
    return raw.strip().lower() in {"1", "true", "yes", "on"}


def _build_cors_origins() -> list[str]:
    is_prod = os.getenv("FLASK_ENV", "development").strip().lower() == "production"
    origins = _parse_cors_origins(
        os.getenv("CORS_ORIGINS", "" if is_prod else "http://localhost:5173")
    )
    for vercel_env_key in ("VERCEL_URL", "VERCEL_BRANCH_URL", "VERCEL_PROJECT_PRODUCTION_URL"):
        host = (os.getenv(vercel_env_key) or "").strip().rstrip("/")
        if host:
            https_origin = host if host.startswith("http") else f"https://{host}"
            if https_origin not in origins:
                origins.append(https_origin)
    return origins


class Config:
    FLASK_ENV = os.getenv("FLASK_ENV", "development").strip().lower()
    IS_PRODUCTION = FLASK_ENV == "production"
    IS_VERCEL = _env_bool("VERCEL", default=False)
    # Güvenli varsayılan: DEBUG yalnızca geliştirme ortamında açıkça FLASK_DEBUG=true ile açılır
    DEBUG = False if IS_PRODUCTION else _env_bool("FLASK_DEBUG", default=False)

    _raw_secret = (os.getenv("SECRET_KEY") or "").strip()
    SECRET_KEY = _raw_secret or (None if IS_PRODUCTION else secrets.token_hex(32))

    _default_db_url = (
        "sqlite:////tmp/patinokta_vercel.db"
        if IS_VERCEL
        else "sqlite:///patinokta_dev.db"
    )
    SQLALCHEMY_DATABASE_URI = _normalize_database_url(
        os.getenv("DATABASE_URL", _default_db_url)
    )
    SQLALCHEMY_TRACK_MODIFICATIONS = False
    SQLALCHEMY_ENGINE_OPTIONS = {"pool_pre_ping": True}

    CORS_ORIGINS = _build_cors_origins()

    # Güvenli oturum çerezi ayarları
    SESSION_COOKIE_HTTPONLY = True
    _default_samesite = "None" if IS_PRODUCTION else "Lax"
    SESSION_COOKIE_SAMESITE = (
        os.getenv("SESSION_COOKIE_SAMESITE", _default_samesite).strip()
        or _default_samesite
    )
    SESSION_COOKIE_SECURE = True if IS_PRODUCTION else _env_bool("SESSION_COOKIE_SECURE", default=False)
    PREFERRED_URL_SCHEME = "https" if IS_PRODUCTION else "http"

    FEEDING_RESET_HOURS = int(os.getenv("FEEDING_RESET_HOURS", "12"))
    ADMIN_TOKEN_MAX_AGE = int(os.getenv("ADMIN_TOKEN_MAX_AGE", "86400"))
    AUTH_TOKEN_MAX_AGE = int(os.getenv("AUTH_TOKEN_MAX_AGE", str(ADMIN_TOKEN_MAX_AGE)))
    PERMANENT_SESSION_LIFETIME = timedelta(seconds=AUTH_TOKEN_MAX_AGE)
    MAX_CONTENT_LENGTH = 5 * 1024 * 1024  # 5 MB toplam istek boyutu sınırı (fotoğraf yükleme dahil)
    MAX_IMAGE_UPLOAD_BYTES = 4 * 1024 * 1024  # 4 MB tekil fotoğraf boyutu sınırı
    _default_upload_dir = (
        "/tmp/patinokta_uploads"
        if IS_VERCEL
        else str(BASE_DIR / "instance" / "uploads")
    )
    UPLOAD_FOLDER = os.getenv("UPLOAD_FOLDER", _default_upload_dir)
    ALLOWED_IMAGE_EXTENSIONS = ("jpg", "jpeg", "png", "webp")

    RATELIMIT_STORAGE_URI = os.getenv("RATELIMIT_STORAGE_URI", "memory://")
    RATELIMIT_HEADERS_ENABLED = True
