"""Yaralı hayvan tedavi destek anketi, veritabanı tabanlı fotoğraf yükleme ve katılım oyu REST API uçları."""

from __future__ import annotations

from decimal import Decimal
from typing import Any

from flask import Blueprint, current_app, g, jsonify, request
from sqlalchemy import case, func, or_
from sqlalchemy.orm import joinedload

from app import db, limiter
from app.data.turkiye_locations import find_canonical_city, turkish_lower
from app.errors import ConflictError, ForbiddenError, NotFoundError
from app.models import PollVote, TreatmentPoll, UploadedImage, User
from app.routes.auth import (
    get_optional_authenticated_user,
    require_admin,
    require_auth,
)
from app.validators import (
    ALLOWED_POLL_ANIMAL_TYPES,
    ALLOWED_POLL_STATUSES,
    ALLOWED_SUPPORT_TYPES,
    POLL_STATUS_ALIASES,
    WILDLIFE_ANIMAL_TYPES,
    ValidationError,
    escape_like,
    parse_optional_int,
    parse_pagination,
    require_json_body,
    sanitize_text,
    validate_bool,
    validate_choice,
    validate_decimal,
    validate_image_url,
    validate_phone,
    validate_text,
    validate_uploaded_image,
)

polls_bp = Blueprint("polls", __name__, url_prefix="/api/polls")

_ACTIVE_DB_STATUSES = ("aktif", "open")
_COMPLETED_DB_STATUSES = ("tamamlandi", "completed", "closed")
MAX_POLL_ANIMAL_INFO_LENGTH = 1000
MAX_VOTE_NOTE_LENGTH = 400

_CONTENT_TYPE_BY_EXT = {
    "jpg": "image/jpeg",
    "jpeg": "image/jpeg",
    "png": "image/png",
    "webp": "image/webp",
}


def _canonical_status(db_status: str) -> str:
    """Veritabanındaki durum değerini standart Türkçe duruma çevirir."""
    return "aktif" if db_status in _ACTIVE_DB_STATUSES else "tamamlandi"


def _normalize_poll_status(
    raw_value: Any,
    *,
    required: bool = False,
    default: str | None = None,
) -> str | None:
    """İstekten gelen anket durumunu ('aktif' / 'tamamlandi') doğrular ve normalize eder."""
    if raw_value is None or (isinstance(raw_value, str) and not raw_value.strip()):
        if default is not None:
            return default
        if required:
            raise ValidationError("Durum alanı zorunludur.", field="status")
        return None

    if not isinstance(raw_value, str):
        raise ValidationError("Durum alanı metin olmalıdır.", field="status")

    normalized_key = turkish_lower(sanitize_text(raw_value))
    mapped = POLL_STATUS_ALIASES.get(normalized_key)
    if mapped is None:
        options = ", ".join(ALLOWED_POLL_STATUSES)
        raise ValidationError(
            f"Durum için geçersiz değer. İzin verilen değerler: {options}.",
            field="status",
        )
    return mapped


def _empty_support_counts() -> dict[str, int]:
    return {support_type: 0 for support_type in ALLOWED_SUPPORT_TYPES}


def _calculate_progress_percent(pledged: float, estimated: float) -> float:
    """Tahmini masrafa göre taahhüt edilen destek yüzdesini (0-100 arası) hesaplar."""
    if estimated <= 0:
        return 100.0 if pledged > 0 else 0.0
    ratio = (pledged / estimated) * 100.0
    return round(min(max(ratio, 0.0), 100.0), 1)


def _can_manage_poll(poll: TreatmentPoll, user: User | None) -> bool:
    if user is None:
        return False
    if user.role == "admin":
        return True
    return poll.owner_id is not None and poll.owner_id == user.id


def _serialize_poll(
    poll: TreatmentPoll,
    *,
    participant_count: int,
    support_counts: dict[str, int],
    viewer: User | None = None,
) -> dict[str, Any]:
    include_contact_phones = viewer is not None
    data = poll.to_dict(include_contact_phones=include_contact_phones)
    data["status"] = _canonical_status(poll.status)
    estimated = data["estimated_cost"]
    pledged = data["pledged_amount"]
    data["participant_count"] = participant_count
    data["vote_count"] = participant_count
    data["progress_percent"] = _calculate_progress_percent(pledged, estimated)
    data["remaining_amount"] = round(max(0.0, estimated - pledged), 2)
    data["support_counts"] = support_counts
    data["can_manage"] = _can_manage_poll(poll, viewer)
    data["can_view_supporters"] = viewer is not None
    data["can_view_supporter_contacts"] = _can_manage_poll(poll, viewer)
    return data


def _fetch_vote_aggregates(
    poll_ids: list[int],
) -> tuple[dict[int, int], dict[int, dict[str, int]]]:
    """Verilen anket kimlikleri için katılım sayılarını tekil toplu sorguda (N+1 önleyerek) çeker."""
    participant_counts: dict[int, int] = {pid: 0 for pid in poll_ids}
    support_counts_map: dict[int, dict[str, int]] = {
        pid: _empty_support_counts() for pid in poll_ids
    }
    if not poll_ids:
        return participant_counts, support_counts_map

    rows = (
        db.session.query(
            PollVote.poll_id,
            PollVote.support_type,
            func.count(PollVote.id),
        )
        .filter(PollVote.poll_id.in_(poll_ids))
        .group_by(PollVote.poll_id, PollVote.support_type)
        .all()
    )
    for pid, support_type, count in rows:
        cnt = int(count or 0)
        participant_counts[pid] = participant_counts.get(pid, 0) + cnt
        if support_type in support_counts_map[pid]:
            support_counts_map[pid][support_type] = cnt

    return participant_counts, support_counts_map


@polls_bp.get("")
def list_polls():
    viewer = get_optional_authenticated_user()
    page, per_page = parse_pagination(
        request.args,
        default_per_page=12,
        max_per_page=100,
    )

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
    status = _normalize_poll_status(request.args.get("status"), required=False)
    animal_type = validate_choice(
        request.args.get("animal_type"),
        "Hayvan türü",
        ALLOWED_POLL_ANIMAL_TYPES,
        field="animal_type",
        required=False,
    )
    owner_id = parse_optional_int(
        request.args.get("owner_id"),
        "İlan sahibi kimliği (owner_id)",
        field="owner_id",
        min_value=1,
    )
    raw_mine = request.args.get("mine")
    mine_only = (
        validate_bool(raw_mine, "Kendi ilanlarım filtresi", field="mine")
        if raw_mine is not None and str(raw_mine).strip() != ""
        else False
    )
    raw_is_wildlife = request.args.get("is_wildlife")
    is_wildlife = (
        validate_bool(raw_is_wildlife, "Yaban hayatı filtresi", field="is_wildlife")
        if raw_is_wildlife is not None and str(raw_is_wildlife).strip() != ""
        else None
    )
    search_q = validate_text(
        request.args.get("q"),
        "Arama metni",
        field="q",
        required=False,
        min_length=1,
        max_length=100,
    )

    query = TreatmentPoll.query

    if mine_only:
        if viewer is None:
            return (
                jsonify(
                    {
                        "items": [],
                        "pagination": {
                            "page": page,
                            "per_page": per_page,
                            "total": 0,
                            "pages": 0,
                            "has_next": False,
                            "has_prev": False,
                        },
                    }
                ),
                200,
            )
        query = query.filter(TreatmentPoll.owner_id == viewer.id)
    elif owner_id is not None:
        query = query.filter(TreatmentPoll.owner_id == owner_id)

    if city:
        canonical_city = find_canonical_city(city) or city
        query = query.filter(TreatmentPoll.city == canonical_city)
    if district:
        query = query.filter(
            TreatmentPoll.district.ilike(escape_like(district), escape="\\")
        )
    if animal_type:
        query = query.filter(TreatmentPoll.animal_type == animal_type)
    if is_wildlife is not None:
        query = query.filter(TreatmentPoll.is_wildlife.is_(is_wildlife))
    if status == "aktif":
        query = query.filter(TreatmentPoll.status.in_(_ACTIVE_DB_STATUSES))
    elif status == "tamamlandi":
        query = query.filter(TreatmentPoll.status.in_(_COMPLETED_DB_STATUSES))
    if search_q:
        pattern = f"%{escape_like(search_q)}%"
        query = query.filter(
            or_(
                TreatmentPoll.title.ilike(pattern, escape="\\"),
                TreatmentPoll.city.ilike(pattern, escape="\\"),
                TreatmentPoll.district.ilike(pattern, escape="\\"),
                TreatmentPoll.animal_info.ilike(pattern, escape="\\"),
                TreatmentPoll.clinic_name.ilike(pattern, escape="\\"),
                TreatmentPoll.location_detail.ilike(pattern, escape="\\"),
            )
        )

    status_priority = case(
        (TreatmentPoll.status.in_(_ACTIVE_DB_STATUSES), 0),
        else_=1,
    )
    query = query.order_by(
        status_priority.asc(),
        TreatmentPoll.created_at.desc(),
        TreatmentPoll.id.desc(),
    )

    pagination = query.paginate(page=page, per_page=per_page, error_out=False)
    polls = pagination.items
    poll_ids = [poll.id for poll in polls]

    participant_counts, support_counts_map = _fetch_vote_aggregates(poll_ids)

    items = [
        _serialize_poll(
            poll,
            participant_count=participant_counts.get(poll.id, 0),
            support_counts=support_counts_map.get(poll.id, _empty_support_counts()),
            viewer=viewer,
        )
        for poll in polls
    ]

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


@polls_bp.get("/mine")
@require_auth
def list_my_polls():
    current_user: User = g.current_user
    page, per_page = parse_pagination(
        request.args,
        default_per_page=20,
        max_per_page=100,
    )
    query = TreatmentPoll.query.filter(
        TreatmentPoll.owner_id == current_user.id
    ).order_by(TreatmentPoll.created_at.desc(), TreatmentPoll.id.desc())

    pagination = query.paginate(page=page, per_page=per_page, error_out=False)
    polls = pagination.items
    poll_ids = [poll.id for poll in polls]
    participant_counts, support_counts_map = _fetch_vote_aggregates(poll_ids)

    items = [
        _serialize_poll(
            poll,
            participant_count=participant_counts.get(poll.id, 0),
            support_counts=support_counts_map.get(poll.id, _empty_support_counts()),
            viewer=current_user,
        )
        for poll in polls
    ]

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


@polls_bp.get("/<int:poll_id>")
def get_poll_detail(poll_id: int):
    viewer = get_optional_authenticated_user()
    poll = (
        TreatmentPoll.query.options(joinedload(TreatmentPoll.votes))
        .filter(TreatmentPoll.id == poll_id)
        .first()
    )
    if poll is None:
        raise NotFoundError("Aradığınız tedavi destek anketi bulunamadı.")

    support_counts = _empty_support_counts()
    for vote in poll.votes:
        if vote.support_type in support_counts:
            support_counts[vote.support_type] += 1

    data = _serialize_poll(
        poll,
        participant_count=len(poll.votes),
        support_counts=support_counts,
        viewer=viewer,
    )
    # Destekçi bilgileri yalnızca giriş yapanlara döner; destekçi iletişimini yalnızca ilan sahibi ve admin görür
    if viewer is None:
        data["votes"] = []
        data["votes_hidden"] = True
    else:
        can_see_supporter_contact = _can_manage_poll(poll, viewer)
        data["votes"] = [
            vote.to_dict(include_contact_info=can_see_supporter_contact)
            for vote in poll.votes[:50]
        ]
        data["votes_hidden"] = False
    return jsonify(data), 200


def _save_uploaded_poll_image(
    file_storage: Any,
    *,
    uploader_id: int | None = None,
) -> str:
    """Doğrulanmış görseli kalıcı olması için veritabanındaki uploaded_images tablosuna kaydeder."""
    max_bytes = int(current_app.config.get("MAX_IMAGE_UPLOAD_BYTES", 4 * 1024 * 1024))
    safe_filename, content = validate_uploaded_image(
        file_storage,
        field="image",
        max_bytes=max_bytes,
    )
    ext = safe_filename.rsplit(".", 1)[-1].lower()
    content_type = _CONTENT_TYPE_BY_EXT.get(ext, "image/jpeg")

    record = UploadedImage(
        filename=safe_filename,
        content_type=content_type,
        data=content,
        size_bytes=len(content),
        uploader_id=uploader_id,
    )
    db.session.add(record)
    db.session.flush()
    return f"/api/uploads/{safe_filename}"


@polls_bp.post("/upload")
@limiter.limit("15 per minute")
@require_auth
def upload_poll_image():
    current_user: User = g.current_user
    uploaded_file = request.files.get("image") or request.files.get("file")
    image_url = _save_uploaded_poll_image(
        uploaded_file,
        uploader_id=current_user.id,
    )
    db.session.commit()
    return (
        jsonify(
            {
                "message": "İlan fotoğrafı başarıyla yüklendi.",
                "image_url": image_url,
            }
        ),
        201,
    )


@polls_bp.post("")
@limiter.limit("10 per minute")
@require_auth
def create_poll():
    current_user: User = g.current_user
    content_type = (request.content_type or "").lower()
    uploaded_image_url: str | None = None

    if content_type.startswith("multipart/form-data"):
        data: dict[str, Any] = {key: val for key, val in request.form.items()}
        uploaded_file = request.files.get("image") or request.files.get("file")
        if uploaded_file is not None and getattr(uploaded_file, "filename", ""):
            uploaded_image_url = _save_uploaded_poll_image(
                uploaded_file,
                uploader_id=current_user.id,
            )
    else:
        data = require_json_body(request)

    title = validate_text(
        data.get("title"),
        "Anket başlığı",
        field="title",
        required=True,
        min_length=3,
        max_length=180,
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
    animal_type = validate_choice(
        data.get("animal_type"),
        "Hayvan türü",
        ALLOWED_POLL_ANIMAL_TYPES,
        field="animal_type",
        required=False,
        default="kedi",
    )
    animal_info = validate_text(
        data.get("animal_info"),
        "Hayvan ve durum bilgisi",
        field="animal_info",
        required=True,
        min_length=5,
        max_length=MAX_POLL_ANIMAL_INFO_LENGTH,
        allow_multiline=True,
    )
    estimated_cost = validate_decimal(
        data.get("estimated_cost"),
        "Tahmini tedavi masrafı",
        field="estimated_cost",
        required=True,
        min_value=Decimal("0.00"),
        max_value=Decimal("99999999.99"),
    )
    image_url = uploaded_image_url or validate_image_url(
        data.get("image_url"),
        field="image_url",
    )
    contact_phone = validate_phone(
        data.get("contact_phone"),
        "İletişim telefonu",
        field="contact_phone",
        required=False,
        max_length=30,
    )
    clinic_name = validate_text(
        data.get("clinic_name"),
        "Veteriner kliniği adı",
        field="clinic_name",
        required=False,
        min_length=2,
        max_length=150,
    )
    clinic_phone = validate_phone(
        data.get("clinic_phone"),
        "Klinik telefonu",
        field="clinic_phone",
        required=False,
        max_length=30,
    )
    location_detail = validate_text(
        data.get("location_detail"),
        "Bulunma / teslim konumu tarifi",
        field="location_detail",
        required=False,
        min_length=2,
        max_length=300,
    )

    assert title is not None and raw_city is not None
    assert district is not None and animal_info is not None
    assert animal_type is not None

    is_wildlife = validate_bool(
        data.get("is_wildlife"),
        "Yaban hayatı durumu",
        field="is_wildlife",
        default=(animal_type in WILDLIFE_ANIMAL_TYPES),
    )

    canonical_city = find_canonical_city(raw_city)
    if canonical_city is None:
        raise ValidationError("Geçerli bir Türkiye ili seçiniz.", field="city")

    # İlan sahibi adı ve kimliği oturumdan alınır; clinic_verified istemciden kabul edilmez, her zaman False başlar
    poll = TreatmentPoll(
        owner_id=current_user.id,
        title=title,
        city=canonical_city,
        district=district,
        animal_type=animal_type,
        image_url=image_url,
        is_wildlife=is_wildlife,
        clinic_verified=False,
        is_sample=False,
        animal_info=animal_info,
        estimated_cost=estimated_cost,
        pledged_amount=Decimal("0.00"),
        status="aktif",
        contact_name=current_user.name,
        contact_phone=contact_phone,
        clinic_name=clinic_name,
        clinic_phone=clinic_phone,
        location_detail=location_detail,
    )
    db.session.add(poll)
    db.session.commit()

    return (
        jsonify(
            {
                "message": "Tedavi destek anketi başarıyla oluşturuldu.",
                "poll": _serialize_poll(
                    poll,
                    participant_count=0,
                    support_counts=_empty_support_counts(),
                    viewer=current_user,
                ),
            }
        ),
        201,
    )


@polls_bp.post("/<int:poll_id>/vote")
@limiter.limit("20 per minute")
@require_auth
def vote_poll(poll_id: int):
    current_user: User = g.current_user
    poll = db.session.get(TreatmentPoll, poll_id)
    if poll is None:
        raise NotFoundError("Destek verilecek tedavi anketi bulunamadı.")

    if _canonical_status(poll.status) != "aktif":
        raise ConflictError(
            "Bu tedavi destek anketi tamamlandığı için yeni destek eklenemez."
        )

    data = require_json_body(request)

    support_type = validate_choice(
        data.get("support_type"),
        "Destek türü",
        ALLOWED_SUPPORT_TYPES,
        field="support_type",
        required=True,
    )
    pledge_amount = validate_decimal(
        data.get("pledge_amount"),
        "Taahhüt tutarı",
        field="pledge_amount",
        required=False,
        min_value=Decimal("0.00"),
        max_value=Decimal("99999999.99"),
        default=Decimal("0.00"),
    )
    note = validate_text(
        data.get("note"),
        "Destek notu",
        field="note",
        required=False,
        min_length=1,
        max_length=MAX_VOTE_NOTE_LENGTH,
        allow_multiline=True,
    )
    contact_info = validate_text(
        data.get("contact_info"),
        "İletişim bilgisi",
        field="contact_info",
        required=False,
        min_length=3,
        max_length=150,
    )

    assert support_type is not None

    if support_type == "maddi_destek" and pledge_amount <= Decimal("0.00"):
        raise ValidationError(
            "Maddi destek seçildiğinde taahhüt tutarı 0'dan büyük olmalıdır.",
            field="pledge_amount",
        )

    vote = PollVote(
        poll_id=poll.id,
        user_id=current_user.id,
        volunteer_name=current_user.name,
        support_type=support_type,
        pledge_amount=pledge_amount,
        note=note,
        contact_info=contact_info,
    )
    db.session.add(vote)
    db.session.flush()

    total_pledged = (
        db.session.query(func.coalesce(func.sum(PollVote.pledge_amount), 0))
        .filter(PollVote.poll_id == poll.id)
        .scalar()
    )
    poll.pledged_amount = Decimal(str(total_pledged)).quantize(Decimal("0.01"))
    db.session.commit()

    participant_counts, support_counts_map = _fetch_vote_aggregates([poll.id])
    include_contact = _can_manage_poll(poll, current_user) or (
        vote.user_id == current_user.id
    )

    return (
        jsonify(
            {
                "message": "Desteğiniz kaydedildi. Dayanışmanız için teşekkürler!",
                "vote": vote.to_dict(include_contact_info=include_contact),
                "poll": _serialize_poll(
                    poll,
                    participant_count=participant_counts.get(poll.id, 0),
                    support_counts=support_counts_map.get(
                        poll.id, _empty_support_counts()
                    ),
                    viewer=current_user,
                ),
            }
        ),
        201,
    )


@polls_bp.patch("/<int:poll_id>/verify")
@limiter.limit("20 per minute")
@require_admin
def verify_poll_clinic(poll_id: int):
    current_user: User = g.current_user
    poll = db.session.get(TreatmentPoll, poll_id)
    if poll is None:
        raise NotFoundError("Güncellenecek tedavi anketi bulunamadı.")

    raw_body = request.get_data(as_text=True).strip()
    data = require_json_body(request) if raw_body else {}
    verified = validate_bool(
        data.get("clinic_verified"),
        "Klinik onay durumu",
        field="clinic_verified",
        default=True,
    )
    poll.clinic_verified = verified
    db.session.commit()

    participant_counts, support_counts_map = _fetch_vote_aggregates([poll.id])
    msg = (
        "İlan klinik teyitli olarak onaylandı."
        if verified
        else "İlanın klinik teyit onayı kaldırıldı."
    )
    return (
        jsonify(
            {
                "message": msg,
                "poll": _serialize_poll(
                    poll,
                    participant_count=participant_counts.get(poll.id, 0),
                    support_counts=support_counts_map.get(
                        poll.id, _empty_support_counts()
                    ),
                    viewer=current_user,
                ),
            }
        ),
        200,
    )


@polls_bp.patch("/<int:poll_id>/status")
@limiter.limit("20 per minute")
@require_auth
def update_poll_status(poll_id: int):
    current_user: User = g.current_user
    poll = db.session.get(TreatmentPoll, poll_id)
    if poll is None:
        raise NotFoundError("Güncellenecek tedavi anketi bulunamadı.")

    is_admin = current_user.role == "admin"
    is_owner = poll.owner_id is not None and poll.owner_id == current_user.id
    if not (is_admin or is_owner):
        raise ForbiddenError(
            "Bu ilanın durumunu yalnızca ilan sahibi veya yönetici güncelleyebilir."
        )

    raw_body = request.get_data(as_text=True).strip()
    if raw_body:
        data = require_json_body(request)
    else:
        data = {}

    new_status = _normalize_poll_status(
        data.get("status"),
        required=False,
        default="tamamlandi",
    )
    assert new_status is not None

    if not is_admin and new_status != "tamamlandi":
        raise ForbiddenError(
            "Tamamlanan bir ilanı yeniden aktif duruma yalnızca yönetici getirebilir."
        )

    poll.status = new_status
    db.session.commit()

    participant_counts, support_counts_map = _fetch_vote_aggregates([poll.id])
    message = (
        "Tedavi destek anketi 'Tedavi Tamamlandı' olarak kapatıldı."
        if new_status == "tamamlandi"
        else "Tedavi destek anketi yeniden aktif duruma getirildi."
    )

    return (
        jsonify(
            {
                "message": message,
                "poll": _serialize_poll(
                    poll,
                    participant_count=participant_counts.get(poll.id, 0),
                    support_counts=support_counts_map.get(
                        poll.id, _empty_support_counts()
                    ),
                    viewer=current_user,
                ),
            }
        ),
        200,
    )


@polls_bp.delete("/<int:poll_id>")
@limiter.limit("20 per minute")
@require_auth
def delete_poll(poll_id: int):
    current_user: User = g.current_user
    poll = db.session.get(TreatmentPoll, poll_id)
    if poll is None:
        raise NotFoundError("Silinecek tedavi anketi bulunamadı.")

    if not _can_manage_poll(poll, current_user):
        raise ForbiddenError(
            "Bu tedavi ilanını yalnızca ilan sahibi veya yönetici silebilir."
        )

    old_image_url = poll.image_url or ""
    db.session.delete(poll)

    if old_image_url.startswith("/api/uploads/poll_"):
        filename = old_image_url.rsplit("/", 1)[-1]
        other_ref = TreatmentPoll.query.filter(
            TreatmentPoll.id != poll_id,
            TreatmentPoll.image_url == old_image_url,
        ).first()
        if other_ref is None:
            UploadedImage.query.filter_by(filename=filename).delete(
                synchronize_session=False
            )

    db.session.commit()

    return (
        jsonify(
            {
                "message": "Tedavi destek anketi başarıyla silindi.",
                "deleted_id": poll_id,
            }
        ),
        200,
    )
