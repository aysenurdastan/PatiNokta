"""Standart Türkçe JSON hata yöneticileri ve HTTP güvenlik başlıkları."""

from __future__ import annotations

import logging
from typing import Any

from flask import Flask, Response, jsonify, request
from werkzeug.exceptions import HTTPException

from app.validators import ValidationError

logger = logging.getLogger(__name__)


class APIError(Exception):
    """Standart JSON hata yanıtı üreten uygulama istisnası."""

    status_code = 400

    def __init__(
        self,
        message: str,
        *,
        status_code: int | None = None,
        extra: dict[str, Any] | None = None,
    ):
        super().__init__(message)
        self.message = message
        if status_code is not None:
            self.status_code = status_code
        self.extra = extra or {}


class AuthError(APIError):
    status_code = 401


class ForbiddenError(APIError):
    status_code = 403


class NotFoundError(APIError):
    status_code = 404


class ConflictError(APIError):
    status_code = 409


_HTTP_STATUS_MESSAGES: dict[int, str] = {
    400: "Geçersiz istek. Lütfen gönderilen verileri kontrol edin.",
    401: "Bu işlem için yönetici girişi gereklidir.",
    403: "Bu işlem için yetkiniz bulunmuyor.",
    404: "Aradığınız kayıt veya uç nokta bulunamadı.",
    405: "Bu işlem için kullanılan HTTP yöntemi desteklenmiyor.",
    409: "Gönderilen kayıt zaten mevcut.",
    413: "Gönderilen veri boyutu izin verilen sınırı aşıyor.",
    415: "Desteklenmeyen içerik türü. Lütfen JSON formatında gönderin.",
    422: "Gönderilen veriler işlenemedi. Lütfen alanları kontrol edin.",
    429: "Çok fazla istek gönderdiniz. Lütfen kısa bir süre sonra tekrar deneyin.",
    500: "Sunucu tarafında beklenmeyen bir hata oluştu. Lütfen daha sonra tekrar deneyin.",
}


def register_error_handlers(app: Flask) -> None:
    """Tüm uygulama hatalarını güvenli ve anlaşılır Türkçe JSON yanıtına çevirir."""

    @app.errorhandler(ValidationError)
    def handle_validation_error(err: ValidationError):
        payload: dict[str, Any] = {"error": err.message}
        if err.field:
            payload["field"] = err.field
        return jsonify(payload), err.status_code

    @app.errorhandler(APIError)
    def handle_api_error(err: APIError):
        payload: dict[str, Any] = {"error": err.message, **err.extra}
        return jsonify(payload), err.status_code

    @app.errorhandler(HTTPException)
    def handle_http_exception(err: HTTPException):
        code = err.code or 500
        message = _HTTP_STATUS_MESSAGES.get(
            code,
            "İstek işlenirken bir hata oluştu. Lütfen tekrar deneyin.",
        )
        return jsonify({"error": message}), code

    @app.errorhandler(Exception)
    def handle_unexpected_error(_err: Exception):
        # Üretim veya geliştirme ortamında istemciye stack trace sızdırma
        logger.exception("Beklenmeyen sunucu hatası oluştu.")
        return jsonify({"error": _HTTP_STATUS_MESSAGES[500]}), 500


def register_security_headers(app: Flask) -> None:
    """Tüm HTTP yanıtlarına temel güvenlik başlıklarını ekler."""

    @app.after_request
    def add_security_headers(response: Response) -> Response:
        response.headers.setdefault("X-Content-Type-Options", "nosniff")
        response.headers.setdefault("X-Frame-Options", "DENY")
        response.headers.setdefault(
            "Referrer-Policy",
            "strict-origin-when-cross-origin",
        )
        response.headers.setdefault(
            "Permissions-Policy",
            "geolocation=(), microphone=(), camera=()",
        )
        response.headers.setdefault("X-XSS-Protection", "0")

        if request.path.startswith("/api/uploads/"):
            response.headers.setdefault(
                "Content-Security-Policy",
                "default-src 'none'; img-src 'self'; frame-ancestors 'none'",
            )
            response.headers.setdefault("Cross-Origin-Resource-Policy", "cross-origin")
        elif request.path.startswith("/api/"):
            response.headers.setdefault(
                "Content-Security-Policy",
                "default-src 'none'; frame-ancestors 'none'",
            )
        if request.path.startswith("/api/auth/"):
            response.headers["Cache-Control"] = "no-store"
        if app.config.get("FLASK_ENV") == "production":
            response.headers.setdefault(
                "Strict-Transport-Security",
                "max-age=31536000; includeSubDomains",
            )

        return response
