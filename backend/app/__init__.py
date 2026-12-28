import logging
import os
import re
from pathlib import Path
from flask import Flask, Response, jsonify, send_from_directory
from flask_cors import CORS
from flask_limiter import Limiter
from flask_limiter.util import get_remote_address
from flask_migrate import Migrate
from flask_sqlalchemy import SQLAlchemy
from sqlalchemy import inspect, text
from werkzeug.middleware.proxy_fix import ProxyFix

from app.config import Config

db = SQLAlchemy()
migrate = Migrate()
limiter = Limiter(
    key_func=get_remote_address,
    default_limits=["200 per minute"],
)

logger = logging.getLogger(__name__)

DEFAULT_DEV_ADMIN_EMAIL = "admin@patinokta.org"
DEFAULT_DEV_ADMIN_PASSWORD = "Admin123!PatiNokta"
DEFAULT_DEV_ADMIN_NAME = "PatiNokta Yönetici"


def ensure_default_admin(app: Flask) -> None:
    """users tablosu mevcutsa yönetici (admin) hesabının varlığını ve rolünü garanti eder."""
    from app.models import User

    is_prod_or_vercel = bool(
        app.config.get("IS_PRODUCTION")
        or app.config.get("IS_VERCEL")
        or app.config.get("FLASK_ENV") == "production"
    )
    is_testing = bool(app.config.get("TESTING"))
    if is_testing:
        return

    raw_email = (os.getenv("ADMIN_EMAIL") or "").strip().lower()
    raw_password = (os.getenv("ADMIN_PASSWORD") or "").strip()
    admin_name = (os.getenv("ADMIN_NAME") or DEFAULT_DEV_ADMIN_NAME).strip() or DEFAULT_DEV_ADMIN_NAME

    placeholder_passwords = {
        "",
        "degistiriniz-guclu-yonetici-sifresi",
        "degistiriniz",
    }

    if is_prod_or_vercel:
        if not raw_email or raw_password in placeholder_passwords:
            logger.warning(
                "Canlı ortamda ADMIN_EMAIL veya geçerli ADMIN_PASSWORD tanımlı değil; otomatik admin oluşturma atlandı."
            )
            return
        admin_email = raw_email
        admin_password = raw_password
    else:
        admin_email = raw_email or DEFAULT_DEV_ADMIN_EMAIL
        admin_password = (
            DEFAULT_DEV_ADMIN_PASSWORD
            if raw_password in placeholder_passwords
            else raw_password
        )

    try:
        inspector = inspect(db.engine)
        if not inspector.has_table("users"):
            return

        existing = User.query.filter_by(email=admin_email).first()
        if existing is not None:
            changed = False
            if existing.role != "admin":
                existing.role = "admin"
                changed = True
            if changed:
                db.session.commit()
            return

        admin_user = User(
            name=admin_name,
            email=admin_email,
            role="admin",
        )
        admin_user.set_password(admin_password)
        db.session.add(admin_user)
        db.session.commit()
    except Exception:
        db.session.rollback()
        logger.debug("Başlangıç yönetici hesabı kontrolü atlandı.", exc_info=True)


def create_app(config_class: type[Config] = Config) -> Flask:
    app = Flask(__name__)
    app.config.from_object(config_class)
    app.json.ensure_ascii = False

    requires_persistent = (
        app.config.get("FLASK_ENV") == "production"
        or bool(app.config.get("IS_PRODUCTION"))
        or bool(app.config.get("IS_VERCEL"))
    ) and not bool(app.config.get("TESTING"))

    if requires_persistent:
        secret_key = (app.config.get("SECRET_KEY") or "").strip()
        if not secret_key or len(secret_key) < 32 or "degistiriniz" in secret_key.lower():
            raise RuntimeError(
                "Canlı (Production/Vercel) ortamında en az 32 karakterlik güçlü bir SECRET_KEY ortam değişkeni tanımlanmalıdır."
            )
        db_uri = (app.config.get("SQLALCHEMY_DATABASE_URI") or "").strip()
        if not db_uri or db_uri.startswith("sqlite:"):
            raise RuntimeError(
                "Canlı (Production/Vercel) ortamında geçici SQLite kullanılamaz; geçerli bir PostgreSQL DATABASE_URL ortam değişkeni tanımlanmalıdır."
            )
        if "*" in (app.config.get("CORS_ORIGINS") or []):
            raise RuntimeError(
                "Üretim ortamında CORS_ORIGINS için '*' wildcard değeri kullanılamaz."
            )
        app.wsgi_app = ProxyFix(app.wsgi_app, x_for=1, x_proto=1, x_host=1)

    db.init_app(app)
    migrate.init_app(app, db, render_as_batch=True)

    CORS(
        app,
        resources={r"/api/*": {"origins": app.config.get("CORS_ORIGINS", [])}},
        supports_credentials=True,
    )

    limiter.init_app(app)

    # SQLAlchemy metadata kaydı için modelleri yükle
    from app import models  # noqa: F401

    # Standart hata yöneticileri ve güvenlik başlıkları
    from app.errors import register_error_handlers, register_security_headers

    register_error_handlers(app)
    register_security_headers(app)

    # API Blueprint kayıtları
    from app.routes.auth import auth_bp
    from app.routes.care import care_bp
    from app.routes.chat import chat_bp
    from app.routes.emergency import emergency_bp
    from app.routes.locations import locations_bp
    from app.routes.notes import notes_bp
    from app.routes.points import points_bp
    from app.routes.polls import polls_bp
    from app.routes.vets import vets_bp

    app.register_blueprint(auth_bp)
    app.register_blueprint(care_bp)
    app.register_blueprint(chat_bp)
    app.register_blueprint(emergency_bp)
    app.register_blueprint(locations_bp)
    app.register_blueprint(notes_bp)
    app.register_blueprint(points_bp)
    app.register_blueprint(polls_bp)
    app.register_blueprint(vets_bp)

    with app.app_context():
        ensure_default_admin(app)

    _safe_upload_re = re.compile(r"^poll_[0-9a-f]{32}\.(?:jpg|png|webp)$")

    @app.get("/api/uploads/<string:filename>")
    def serve_uploaded_image(filename: str):
        from app.errors import NotFoundError
        from app.models import UploadedImage

        if not _safe_upload_re.match(filename):
            raise NotFoundError("İstenen görsel bulunamadı.")

        stored = UploadedImage.query.filter_by(filename=filename).first()
        if stored is not None:
            response = Response(stored.data, mimetype=stored.content_type)
            response.headers["Cache-Control"] = "public, max-age=86400"
            response.headers["Cross-Origin-Resource-Policy"] = "cross-origin"
            return response

        # Geriye dönük yerel disk yedeği (varsa)
        upload_dir = Path(app.config["UPLOAD_FOLDER"])
        file_path = upload_dir / filename
        if not file_path.is_file():
            raise NotFoundError("İstenen görsel bulunamadı.")

        response = send_from_directory(upload_dir, filename, max_age=86400)
        response.headers["Cross-Origin-Resource-Policy"] = "cross-origin"
        return response

    @app.get("/api/health")
    @limiter.exempt
    def health_check():
        try:
            db.session.execute(text("SELECT 1"))
            return jsonify({"status": "ok", "database": "connected"}), 200
        except Exception:
            logger.exception("Sağlık kontrolü sırasında veritabanı bağlantısı başarısız.")
            return (
                jsonify(
                    {
                        "status": "error",
                        "database": "disconnected",
                        "error": "Veritabanı bağlantısı kurulamadı.",
                    }
                ),
                503,
            )

    return app
