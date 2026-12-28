"""Kullanıcı kayıt, giriş, çıkış, hesap yönetimi (imzalı Bearer token + oturum) ve genel istatistik uçları."""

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
_SEVEN_DAYS_SECONDS = 7 * 24 * 60 * 60


def _get_serializer() -> URLSafeTimedSerializer:
    secret_key = current_app.config.get("SECRET_KEY")
    if not secret_key:
        raise RuntimeError("SECRET_KEY yapılandırılmamış.")
    return URLSafeTimedSerializer(secret_key, salt=_TOKEN_SALT)


def _get_token_max_age() -> int:
    return int(
        current_app.config.get(
            "AUTH_TOKEN_MAX_AGE",
            current_app.config.get("ADMIN_TOKEN_MAX_AGE", _SEVEN_DAYS_SECONDS),
        )
    )


def generate_auth_token(user: User) -> str:
    """Kullanıcı için sunucu tarafında imzalanmış, token_version içeren zaman damgalı token üretir."""
    serializer = _get_serializer()
    return serializer.dumps(
        {
            "sub": user.id,
            "email": user.email,
            "role": user.role,
            "ver": int(user.token_version or 0),
        }
    )


def _bind_user_session(user: User) -> None:
    """İmzalı oturum çerezini 7 gün kalıcı olacak biçimde günceller."""
    session.permanent = True
    session["user_id"] = user.id
    session["token_ver"] = int(user.token_version or 0)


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


def get_optional_authenticated_user() -> User | None:
    """İstekte geçerli Bearer token veya oturum varsa kullanıcıyı, yoksa None döndürür."""
    auth_header = request.headers.get("Authorization", "").strip()
    if auth_header.startswith("Bearer "):
        token = auth_header[7:].strip()
        if not token:
            return None
        try:
            payload = verify_auth_token(token)
        except AuthError:
            return None
        user = db.session.get(User, payload["sub"])
        if user is None:
            return None
        if int(payload.get("ver", 0)) != int(user.token_version or 0):
            return None
        return user

    sess_uid = session.get("user_id")
    if sess_uid is not None:
        user = db.session.get(User, sess_uid)
        if user is not None and int(session.get("token_ver", 0)) == int(
            user.token_version or 0
        ):
            return user
    return None


def _extract_authenticated_user(*, missing_message: str) -> User:
    auth_header = request.headers.get("Authorization", "").strip()
    if auth_header.startswith("Bearer "):
        token = auth_header[7:].strip()
        if not token:
            raise AuthError(missing_message)

        payload = verify_auth_token(token)
        user = db.session.get(User, payload["sub"])
        if user is None:
            raise AuthError("Oturum geçersiz. Lütfen yeniden giriş yapın.")
        if int(payload.get("ver", 0)) != int(user.token_version or 0):
            raise AuthError(
                "Şifreniz güncellendiği için oturumunuz sonlandı. Lütfen yeniden giriş yapın."
            )
        return user

    sess_uid = session.get("user_id")
    if sess_uid is not None:
        user = db.session.get(User, sess_uid)
        if user is None or int(session.get("token_ver", 0)) != int(
            user.token_version or 0
        ):
            session.clear()
            raise AuthError("Oturum geçersiz. Lütfen yeniden giriş yapın.")
        return user

    raise AuthError(missing_message)


def require_auth(view_func: Callable) -> Callable:
    """Giriş yapmış herhangi bir kullanıcıyı (volunteer/admin) doğrular."""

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
    """Yönetici yetkisi gerektiren uçları imzalı token ile korur."""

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

    _bind_user_session(user)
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
        check_password_hash(_DUMMY_PASSWORD_HASH, password)
        raise AuthError("E-posta veya şifre hatalı.")

    if not user.check_password(password):
        raise AuthError("E-posta veya şifre hatalı.")

    _bind_user_session(user)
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


@auth_bp.patch("/auth/profile")
@limiter.limit("15 per minute")
@require_auth
def update_profile():
    user: User = g.current_user
    data = require_json_body(request)

    raw_name = data.get("name")
    raw_email = data.get("email")

    if raw_name is None and raw_email is None:
        raise ValidationError("Güncellenecek ad veya e-posta bilgisi gönderilmedi.")

    new_name = (
        validate_text(
            raw_name,
            "Ad Soyad",
            field="name",
            required=True,
            min_length=2,
            max_length=80,
        )
        if raw_name is not None
        else user.name
    )
    new_email = (
        validate_email(raw_email, field="email")
        if raw_email is not None
        else user.email
    )
    assert new_name is not None

    email_changed = new_email != user.email
    if email_changed:
        current_password = validate_password(
            data.get("current_password"),
            field="current_password",
            enforce_strength=False,
            min_length=1,
            max_length=128,
        )
        if not user.check_password(current_password):
            raise AuthError("Mevcut şifreniz hatalı.")

        conflict = User.query.filter(
            User.email == new_email,
            User.id != user.id,
        ).first()
        if conflict is not None:
            raise ConflictError("Bu e-posta adresi başka bir hesap tarafından kullanılıyor.")

    user.name = new_name
    user.email = new_email
    try:
        db.session.commit()
    except IntegrityError as exc:
        db.session.rollback()
        raise ConflictError(
            "Bu e-posta adresi başka bir hesap tarafından kullanılıyor."
        ) from exc

    _bind_user_session(user)
    token = generate_auth_token(user)
    return (
        jsonify(
            {
                "message": "Hesap bilgileriniz başarıyla güncellendi.",
                "token": token,
                "token_type": "Bearer",
                "expires_in": _get_token_max_age(),
                "user": user.to_dict(),
            }
        ),
        200,
    )


@auth_bp.post("/auth/change-password")
@limiter.limit("10 per minute")
@require_auth
def change_password():
    user: User = g.current_user
    data = require_json_body(request)

    current_password = validate_password(
        data.get("current_password"),
        field="current_password",
        enforce_strength=False,
        min_length=1,
        max_length=128,
    )
    if not user.check_password(current_password):
        raise AuthError("Mevcut şifreniz hatalı.")

    new_password = validate_password(
        data.get("new_password"),
        field="new_password",
        enforce_strength=True,
        min_length=8,
        max_length=128,
    )
    new_password_confirm = data.get("new_password_confirm")
    if (
        new_password_confirm is None
        or not isinstance(new_password_confirm, str)
        or not new_password_confirm
    ):
        raise ValidationError(
            "Yeni şifre tekrarı alanı zorunludur.",
            field="new_password_confirm",
        )
    if new_password != new_password_confirm:
        raise ValidationError(
            "Yeni şifreler birbiriyle eşleşmiyor.",
            field="new_password_confirm",
        )
    if user.check_password(new_password):
        raise ValidationError(
            "Yeni şifreniz mevcut şifrenizden farklı olmalıdır.",
            field="new_password",
        )

    user.set_password(new_password)
    user.bump_token_version()
    db.session.commit()

    _bind_user_session(user)
    new_token = generate_auth_token(user)
    return (
        jsonify(
            {
                "message": "Şifreniz başarıyla değiştirildi. Eski oturum anahtarları geçersiz kılındı.",
                "token": new_token,
                "token_type": "Bearer",
                "expires_in": _get_token_max_age(),
                "user": user.to_dict(),
            }
        ),
        200,
    )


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
