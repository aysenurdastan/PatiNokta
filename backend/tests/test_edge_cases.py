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

import io
import shutil
import sys
import tempfile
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
    WildlifeEmergency,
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
        self.temp_upload_dir = tempfile.mkdtemp(prefix="patinokta_test_uploads_")

        class LocalTestConfig(TestConfig):
            UPLOAD_FOLDER = self.temp_upload_dir

        self.app = create_app(LocalTestConfig)
        self.ctx = self.app.app_context()
        self.ctx.push()
        db.create_all()
        limiter.reset()
        # Varsayılan istemci yönetici oturumuyla; anon istemci girişsiz
        self.anon = self.app.test_client()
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
        self.client.environ_base["HTTP_AUTHORIZATION"] = f"Bearer {self.admin_token}"

    def tearDown(self) -> None:
        db.session.remove()
        db.drop_all()
        self.ctx.pop()
        shutil.rmtree(self.temp_upload_dir, ignore_errors=True)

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
        # Gönderen adı istekten değil, oturumdaki hesaptan alınır
        self.assertEqual(saved["sender_name"], "Test Yönetici")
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
        admin_only_calls = [
            ("DELETE", f"/api/points/{self.point.id}"),
            ("DELETE", f"/api/notes/{self.note.id}"),
            ("DELETE", f"/api/chat/messages/{self.chat_msg.id}"),
            ("DELETE", f"/api/polls/{self.poll.id}"),
            ("PATCH", f"/api/polls/{self.poll.id}/status"),
            ("DELETE", f"/api/vets/{self.vet.id}"),
        ]

        # Tokensiz -> 401
        for method, path in admin_only_calls + [("GET", "/api/auth/me")]:
            resp = self.anon.open(path, method=method)
            self.assertEqual(resp.status_code, 401, f"{method} {path} tokensiz 401 dönmeli")

        # Geçersiz token -> 401
        bad_hdrs = self._auth_header("sahte.gecersiz.token")
        resp_bad = self.client.delete(f"/api/points/{self.point.id}", headers=bad_hdrs)
        self.assertEqual(resp_bad.status_code, 401)

        # Gönüllü rolüyle (admin olmayan imzalı token) -> yönetici uçlarında 403
        vol_hdrs = self._auth_header(self.regular_token)
        for method, path in admin_only_calls:
            resp = self.client.open(path, method=method, headers=vol_hdrs)
            self.assertEqual(resp.status_code, 403, f"{method} {path} gönüllü rolüyle 403 dönmeli")

        # Gönüllü kendi oturum bilgisini /api/auth/me üzerinden görebilir -> 200
        resp_vol_me = self.client.get("/api/auth/me", headers=vol_hdrs)
        self.assertEqual(resp_vol_me.status_code, 200)
        vol_user_payload = resp_vol_me.get_json()["user"]
        self.assertEqual(vol_user_payload["role"], "volunteer")
        self.assertNotIn("password_hash", vol_user_payload)

        # Yanlış şifreyle giriş -> 401 (genel hata mesajı)
        resp_wrong_pw = self.client.post(
            "/api/auth/login",
            json={"email": self.admin_user.email, "password": "yanlis-sifre"},
        )
        self.assertEqual(resp_wrong_pw.status_code, 401)
        self.assertEqual(resp_wrong_pw.get_json().get("error"), "E-posta veya şifre hatalı.")

        # Gönüllü hesabıyla giriş -> 200, ancak admin ucuna erişim -> 403
        resp_vol_login = self.client.post(
            "/api/auth/login",
            json={"email": self.regular_user.email, "password": "GonulluSifre123!"},
        )
        self.assertEqual(resp_vol_login.status_code, 200)
        vol_login_data = resp_vol_login.get_json()
        self.assertEqual(vol_login_data["user"]["role"], "volunteer")
        self.assertNotIn("password_hash", vol_login_data["user"])
        resp_vol_del = self.client.delete(
            f"/api/points/{self.point.id}",
            headers=self._auth_header(vol_login_data["token"]),
        )
        self.assertEqual(resp_vol_del.status_code, 403)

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

        PG_URI = "postgresql://u:p@localhost:5432/db"

        class MissingSecretProdConfig(TestConfig):
            FLASK_ENV = "production"
            TESTING = False
            SECRET_KEY = None
            SQLALCHEMY_DATABASE_URI = PG_URI

        class MissingDbProdConfig(TestConfig):
            FLASK_ENV = "production"
            TESTING = False
            SECRET_KEY = "a" * 64
            SQLALCHEMY_DATABASE_URI = ""

        with self.assertRaises(RuntimeError):
            create_app(MissingDbProdConfig)

        class SqliteVercelConfig(TestConfig):
            FLASK_ENV = "development"
            IS_VERCEL = True
            TESTING = False
            SECRET_KEY = "a" * 64
            SQLALCHEMY_DATABASE_URI = "sqlite:////tmp/x.db"

        with self.assertRaises(RuntimeError):
            create_app(SqliteVercelConfig)

        with self.assertRaises(RuntimeError):
            create_app(MissingSecretProdConfig)

        class WeakSecretProdConfig(TestConfig):
            FLASK_ENV = "production"
            TESTING = False
            SQLALCHEMY_DATABASE_URI = PG_URI
            SECRET_KEY = "degistiriniz-guclu-rastgele-bir-anahtar-giriniz"

        with self.assertRaises(RuntimeError):
            create_app(WeakSecretProdConfig)

        class WildcardCorsProdConfig(TestConfig):
            FLASK_ENV = "production"
            TESTING = False
            SQLALCHEMY_DATABASE_URI = PG_URI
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
            seed_treatment_polls,
            seed_vet_contacts,
            seed_wildlife_emergencies,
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
            wild1 = seed_wildlife_emergencies()
            polls1 = seed_treatment_polls()
            db.session.commit()

            self.assertIsNotNone(admin1)
            self.assertTrue(created1)
            self.assertGreater(locs1, 0)
            self.assertGreater(pts1, 0)
            self.assertGreater(vets1, 0)
            self.assertGreater(wild1, 0)
            self.assertGreater(polls1, 0)

            counts_first = (
                User.query.count(),
                Location.query.count(),
                FeedingPoint.query.count(),
                VetContact.query.count(),
                WildlifeEmergency.query.count(),
                TreatmentPoll.query.count(),
            )

            # İkinci çalışmada hiçbir kayıt çoğaltılmamalı
            admin2, created2 = seed_admin()
            locs2 = seed_locations()
            pts2 = seed_feeding_points()
            vets2 = seed_vet_contacts()
            wild2 = seed_wildlife_emergencies()
            polls2 = seed_treatment_polls()
            db.session.commit()

            self.assertIsNotNone(admin2)
            self.assertFalse(created2)
            self.assertEqual(locs2, 0)
            self.assertEqual(pts2, 0)
            self.assertEqual(vets2, 0)
            self.assertEqual(wild2, 0)
            self.assertEqual(polls2, 0)

            counts_second = (
                User.query.count(),
                Location.query.count(),
                FeedingPoint.query.count(),
                VetContact.query.count(),
                WildlifeEmergency.query.count(),
                TreatmentPoll.query.count(),
            )
            self.assertEqual(counts_first, counts_second)

    # --- 11. Kayıt Güvenliği: Zayıf Parola Reddi (400) ve Tekil E-posta (409) ---
    def test_register_weak_password_and_confirm_validation(self) -> None:
        weak_cases = [
            ("Kisa1A", "Kisa1A", "password"),  # < 8 karakter
            ("kucukharf123", "kucukharf123", "password"),  # büyük harf yok
            ("BUYUKHARF123", "BUYUKHARF123", "password"),  # küçük harf yok
            ("RakamsizSifre", "RakamsizSifre", "password"),  # rakam yok
            ("GucluSifre1", "FarkliSifre1", "password_confirm"),  # eşleşmiyor
        ]

        for idx, (pw, pw_confirm, expected_field) in enumerate(weak_cases):
            limiter.reset()
            resp = self.client.post(
                "/api/auth/register",
                json={
                    "name": "Test Gönüllü",
                    "email": f"zayif{idx}@test.patinokta.org",
                    "password": pw,
                    "password_confirm": pw_confirm,
                },
            )
            self.assertEqual(resp.status_code, 400, f"Case {idx} 400 dönmeli")
            self.assertEqual(resp.get_json().get("field"), expected_field)

        # Kayıtlı e-posta ile tekrar kayıt -> 409
        limiter.reset()
        resp_dup = self.client.post(
            "/api/auth/register",
            json={
                "name": "Tekrar Kayıt",
                "email": self.regular_user.email.upper(),
                "password": "GucluSifre123",
                "password_confirm": "GucluSifre123",
            },
        )
        self.assertEqual(resp_dup.status_code, 409)

    # --- 12. Yetki Yükseltme Engeli (role="admin" yok sayılır) ve Oturum Akışı ---
    def test_register_privilege_escalation_blocked_and_session_flow(self) -> None:
        resp = self.client.post(
            "/api/auth/register",
            json={
                "name": "<script>alert(1)</script>Yeni Gönüllü",
                "email": "  YENI.GONULLU@test.patinokta.org  ",
                "password": "GucluSifre123",
                "password_confirm": "GucluSifre123",
                "role": "admin",
            },
        )
        self.assertEqual(resp.status_code, 201)
        data = resp.get_json()
        user_data = data["user"]
        self.assertEqual(user_data["role"], "volunteer")
        self.assertEqual(user_data["name"], "Yeni Gönüllü")
        self.assertEqual(user_data["email"], "yeni.gonullu@test.patinokta.org")
        self.assertNotIn("password_hash", user_data)

        # Veritabanında da rolün kesinlikle volunteer olduğunu doğrula
        saved_user = User.query.filter_by(email="yeni.gonullu@test.patinokta.org").first()
        self.assertIsNotNone(saved_user)
        assert saved_user is not None
        self.assertEqual(saved_user.role, "volunteer")

        vol_hdrs = self._auth_header(data["token"])

        # Gönüllü admin ucuna erişemez -> 403
        resp_admin_attempt = self.client.delete(
            f"/api/polls/{self.poll.id}",
            headers=vol_hdrs,
        )
        self.assertEqual(resp_admin_attempt.status_code, 403)

        # Gönüllü /api/auth/me ve /api/auth/logout uçlarını kullanabilir -> 200
        resp_me = self.client.get("/api/auth/me", headers=vol_hdrs)
        self.assertEqual(resp_me.status_code, 200)
        self.assertEqual(resp_me.get_json()["user"]["role"], "volunteer")

        resp_logout = self.client.post("/api/auth/logout", headers=vol_hdrs)
        self.assertEqual(resp_logout.status_code, 200)

    # --- 13. Hatalı Girişte Genel Mesaj (401) ve Kayıt Hız Sınırı (429) ---
    def test_login_generic_error_and_register_rate_limit(self) -> None:
        resp_missing_email = self.client.post(
            "/api/auth/login",
            json={"email": "olmayan@test.patinokta.org", "password": "GucluSifre123"},
        )
        resp_wrong_pw = self.client.post(
            "/api/auth/login",
            json={"email": self.regular_user.email, "password": "YanlisSifre123"},
        )
        self.assertEqual(resp_missing_email.status_code, 401)
        self.assertEqual(resp_wrong_pw.status_code, 401)
        self.assertEqual(
            resp_missing_email.get_json().get("error"),
            "E-posta veya şifre hatalı.",
        )
        self.assertEqual(
            resp_missing_email.get_json().get("error"),
            resp_wrong_pw.get_json().get("error"),
        )

        # POST /api/auth/register hız sınırı: 5 per hour -> 6. istek 429
        statuses = []
        for idx in range(6):
            resp_reg = self.client.post(
                "/api/auth/register",
                json={
                    "name": f"Hız Gönüllü {idx}",
                    "email": f"hiz{idx}@test.patinokta.org",
                    "password": "GucluSifre123",
                    "password_confirm": "GucluSifre123",
                },
            )
            statuses.append(resp_reg.status_code)
        self.assertEqual(statuses[:5], [201] * 5)
        self.assertEqual(statuses[5], 429)

    # --- 14. Tedavi Anketi Yeni İletişim / Klinik Alanları ve XSS Temizliği ---
    def test_poll_contact_fields_validation_and_xss_sanitization(self) -> None:
        # Geçersiz telefon biçimi -> 400
        resp_bad_phone = self.client.post(
            "/api/polls",
            json={
                "title": "Telefon Doğrulama Testi",
                "city": "Bartın",
                "district": "Merkez",
                "animal_info": "Yaralı kedi için muayene ve ilaç desteği.",
                "estimated_cost": 1500,
                "contact_phone": "0532; DROP TABLE users;",
            },
        )
        self.assertEqual(resp_bad_phone.status_code, 400)
        self.assertEqual(resp_bad_phone.get_json().get("field"), "contact_phone")

        # XSS içeren iletişim, klinik ve konum alanları temizlenerek kaydedilmeli -> 201
        resp_create = self.client.post(
            "/api/polls",
            json={
                "title": "<b>Klinik Teyitli</b> Tedavi Anketi",
                "city": "Bartın",
                "district": "Merkez",
                "animal_info": "<script>alert('x')</script>Ön patisinde kırık var.",
                "estimated_cost": 3000,
                "contact_name": "<img src=x onerror=alert(1)>Elif Yılmaz",
                "contact_phone": "0532 111 22 33",
                "clinic_name": "<script>evil()</script>Pati Dostu Kliniği",
                "clinic_phone": "0378 227 45 60",
                "location_detail": "<i>Kemerköprü</i> Parkı girişi <script>x()</script>",
            },
        )
        self.assertEqual(resp_create.status_code, 201)
        poll_data = resp_create.get_json()["poll"]
        self.assertEqual(poll_data["title"], "Klinik Teyitli Tedavi Anketi")
        self.assertEqual(poll_data["contact_name"], "Test Yönetici")
        self.assertFalse(poll_data["clinic_verified"])
        self.assertEqual(poll_data["contact_phone"], "0532 111 22 33")
        self.assertEqual(poll_data["clinic_name"], "Pati Dostu Kliniği")
        self.assertEqual(poll_data["clinic_phone"], "0378 227 45 60")
        self.assertEqual(poll_data["location_detail"], "Kemerköprü Parkı girişi")
        self.assertNotIn("<script>", poll_data["clinic_name"])
        self.assertNotIn("<script>", poll_data["location_detail"])

        # Destek oyundaki contact_info alanında XSS temizliği
        resp_vote = self.client.post(
            f"/api/polls/{poll_data['id']}/vote",
            json={
                "volunteer_name": "Deniz Kaya",
                "support_type": "veteriner_ulasim",
                "pledge_amount": 0,
                "contact_info": "<script>alert(1)</script><b>0535 999 88 77</b>",
                "note": "Akşam 18:00 sonrası araçla götürebilirim.",
            },
        )
        self.assertEqual(resp_vote.status_code, 201)
        vote_data = resp_vote.get_json()["vote"]
        self.assertEqual(vote_data["contact_info"], "0535 999 88 77")

        # Detay ucunda hem poll iletişim alanları hem vote contact_info dönmeli
        resp_detail = self.client.get(f"/api/polls/{poll_data['id']}")
        self.assertEqual(resp_detail.status_code, 200)
        detail = resp_detail.get_json()
        self.assertEqual(detail["clinic_name"], "Pati Dostu Kliniği")
        self.assertEqual(detail["votes"][0]["contact_info"], "0535 999 88 77")

    # --- 15. Doğrudan Yaban Hayatı İhbar Hatları (/api/emergency/wildlife) ---
    def test_wildlife_emergency_endpoint(self) -> None:
        # Tablo boşken bile yerleşik doğrudan hatlar (DKMP, Yaban Kurtarma, Kuş Acil) dönmeli
        resp_fallback = self.client.get("/api/emergency/wildlife")
        self.assertEqual(resp_fallback.status_code, 200)
        fallback_data = resp_fallback.get_json()
        self.assertGreaterEqual(len(fallback_data["items"]), 3)
        for item in fallback_data["items"]:
            self.assertIn("organization_name", item)
            self.assertIn("phone_number", item)
            self.assertIn("description", item)
            self.assertIn("category", item)
            self.assertTrue(item["is_direct_line"])

        # Veritabanına seed edildiğinde veritabanı kayıtlarını kategori filtresiyle döndürmeli
        from seed import seed_wildlife_emergencies

        added = seed_wildlife_emergencies()
        db.session.commit()
        self.assertEqual(added, 3)

        resp_dkmp = self.client.get("/api/emergency/wildlife?category=dkmp")
        self.assertEqual(resp_dkmp.status_code, 200)
        dkmp_items = resp_dkmp.get_json()["items"]
        self.assertEqual(len(dkmp_items), 1)
        self.assertEqual(dkmp_items[0]["category"], "dkmp")
        self.assertTrue(dkmp_items[0]["is_direct_line"])

        # Geçersiz kategori -> 400
        resp_bad_cat = self.client.get("/api/emergency/wildlife?category=gecersiz")
        self.assertEqual(resp_bad_cat.status_code, 400)

    # --- 16. Fotoğraflı Tedavi İlanı, Tür Doğrulaması ve Görsel Güvenliği ---
    def test_poll_species_image_upload_and_xss_url_guard(self) -> None:
        # Geçersiz hayvan türü -> 400
        resp_bad_type = self.client.post(
            "/api/polls",
            json={
                "title": "Tür Doğrulama Testi",
                "city": "Bartın",
                "district": "Merkez",
                "animal_type": "ejderha",
                "animal_info": "Geçersiz hayvan türü testi.",
                "estimated_cost": 500,
            },
        )
        self.assertEqual(resp_bad_type.status_code, 400)
        self.assertEqual(resp_bad_type.get_json().get("field"), "animal_type")

        # Zararlı javascript: image_url protokolü -> 400
        resp_xss_img = self.client.post(
            "/api/polls",
            json={
                "title": "Zararlı Görsel URL Testi",
                "city": "Bartın",
                "district": "Merkez",
                "animal_type": "kus_karga",
                "image_url": "javascript:alert(document.cookie)",
                "animal_info": "Kanadı yaralı karga için test kaydı.",
                "estimated_cost": 1000,
            },
        )
        self.assertEqual(resp_xss_img.status_code, 400)
        self.assertEqual(resp_xss_img.get_json().get("field"), "image_url")

        # Sahte uzantılı script dosyası yükleme girişimi (.jpg uzantılı HTML) -> 400
        fake_jpg = (io.BytesIO(b"<script>alert('xss')</script>"), "zararli.jpg")
        resp_fake_upload = self.client.post(
            "/api/polls/upload",
            data={"image": fake_jpg},
            content_type="multipart/form-data",
        )
        self.assertEqual(resp_fake_upload.status_code, 400)
        self.assertEqual(resp_fake_upload.get_json().get("field"), "image")

        # İzin verilmeyen uzantı (.html) -> 400
        bad_ext = (io.BytesIO(b"<html></html>"), "sayfa.html")
        resp_bad_ext = self.client.post(
            "/api/polls/upload",
            data={"image": bad_ext},
            content_type="multipart/form-data",
        )
        self.assertEqual(resp_bad_ext.status_code, 400)

        # Geçerli 1x1 PNG dosyası ile multipart fotoğraflı yaralı karga ilanı oluşturma -> 201
        valid_png_bytes = (
            b"\x89PNG\r\n\x1a\n\x00\x00\x00\rIHDR\x00\x00\x00\x01\x00\x00\x00\x01"
            b"\x08\x02\x00\x00\x00\x90wS\xde\x00\x00\x00\x0cIDATx\x9cc\xf8\xcf\xc0"
            b"\x00\x00\x03\x01\x01\x00\xc9\xfe\x92\xef\x00\x00\x00\x00IEND\xaeB`\x82"
        )
        resp_multipart = self.client.post(
            "/api/polls",
            data={
                "title": "<b>Kanadı İncinen Karga</b> Tedavisi",
                "city": "Bartın",
                "district": "Merkez",
                "animal_type": "kus_karga",
                "animal_info": "Sol kanadında incinme olan yavru karga kliniğe alındı.",
                "estimated_cost": "1750",
                "clinic_name": "Kanatlı Dostu Kliniği",
                "clinic_phone": "0378 227 11 22",
                "image": (io.BytesIO(valid_png_bytes), "../../tehlikeli_ad.png"),
            },
            content_type="multipart/form-data",
        )
        self.assertEqual(resp_multipart.status_code, 201)
        created_poll = resp_multipart.get_json()["poll"]
        self.assertEqual(created_poll["title"], "Kanadı İncinen Karga Tedavisi")
        self.assertEqual(created_poll["animal_type"], "kus_karga")
        self.assertTrue(created_poll["is_wildlife"])
        self.assertFalse(created_poll["clinic_verified"])
        self.assertTrue(created_poll["image_url"].startswith("/api/uploads/poll_"))
        self.assertTrue(created_poll["image_url"].endswith(".png"))

        # Yüklenen güvenli görsel sunulabilmeli (200) ve path traversal reddedilmeli (404)
        resp_img = self.client.get(created_poll["image_url"])
        self.assertEqual(resp_img.status_code, 200)
        self.assertEqual(resp_img.headers.get("Cross-Origin-Resource-Policy"), "cross-origin")
        resp_img.close()

        resp_traversal = self.client.get("/api/uploads/..%2Fconfig.py")
        self.assertEqual(resp_traversal.status_code, 404)

        # Tür bazlı filtreleme (?animal_type=kus_karga) çalışmalı
        resp_filtered = self.client.get("/api/polls?animal_type=kus_karga")
        self.assertEqual(resp_filtered.status_code, 200)
        self.assertEqual(resp_filtered.get_json()["pagination"]["total"], 1)

    # --- 17. Genişletilmiş Bakım Rehberi (/api/care/guides) ---
    def test_care_guides_species_endpoint(self) -> None:
        resp_all = self.client.get("/api/care/guides")
        self.assertEqual(resp_all.status_code, 200)
        data = resp_all.get_json()
        species_ids = {cat["id"] for cat in data["categories"]}
        self.assertEqual(
            species_ids,
            {"kedi", "kopek", "kus_karga", "kirpi", "kaplumbaga"},
        )
        self.assertGreater(len(data["food_items"]), 10)

        resp_kirpi = self.client.get("/api/care/guides?species=kirpi&safety=forbidden")
        self.assertEqual(resp_kirpi.status_code, 200)
        kirpi_data = resp_kirpi.get_json()
        self.assertEqual(len(kirpi_data["categories"]), 1)
        self.assertEqual(kirpi_data["categories"][0]["id"], "kirpi")
        self.assertTrue(
            all(
                item["safety"] == "forbidden" and "kirpi" in item["animals"]
                for item in kirpi_data["food_items"]
            )
        )

    # --- 18. Giriş Brute-Force Koruması (10/dk -> 429) ---
    def test_login_brute_force_rate_limit(self) -> None:
        limiter.reset()
        statuses = []
        for _ in range(11):
            resp = self.client.post(
                "/api/auth/login",
                json={"email": self.regular_user.email, "password": "YanlisSifre123"},
            )
            statuses.append(resp.status_code)
        self.assertEqual(statuses[:10], [401] * 10)
        self.assertEqual(statuses[10], 429)

    # --- 19. Girişsiz yazma uçları 401 ---
    def test_anonymous_writes_return_401(self) -> None:
        calls = [
            ("POST", "/api/points", {"title": "Test Nokta"}),
            ("POST", f"/api/points/{self.point.id}/feed", {}),
            ("POST", f"/api/points/{self.point.id}/notes", {"message": "x"}),
            ("POST", "/api/chat/messages", {"message": "merhaba"}),
            ("POST", "/api/polls", {"title": "Test"}),
            ("POST", f"/api/polls/{self.poll.id}/vote", {"support_type": "paylasim"}),
            ("POST", "/api/vets", {"city": "Bartın"}),
        ]
        for method, path, body in calls:
            resp = self.anon.open(path, method=method, json=body)
            self.assertEqual(resp.status_code, 401, f"{method} {path}")
        resp_up = self.anon.post(
            "/api/polls/upload", data={}, content_type="multipart/form-data"
        )
        self.assertEqual(resp_up.status_code, 401)
        # Görüntüleme herkese açık
        self.assertEqual(self.anon.get("/api/points").status_code, 200)

    # --- 20. Sahiplik: başkası silemez (403), sahibi silebilir ---
    def test_poll_ownership_delete_and_complete(self) -> None:
        owner_hdrs = self._auth_header(self.regular_token)
        resp = self.anon.post(
            "/api/polls",
            json={
                "title": "Sahip Testi İlanı",
                "city": "Bartın",
                "district": "Merkez",
                "animal_info": "Sahiplik testi için ilan.",
                "estimated_cost": 100,
            },
            headers=owner_hdrs,
        )
        self.assertEqual(resp.status_code, 201)
        poll_id = resp.get_json()["poll"]["id"]

        other = User(name="Başka Gönüllü", email="baska@test.patinokta.org", role="volunteer")
        other.set_password("BaskaSifre123!")
        db.session.add(other)
        db.session.commit()
        other_hdrs = self._auth_header(generate_admin_token(other))

        self.assertEqual(
            self.anon.delete(f"/api/polls/{poll_id}", headers=other_hdrs).status_code, 403
        )
        self.assertEqual(
            self.anon.patch(
                f"/api/polls/{poll_id}/status", json={}, headers=other_hdrs
            ).status_code,
            403,
        )
        # Sahibi tamamlandı yapabilir ve silebilir
        self.assertEqual(
            self.anon.patch(
                f"/api/polls/{poll_id}/status", json={}, headers=owner_hdrs
            ).status_code,
            200,
        )
        self.assertEqual(
            self.anon.delete(f"/api/polls/{poll_id}", headers=owner_hdrs).status_code, 200
        )

    # --- 21. Veteriner ekleme yalnızca admin ---
    def test_vet_create_requires_admin(self) -> None:
        payload = {
            "city": "Bartın",
            "district": "Merkez",
            "institution_name": "Yeni Test Veteriner Müdürlüğü",
            "phone": "0378 111 22 33",
        }
        vol = self._auth_header(self.regular_token)
        self.assertEqual(self.anon.post("/api/vets", json=payload, headers=vol).status_code, 403)
        self.assertEqual(self.anon.post("/api/vets", json=payload).status_code, 401)
        self.assertEqual(self.client.post("/api/vets", json=payload).status_code, 201)

    # --- 22. Şifre değişince eski token geçersiz ---
    def test_password_change_invalidates_old_token(self) -> None:
        client = self.app.test_client()
        login = client.post(
            "/api/auth/login",
            json={"email": self.regular_user.email, "password": "GonulluSifre123!"},
        )
        old_token = login.get_json()["token"]
        old_hdrs = self._auth_header(old_token)

        resp = self.app.test_client().post(
            "/api/auth/change-password",
            json={
                "current_password": "GonulluSifre123!",
                "new_password": "YeniSifre456!",
                "new_password_confirm": "YeniSifre456!",
            },
            headers=old_hdrs,
        )
        self.assertEqual(resp.status_code, 200)
        new_token = resp.get_json()["token"]

        fresh = self.app.test_client()
        self.assertEqual(fresh.get("/api/auth/me", headers=old_hdrs).status_code, 401)
        self.assertEqual(
            fresh.get("/api/auth/me", headers=self._auth_header(new_token)).status_code, 200
        )

    # --- 23. Yüklenen fotoğraf veritabanından okunabilir ---
    def test_uploaded_image_readable_from_database(self) -> None:
        png = (
            b"\x89PNG\r\n\x1a\n\x00\x00\x00\rIHDR\x00\x00\x00\x01\x00\x00\x00\x01"
            b"\x08\x02\x00\x00\x00\x90wS\xde\x00\x00\x00\x0cIDATx\x9cc\xf8\xcf\xc0"
            b"\x00\x00\x03\x01\x01\x00\xc9\xfe\x92\xef\x00\x00\x00\x00IEND\xaeB`\x82"
        )
        resp = self.anon.post(
            "/api/polls/upload",
            data={"image": (io.BytesIO(png), "foto.png")},
            content_type="multipart/form-data",
            headers=self._auth_header(self.regular_token),
        )
        self.assertEqual(resp.status_code, 201)
        url = resp.get_json()["image_url"]
        self.assertTrue(url.startswith("/api/uploads/poll_"))
        got = self.anon.get(url)
        self.assertEqual(got.status_code, 200)
        self.assertEqual(got.data, png)
        got.close()

    # --- 24. Admin hesabı giriş yapabilir ---
    def test_admin_account_can_login(self) -> None:
        resp = self.anon.post(
            "/api/auth/login",
            json={"email": self.admin_user.email, "password": "GucluTestSifresi123!"},
        )
        self.assertEqual(resp.status_code, 200)
        self.assertEqual(resp.get_json()["user"]["role"], "admin")


if __name__ == "__main__":
    unittest.main(verbosity=2)
