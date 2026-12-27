"""WSGI giriş noktası (Gunicorn ve Vercel Functions / Services uyumlu)."""

from __future__ import annotations

import logging
import os
from sqlalchemy import inspect

from app import create_app, db

logger = logging.getLogger(__name__)

app = create_app()


def _bootstrap_if_needed() -> None:
    """Sunucusuz (Vercel) veya ilk kurulum ortamında tablolar henüz yoksa şemayı ve başlangıç verilerini hazırlar."""
    try:
        with app.app_context():
            inspector = inspect(db.engine)
            if not inspector.has_table("locations") or not inspector.has_table("wildlife_emergencies"):
                db.create_all()
                from seed import (
                    seed_admin,
                    seed_feeding_points,
                    seed_locations,
                    seed_treatment_polls,
                    seed_vet_contacts,
                    seed_wildlife_emergencies,
                )

                seed_admin()
                seed_locations()
                seed_feeding_points()
                seed_vet_contacts()
                seed_wildlife_emergencies()
                seed_treatment_polls()
                db.session.commit()
    except Exception:
        logger.exception("Başlangıç veritabanı hazırlığı sırasında hata oluştu.")


if os.getenv("VERCEL"):
    _bootstrap_if_needed()
