"""Türkiye il/ilçe/mahalle konum listeleme ve dinamik konum ekleme uçları."""

from __future__ import annotations

from flask import Blueprint, jsonify, request

from app import db, limiter
from app.data.turkiye_locations import (
    TURKIYE_CITIES,
    ensure_location_exists,
    find_canonical_city,
    turkish_lower,
    turkish_sort_key,
)
from app.errors import ConflictError
from app.models import Location
from app.routes.auth import require_auth
from app.validators import ValidationError, require_json_body, validate_text

locations_bp = Blueprint("locations", __name__, url_prefix="/api/locations")


@locations_bp.get("/cities")
def list_cities():
    rows = db.session.query(Location.city).distinct().all()
    cities = sorted({row[0] for row in rows}, key=turkish_sort_key)
    if not cities:
        cities = list(TURKIYE_CITIES)
    return jsonify({"cities": cities, "total": len(cities)}), 200


@locations_bp.get("/districts")
def list_districts():
    raw_city = validate_text(
        request.args.get("city"),
        "İl",
        field="city",
        required=True,
        min_length=2,
        max_length=60,
    )
    assert raw_city is not None

    canonical_city = find_canonical_city(raw_city) or raw_city
    rows = (
        db.session.query(Location.district)
        .filter(Location.city == canonical_city)
        .distinct()
        .all()
    )
    districts = sorted({row[0] for row in rows}, key=turkish_sort_key)
    return (
        jsonify(
            {
                "city": canonical_city,
                "districts": districts,
                "total": len(districts),
            }
        ),
        200,
    )


@locations_bp.get("/neighborhoods")
def list_neighborhoods():
    raw_city = validate_text(
        request.args.get("city"),
        "İl",
        field="city",
        required=True,
        min_length=2,
        max_length=60,
    )
    raw_district = validate_text(
        request.args.get("district"),
        "İlçe",
        field="district",
        required=True,
        min_length=2,
        max_length=80,
    )
    assert raw_city is not None and raw_district is not None

    canonical_city = find_canonical_city(raw_city) or raw_city
    target_district = turkish_lower(raw_district)

    rows = (
        db.session.query(Location.district, Location.neighborhood)
        .filter(Location.city == canonical_city)
        .all()
    )

    matched_district = raw_district
    neighborhood_set: set[str] = set()
    for district_name, neighborhood_name in rows:
        if turkish_lower(district_name) == target_district:
            matched_district = district_name
            neighborhood_set.add(neighborhood_name)

    neighborhoods = sorted(neighborhood_set, key=turkish_sort_key)
    return (
        jsonify(
            {
                "city": canonical_city,
                "district": matched_district,
                "neighborhoods": neighborhoods,
                "total": len(neighborhoods),
            }
        ),
        200,
    )


@locations_bp.post("")
@limiter.limit("20 per minute")
@require_auth
def create_location():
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
    neighborhood = validate_text(
        data.get("neighborhood"),
        "Mahalle / Bölge",
        field="neighborhood",
        required=True,
        min_length=2,
        max_length=120,
    )
    assert raw_city is not None and district is not None and neighborhood is not None

    canonical_city = find_canonical_city(raw_city)
    if canonical_city is None:
        raise ValidationError(
            "Geçerli bir Türkiye ili seçiniz.",
            field="city",
        )

    location, created = ensure_location_exists(
        canonical_city,
        district,
        neighborhood,
        is_custom=True,
    )

    if not created:
        raise ConflictError(
            "Bu il, ilçe ve mahalle konumu zaten kayıtlı.",
            extra={"location": location.to_dict()},
        )

    db.session.commit()
    return (
        jsonify(
            {
                "message": "Yeni mahalle/bölge başarıyla eklendi.",
                "location": location.to_dict(),
            }
        ),
        201,
    )
