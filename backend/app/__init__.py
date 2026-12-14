import logging
from flask import Flask, jsonify
from flask_cors import CORS
from flask_limiter import Limiter
from flask_limiter.util import get_remote_address
from flask_migrate import Migrate
from flask_sqlalchemy import SQLAlchemy
from sqlalchemy import text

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

    if app.config.get("FLASK_ENV") == "production" and not app.config.get("SECRET_KEY"):
        raise RuntimeError(
            "Üretim ortamında SECRET_KEY ortam değişkeni tanımlanmalıdır."
        )

    db.init_app(app)
    migrate.init_app(app, db, render_as_batch=True)

    CORS(
        app,
        resources={r"/api/*": {"origins": app.config.get("CORS_ORIGINS", [])}},
    )

    limiter.init_app(app)

    # SQLAlchemy metadata kaydı için modelleri yükle
    from app import models  # noqa: F401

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

    @app.errorhandler(400)
    def handle_bad_request(_error):
        return (
            jsonify({"error": "Geçersiz istek. Lütfen gönderilen verileri kontrol edin."}),
            400,
        )

    @app.errorhandler(404)
    def handle_not_found(_error):
        return jsonify({"error": "Aradığınız kayıt veya uç nokta bulunamadı."}), 404

    @app.errorhandler(405)
    def handle_method_not_allowed(_error):
        return (
            jsonify({"error": "Bu işlem için kullanılan HTTP yöntemi desteklenmiyor."}),
            405,
        )

    @app.errorhandler(429)
    def handle_rate_limit(_error):
        return (
            jsonify(
                {
                    "error": "Çok fazla istek gönderdiniz. Lütfen kısa bir süre sonra tekrar deneyin."
                }
            ),
            429,
        )

    @app.errorhandler(500)
    def handle_internal_error(_error):
        logger.exception("Sunucu hatası oluştu.")
        return (
            jsonify(
                {
                    "error": "Sunucu tarafında beklenmeyen bir hata oluştu. Lütfen daha sonra tekrar deneyin."
                }
            ),
            500,
        )

    return app
