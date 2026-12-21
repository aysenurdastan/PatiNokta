"""Kullanıcı kayıt, giriş, çıkış (imzalı Bearer token) ve genel istatistik uçları."""

from __future__ import annotations

from datetime import timedelta
from functools import wraps
from typing import Callable

from flask import Blueprint, current_app, g, jsonify, request, session
from itsdangerous import BadSignature, SignatureExpired, URLSafeTimedSerializer
from sqlalchemy import case, func
from sqlalchemy.exc import IntegrityError
from werkzeug.security import check_password_hash, generate_password_hash

from app import db, limiter
from app.errors import AuthError, ConflictError, ForbiddenError
from app.models import (
    FeedingLog,
    FeedingPoint,
    Location,
    TreatmentPoll,
    User,
    VetContact,
    utc_now,
)
from app.validators import (
    ValidationError,
    require_json_body,
    validate_email,
    validate_password,
    validate_text,
)

auth_bp = Blueprint("auth", __name__, url_prefix="/api")

_TOKEN_SALT = "patinokta-admin-auth-v1"
_DUMMY_PASSWORD_HASH = generate_password_hash("PatiNoktaTimingGuard123!")


def _get_serializer() -> URLSafeTimedSerializer:
    secret_key = current_app.config.get("SECRET_KEY")
    if not secret_key:
        raise RuntimeError("SECRET_KEY yapılandırılmamış.")
    return URLSafeTimedSerializer(secret_key, salt=_TOKEN_SALT)


def _get_token_max_age() -> int:
    return int(
        current_app.config.get(
            "AUTH_TOKEN_MAX_AGE",
            current_app.config.get("ADMIN_TOKEN_MAX_AGE", 86400),
        )
    )


def generate_auth_token(user: User) -> str:
    """Kullanıcı için sunucu tarafında imzalanmış zaman damgalı token üretir."""
    serializer = _get_serializer()
    return serializer.dumps(
        {
            "sub": user.id,
            "email": user.email,
            "role": user.role,
        }
    )


def verify_auth_token(token: str) -> dict:
    """İmzalı tokenı doğrular; süresi dolmuş veya geçersizse AuthError fırlatır."""
    max_age = _get_token_max_age()
    serializer = _get_serializer()
    try:
        payload = serializer.loads(token, max_age=max_age)
    except SignatureExpired as exc:
        raise AuthError("Oturum süreniz doldu. Lütfen yeniden giriş yapın.") from exc
    except BadSignature as exc:
        raise AuthError("Geçersiz kimlik doğrulama anahtarı.") from exc

    if not isinstance(payload, dict) or "sub" not in payload:
        raise AuthError("Geçersiz kimlik doğrulama anahtarı.")
    return payload


# Geriye dönük uyumluluk için mevcut isimleri koru
generate_admin_token = generate_auth_token
verify_admin_token = verify_auth_token


def _extract_authenticated_user(*, missing_message: str) -> User:
    auth_header = request.headers.get("Authorization", "").strip()
    if not auth_header.startswith("Bearer "):
        raise AuthError(missing_message)

    token = auth_header[7:].strip()
    if not token:
        raise AuthError(missing_message)

    payload = verify_auth_token(token)
    user = db.session.get(User, payload["sub"])
    if user is None:
        raise AuthError("Oturum geçersiz. Lütfen yeniden giriş yapın.")
    return user


def require_auth(view_func: Callable) -> Callable:
    """Giriş yapmış herhangi bir kullanıcıyı (volunteer/admin) Bearer token ile doğrular."""

    @wraps(view_func)
    def wrapped(*args, **kwargs):
        user = _extract_authenticated_user(
            missing_message="Bu işlem için giriş yapmanız gereklidir."
        )
        g.current_user = user
        if user.role == "admin":
            g.current_admin = user
        return view_func(*args, **kwargs)

    return wrapped


def require_admin(view_func: Callable) -> Callable:
    """Yönetici yetkisi gerektiren uçları Bearer imzalı token ile korur."""

    @wraps(view_func)
    def wrapped(*args, **kwargs):
        user = _extract_authenticated_user(
            missing_message="Bu işlem için yönetici girişi gereklidir."
        )
        if user.role != "admin":
            raise ForbiddenError("Bu işlem için yönetici yetkisi gereklidir.")

        g.current_user = user
        g.current_admin = user
        return view_func(*args, **kwargs)

    return wrapped


@auth_bp.post("/auth/register")
@limiter.limit("5 per hour")
def register_user():
    data = require_json_body(request)

    name = validate_text(
        data.get("name"),
        "Ad Soyad",
        field="name",
        required=True,
        min_length=2,
        max_length=80,
    )
    email = validate_email(data.get("email"), field="email")
    password = validate_password(
        data.get("password"),
        field="password",
        enforce_strength=True,
        min_length=8,
        max_length=128,
    )
    password_confirm = data.get("password_confirm")
    if password_confirm is None or not isinstance(password_confirm, str) or not password_confirm:
        raise ValidationError("Şifre tekrarı alanı zorunludur.", field="password_confirm")
    if password != password_confirm:
        raise ValidationError("Şifreler birbiriyle eşleşmiyor.", field="password_confirm")

    assert name is not None

    existing = User.query.filter_by(email=email).first()
    if existing is not None:
        raise ConflictError("Bu e-posta adresi ile kayıtlı bir hesap zaten mevcut.")

    # İstek gövdesinden gelen role alanı KESİNLİKLE yok sayılır; yeni kayıtlar daima volunteer olur.
    user = User(
        name=name,
        email=email,
        role="volunteer",
    )
    user.set_password(password)
    db.session.add(user)
    try:
        db.session.commit()
    except IntegrityError as exc:
        db.session.rollback()
        raise ConflictError(
            "Bu e-posta adresi ile kayıtlı bir hesap zaten mevcut."
        ) from exc

    token = generate_auth_token(user)
    expires_in = _get_token_max_age()
    return (
        jsonify(
            {
                "message": "Kayıt başarılı. PatiNokta'ya hoş geldiniz!",
                "token": token,
                "token_type": "Bearer",
                "expires_in": expires_in,
                "user": user.to_dict(),
            }
        ),
        201,
    )


@auth_bp.post("/auth/login")
@limiter.limit("10 per minute")
def login_user():
    data = require_json_body(request)
    email = validate_email(data.get("email"), field="email")
    password = validate_password(
        data.get("password"),
        field="password",
        enforce_strength=False,
        min_length=1,
        max_length=128,
    )

    user = User.query.filter_by(email=email).first()
    if user is None:
        # E-posta varlığını zamanlama farkıyla belli etmemek için sabit maliyetli kontrol
        check_password_hash(_DUMMY_PASSWORD_HASH, password)
        raise AuthError("E-posta veya şifre hatalı.")

    if not user.check_password(password):
        raise AuthError("E-posta veya şifre hatalı.")

    token = generate_auth_token(user)
    expires_in = _get_token_max_age()
    welcome_message = (
        "Yönetici girişi başarılı."
        if user.role == "admin"
        else "Giriş başarılı. Hoş geldiniz!"
    )
    return (
        jsonify(
            {
                "message": welcome_message,
                "token": token,
                "token_type": "Bearer",
                "expires_in": expires_in,
                "user": user.to_dict(),
            }
        ),
        200,
    )


@auth_bp.post("/auth/logout")
@limiter.limit("30 per minute")
def logout_user():
    session.clear()
    return jsonify({"message": "Oturumunuz güvenli şekilde kapatıldı."}), 200


@auth_bp.get("/auth/me")
@require_auth
def get_current_user():
    return jsonify({"user": g.current_user.to_dict()}), 200


@auth_bp.get("/stats")
def get_stats():
    reset_hours = int(current_app.config.get("FEEDING_RESET_HOURS", 12))
    FeedingPoint.reset_expired(reset_hours=reset_hours)

    point_agg = (
        db.session.query(
            func.count(FeedingPoint.id).label("total"),
            func.coalesce(
                func.sum(case((FeedingPoint.status == "fed", 1), else_=0)),
                0,
            ).label("fed"),
            func.coalesce(
                func.sum(case((FeedingPoint.status == "needs_food", 1), else_=0)),
                0,
            ).label("needs_food"),
            func.count(func.distinct(FeedingPoint.city)).label("active_cities"),
        )
        .one()
    )

    last_24h = utc_now() - timedelta(hours=24)
    total_feedings = db.session.query(func.count(FeedingLog.id)).scalar() or 0
    recent_24h_feedings = (
        db.session.query(func.count(FeedingLog.id))
        .filter(FeedingLog.fed_at >= last_24h)
        .scalar()
        or 0
    )
    total_cities = db.session.query(func.count(func.distinct(Location.city))).scalar() or 0
    open_polls = (
        db.session.query(func.count(TreatmentPoll.id))
        .filter(TreatmentPoll.status.in_(("aktif", "open")))
        .scalar()
        or 0
    )
    total_vets = db.session.query(func.count(VetContact.id)).scalar() or 0

    return (
        jsonify(
            {
                "total_points": int(point_agg.total or 0),
                "fed_points": int(point_agg.fed or 0),
                "needs_food_points": int(point_agg.needs_food or 0),
                "active_cities": int(point_agg.active_cities or 0),
                "total_cities": int(total_cities),
                "total_feedings": int(total_feedings),
                "recent_24h_feedings": int(recent_24h_feedings),
                "open_polls": int(open_polls),
                "total_vets": int(total_vets),
                "feeding_reset_hours": reset_hours,
            }
        ),
        200,
    )
