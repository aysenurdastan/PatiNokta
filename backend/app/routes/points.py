"""Besleme noktaları CRUD, filtreleme, besleme kaydı ve 12 saat otomatik sıfırlama uçları."""

from __future__ import annotations

from flask import Blueprint, current_app, g, jsonify, request
from sqlalchemy import case, func, or_
from sqlalchemy.orm import joinedload

from app import db, limiter
from app.data.turkiye_locations import (
    ensure_location_exists,
    find_canonical_city,
)
from app.errors import ForbiddenError, NotFoundError
from app.models import FeedingLog, FeedingPoint, VolunteerNote, utc_now
from app.routes.auth import require_auth
from app.validators import (
    ALLOWED_ANIMAL_TYPES,
    ALLOWED_DENSITIES,
    ALLOWED_POINT_STATUSES,
    ValidationError,
    parse_pagination,
    require_json_body,
    validate_choice,
    validate_text,
)

points_bp = Blueprint("points", __name__, url_prefix="/api/points")


def _escape_like(term: str) -> str:
    return term.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_")


def _reset_expired_points() -> int:
    reset_hours = int(current_app.config.get("FEEDING_RESET_HOURS", 12))
    return FeedingPoint.reset_expired(reset_hours=reset_hours)


@points_bp.get("")
def list_points():
    _reset_expired_points()

    page, per_page = parse_pagination(request.args, default_per_page=12, max_per_page=100)

    city = validate_text(
        request.args.get("city"),
        "İl",
        field="city",
        required=False,
        min_length=1,
        max_length=60,
    )
    district = validate_text(
        request.args.get("district"),
        "İlçe",
        field="district",
        required=False,
        min_length=1,
        max_length=80,
    )
    neighborhood = validate_text(
        request.args.get("neighborhood"),
        "Mahalle",
        field="neighborhood",
        required=False,
        min_length=1,
        max_length=120,
    )
    status = validate_choice(
        request.args.get("status"),
        "Durum",
        ALLOWED_POINT_STATUSES,
        field="status",
        required=False,
    )
    density = validate_choice(
        request.args.get("density"),
        "Yoğunluk",
        ALLOWED_DENSITIES,
        field="density",
        required=False,
    )
    animal_type = validate_choice(
        request.args.get("animal_type"),
        "Hayvan türü",
        ALLOWED_ANIMAL_TYPES,
        field="animal_type",
        required=False,
    )
    search_q = validate_text(
        request.args.get("q"),
        "Arama metni",
        field="q",
        required=False,
        min_length=1,
        max_length=100,
    )

    query = FeedingPoint.query

    if city:
        canonical_city = find_canonical_city(city) or city
        query = query.filter(FeedingPoint.city == canonical_city)
    if district:
        query = query.filter(FeedingPoint.district.ilike(_escape_like(district), escape="\\"))
    if neighborhood:
        query = query.filter(
            FeedingPoint.neighborhood.ilike(_escape_like(neighborhood), escape="\\")
        )
    if status:
        query = query.filter(FeedingPoint.status == status)
    if density:
        query = query.filter(FeedingPoint.density == density)
    if animal_type:
        query = query.filter(FeedingPoint.animal_type == animal_type)
    if search_q:
        pattern = f"%{_escape_like(search_q)}%"
        query = query.filter(
            or_(
                FeedingPoint.title.ilike(pattern, escape="\\"),
                FeedingPoint.city.ilike(pattern, escape="\\"),
                FeedingPoint.district.ilike(pattern, escape="\\"),
                FeedingPoint.neighborhood.ilike(pattern, escape="\\"),
                FeedingPoint.address_note.ilike(pattern, escape="\\"),
            )
        )

    # Besleme bekleyen noktalar öncelikli, ardından en yeni eklenenler
    status_priority = case((FeedingPoint.status == "needs_food", 0), else_=1)
    query = query.order_by(status_priority.asc(), FeedingPoint.created_at.desc())

    pagination = query.paginate(page=page, per_page=per_page, error_out=False)
    points = pagination.items
    point_ids = [point.id for point in points]

    # N+1 sorgu önleme: sayfadaki tüm noktaların sayaçlarını tekil toplu sorgularla çek
    feeding_counts: dict[int, int] = {}
    note_counts: dict[int, tuple[int, int]] = {}

    if point_ids:
        feed_rows = (
            db.session.query(FeedingLog.point_id, func.count(FeedingLog.id))
            .filter(FeedingLog.point_id.in_(point_ids))
            .group_by(FeedingLog.point_id)
            .all()
        )
        feeding_counts = {pid: int(cnt) for pid, cnt in feed_rows}

        note_rows = (
            db.session.query(
                VolunteerNote.point_id,
                func.count(VolunteerNote.id),
                func.coalesce(
                    func.sum(case((VolunteerNote.is_urgent.is_(True), 1), else_=0)),
                    0,
                ),
            )
            .filter(VolunteerNote.point_id.in_(point_ids))
            .group_by(VolunteerNote.point_id)
            .all()
        )
        note_counts = {pid: (int(total), int(urgent)) for pid, total, urgent in note_rows}

    items = []
    for point in points:
        item = point.to_dict()
        n_total, n_urgent = note_counts.get(point.id, (0, 0))
        item["feeding_count"] = feeding_counts.get(point.id, 0)
        item["note_count"] = n_total
        item["urgent_note_count"] = n_urgent
        items.append(item)

    return (
        jsonify(
            {
                "items": items,
                "pagination": {
                    "page": pagination.page,
                    "per_page": pagination.per_page,
                    "total": pagination.total,
                    "pages": pagination.pages,
                    "has_next": pagination.has_next,
                    "has_prev": pagination.has_prev,
                },
            }
        ),
        200,
    )


@points_bp.get("/<int:point_id>")
def get_point_detail(point_id: int):
    _reset_expired_points()

    point = (
        FeedingPoint.query.options(
            joinedload(FeedingPoint.feeding_logs),
            joinedload(FeedingPoint.volunteer_notes),
        )
        .filter(FeedingPoint.id == point_id)
        .first()
    )
    if point is None:
        raise NotFoundError("Aradığınız besleme noktası bulunamadı.")

    data = point.to_dict()
    logs = point.feeding_logs[:20]
    notes = sorted(
        point.volunteer_notes,
        key=lambda n: (not n.is_urgent, -(n.id or 0)),
    )[:20]
    data["feeding_count"] = len(point.feeding_logs)
    data["note_count"] = len(point.volunteer_notes)
    data["urgent_note_count"] = sum(1 for note in point.volunteer_notes if note.is_urgent)
    data["feeding_logs"] = [log.to_dict() for log in logs]
    data["volunteer_notes"] = [note.to_dict() for note in notes]
    return jsonify(data), 200


@points_bp.post("")
@limiter.limit("15 per minute")
@require_auth
def create_point():
    current_user = g.current_user
    data = require_json_body(request)

    title = validate_text(
        data.get("title"),
        "Nokta başlığı",
        field="title",
        required=True,
        min_length=3,
        max_length=150,
    )
    raw_city = validate_text(
        data.get("city"),
        "İl",
        field="city",
        required=True,
        min_length=2,
        max_length=60,
    )
    district = validate_text(
        data.get("district"),
        "İlçe",
        field="district",
        required=True,
        min_length=2,
        max_length=80,
    )
    neighborhood = validate_text(
        data.get("neighborhood"),
        "Mahalle / Bölge",
        field="neighborhood",
        required=True,
        min_length=2,
        max_length=120,
    )
    address_note = validate_text(
        data.get("address_note"),
        "Adres / konum tarifi",
        field="address_note",
        required=False,
        min_length=1,
        max_length=500,
        allow_multiline=True,
    )
    animal_type = validate_choice(
        data.get("animal_type"),
        "Hayvan türü",
        ALLOWED_ANIMAL_TYPES,
        field="animal_type",
        required=False,
        default="karma",
    )
    density = validate_choice(
        data.get("density"),
        "Yoğunluk",
        ALLOWED_DENSITIES,
        field="density",
        required=False,
        default="orta",
    )

    assert title is not None and raw_city is not None
    assert district is not None and neighborhood is not None
    assert animal_type is not None and density is not None

    canonical_city = find_canonical_city(raw_city)
    if canonical_city is None:
        raise ValidationError("Geçerli bir Türkiye ili seçiniz.", field="city")

    # Kullanıcı yeni ilçe/mahalle girdiyse locations tablosuna otomatik ekle
    location, location_created = ensure_location_exists(
        canonical_city,
        district,
        neighborhood,
        is_custom=True,
    )

    point = FeedingPoint(
        title=title,
        city=location.city,
        district=location.district,
        neighborhood=location.neighborhood,
        address_note=address_note,
        animal_type=animal_type,
        density=density,
        status="needs_food",
        owner_id=current_user.id,
    )
    db.session.add(point)
    db.session.commit()

    return (
        jsonify(
            {
                "message": "Besleme noktası başarıyla eklendi.",
                "point": point.to_dict(),
                "location_created": location_created,
            }
        ),
        201,
    )


@points_bp.post("/<int:point_id>/feed")
@limiter.limit("20 per minute")
@require_auth
def feed_point(point_id: int):
    current_user = g.current_user
    point = db.session.get(FeedingPoint, point_id)
    if point is None:
        raise NotFoundError("Besleme yapılacak nokta bulunamadı.")

    raw_body = request.get_data(as_text=True).strip()
    if raw_body:
        data = require_json_body(request)
    else:
        data = {}

    food_type = validate_text(
        data.get("food_type"),
        "Mama türü",
        field="food_type",
        required=False,
        min_length=2,
        max_length=60,
        default="Kuru Mama",
    )
    note = validate_text(
        data.get("note"),
        "Besleme notu",
        field="note",
        required=False,
        min_length=1,
        max_length=400,
        allow_multiline=True,
    )
    assert food_type is not None

    now = utc_now()
    point.status = "fed"
    point.last_fed_at = now

    feeding_log = FeedingLog(
        point_id=point.id,
        user_id=current_user.id,
        volunteer_name=current_user.name,
        food_type=food_type,
        note=note,
        fed_at=now,
    )
    db.session.add(feeding_log)
    db.session.commit()

    return (
        jsonify(
            {
                "message": "Besleme kaydı oluşturuldu. Emeğiniz için teşekkürler!",
                "point": point.to_dict(),
                "feeding_log": feeding_log.to_dict(),
            }
        ),
        201,
    )


@points_bp.delete("/<int:point_id>")
@limiter.limit("20 per minute")
@require_auth
def delete_point(point_id: int):
    current_user = g.current_user
    point = db.session.get(FeedingPoint, point_id)
    if point is None:
        raise NotFoundError("Silinecek besleme noktası bulunamadı.")

    is_admin = current_user.role == "admin"
    is_owner = point.owner_id is not None and point.owner_id == current_user.id
    if not (is_admin or is_owner):
        raise ForbiddenError(
            "Bu besleme noktasını yalnızca ekleyen gönüllü veya yönetici silebilir."
        )

    db.session.delete(point)
    db.session.commit()

    return (
        jsonify(
            {
                "message": "Besleme noktası başarıyla silindi.",
                "deleted_id": point_id,
            }
        ),
        200,
    )
