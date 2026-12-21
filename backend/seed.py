"""PatiNokta başlangıç verilerini (idempotent) veritabanına yükleyen seed betiği."""

from __future__ import annotations

import os
from datetime import timedelta

from app import create_app, db
from app.data.turkiye_locations import iter_seed_locations
from app.models import (
    FeedingLog,
    FeedingPoint,
    Location,
    User,
    VetContact,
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


def run_seed() -> None:
    app = create_app()
    with app.app_context():
        admin, admin_created = seed_admin()
        loc_added = seed_locations()
        points_added = seed_feeding_points()
        vets_added = seed_vet_contacts()
        db.session.commit()

        total_cities = db.session.query(Location.city).distinct().count()
        total_locations = Location.query.count()
        total_points = FeedingPoint.query.count()
        total_vets = VetContact.query.count()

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


if __name__ == "__main__":
    run_seed()
