import os
import secrets
from datetime import timedelta
from pathlib import Path
from dotenv import load_dotenv

BASE_DIR = Path(__file__).resolve().parent.parent
load_dotenv(BASE_DIR / ".env")

SEVEN_DAYS_SECONDS = 7 * 24 * 60 * 60  # 604800 sn (7 gün)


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
    is_vercel = _env_bool("VERCEL", default=False)
    default_origins = (
        "https://patinokta.vercel.app"
        if (is_prod or is_vercel)
        else "http://localhost:5173,http://127.0.0.1:5173,https://patinokta.vercel.app"
    )
    origins = _parse_cors_origins(os.getenv("CORS_ORIGINS", default_origins))
    if "https://patinokta.vercel.app" not in origins:
        origins.append("https://patinokta.vercel.app")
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
    REQUIRES_PERSISTENT_ENV = IS_PRODUCTION or IS_VERCEL

    # Güvenli varsayılan: DEBUG yalnızca geliştirme ortamında açıkça FLASK_DEBUG=true ile açılır
    DEBUG = False if REQUIRES_PERSISTENT_ENV else _env_bool("FLASK_DEBUG", default=False)

    _raw_secret = (os.getenv("SECRET_KEY") or "").strip()
    SECRET_KEY = _raw_secret or (None if REQUIRES_PERSISTENT_ENV else secrets.token_hex(32))

    _raw_db_url = (os.getenv("DATABASE_URL") or "").strip()
    SQLALCHEMY_DATABASE_URI = (
        _normalize_database_url(_raw_db_url)
        if _raw_db_url
        else ("" if REQUIRES_PERSISTENT_ENV else "sqlite:///patinokta_dev.db")
    )
    SQLALCHEMY_TRACK_MODIFICATIONS = False
    SQLALCHEMY_ENGINE_OPTIONS = {"pool_pre_ping": True}

    CORS_ORIGINS = _build_cors_origins()

    # Güvenli oturum çerezi ve 7 günlük oturum süresi ayarları
    SESSION_COOKIE_HTTPONLY = True
    _default_samesite = "Lax"
    SESSION_COOKIE_SAMESITE = (
        os.getenv("SESSION_COOKIE_SAMESITE", _default_samesite).strip()
        or _default_samesite
    )
    SESSION_COOKIE_SECURE = (
        True if REQUIRES_PERSISTENT_ENV else _env_bool("SESSION_COOKIE_SECURE", default=False)
    )
    PREFERRED_URL_SCHEME = "https" if REQUIRES_PERSISTENT_ENV else "http"

    FEEDING_RESET_HOURS = int(os.getenv("FEEDING_RESET_HOURS", "12"))
    ADMIN_TOKEN_MAX_AGE = int(os.getenv("ADMIN_TOKEN_MAX_AGE", str(SEVEN_DAYS_SECONDS)))
    AUTH_TOKEN_MAX_AGE = int(os.getenv("AUTH_TOKEN_MAX_AGE", str(SEVEN_DAYS_SECONDS)))
    PERMANENT_SESSION_LIFETIME = timedelta(seconds=AUTH_TOKEN_MAX_AGE)
    MAX_CONTENT_LENGTH = 5 * 1024 * 1024  # 5 MB toplam istek boyutu sınırı
    MAX_IMAGE_UPLOAD_BYTES = 4 * 1024 * 1024  # 4 MB tekil fotoğraf boyutu sınırı
    UPLOAD_FOLDER = os.getenv(
        "UPLOAD_FOLDER",
        str(BASE_DIR / "instance" / "uploads"),
    )
    ALLOWED_IMAGE_EXTENSIONS = ("jpg", "jpeg", "png", "webp")

    RATELIMIT_STORAGE_URI = os.getenv("RATELIMIT_STORAGE_URI", "memory://")
    RATELIMIT_HEADERS_ENABLED = True
