"""Besleme noktası bazlı gönüllü iletişim notları ve acil durum bildirim uçları."""

from __future__ import annotations

from flask import Blueprint, jsonify, request
from sqlalchemy import func

from app import db, limiter
from app.errors import NotFoundError
from app.models import FeedingPoint, VolunteerNote
from app.routes.auth import require_admin
from app.validators import (
    parse_pagination,
    require_json_body,
    validate_bool,
    validate_text,
)

notes_bp = Blueprint("notes", __name__, url_prefix="/api")

MAX_NOTE_MESSAGE_LENGTH = 500


@notes_bp.get("/points/<int:point_id>/notes")
def list_point_notes(point_id: int):
    point = db.session.get(FeedingPoint, point_id)
    if point is None:
        raise NotFoundError("Aradığınız besleme noktası bulunamadı.")

    page, per_page = parse_pagination(
        request.args,
        default_per_page=20,
        max_per_page=100,
    )

    query = (
        VolunteerNote.query.filter(VolunteerNote.point_id == point_id)
        .order_by(
            VolunteerNote.is_urgent.desc(),
            VolunteerNote.created_at.desc(),
            VolunteerNote.id.desc(),
        )
    )
    pagination = query.paginate(page=page, per_page=per_page, error_out=False)

    urgent_count = (
        db.session.query(func.count(VolunteerNote.id))
        .filter(
            VolunteerNote.point_id == point_id,
            VolunteerNote.is_urgent.is_(True),
        )
        .scalar()
        or 0
    )

    return (
        jsonify(
            {
                "point_id": point_id,
                "notes": [note.to_dict() for note in pagination.items],
                "urgent_count": int(urgent_count),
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


@notes_bp.post("/points/<int:point_id>/notes")
@limiter.limit("15 per minute")
def create_point_note(point_id: int):
    point = db.session.get(FeedingPoint, point_id)
    if point is None:
        raise NotFoundError("Not eklenecek besleme noktası bulunamadı.")

    data = require_json_body(request)

    author_name = validate_text(
        data.get("author_name"),
        "Gönüllü adı",
        field="author_name",
        required=True,
        min_length=2,
        max_length=100,
    )
    message_text = validate_text(
        data.get("message"),
        "Gönüllü notu",
        field="message",
        required=True,
        min_length=1,
        max_length=MAX_NOTE_MESSAGE_LENGTH,
        allow_multiline=True,
    )
    is_urgent = validate_bool(
        data.get("is_urgent"),
        "Acil durum (is_urgent)",
        field="is_urgent",
        default=False,
    )
    assert author_name is not None and message_text is not None

    note = VolunteerNote(
        point_id=point.id,
        author_name=author_name,
        message=message_text,
        is_urgent=is_urgent,
    )
    db.session.add(note)
    db.session.commit()

    success_message = (
        "Acil durum notu başarıyla eklendi."
        if is_urgent
        else "Gönüllü notu başarıyla eklendi."
    )
    return (
        jsonify(
            {
                "message": success_message,
                "note": note.to_dict(),
            }
        ),
        201,
    )


@notes_bp.delete("/notes/<int:note_id>")
@limiter.limit("30 per minute")
@require_admin
def delete_note(note_id: int):
    note = db.session.get(VolunteerNote, note_id)
    if note is None:
        raise NotFoundError("Silinecek gönüllü notu bulunamadı.")

    db.session.delete(note)
    db.session.commit()

    return (
        jsonify(
            {
                "message": "Gönüllü notu başarıyla silindi.",
                "deleted_id": note_id,
            }
        ),
        200,
    )
