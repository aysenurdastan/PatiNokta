"""Belediye santralinde beklemeden doğrudan aranabilecek yaban hayatı ve kuş acil ihbar hatları."""

from __future__ import annotations

from flask import Blueprint, jsonify, request

from app.models import WildlifeEmergency
from app.validators import parse_pagination, validate_choice

emergency_bp = Blueprint("emergency", __name__, url_prefix="/api/emergency")

ALLOWED_WILDLIFE_CATEGORIES = ("dkmp", "yaban_kurtarma", "kus_acil")

DEFAULT_WILDLIFE_LINES: tuple[dict, ...] = (
    {
        "id": 1,
        "organization_name": "DKMP Yaban Hayatı İhbar Hattı",
        "phone_number": "0312 207 50 00",
        "description": (
            "Doğa Koruma ve Milli Parklar Genel Müdürlüğü doğrudan santral hattı. "
            "Yaralı yırtıcı kuş, kirpi, kaplumbağa ve koruma altındaki yaban hayvanları için doğrudan arayın."
        ),
        "category": "dkmp",
        "is_direct_line": True,
    },
    {
        "id": 2,
        "organization_name": "Yaban Hayatı Kurtarma & Acil Çağrı (DKMP 112)",
        "phone_number": "112",
        "description": (
            "Belediye santralinde sıra beklemeden 7/24 doğrudan 'DKMP Yaban Hayatı Ekibi' "
            "bağlantısı isteyerek yaralı yaban hayvanı konumunu bildirin."
        ),
        "category": "yaban_kurtarma",
        "is_direct_line": True,
    },
    {
        "id": 3,
        "organization_name": "Kuş & Karga Acil İlk Müdahale Danışma",
        "phone_number": "0212 473 70 70",
        "description": (
            "Üniversite Veteriner Fakültesi Yaban Hayatı ve Kuş Acil Birimi doğrudan danışma hattı "
            "(kanat kırığı, yuvadan düşen yavru karga/ebabil ve travma vakaları)."
        ),
        "category": "kus_acil",
        "is_direct_line": True,
    },
)


@emergency_bp.get("/wildlife")
def list_wildlife_emergencies():
    page, per_page = parse_pagination(
        request.args,
        default_per_page=20,
        max_per_page=50,
    )
    category = validate_choice(
        request.args.get("category"),
        "Acil hat kategorisi",
        ALLOWED_WILDLIFE_CATEGORIES,
        field="category",
        required=False,
    )

    query = WildlifeEmergency.query
    total_in_db = query.count()

    if total_in_db == 0:
        fallback_items = [
            item
            for item in DEFAULT_WILDLIFE_LINES
            if not category or item["category"] == category
        ]
        return (
            jsonify(
                {
                    "note": "Belediye santrallerinde beklemeyin, doğrudan arayın.",
                    "items": fallback_items,
                    "total": len(fallback_items),
                }
            ),
            200,
        )

    if category:
        query = query.filter(WildlifeEmergency.category == category)

    query = query.order_by(
        WildlifeEmergency.display_order.asc(),
        WildlifeEmergency.id.asc(),
    )
    pagination = query.paginate(page=page, per_page=per_page, error_out=False)
    items = [row.to_dict() for row in pagination.items]

    return (
        jsonify(
            {
                "note": "Belediye santrallerinde beklemeyin, doğrudan arayın.",
                "items": items,
                "total": pagination.total,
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
