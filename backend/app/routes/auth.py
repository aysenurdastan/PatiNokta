"""Yönetici kimlik doğrulama (imzalı token) ve genel istatistik uçları."""

from __future__ import annotations

from datetime import timedelta
from functools import wraps
from typing import Callable

from flask import Blueprint, current_app, g, jsonify, request
from itsdangerous import BadSignature, SignatureExpired, URLSafeTimedSerializer
from sqlalchemy import case, func

from app import db, limiter
from app.errors import AuthError, ForbiddenError
from app.models import (
    FeedingLog,
    FeedingPoint,
    Location,
    TreatmentPoll,
    User,
    VetContact,
    utc_now,
)
from app.validators import require_json_body, validate_email, validate_text

auth_bp = Blueprint("auth", __name__, url_prefix="/api")

_TOKEN_SALT = "patinokta-admin-auth-v1"


def _get_serializer() -> URLSafeTimedSerializer:
    secret_key = current_app.config.get("SECRET_KEY")
    if not secret_key:
        raise RuntimeError("SECRET_KEY yapılandırılmamış.")
    return URLSafeTimedSerializer(secret_key, salt=_TOKEN_SALT)


def generate_admin_token(user: User) -> str:
    """Yönetici için sunucu tarafında imzalanmış zaman damgalı token üretir."""
    serializer = _get_serializer()
    return serializer.dumps(
        {
            "sub": user.id,
            "email": user.email,
            "role": user.role,
        }
    )


def verify_admin_token(token: str) -> dict:
    """İmzalı tokenı doğrular; süresi dolmuş veya geçersizse AuthError fırlatır."""
    max_age = int(current_app.config.get("ADMIN_TOKEN_MAX_AGE", 86400))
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


def require_admin(view_func: Callable) -> Callable:
    """Yönetici yetkisi gerektiren uçları Bearer imzalı token ile korur."""

    @wraps(view_func)
    def wrapped(*args, **kwargs):
        auth_header = request.headers.get("Authorization", "").strip()
        if not auth_header.startswith("Bearer "):
            raise AuthError("Bu işlem için yönetici girişi gereklidir.")

        token = auth_header[7:].strip()
        if not token:
            raise AuthError("Bu işlem için yönetici girişi gereklidir.")

        payload = verify_admin_token(token)
        user = db.session.get(User, payload["sub"])
        if user is None:
            raise AuthError("Yönetici hesabı bulunamadı.")
        if user.role != "admin":
            raise ForbiddenError("Bu işlem için yönetici yetkisi gereklidir.")

        g.current_admin = user
        return view_func(*args, **kwargs)

    return wrapped


@auth_bp.post("/auth/login")
@limiter.limit("10 per minute")
def admin_login():
    data = require_json_body(request)
    email = validate_email(data.get("email"))
    password = validate_text(
        data.get("password"),
        "Şifre",
        field="password",
        required=True,
        min_length=1,
        max_length=128,
    )
    assert password is not None

    user = User.query.filter_by(email=email).first()
    if user is None or not user.check_password(password):
        raise AuthError("E-posta veya şifre hatalı.")
    if user.role != "admin":
        raise ForbiddenError("Bu panel yalnızca yöneticiler içindir.")

    token = generate_admin_token(user)
    expires_in = int(current_app.config.get("ADMIN_TOKEN_MAX_AGE", 86400))
    return (
        jsonify(
            {
                "message": "Yönetici girişi başarılı.",
                "token": token,
                "token_type": "Bearer",
                "expires_in": expires_in,
                "user": user.to_dict(),
            }
        ),
        200,
    )


@auth_bp.get("/auth/me")
@require_admin
def admin_me():
    return jsonify({"user": g.current_admin.to_dict()}), 200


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
