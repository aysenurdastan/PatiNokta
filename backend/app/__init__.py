import logging
from flask import Flask, jsonify
from flask_cors import CORS
from flask_limiter import Limiter
from flask_limiter.util import get_remote_address
from flask_migrate import Migrate
from flask_sqlalchemy import SQLAlchemy
from sqlalchemy import text
from werkzeug.middleware.proxy_fix import ProxyFix

from app.config import Config

db = SQLAlchemy()
migrate = Migrate()
limiter = Limiter(
    key_func=get_remote_address,
    default_limits=["200 per minute"],
)

logger = logging.getLogger(__name__)


def create_app(config_class: type[Config] = Config) -> Flask:
    app = Flask(__name__)
    app.config.from_object(config_class)
    app.json.ensure_ascii = False

    if app.config.get("FLASK_ENV") == "production":
        secret_key = (app.config.get("SECRET_KEY") or "").strip()
        if not secret_key or len(secret_key) < 32 or "degistiriniz" in secret_key.lower():
            raise RuntimeError(
                "Üretim ortamında en az 32 karakterlik güçlü bir SECRET_KEY ortam değişkeni tanımlanmalıdır."
            )
        if "*" in (app.config.get("CORS_ORIGINS") or []):
            raise RuntimeError(
                "Üretim ortamında CORS_ORIGINS için '*' wildcard değeri kullanılamaz."
            )
        # Render gibi ters vekil arkasında gerçek istemci IP'si (rate limit) ve HTTPS şeması için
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
    from app.routes.chat import chat_bp
    from app.routes.locations import locations_bp
    from app.routes.notes import notes_bp
    from app.routes.points import points_bp
    from app.routes.polls import polls_bp
    from app.routes.vets import vets_bp

    app.register_blueprint(auth_bp)
    app.register_blueprint(chat_bp)
    app.register_blueprint(locations_bp)
    app.register_blueprint(notes_bp)
    app.register_blueprint(points_bp)
    app.register_blueprint(polls_bp)
    app.register_blueprint(vets_bp)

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
