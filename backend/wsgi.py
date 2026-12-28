"""WSGI giriş noktası (Gunicorn ve Vercel Functions / Services uyumlu)."""

from __future__ import annotations

import logging
import os
from flask_migrate import upgrade as flask_migrate_upgrade
from sqlalchemy import inspect

from app import create_app, db, ensure_default_admin

logger = logging.getLogger(__name__)

app = create_app()


def _bootstrap_if_needed() -> None:
    """Sunucusuz (Vercel) ortamda migration zincirini create_all kullanmadan güvenli biçimde uygular."""
    try:
        with app.app_context():
            inspector = inspect(db.engine)
            needs_migration = (
                not inspector.has_table("alembic_version")
                or not inspector.has_table("uploaded_images")
            )
            has_initial_data = inspector.has_table("locations")

            if needs_migration:
                flask_migrate_upgrade()

            ensure_default_admin(app)

            if not has_initial_data:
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
