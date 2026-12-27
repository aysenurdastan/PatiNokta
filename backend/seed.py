"""PatiNokta başlangıç verilerini (idempotent) veritabanına yükleyen seed betiği."""

from __future__ import annotations

import os
from datetime import timedelta
from decimal import Decimal

from app import create_app, db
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


def seed_admin() -> tuple[User | None, bool]:
    admin_email = os.getenv("ADMIN_EMAIL", "").strip().lower()
    admin_password = os.getenv("ADMIN_PASSWORD", "").strip()
    admin_name = os.getenv("ADMIN_NAME", "PatiNokta Yönetici").strip()

    if not admin_email or not admin_password:
        print(
            "UYARI: ADMIN_EMAIL veya ADMIN_PASSWORD tanımlı değil; yönetici hesabı oluşturma atlandı."
        )
        return None, False

    existing = User.query.filter_by(email=admin_email).first()
    if existing is not None:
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
            "title": "Kemerköprü'de Ön Patisi İncinen Sarman Kedi Tedavisi",
            "city": "Bartın",
            "district": "Merkez",
            "animal_type": "kedi",
            "image_url": "https://images.unsplash.com/photo-1514888286974-6c03e2ca1dba?auto=format&fit=crop&w=900&q=80",
            "is_wildlife": False,
            "clinic_verified": True,
            "animal_info": (
                "Kemerköprü Irmak kenarında bulunan yaklaşık 1 yaşındaki sarman kedi "
                "ön sağ patisine basamıyor. Röntgen, ağrı kesici ve pansuman tedavisi gerekiyor."
            ),
            "estimated_cost": Decimal("3200.00"),
            "status": "aktif",
            "contact_name": "Elif Yılmaz",
            "contact_phone": "0532 410 74 01",
            "clinic_name": "Bartın Pati Dostu Veteriner Kliniği",
            "clinic_phone": "0378 227 45 60",
            "location_detail": "Kemerköprü Mahallesi, tarihi köprü girişi çay bahçesi yanı.",
            "sample_votes": [
                {
                    "volunteer_name": "Mert Kaya",
                    "support_type": "maddi_destek",
                    "pledge_amount": Decimal("750.00"),
                    "note": "Klinikle teyitleşip röntgen masrafına katkı sağlayacağım.",
                    "contact_info": "0535 210 11 22",
                },
                {
                    "volunteer_name": "Selin Arslan",
                    "support_type": "veteriner_ulasim",
                    "pledge_amount": Decimal("0.00"),
                    "note": "Hafta içi 17:30 sonrası aracımla kliniğe götürebilirim.",
                    "contact_info": "0542 612 33 44",
                },
            ],
        },
        {
            "title": "Kuğulu Park Çevresi Hasta Yavru Köpek İçin Acil Tedavi",
            "city": "Ankara",
            "district": "Çankaya",
            "animal_type": "kopek",
            "image_url": "https://images.unsplash.com/photo-1583511655857-d19b40a7a54e?auto=format&fit=crop&w=900&q=80",
            "is_wildlife": False,
            "clinic_verified": True,
            "animal_info": (
                "Yüksek ateş ve halsizlik belirtileri gösteren 4 aylık yavru köpek "
                "serum ve antibiyotik tedavisi altında. İyileşme sonrası 1 haftalık geçici yuva aranıyor."
            ),
            "estimated_cost": Decimal("4800.00"),
            "status": "aktif",
            "contact_name": "Deniz Aksoy",
            "contact_phone": "0533 890 06 12",
            "clinic_name": "Çankaya Can Dostları Veteriner Kliniği",
            "clinic_phone": "0312 426 88 90",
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
                    "contact_info": "0538 745 09 18",
                },
            ],
        },
        {
            "title": "Beşiktaş Parkında Kanadı İncinen Yavru Karga Rehabilitasyonu",
            "city": "İstanbul",
            "district": "Beşiktaş",
            "animal_type": "kus_karga",
            "image_url": "https://images.unsplash.com/photo-1549608276-5786777e6587?auto=format&fit=crop&w=900&q=80",
            "is_wildlife": True,
            "clinic_verified": True,
            "animal_info": (
                "Kedi saldırısı sonrası sol kanadını toplayamayan yavru leş kargası hava delikli "
                "kutuda kliniğe ulaştırıldı. Kanat röntgeni, antibiyotik tedavisi ve DKMP rehabilitasyon nakli gerekiyor."
            ),
            "estimated_cost": Decimal("2100.00"),
            "status": "aktif",
            "contact_name": "Kerem Aydın",
            "contact_phone": "0534 720 34 19",
            "clinic_name": "Kanatlı & Egzotik Veteriner Polikliniği",
            "clinic_phone": "0212 260 44 82",
            "location_detail": "Abbasağa Parkı üst giriş merdivenleri yanı.",
            "sample_votes": [
                {
                    "volunteer_name": "Derya Koç",
                    "support_type": "maddi_destek",
                    "pledge_amount": Decimal("650.00"),
                    "note": "Kanat röntgeni ve ilk antibiyotik masrafı için kliniği aradım.",
                    "contact_info": "0537 880 12 45",
                },
                {
                    "volunteer_name": "Oğuzhan Şen",
                    "support_type": "veteriner_ulasim",
                    "pledge_amount": Decimal("0.00"),
                    "note": "Tedavi sonrası DKMP rehabilitasyon merkezine naklini üstlenebilirim.",
                    "contact_info": "0541 392 80 10",
                },
            ],
        },
        {
            "title": "Karşıyaka'da Gündüz Bitkin Bulunan Yaralı Kirpi Klinik Bakımı",
            "city": "İzmir",
            "district": "Karşıyaka",
            "animal_type": "kirpi",
            "image_url": "https://images.unsplash.com/photo-1584553421349-3557471bed79?auto=format&fit=crop&w=900&q=80",
            "is_wildlife": True,
            "clinic_verified": True,
            "animal_info": (
                "Bostanlı yürüyüş yolu kenarında gündüz güneş altında aşırı susuz ve arka bacağında "
                "sıyrıkla bulunan yetişkin kirpi kliniğe alındı. Sıvı sağaltımı, parazit temizliği ve yara bakımı uygulanıyor."
            ),
            "estimated_cost": Decimal("1850.00"),
            "status": "aktif",
            "contact_name": "Melis Çelik",
            "contact_phone": "0539 415 35 72",
            "clinic_name": "Karşıyaka Doğa & Yaban Dostu Veteriner Kliniği",
            "clinic_phone": "0232 369 18 40",
            "location_detail": "Bostanlı Rekreasyon Alanı bisiklet yolu çardak arkası.",
            "sample_votes": [
                {
                    "volunteer_name": "Ece Tunç",
                    "support_type": "maddi_destek",
                    "pledge_amount": Decimal("500.00"),
                    "note": "Serum ve oksijen kabini masrafına destek sözü.",
                    "contact_info": "0532 604 99 11",
                },
            ],
        },
        {
            "title": "Muratpaşa'da Kabuğu Çatlayan Kara Kaplumbağası Onarım Tedavisi",
            "city": "Antalya",
            "district": "Muratpaşa",
            "animal_type": "kaplumbaga",
            "image_url": "https://images.unsplash.com/photo-1437622368342-7a3d73a34c8f?auto=format&fit=crop&w=900&q=80",
            "is_wildlife": True,
            "clinic_verified": True,
            "animal_info": (
                "Yol kenarında araç sürtmesi sonucu üst kabuğunda çatlak oluşan kara kaplumbağası "
                "koruma altına alındı. Steril kabuk sabitleme ve enfeksiyon önleyici tedavi yapılıyor."
            ),
            "estimated_cost": Decimal("2600.00"),
            "status": "aktif",
            "contact_name": "Serkan Yılmaz",
            "contact_phone": "0530 912 07 44",
            "clinic_name": "Akdeniz Egzotik ve Yaban Hayatı Kliniği",
            "clinic_phone": "0242 321 65 90",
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
            "title": "Moda Sahilinde Göz Enfeksiyonlu Tekir Kedi Bakımı",
            "city": "İstanbul",
            "district": "Kadıköy",
            "animal_type": "kedi",
            "image_url": "https://images.unsplash.com/photo-1573865526739-10659fec78a5?auto=format&fit=crop&w=900&q=80",
            "is_wildlife": False,
            "clinic_verified": True,
            "animal_info": (
                "Her iki gözünde ileri derecede enfeksiyon bulunan yavru tekir kedi "
                "muayene edildi, damla ve klinik gözetim süreci sürüyor."
            ),
            "estimated_cost": Decimal("2400.00"),
            "status": "aktif",
            "contact_name": "Zeynep Demir",
            "contact_phone": "0536 340 21 95",
            "clinic_name": "Moda Sahil Veteriner Kliniği",
            "clinic_phone": "0216 338 54 12",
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
        existing = TreatmentPoll.query.filter_by(
            title=item["title"],
            city=item["city"],
            district=item["district"],
        ).first()
        if existing is not None:
            # Eski seed kaydı varsa eksik fotoğraf, tür ve iletişim/klinik alanlarını veri çoğaltmadan tamamla
            if not existing.animal_type and item.get("animal_type"):
                existing.animal_type = item["animal_type"]
            if not existing.image_url and item.get("image_url"):
                existing.image_url = item["image_url"]
            if existing.is_wildlife is None:
                existing.is_wildlife = bool(item.get("is_wildlife", False))
            if existing.clinic_verified is None:
                existing.clinic_verified = bool(item.get("clinic_verified", True))
            if not existing.contact_name and item["contact_name"]:
                existing.contact_name = item["contact_name"]
            if not existing.contact_phone and item["contact_phone"]:
                existing.contact_phone = item["contact_phone"]
            if not existing.clinic_name and item["clinic_name"]:
                existing.clinic_name = item["clinic_name"]
            if not existing.clinic_phone and item["clinic_phone"]:
                existing.clinic_phone = item["clinic_phone"]
            if not existing.location_detail and item["location_detail"]:
                existing.location_detail = item["location_detail"]
            continue

        sample_votes = item["sample_votes"]
        pledged_total = sum(
            (v["pledge_amount"] for v in sample_votes),
            Decimal("0.00"),
        )
        poll = TreatmentPoll(
            title=item["title"],
            city=item["city"],
            district=item["district"],
            animal_type=item["animal_type"],
            image_url=item["image_url"],
            is_wildlife=item["is_wildlife"],
            clinic_verified=item["clinic_verified"],
            animal_info=item["animal_info"],
            estimated_cost=item["estimated_cost"],
            pledged_amount=pledged_total,
            status=item["status"],
            contact_name=item["contact_name"],
            contact_phone=item["contact_phone"],
            clinic_name=item["clinic_name"],
            clinic_phone=item["clinic_phone"],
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
                f"Yönetici: {admin.email} ({'yeni oluşturuldu' if admin_created else 'zaten mevcut'})"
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
