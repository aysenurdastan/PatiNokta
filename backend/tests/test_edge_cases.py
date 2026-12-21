"""Faz 10 (Aşama D) - Fonksiyonel ve Uç Durum Otomatik Test Paketi.

Kapsanan senaryolar:
- Boş arama sonucu (points, polls, vets)
- Aşırı uzun metin / sohbet mesajı / not / anket doğrulama hataları (400) ve XSS temizliği
- Geçersiz ID sorgu ve işlemleri (404)
- Yetkisiz (401) ve rol yetersiz (403) silme / kapatma istekleri + yetkili yönetici işlemleri (200)
- Hızlı art arda mesaj/istek hız sınırlama (429) koruması
- 12 saat otomatik besleme sıfırlama, tamamlanmış ankete oy engeli (409), güvenlik başlıkları
- Canlı ortam PostgreSQL URL normalizasyonu ve SECRET_KEY zorunluluğu
"""

from __future__ import annotations

import sys
import unittest
from datetime import timedelta
from decimal import Decimal
from pathlib import Path

BACKEND_DIR = Path(__file__).resolve().parent.parent
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from app import create_app, db, limiter  # noqa: E402
from app.config import Config, _normalize_database_url, _parse_cors_origins  # noqa: E402
from app.models import (  # noqa: E402
    ChatMessage,
    FeedingPoint,
    Location,
    TreatmentPoll,
    User,
    VetContact,
    VolunteerNote,
    utc_now,
)
from app.routes.auth import generate_admin_token  # noqa: E402


class TestConfig(Config):
    FLASK_ENV = "testing"
    DEBUG = False
    TESTING = True
    SECRET_KEY = "test-secret-key-for-edge-case-suite-only"
    SQLALCHEMY_DATABASE_URI = "sqlite:///:memory:"
    RATELIMIT_ENABLED = True
    RATELIMIT_STORAGE_URI = "memory://"
    CORS_ORIGINS = ["http://localhost:5173"]
    FEEDING_RESET_HOURS = 12


class EdgeCaseTestSuite(unittest.TestCase):
    """PatiNokta backend uç durum ve güvenlik doğrulama testleri."""

    def setUp(self) -> None:
        self.app = create_app(TestConfig)
        self.ctx = self.app.app_context()
        self.ctx.push()
        db.create_all()
        limiter.reset()
        self.client = self.app.test_client()

        # Test kullanıcıları (admin ve yetkisiz gönüllü)
        self.admin_user = User(
            name="Test Yönetici",
            email="admin@test.patinokta.org",
            role="admin",
        )
        self.admin_user.set_password("GucluTestSifresi123!")

        self.regular_user = User(
            name="Test Gönüllü",
            email="gonullu@test.patinokta.org",
            role="volunteer",
        )
        self.regular_user.set_password("GonulluSifre123!")

        db.session.add_all([self.admin_user, self.regular_user])

        # Temel konum ve kayıtlar
        location = Location(
            city="Bartın",
            district="Merkez",
            neighborhood="Kemerköprü Mahallesi",
            is_custom=False,
        )
        self.point = FeedingPoint(
            title="Kemerköprü Parkı Besleme Noktası",
            city="Bartın",
            district="Merkez",
            neighborhood="Kemerköprü Mahallesi",
            address_note="Park girişi su kabı yanı",
            animal_type="karma",
            density="orta",
            status="needs_food",
        )
        self.poll = TreatmentPoll(
            title="Yaralı Sarman Kedi Tedavi Desteği",
            city="Bartın",
            district="Merkez",
            animal_info="Ön patisinde incinme olan kedi için röntgen ve ilaç desteği.",
            estimated_cost=Decimal("2500.00"),
            pledged_amount=Decimal("0.00"),
            status="aktif",
        )
        self.vet = VetContact(
            city="Bartın",
            district="Merkez",
            institution_name="Bartın Belediyesi Veteriner İşleri Müdürlüğü",
            phone="0378 227 10 10",
            emergency_line="153",
            working_hours="Hafta içi 08:30 - 17:30",
            address="Kemerköprü Mah. Bartın",
        )
        db.session.add_all([location, self.point, self.poll, self.vet])
        db.session.flush()

        self.note = VolunteerNote(
            point_id=self.point.id,
            author_name="Ayşe",
            message="Su kabı tazelendi.",
            is_urgent=False,
        )
        self.chat_msg = ChatMessage(
            room_city="Genel",
            sender_name="Ayşe",
            message="Merhaba gönüllüler!",
        )
        db.session.add_all([self.note, self.chat_msg])
        db.session.commit()

        self.admin_token = generate_admin_token(self.admin_user)
        self.regular_token = generate_admin_token(self.regular_user)

    def tearDown(self) -> None:
        db.session.remove()
        db.drop_all()
        self.ctx.pop()

    def _auth_header(self, token: str) -> dict[str, str]:
        return {"Authorization": f"Bearer {token}"}

    # --- 1. Sağlık ve Güvenlik Başlıkları ---
    def test_health_and_security_headers(self) -> None:
        resp = self.client.get("/api/health")
        self.assertEqual(resp.status_code, 200)
        self.assertEqual(resp.get_json()["status"], "ok")
        self.assertEqual(resp.headers.get("X-Content-Type-Options"), "nosniff")
        self.assertEqual(resp.headers.get("X-Frame-Options"), "DENY")
        self.assertIn("default-src 'none'", resp.headers.get("Content-Security-Policy", ""))

    # --- 2. Boş Arama Sonuçları ---
    def test_empty_search_results(self) -> None:
        query = "asla-bulunamayacak-xyz-99999"

        resp_points = self.client.get(f"/api/points?q={query}")
        self.assertEqual(resp_points.status_code, 200)
        data_points = resp_points.get_json()
        self.assertEqual(data_points["items"], [])
        self.assertEqual(data_points["pagination"]["total"], 0)

        resp_polls = self.client.get(f"/api/polls?q={query}")
        self.assertEqual(resp_polls.status_code, 200)
        data_polls = resp_polls.get_json()
        self.assertEqual(data_polls["items"], [])
        self.assertEqual(data_polls["pagination"]["total"], 0)

        resp_vets = self.client.get(f"/api/vets?q={query}")
        self.assertEqual(resp_vets.status_code, 200)
        data_vets = resp_vets.get_json()
        self.assertEqual(data_vets["items"], [])
        self.assertEqual(data_vets["pagination"]["total"], 0)

    # --- 3. Aşırı Uzun Metinler ve Girdi Doğrulama (400) ---
    def test_overly_long_inputs_return_400(self) -> None:
        # Sohbet mesajı > 500 karakter
        resp_chat = self.client.post(
            "/api/chat/messages",
            json={
                "room_city": "Genel",
                "sender_name": "Gönüllü",
                "message": "A" * 501,
            },
        )
        self.assertEqual(resp_chat.status_code, 400)
        self.assertEqual(resp_chat.get_json().get("field"), "message")

        # Besleme noktası başlığı > 150 karakter
        resp_point = self.client.post(
            "/api/points",
            json={
                "title": "N" * 151,
                "city": "Bartın",
                "district": "Merkez",
                "neighborhood": "Kemerköprü",
            },
        )
        self.assertEqual(resp_point.status_code, 400)
        self.assertEqual(resp_point.get_json().get("field"), "title")

        # Gönüllü notu > 500 karakter
        resp_note = self.client.post(
            f"/api/points/{self.point.id}/notes",
            json={
                "author_name": "Gönüllü",
                "message": "M" * 501,
                "is_urgent": False,
            },
        )
        self.assertEqual(resp_note.status_code, 400)
        self.assertEqual(resp_note.get_json().get("field"), "message")

        # Tedavi anketi açıklaması > 1000 karakter
        resp_poll = self.client.post(
            "/api/polls",
            json={
                "title": "Acil Tedavi",
                "city": "Bartın",
                "district": "Merkez",
                "animal_info": "K" * 1001,
                "estimated_cost": 1500,
            },
        )
        self.assertEqual(resp_poll.status_code, 400)
        self.assertEqual(resp_poll.get_json().get("field"), "animal_info")

        # Geçersiz sayfa parametresi
        resp_page = self.client.get("/api/points?page=0")
        self.assertEqual(resp_page.status_code, 400)

        # Maddi destek tutarı 0 olamaz
        resp_vote = self.client.post(
            f"/api/polls/{self.poll.id}/vote",
            json={
                "volunteer_name": "Ali",
                "support_type": "maddi_destek",
                "pledge_amount": 0,
            },
        )
        self.assertEqual(resp_vote.status_code, 400)
        self.assertEqual(resp_vote.get_json().get("field"), "pledge_amount")

    # --- 4. XSS ve Script Temizliği ---
    def test_xss_sanitization(self) -> None:
        # Sadece script etiketi içeren mesaj temizlenince boş kalır -> 400
        resp_only_xss = self.client.post(
            "/api/chat/messages",
            json={
                "room_city": "Genel",
                "sender_name": "Test",
                "message": "<script>alert('xss')</script>",
            },
        )
        self.assertEqual(resp_only_xss.status_code, 400)

        # Karma içerikte script etiketi tamamen temizlenir
        resp_mixed = self.client.post(
            "/api/chat/messages",
            json={
                "room_city": "Genel",
                "sender_name": "<b>Ayşe</b>",
                "message": "<script>alert(1)</script>Mama bırakıldı.",
            },
        )
        self.assertEqual(resp_mixed.status_code, 201)
        saved = resp_mixed.get_json()["chat_message"]
        self.assertEqual(saved["sender_name"], "Ayşe")
        self.assertEqual(saved["message"], "Mama bırakıldı.")
        self.assertNotIn("<script>", saved["message"])

    # --- 5. Geçersiz ID İstekleri (404) ---
    def test_invalid_ids_return_404(self) -> None:
        missing_id = 999999
        admin_hdrs = self._auth_header(self.admin_token)

        self.assertEqual(self.client.get(f"/api/points/{missing_id}").status_code, 404)
        self.assertEqual(self.client.post(f"/api/points/{missing_id}/feed", json={}).status_code, 404)
        self.assertEqual(self.client.get(f"/api/points/{missing_id}/notes").status_code, 404)
        self.assertEqual(self.client.get(f"/api/polls/{missing_id}").status_code, 404)
        self.assertEqual(
            self.client.post(
                f"/api/polls/{missing_id}/vote",
                json={"volunteer_name": "Ali", "support_type": "paylasim"},
            ).status_code,
            404,
        )
        self.assertEqual(
            self.client.delete(f"/api/points/{missing_id}", headers=admin_hdrs).status_code,
            404,
        )
        self.assertEqual(
            self.client.delete(f"/api/notes/{missing_id}", headers=admin_hdrs).status_code,
            404,
        )
        self.assertEqual(
            self.client.delete(f"/api/chat/messages/{missing_id}", headers=admin_hdrs).status_code,
            404,
        )
        self.assertEqual(
            self.client.delete(f"/api/polls/{missing_id}", headers=admin_hdrs).status_code,
            404,
        )
        self.assertEqual(
            self.client.delete(f"/api/vets/{missing_id}", headers=admin_hdrs).status_code,
            404,
        )
        self.assertEqual(self.client.get("/api/olmayan-uc-nokta").status_code, 404)

    # --- 6. Yetkisiz (401) ve Rol Yetersiz (403) İşlemler ---
    def test_unauthorized_and_forbidden_admin_actions(self) -> None:
        protected_calls = [
            ("DELETE", f"/api/points/{self.point.id}"),
            ("DELETE", f"/api/notes/{self.note.id}"),
            ("DELETE", f"/api/chat/messages/{self.chat_msg.id}"),
            ("DELETE", f"/api/polls/{self.poll.id}"),
            ("PATCH", f"/api/polls/{self.poll.id}/status"),
            ("DELETE", f"/api/vets/{self.vet.id}"),
            ("GET", "/api/auth/me"),
        ]

        # Tokensiz -> 401
        for method, path in protected_calls:
            resp = self.client.open(path, method=method)
            self.assertEqual(resp.status_code, 401, f"{method} {path} tokensiz 401 dönmeli")

        # Geçersiz token -> 401
        bad_hdrs = self._auth_header("sahte.gecersiz.token")
        resp_bad = self.client.delete(f"/api/points/{self.point.id}", headers=bad_hdrs)
        self.assertEqual(resp_bad.status_code, 401)

        # Gönüllü rolüyle (admin olmayan imzalı token) -> 403
        vol_hdrs = self._auth_header(self.regular_token)
        for method, path in protected_calls:
            resp = self.client.open(path, method=method, headers=vol_hdrs)
            self.assertEqual(resp.status_code, 403, f"{method} {path} gönüllü rolüyle 403 dönmeli")

        # Yanlış şifreyle giriş -> 401
        resp_wrong_pw = self.client.post(
            "/api/auth/login",
            json={"email": self.admin_user.email, "password": "yanlis-sifre"},
        )
        self.assertEqual(resp_wrong_pw.status_code, 401)

        # Gönüllü hesabıyla yönetici girişi -> 403
        resp_vol_login = self.client.post(
            "/api/auth/login",
            json={"email": self.regular_user.email, "password": "GonulluSifre123!"},
        )
        self.assertEqual(resp_vol_login.status_code, 403)

        # Doğru yönetici girişi -> 200 ve anket kapatma + tamamlanmış ankete oy engeli (409)
        resp_ok_login = self.client.post(
            "/api/auth/login",
            json={"email": self.admin_user.email, "password": "GucluTestSifresi123!"},
        )
        self.assertEqual(resp_ok_login.status_code, 200)
        token = resp_ok_login.get_json()["token"]
        admin_hdrs = self._auth_header(token)

        resp_close = self.client.patch(
            f"/api/polls/{self.poll.id}/status",
            json={"status": "tamamlandi"},
            headers=admin_hdrs,
        )
        self.assertEqual(resp_close.status_code, 200)
        self.assertEqual(resp_close.get_json()["poll"]["status"], "tamamlandi")

        resp_closed_vote = self.client.post(
            f"/api/polls/{self.poll.id}/vote",
            json={"volunteer_name": "Deniz", "support_type": "paylasim"},
        )
        self.assertEqual(resp_closed_vote.status_code, 409)

        # Yetkili silme -> 200
        resp_del_msg = self.client.delete(
            f"/api/chat/messages/{self.chat_msg.id}",
            headers=admin_hdrs,
        )
        self.assertEqual(resp_del_msg.status_code, 200)

    # --- 7. Hızlı Art Arda Mesaj / İstek Hız Sınırlama (429) ---
    def test_rate_limiting_returns_429(self) -> None:
        # POST /api/chat/messages sınırı: 10 per minute
        statuses = []
        for idx in range(11):
            resp = self.client.post(
                "/api/chat/messages",
                json={
                    "room_city": "Genel",
                    "sender_name": "Hız Testi",
                    "message": f"Deneme mesajı #{idx + 1}",
                },
            )
            statuses.append(resp.status_code)

        self.assertEqual(statuses[:10], [201] * 10)
        self.assertEqual(statuses[10], 429)

        # 429 yanıtında anlaşılır Türkçe hata mesajı olmalı
        resp_12 = self.client.post(
            "/api/chat/messages",
            json={
                "room_city": "Genel",
                "sender_name": "Hız Testi",
                "message": "12. mesaj",
            },
        )
        self.assertEqual(resp_12.status_code, 429)
        self.assertIn("Çok fazla istek", resp_12.get_json().get("error", ""))

    # --- 8. 12 Saat Otomatik Besleme Sıfırlama ---
    def test_auto_reset_after_12_hours(self) -> None:
        self.point.status = "fed"
        self.point.last_fed_at = utc_now() - timedelta(hours=13)
        db.session.commit()

        resp = self.client.get(f"/api/points/{self.point.id}")
        self.assertEqual(resp.status_code, 200)
        self.assertEqual(resp.get_json()["status"], "needs_food")

    # --- 9. Production Yapılandırma Kontrolleri ---
    def test_production_config_guards(self) -> None:
        self.assertEqual(
            _normalize_database_url("postgres://user:pass@host:5432/db"),
            "postgresql://user:pass@host:5432/db",
        )
        self.assertEqual(
            _normalize_database_url("postgresql://user:pass@host:5432/db"),
            "postgresql://user:pass@host:5432/db",
        )
        self.assertEqual(
            _parse_cors_origins(" https://patinokta.vercel.app/ , https://admin.patinokta.org/ "),
            ["https://patinokta.vercel.app", "https://admin.patinokta.org"],
        )
        self.assertFalse(Config.DEBUG)
        self.assertTrue(Config.SESSION_COOKIE_HTTPONLY)
        self.assertEqual(Config.SESSION_COOKIE_SAMESITE, "Lax")

        class MissingSecretProdConfig(TestConfig):
            FLASK_ENV = "production"
            SECRET_KEY = None

        with self.assertRaises(RuntimeError):
            create_app(MissingSecretProdConfig)

        class WeakSecretProdConfig(TestConfig):
            FLASK_ENV = "production"
            SECRET_KEY = "degistiriniz-guclu-rastgele-bir-anahtar-giriniz"

        with self.assertRaises(RuntimeError):
            create_app(WeakSecretProdConfig)

        class WildcardCorsProdConfig(TestConfig):
            FLASK_ENV = "production"
            SECRET_KEY = "a" * 64
            CORS_ORIGINS = ["*"]

        with self.assertRaises(RuntimeError):
            create_app(WildcardCorsProdConfig)

    # --- 10. Seed Betiği Idempotency Kontrolü ---
    def test_seed_is_idempotent(self) -> None:
        import os
        from unittest.mock import patch
        from seed import (
            seed_admin,
            seed_feeding_points,
            seed_locations,
            seed_vet_contacts,
        )

        env_vars = {
            "ADMIN_EMAIL": "seed-admin@test.patinokta.org",
            "ADMIN_PASSWORD": "GucluSeedSifresi123!",
            "ADMIN_NAME": "Seed Yönetici",
        }
        with patch.dict(os.environ, env_vars, clear=False):
            admin1, created1 = seed_admin()
            locs1 = seed_locations()
            pts1 = seed_feeding_points()
            vets1 = seed_vet_contacts()
            db.session.commit()

            self.assertIsNotNone(admin1)
            self.assertTrue(created1)
            self.assertGreater(locs1, 0)
            self.assertGreater(pts1, 0)
            self.assertGreater(vets1, 0)

            counts_first = (
                User.query.count(),
                Location.query.count(),
                FeedingPoint.query.count(),
                VetContact.query.count(),
            )

            # İkinci çalışmada hiçbir kayıt çoğaltılmamalı
            admin2, created2 = seed_admin()
            locs2 = seed_locations()
            pts2 = seed_feeding_points()
            vets2 = seed_vet_contacts()
            db.session.commit()

            self.assertIsNotNone(admin2)
            self.assertFalse(created2)
            self.assertEqual(locs2, 0)
            self.assertEqual(pts2, 0)
            self.assertEqual(vets2, 0)

            counts_second = (
                User.query.count(),
                Location.query.count(),
                FeedingPoint.query.count(),
                VetContact.query.count(),
            )
            self.assertEqual(counts_first, counts_second)


if __name__ == "__main__":
    unittest.main(verbosity=2)
