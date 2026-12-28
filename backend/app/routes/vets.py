"""Belediye veteriner iletişim rehberi ve acil ihbar hattı REST API uçları."""

from __future__ import annotations

from flask import Blueprint, jsonify, request
from sqlalchemy import or_

from app import db, limiter
from app.data.turkiye_locations import find_canonical_city, turkish_lower
from app.errors import ConflictError, NotFoundError
from app.models import VetContact
from app.routes.auth import require_admin
from app.validators import (
    ValidationError,
    escape_like,
    parse_pagination,
    require_json_body,
    validate_phone,
    validate_text,
)

vets_bp = Blueprint("vets", __name__, url_prefix="/api/vets")

MAX_VET_ADDRESS_LENGTH = 400


@vets_bp.get("")
def list_vets():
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
    search_q = validate_text(
        request.args.get("q"),
        "Arama metni",
        field="q",
        required=False,
        min_length=1,
        max_length=100,
    )

    query = VetContact.query

    if city:
        canonical_city = find_canonical_city(city) or city
        query = query.filter(VetContact.city == canonical_city)
    if district:
        query = query.filter(
            VetContact.district.ilike(escape_like(district), escape="\\")
        )
    if search_q:
        pattern = f"%{escape_like(search_q)}%"
        query = query.filter(
            or_(
                VetContact.city.ilike(pattern, escape="\\"),
                VetContact.district.ilike(pattern, escape="\\"),
                VetContact.institution_name.ilike(pattern, escape="\\"),
                VetContact.phone.ilike(pattern, escape="\\"),
                VetContact.emergency_line.ilike(pattern, escape="\\"),
                VetContact.address.ilike(pattern, escape="\\"),
            )
        )

    query = query.order_by(
        VetContact.city.asc(),
        VetContact.district.asc(),
        VetContact.institution_name.asc(),
        VetContact.id.asc(),
    )

    pagination = query.paginate(page=page, per_page=per_page, error_out=False)

    return (
        jsonify(
            {
                "items": [vet.to_dict() for vet in pagination.items],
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


@vets_bp.post("")
@limiter.limit("10 per minute")
@require_admin
def create_vet():
    data = require_json_body(request)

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
    institution_name = validate_text(
        data.get("institution_name"),
        "Kurum adı",
        field="institution_name",
        required=True,
        min_length=3,
        max_length=180,
    )
    phone = validate_phone(
        data.get("phone"),
        "Telefon numarası",
        field="phone",
        required=True,
        max_length=30,
    )
    emergency_line = validate_phone(
        data.get("emergency_line"),
        "Acil ihbar hattı",
        field="emergency_line",
        required=False,
        max_length=30,
    )
    working_hours = validate_text(
        data.get("working_hours"),
        "Çalışma saatleri",
        field="working_hours",
        required=False,
        min_length=2,
        max_length=120,
    )
    address = validate_text(
        data.get("address"),
        "Adres",
        field="address",
        required=False,
        min_length=3,
        max_length=MAX_VET_ADDRESS_LENGTH,
        allow_multiline=True,
    )

    assert raw_city is not None and district is not None
    assert institution_name is not None and phone is not None

    canonical_city = find_canonical_city(raw_city)
    if canonical_city is None:
        raise ValidationError("Geçerli bir Türkiye ili seçiniz.", field="city")

    target_district = turkish_lower(district)
    target_institution = turkish_lower(institution_name)
    city_vets = VetContact.query.filter(VetContact.city == canonical_city).all()
    for existing in city_vets:
        if (
            turkish_lower(existing.district) == target_district
            and turkish_lower(existing.institution_name) == target_institution
        ):
            raise ConflictError(
                "Bu il ve ilçede aynı kurum adına sahip veteriner kaydı zaten mevcut."
            )

    vet = VetContact(
        city=canonical_city,
        district=district,
        institution_name=institution_name,
        phone=phone,
        emergency_line=emergency_line,
        working_hours=working_hours,
        address=address,
    )
    db.session.add(vet)
    db.session.commit()

    return (
        jsonify(
            {
                "message": "Belediye veteriner iletişim bilgisi başarıyla eklendi.",
                "vet": vet.to_dict(),
            }
        ),
        201,
    )


@vets_bp.delete("/<int:vet_id>")
@limiter.limit("20 per minute")
@require_admin
def delete_vet(vet_id: int):
    vet = db.session.get(VetContact, vet_id)
    if vet is None:
        raise NotFoundError("Silinecek veteriner kaydı bulunamadı.")

    db.session.delete(vet)
    db.session.commit()

    return (
        jsonify(
            {
                "message": "Belediye veteriner kaydı başarıyla silindi.",
                "deleted_id": vet_id,
            }
        ),
        200,
    )
