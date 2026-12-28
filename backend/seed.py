"""PatiNokta başlangıç verilerini (idempotent) veritabanına yükleyen seed betiği."""

from __future__ import annotations

import os
from datetime import timedelta
from decimal import Decimal
from pathlib import Path

from app import (
    DEFAULT_DEV_ADMIN_EMAIL,
    DEFAULT_DEV_ADMIN_NAME,
    DEFAULT_DEV_ADMIN_PASSWORD,
    create_app,
    db,
)
from app.data.turkiye_locations import iter_seed_locations
from app.models import (
    FeedingLog,
    FeedingPoint,
    Location,
    PollVote,
    TreatmentPoll,
    User,
    VetContact,
    WildlifeEmergency,
    utc_now,
)

SAMPLE_PERSON_PHONE = "0500 000 00 00"
SAMPLE_POLL_PREFIX = "[Örnek İlan] "
FRONTEND_POLL_IMAGES_DIR = (
    Path(__file__).resolve().parent.parent / "frontend" / "public" / "images" / "polls"
)


def _resolve_local_poll_image(candidates: list[str]) -> str | None:
    """frontend/public/images/polls/ altında gerçek dosya varsa yolunu, yoksa None döndürür."""
    if not FRONTEND_POLL_IMAGES_DIR.is_dir():
        return None
    existing_by_lower = {
        p.name.lower(): p.name
        for p in FRONTEND_POLL_IMAGES_DIR.iterdir()
        if p.is_file() and p.suffix.lower() in {".jpg", ".jpeg", ".png", ".webp"}
    }
    for cand in candidates:
        matched = existing_by_lower.get(cand.lower())
        if matched:
            return f"/images/polls/{matched}"
    return None


def seed_admin() -> tuple[User | None, bool]:
    is_prod_or_vercel = (
        os.getenv("FLASK_ENV", "development").strip().lower() == "production"
        or os.getenv("VERCEL", "").strip().lower() in {"1", "true", "yes", "on"}
    )
    raw_email = os.getenv("ADMIN_EMAIL", "").strip().lower()
    raw_password = os.getenv("ADMIN_PASSWORD", "").strip()
    admin_name = (
        os.getenv("ADMIN_NAME", DEFAULT_DEV_ADMIN_NAME).strip()
        or DEFAULT_DEV_ADMIN_NAME
    )

    placeholder_passwords = {
        "",
        "degistiriniz-guclu-yonetici-sifresi",
        "degistiriniz",
    }

    if is_prod_or_vercel:
        if not raw_email or raw_password in placeholder_passwords:
            print(
                "UYARI: Canlı ortamda ADMIN_EMAIL veya geçerli ADMIN_PASSWORD tanımlı değil; yönetici hesabı oluşturma atlandı."
            )
            return None, False
        admin_email = raw_email
        admin_password = raw_password
    else:
        admin_email = raw_email or DEFAULT_DEV_ADMIN_EMAIL
        admin_password = (
            DEFAULT_DEV_ADMIN_PASSWORD
            if raw_password in placeholder_passwords
            else raw_password
        )

    existing = User.query.filter_by(email=admin_email).first()
    if existing is not None:
        if existing.role != "admin":
            existing.role = "admin"
            db.session.flush()
        return existing, False

    admin = User(
        name=admin_name,
        email=admin_email,
        role="admin",
    )
    admin.set_password(admin_password)
    db.session.add(admin)
    db.session.flush()
    return admin, True


def seed_locations() -> int:
    existing_keys = {
        (row.city, row.district, row.neighborhood)
        for row in db.session.query(
            Location.city, Location.district, Location.neighborhood
        ).all()
    }

    to_insert: list[Location] = []
    for city, district, neighborhood in iter_seed_locations():
        key = (city, district, neighborhood)
        if key not in existing_keys:
            to_insert.append(
                Location(
                    city=city,
                    district=district,
                    neighborhood=neighborhood,
                    is_custom=False,
                )
            )
            existing_keys.add(key)

    if to_insert:
        db.session.bulk_save_objects(to_insert)
    return len(to_insert)


def seed_feeding_points() -> int:
    now = utc_now()
    sample_points = [
        {
            "title": "Bartın Üniversitesi Kutlubey Kampüsü Girişi",
            "city": "Bartın",
            "district": "Merkez",
            "neighborhood": "Kutlubeyyazıcılar",
            "address_note": "Ana güvenlik kapısının sağındaki ağaçlık alan ve su kapları yanı.",
            "animal_type": "kopek",
            "density": "yuksek",
            "status": "fed",
            "last_fed_at": now - timedelta(hours=2),
            "sample_log": {
                "volunteer_name": "Elif Yılmaz",
                "food_type": "Kuru Mama + Temiz Su",
                "note": "6 köpek beslendi, su kapları tazelendi.",
            },
        },
        {
            "title": "Kemerköprü Irmak Kenarı Yürüyüş Yolu",
            "city": "Bartın",
            "district": "Merkez",
            "neighborhood": "Kemerköprü",
            "address_note": "Tarihi köprü altındaki bankların arkasındaki korunaklı kedi evleri.",
            "animal_type": "kedi",
            "density": "orta",
            "status": "needs_food",
            "last_fed_at": now - timedelta(hours=16),
            "sample_log": None,
        },
        {
            "title": "Amasra Sahil Parkı Kedi Besleme Alanı",
            "city": "Bartın",
            "district": "Amasra",
            "neighborhood": "Kum",
            "address_note": "Büyük Liman yürüyüş yolu sonundaki belediye kedi kulübeleri.",
            "animal_type": "kedi",
            "density": "yuksek",
            "status": "needs_food",
            "last_fed_at": None,
            "sample_log": None,
        },
        {
            "title": "Kuğulu Park Çevresi ve Tunalı Köşesi",
            "city": "Ankara",
            "district": "Çankaya",
            "neighborhood": "Tunalı Hilmi",
            "address_note": "Parkın üst kapısı yanındaki su çeşmesi çevresi.",
            "animal_type": "karma",
            "density": "orta",
            "status": "fed",
            "last_fed_at": now - timedelta(hours=3),
            "sample_log": {
                "volunteer_name": "Mert Kaya",
                "food_type": "Yaş Mama + Kuru Mama",
                "note": "Yavru kediler için yaş mama bırakıldı.",
            },
        },
        {
            "title": "Moda Sahil Parkı Çay Bahçesi Altı",
            "city": "İstanbul",
            "district": "Kadıköy",
            "neighborhood": "Moda",
            "address_note": "Kayalıkların üstündeki çimenlik alan, belediye mama istasyonu yanı.",
            "animal_type": "kedi",
            "density": "yuksek",
            "status": "fed",
            "last_fed_at": now - timedelta(hours=1),
            "sample_log": {
                "volunteer_name": "Zeynep Demir",
                "food_type": "Kuru Mama",
                "note": "Mama istasyonu dolduruldu, tüm kediler sağlıklı görünüyor.",
            },
        },
        {
            "title": "Bostanlı Rekreasyon Alanı Güney Girişi",
            "city": "İzmir",
            "district": "Karşıyaka",
            "neighborhood": "Bostanlı",
            "address_note": "Bisiklet yolu kenarındaki gölgelik çardak arkası.",
            "animal_type": "karma",
            "density": "dusuk",
            "status": "needs_food",
            "last_fed_at": now - timedelta(hours=18),
            "sample_log": None,
        },
    ]

    inserted = 0
    for item in sample_points:
        exists = FeedingPoint.query.filter_by(
            title=item["title"],
            city=item["city"],
            district=item["district"],
        ).first()
        if exists is not None:
            continue

        point = FeedingPoint(
            title=item["title"],
            city=item["city"],
            district=item["district"],
            neighborhood=item["neighborhood"],
            address_note=item["address_note"],
            animal_type=item["animal_type"],
            density=item["density"],
            status=item["status"],
            last_fed_at=item["last_fed_at"],
        )
        db.session.add(point)
        db.session.flush()

        sample_log = item["sample_log"]
        if sample_log is not None:
            db.session.add(
                FeedingLog(
                    point_id=point.id,
                    volunteer_name=sample_log["volunteer_name"],
                    food_type=sample_log["food_type"],
                    note=sample_log["note"],
                    fed_at=item["last_fed_at"] or now,
                )
            )
        inserted += 1

    return inserted


def seed_vet_contacts() -> int:
    sample_vets = [
        {
            "city": "Bartın",
            "district": "Merkez",
            "institution_name": "Bartın Belediyesi Veteriner İşleri Müdürlüğü ve Geçici Hayvan Bakımevi",
            "phone": "0378 227 10 26",
            "emergency_line": "153",
            "working_hours": "Hafta içi 08:30 - 17:30 (Acil ihbar: Alo 153)",
            "address": "Gölbucağı Mahallesi, Bartın Merkez",
        },
        {
            "city": "Bartın",
            "district": "Amasra",
            "institution_name": "Amasra Belediyesi Zabıta ve Veteriner Destek Birimi",
            "phone": "0378 315 10 04",
            "emergency_line": "153",
            "working_hours": "Hafta içi 08:30 - 17:30",
            "address": "Kum Mahallesi, Amasra / Bartın",
        },
        {
            "city": "Ankara",
            "district": "Çankaya",
            "institution_name": "Çankaya Belediyesi Veteriner İşleri Müdürlüğü",
            "phone": "0312 458 89 00",
            "emergency_line": "444 06 01",
            "working_hours": "Hafta içi 08:30 - 17:30 (7/24 Acil Müdahale Hattı)",
            "address": "Mühye Mahallesi, Çankaya / Ankara",
        },
        {
            "city": "Ankara",
            "district": "Keçiören",
            "institution_name": "Ankara Büyükşehir Belediyesi Hayvan Ambulansı (Başkent 153)",
            "phone": "0312 507 10 00",
            "emergency_line": "153",
            "working_hours": "7/24 Acil İhbar ve Nakil",
            "address": "Ankara Geneli Mobil Veteriner Hizmeti",
        },
        {
            "city": "İstanbul",
            "district": "Kadıköy",
            "institution_name": "Kadıköy Belediyesi Geçici Hayvan Bakım Merkezi",
            "phone": "0216 542 50 00",
            "emergency_line": "153",
            "working_hours": "Hafta içi 08:30 - 17:00 (Acil: İBB Alo 153)",
            "address": "Ataşehir Sınırı, Kadıköy / İstanbul",
        },
        {
            "city": "İstanbul",
            "district": "Beşiktaş",
            "institution_name": "Beşiktaş Belediyesi Veteriner İşleri Müdürlüğü",
            "phone": "444 44 55",
            "emergency_line": "153",
            "working_hours": "Hafta içi 08:30 - 17:30",
            "address": "Nisbetiye Mahallesi, Beşiktaş / İstanbul",
        },
        {
            "city": "İzmir",
            "district": "Karşıyaka",
            "institution_name": "Karşıyaka Belediyesi Veteriner İşleri Müdürlüğü",
            "phone": "0232 365 69 27",
            "emergency_line": "153",
            "working_hours": "Hafta içi 08:30 - 17:30 (Acil: HİM 153)",
            "address": "Örnekköy Mahallesi, Karşıyaka / İzmir",
        },
        {
            "city": "İzmir",
            "district": "Konak",
            "institution_name": "İzmir Büyükşehir Belediyesi Veteriner İşleri Şube Müdürlüğü",
            "phone": "0232 293 12 00",
            "emergency_line": "153",
            "working_hours": "7/24 Hemşehri İletişim Merkezi Üzerinden Acil Destek",
            "address": "Konak / İzmir",
        },
        {
            "city": "Antalya",
            "district": "Muratpaşa",
            "institution_name": "Antalya Büyükşehir Belediyesi Hayvan Sağlığı ve Yetiştiriciliği Şube Müdürlüğü",
            "phone": "0242 249 50 00",
            "emergency_line": "153",
            "working_hours": "7/24 Acil Müdahale",
            "address": "Kepezaltı / Muratpaşa, Antalya",
        },
        {
            "city": "Eskişehir",
            "district": "Tepebaşı",
            "institution_name": "Tepebaşı Belediyesi Doğal Yaşam Merkezi ve Veteriner İşleri",
            "phone": "0222 211 40 00",
            "emergency_line": "444 44 26",
            "working_hours": "Hafta içi 08:00 - 17:00",
            "address": "Aşağı Söğütönü Mahallesi, Tepebaşı / Eskişehir",
        },
    ]

    inserted = 0
    for vet in sample_vets:
        exists = VetContact.query.filter_by(
            city=vet["city"],
            district=vet["district"],
            institution_name=vet["institution_name"],
        ).first()
        if exists is not None:
            continue

        db.session.add(VetContact(**vet))
        inserted += 1

    return inserted


def seed_wildlife_emergencies() -> int:
    sample_lines = [
        {
            "organization_name": "DKMP Yaban Hayatı İhbar Hattı",
            "phone_number": "0312 207 50 00",
            "description": (
                "Doğa Koruma ve Milli Parklar Genel Müdürlüğü doğrudan santral hattı. "
                "Yaralı yırtıcı kuş, kirpi, kaplumbağa ve koruma altındaki yaban hayvanları için doğrudan arayın."
            ),
            "category": "dkmp",
            "is_direct_line": True,
            "display_order": 1,
        },
        {
            "organization_name": "Yaban Hayatı Kurtarma & Acil Çağrı (DKMP 112)",
            "phone_number": "112",
            "description": (
                "Belediye santralinde sıra beklemeden 7/24 doğrudan 'DKMP Yaban Hayatı Ekibi' "
                "bağlantısı isteyerek yaralı yaban hayvanı konumunu bildirin."
            ),
            "category": "yaban_kurtarma",
            "is_direct_line": True,
            "display_order": 2,
        },
        {
            "organization_name": "Kuş & Karga Acil İlk Müdahale Danışma",
            "phone_number": "0212 473 70 70",
            "description": (
                "Üniversite Veteriner Fakültesi Yaban Hayatı ve Kuş Acil Birimi doğrudan danışma hattı "
                "(kanat kırığı, yuvadan düşen yavru karga/ebabil ve travma vakaları)."
            ),
            "category": "kus_acil",
            "is_direct_line": True,
            "display_order": 3,
        },
    ]

    inserted = 0
    for line in sample_lines:
        existing = WildlifeEmergency.query.filter_by(
            category=line["category"],
            organization_name=line["organization_name"],
        ).first()
        if existing is not None:
            continue
        db.session.add(WildlifeEmergency(**line))
        inserted += 1

    return inserted


def seed_treatment_polls() -> int:
    sample_polls = [
        {
            "base_title": "Kemerköprü'de Ön Patisi İncinen Sarman Kedi Tedavisi",
            "city": "Bartın",
            "district": "Merkez",
            "animal_type": "kedi",
            "image_candidates": [
                "sarman-kedi.jpg",
                "sarman-kedi.jpeg",
                "sarman-kedi.png",
                "sarman-kedi.webp",
                "kedi-1.jpg",
                "kedi-1.png",
                "kedi-1.webp",
                "kedi.jpg",
                "kedi.png",
                "kedi.webp",
                "poll-1.jpg",
                "poll-1.png",
                "poll-1.webp",
            ],
            "is_wildlife": False,
            "animal_info": (
                "Örnek ilan: Kemerköprü Irmak kenarında bulunan yaklaşık 1 yaşındaki sarman kedi "
                "ön sağ patisine basamıyor. Röntgen, ağrı kesici ve pansuman tedavisi gerekiyor."
            ),
            "estimated_cost": Decimal("3200.00"),
            "status": "aktif",
            "contact_name": "Elif Yılmaz (Örnek)",
            "contact_phone": SAMPLE_PERSON_PHONE,
            "clinic_name": "Bartın Örnek Veteriner Kliniği",
            "clinic_phone": SAMPLE_PERSON_PHONE,
            "location_detail": "Kemerköprü Mahallesi, tarihi köprü girişi çay bahçesi yanı.",
            "sample_votes": [
                {
                    "volunteer_name": "Mert Kaya",
                    "support_type": "maddi_destek",
                    "pledge_amount": Decimal("750.00"),
                    "note": "Klinikle teyitleşip röntgen masrafına katkı sağlayacağım.",
                    "contact_info": SAMPLE_PERSON_PHONE,
                },
                {
                    "volunteer_name": "Selin Arslan",
                    "support_type": "veteriner_ulasim",
                    "pledge_amount": Decimal("0.00"),
                    "note": "Hafta içi 17:30 sonrası aracımla kliniğe götürebilirim.",
                    "contact_info": SAMPLE_PERSON_PHONE,
                },
            ],
        },
        {
            "base_title": "Kuğulu Park Çevresi Hasta Yavru Köpek İçin Acil Tedavi",
            "city": "Ankara",
            "district": "Çankaya",
            "animal_type": "kopek",
            "image_candidates": [
                "yavru-kopek.jpg",
                "yavru-kopek.jpeg",
                "yavru-kopek.png",
                "yavru-kopek.webp",
                "kopek.jpg",
                "kopek.png",
                "kopek.webp",
                "poll-2.jpg",
                "poll-2.png",
                "poll-2.webp",
            ],
            "is_wildlife": False,
            "animal_info": (
                "Örnek ilan: Yüksek ateş ve halsizlik belirtileri gösteren 4 aylık yavru köpek "
                "serum ve antibiyotik tedavisi altında. İyileşme sonrası 1 haftalık geçici yuva aranıyor."
            ),
            "estimated_cost": Decimal("4800.00"),
            "status": "aktif",
            "contact_name": "Deniz Aksoy (Örnek)",
            "contact_phone": SAMPLE_PERSON_PHONE,
            "clinic_name": "Çankaya Örnek Veteriner Kliniği",
            "clinic_phone": SAMPLE_PERSON_PHONE,
            "location_detail": "Tunalı Hilmi Caddesi, Kuğulu Park üst kapı su çeşmesi yakını.",
            "sample_votes": [
                {
                    "volunteer_name": "Burak Özkan",
                    "support_type": "maddi_destek",
                    "pledge_amount": Decimal("1200.00"),
                    "note": "Klinik hesabına doğrudan destek olacağım.",
                    "contact_info": None,
                },
                {
                    "volunteer_name": "Ayşe Demir",
                    "support_type": "gecici_yuva",
                    "pledge_amount": Decimal("0.00"),
                    "note": "Taburcu sonrası 10 gün evimde misafir edebilirim.",
                    "contact_info": SAMPLE_PERSON_PHONE,
                },
            ],
        },
        {
            "base_title": "Beşiktaş Parkında Kanadı İncinen Yavru Karga Rehabilitasyonu",
            "city": "İstanbul",
            "district": "Beşiktaş",
            "animal_type": "kus_karga",
            "image_candidates": [
                "yavru-karga.jpg",
                "yavru-karga.jpeg",
                "yavru-karga.png",
                "yavru-karga.webp",
                "karga.jpg",
                "karga.png",
                "karga.webp",
                "kus.jpg",
                "kus.png",
                "poll-3.jpg",
                "poll-3.png",
                "poll-3.webp",
            ],
            "is_wildlife": True,
            "animal_info": (
                "Örnek ilan: Kedi saldırısı sonrası sol kanadını toplayamayan yavru leş kargası hava delikli "
                "kutuda kliniğe ulaştırıldı. Kanat röntgeni, antibiyotik tedavisi ve DKMP rehabilitasyon nakli gerekiyor."
            ),
            "estimated_cost": Decimal("2100.00"),
            "status": "aktif",
            "contact_name": "Kerem Aydın (Örnek)",
            "contact_phone": SAMPLE_PERSON_PHONE,
            "clinic_name": "Kanatlı & Egzotik Örnek Polikliniği",
            "clinic_phone": SAMPLE_PERSON_PHONE,
            "location_detail": "Abbasağa Parkı üst giriş merdivenleri yanı.",
            "sample_votes": [
                {
                    "volunteer_name": "Derya Koç",
                    "support_type": "maddi_destek",
                    "pledge_amount": Decimal("650.00"),
                    "note": "Kanat röntgeni ve ilk antibiyotik masrafı için kliniği aradım.",
                    "contact_info": SAMPLE_PERSON_PHONE,
                },
                {
                    "volunteer_name": "Oğuzhan Şen",
                    "support_type": "veteriner_ulasim",
                    "pledge_amount": Decimal("0.00"),
                    "note": "Tedavi sonrası DKMP rehabilitasyon merkezine naklini üstlenebilirim.",
                    "contact_info": SAMPLE_PERSON_PHONE,
                },
            ],
        },
        {
            "base_title": "Karşıyaka'da Gündüz Bitkin Bulunan Yaralı Kirpi Klinik Bakımı",
            "city": "İzmir",
            "district": "Karşıyaka",
            "animal_type": "kirpi",
            "image_candidates": [
                "yarali-kirpi.jpg",
                "yarali-kirpi.jpeg",
                "yarali-kirpi.png",
                "yarali-kirpi.webp",
                "kirpi.jpg",
                "kirpi.png",
                "kirpi.webp",
                "poll-4.jpg",
                "poll-4.png",
                "poll-4.webp",
            ],
            "is_wildlife": True,
            "animal_info": (
                "Örnek ilan: Bostanlı yürüyüş yolu kenarında gündüz güneş altında aşırı susuz ve arka bacağında "
                "sıyrıkla bulunan yetişkin kirpi kliniğe alındı. Sıvı sağaltımı, parazit temizliği ve yara bakımı uygulanıyor."
            ),
            "estimated_cost": Decimal("1850.00"),
            "status": "aktif",
            "contact_name": "Melis Çelik (Örnek)",
            "contact_phone": SAMPLE_PERSON_PHONE,
            "clinic_name": "Karşıyaka Örnek Veteriner Kliniği",
            "clinic_phone": SAMPLE_PERSON_PHONE,
            "location_detail": "Bostanlı Rekreasyon Alanı bisiklet yolu çardak arkası.",
            "sample_votes": [
                {
                    "volunteer_name": "Ece Tunç",
                    "support_type": "maddi_destek",
                    "pledge_amount": Decimal("500.00"),
                    "note": "Serum ve oksijen kabini masrafına destek sözü.",
                    "contact_info": SAMPLE_PERSON_PHONE,
                },
            ],
        },
        {
            "base_title": "Muratpaşa'da Kabuğu Çatlayan Kara Kaplumbağası Onarım Tedavisi",
            "city": "Antalya",
            "district": "Muratpaşa",
            "animal_type": "kaplumbaga",
            "image_candidates": [
                "kaplumbaga.jpg",
                "kaplumbaga.jpeg",
                "kaplumbaga.png",
                "kaplumbaga.webp",
                "kara-kaplumbagasi.jpg",
                "kara-kaplumbagasi.png",
                "poll-5.jpg",
                "poll-5.png",
                "poll-5.webp",
            ],
            "is_wildlife": True,
            "animal_info": (
                "Örnek ilan: Yol kenarında araç sürtmesi sonucu üst kabuğunda çatlak oluşan kara kaplumbağası "
                "koruma altına alındı. Steril kabuk sabitleme ve enfeksiyon önleyici tedavi yapılıyor."
            ),
            "estimated_cost": Decimal("2600.00"),
            "status": "aktif",
            "contact_name": "Serkan Yılmaz (Örnek)",
            "contact_phone": SAMPLE_PERSON_PHONE,
            "clinic_name": "Akdeniz Örnek Yaban Hayatı Kliniği",
            "clinic_phone": SAMPLE_PERSON_PHONE,
            "location_detail": "Lara Eski Yol koruluk sınırı, yürüyüş parkuru girişi.",
            "sample_votes": [
                {
                    "volunteer_name": "Nihan Kurt",
                    "support_type": "maddi_destek",
                    "pledge_amount": Decimal("900.00"),
                    "note": "Kabuk sabitleme malzemesi için klinikle görüştüm.",
                    "contact_info": None,
                },
            ],
        },
        {
            "base_title": "Moda Sahilinde Göz Enfeksiyonlu Tekir Kedi Bakımı",
            "city": "İstanbul",
            "district": "Kadıköy",
            "animal_type": "kedi",
            "image_candidates": [
                "tekir-kedi.jpg",
                "tekir-kedi.jpeg",
                "tekir-kedi.png",
                "tekir-kedi.webp",
                "kedi-2.jpg",
                "kedi-2.png",
                "kedi-2.webp",
                "poll-6.jpg",
                "poll-6.png",
                "poll-6.webp",
            ],
            "is_wildlife": False,
            "animal_info": (
                "Örnek ilan: Her iki gözünde ileri derecede enfeksiyon bulunan yavru tekir kedi "
                "muayene edildi, damla ve klinik gözetim süreci sürüyor."
            ),
            "estimated_cost": Decimal("2400.00"),
            "status": "aktif",
            "contact_name": "Zeynep Demir (Örnek)",
            "contact_phone": SAMPLE_PERSON_PHONE,
            "clinic_name": "Moda Örnek Veteriner Kliniği",
            "clinic_phone": SAMPLE_PERSON_PHONE,
            "location_detail": "Moda Sahil Parkı çay bahçesi altı, belediye kedi evleri önü.",
            "sample_votes": [
                {
                    "volunteer_name": "Caner Yıldız",
                    "support_type": "maddi_destek",
                    "pledge_amount": Decimal("600.00"),
                    "note": "İlaç masraflarına destek taahhüdü.",
                    "contact_info": None,
                },
            ],
        },
    ]

    inserted = 0
    for item in sample_polls:
        base_title = item["base_title"]
        sample_title = f"{SAMPLE_POLL_PREFIX}{base_title}"
        resolved_image = _resolve_local_poll_image(item["image_candidates"])

        existing = TreatmentPoll.query.filter(
            TreatmentPoll.city == item["city"],
            TreatmentPoll.district == item["district"],
            TreatmentPoll.title.in_([base_title, sample_title]),
        ).first()

        if existing is not None:
            # Mevcut örnek kayıtları güncelle: Örnek ilan etiketi, sahte olmayan telefon, clinic_verified=False, stok fotoğraf temizliği
            existing.title = sample_title
            existing.is_sample = True
            existing.clinic_verified = False
            existing.contact_name = item["contact_name"]
            existing.contact_phone = SAMPLE_PERSON_PHONE
            existing.clinic_name = item["clinic_name"]
            existing.clinic_phone = SAMPLE_PERSON_PHONE
            existing.animal_type = item["animal_type"]
            existing.is_wildlife = bool(item["is_wildlife"])
            existing.animal_info = item["animal_info"]
            if not existing.image_url or "unsplash.com" in existing.image_url:
                existing.image_url = resolved_image
            elif resolved_image and existing.image_url.startswith("/images/polls/"):
                existing.image_url = resolved_image

            for vote in existing.votes:
                if vote.contact_info:
                    vote.contact_info = SAMPLE_PERSON_PHONE
            continue

        sample_votes = item["sample_votes"]
        pledged_total = sum(
            (v["pledge_amount"] for v in sample_votes),
            Decimal("0.00"),
        )
        poll = TreatmentPoll(
            title=sample_title,
            city=item["city"],
            district=item["district"],
            animal_type=item["animal_type"],
            image_url=resolved_image,
            is_wildlife=item["is_wildlife"],
            clinic_verified=False,
            is_sample=True,
            animal_info=item["animal_info"],
            estimated_cost=item["estimated_cost"],
            pledged_amount=pledged_total,
            status=item["status"],
            contact_name=item["contact_name"],
            contact_phone=SAMPLE_PERSON_PHONE,
            clinic_name=item["clinic_name"],
            clinic_phone=SAMPLE_PERSON_PHONE,
            location_detail=item["location_detail"],
        )
        db.session.add(poll)
        db.session.flush()

        for vote_data in sample_votes:
            db.session.add(
                PollVote(
                    poll_id=poll.id,
                    volunteer_name=vote_data["volunteer_name"],
                    support_type=vote_data["support_type"],
                    pledge_amount=vote_data["pledge_amount"],
                    note=vote_data["note"],
                    contact_info=vote_data["contact_info"],
                )
            )
        inserted += 1

    return inserted


def run_seed() -> None:
    app = create_app()
    with app.app_context():
        admin, admin_created = seed_admin()
        loc_added = seed_locations()
        points_added = seed_feeding_points()
        vets_added = seed_vet_contacts()
        wildlife_added = seed_wildlife_emergencies()
        polls_added = seed_treatment_polls()
        db.session.commit()

        total_cities = db.session.query(Location.city).distinct().count()
        total_locations = Location.query.count()
        total_points = FeedingPoint.query.count()
        total_vets = VetContact.query.count()
        total_wildlife = WildlifeEmergency.query.count()
        total_polls = TreatmentPoll.query.count()

        print("=== PatiNokta Seed Tamamlandı ===")
        if admin is not None:
            print(
                f"Yönetici: {admin.email} ({'yeni oluşturuldu' if admin_created else 'zaten mevcut / rol korundu'})"
            )
        else:
            print("Yönetici: Atlandı (ADMIN_EMAIL / ADMIN_PASSWORD eksik)")
        print(f"Konumlar: +{loc_added} yeni kayıt | Toplam {total_cities} il, {total_locations} mahalle/bölge")
        print(f"Besleme Noktaları: +{points_added} yeni kayıt | Toplam {total_points} nokta")
        print(f"Belediye Veterinerleri: +{vets_added} yeni kayıt | Toplam {total_vets} kayıt")
        print(f"Yaban Hayatı Direkt Hatlar: +{wildlife_added} yeni kayıt | Toplam {total_wildlife} hat")
        print(f"Tedavi Destek Anketleri: +{polls_added} yeni kayıt | Toplam {total_polls} anket")


if __name__ == "__main__":
    run_seed()
