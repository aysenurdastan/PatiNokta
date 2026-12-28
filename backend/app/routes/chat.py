"""Gönüllü sohbet (chat) odası mesajlaşma ve moderasyon uçları."""

from __future__ import annotations

from typing import Any

from flask import Blueprint, g, jsonify, request

from app import db, limiter
from app.data.turkiye_locations import find_canonical_city, turkish_lower
from app.errors import ForbiddenError, NotFoundError
from app.models import ChatMessage
from app.routes.auth import require_auth
from app.validators import (
    ValidationError,
    parse_optional_int,
    require_json_body,
    validate_text,
)

chat_bp = Blueprint("chat", __name__, url_prefix="/api/chat")

DEFAULT_CHAT_ROOM = "Genel"
MAX_CHAT_FETCH_LIMIT = 50
MAX_CHAT_MESSAGE_LENGTH = 500


def _normalize_room_city(raw_room: Any) -> str:
    """Sohbet odası adını ('Genel' veya 81 Türkiye ilinden biri) doğrular ve standartlaştırır."""
    cleaned = validate_text(
        raw_room,
        "Sohbet odası",
        field="room_city",
        required=False,
        min_length=2,
        max_length=60,
        default=DEFAULT_CHAT_ROOM,
    )
    assert cleaned is not None

    if turkish_lower(cleaned) == "genel":
        return DEFAULT_CHAT_ROOM

    canonical_city = find_canonical_city(cleaned)
    if canonical_city is None:
        raise ValidationError(
            "Geçerli bir sohbet odası ('Genel' veya bir Türkiye ili) seçiniz.",
            field="room_city",
        )
    return canonical_city


@chat_bp.get("/messages")
def list_chat_messages():
    room_city = _normalize_room_city(request.args.get("room_city"))
    after_id = parse_optional_int(
        request.args.get("after_id"),
        "Son mesaj kimliği (after_id)",
        field="after_id",
        min_value=0,
    )
    limit = parse_optional_int(
        request.args.get("limit"),
        "Mesaj limiti (limit)",
        field="limit",
        min_value=1,
        max_value=MAX_CHAT_FETCH_LIMIT,
        default=MAX_CHAT_FETCH_LIMIT,
    )
    assert limit is not None

    base_query = ChatMessage.query.filter(ChatMessage.room_city == room_city)

    if after_id is not None:
        rows = (
            base_query.filter(ChatMessage.id > after_id)
            .order_by(ChatMessage.id.asc())
            .limit(limit)
            .all()
        )
    else:
        rows = base_query.order_by(ChatMessage.id.desc()).limit(limit).all()
        rows.reverse()

    messages = [row.to_dict() for row in rows]
    last_id = rows[-1].id if rows else after_id

    return (
        jsonify(
            {
                "room_city": room_city,
                "messages": messages,
                "total": len(messages),
                "last_id": last_id,
            }
        ),
        200,
    )


@chat_bp.post("/messages")
@limiter.limit("10 per minute")
@require_auth
def create_chat_message():
    current_user = g.current_user
    data = require_json_body(request)

    room_city = _normalize_room_city(data.get("room_city"))
    message_text = validate_text(
        data.get("message"),
        "Sohbet mesajı",
        field="message",
        required=True,
        min_length=1,
        max_length=MAX_CHAT_MESSAGE_LENGTH,
        allow_multiline=True,
    )
    assert message_text is not None

    chat_message = ChatMessage(
        user_id=current_user.id,
        room_city=room_city,
        sender_name=current_user.name,
        message=message_text,
    )
    db.session.add(chat_message)
    db.session.commit()

    return (
        jsonify(
            {
                "message": "Mesajınız gönderildi.",
                "chat_message": chat_message.to_dict(),
            }
        ),
        201,
    )


@chat_bp.delete("/messages/<int:message_id>")
@limiter.limit("30 per minute")
@require_auth
def delete_chat_message(message_id: int):
    current_user = g.current_user
    chat_message = db.session.get(ChatMessage, message_id)
    if chat_message is None:
        raise NotFoundError("Silinecek sohbet mesajı bulunamadı.")

    is_admin = current_user.role == "admin"
    is_owner = (
        chat_message.user_id is not None and chat_message.user_id == current_user.id
    )
    if not (is_admin or is_owner):
        raise ForbiddenError(
            "Bu mesajı yalnızca gönderen gönüllü veya yönetici silebilir."
        )

    db.session.delete(chat_message)
    db.session.commit()

    return (
        jsonify(
            {
                "message": "Sohbet mesajı başarıyla silindi.",
                "deleted_id": message_id,
            }
        ),
        200,
    )
