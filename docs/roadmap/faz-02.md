# Faz 2: İl/İlçe/Mahalle Konum Altyapısı ve Besleme Noktaları REST API

> **Token Dostu Kural:** Yeni sohbette çalıştırın. Yalnızca konum verileri, seed ve besleme noktaları API uçlarına odaklanın.

## Faz Amacı
Türkiye'nin 81 ilini ve örnek ilçe/mahalle hiyerarşisini veritabanına yüklemek, kullanıcıların yeni mahalle/bölge ekleyebilmesini sağlamak ve besleme noktaları API uçlarını yazmak.

---

## Yapılacaklar Listesi (TODO)
- [ ] `backend/app/data/turkiye_locations.py` dosyasında 81 il ve örnek ilçe/mahalle başlangıç listesini hazırla (kullanıcı yeni ilçe/mahalle girdiğinde `locations` tablosuna dinamik kayıt desteğiyle).
- [ ] `backend/seed.py` dosyasını yaz ve çalıştır:
  - [ ] 1 varsayılan yönetici (`admin@patinokta.org` / `Admin123!`)
  - [ ] 81 il + örnek ilçe/mahalle kayıtları (Bartın, Ankara, İstanbul, İzmir vb. detaylı örneklerle)
  - [ ] 6 örnek besleme noktası ve örnek belediye veteriner kayıtları.
- [ ] `backend/app/validators.py` ve `backend/app/errors.py` (HTML temizliği, uzunluk kontrolü, standart Türkçe JSON hataları ve güvenlik başlıkları) modüllerini yaz.
- [ ] `backend/app/routes/locations.py`: `GET /api/locations/cities`, `GET /api/locations/districts?city=...`, `GET /api/locations/neighborhoods?city=...&district=...` ve `POST /api/locations` (yeni mahalle/bölge ekleme).
- [ ] `backend/app/routes/points.py`:
  - [ ] `GET /api/points` (il, ilçe, mahalle, durum, yoğunluk, tür, arama `q` ve sayfalama + 12 saat otomatik sıfırlama).
  - [ ] `GET /api/points/<id>`, `POST /api/points`, `POST /api/points/<id>/feed`, `DELETE /api/points/<id>`.
- [ ] `backend/app/routes/auth.py`: `GET /api/stats` ve `POST /api/auth/login` (imzalı token ile).

## Tamamlanma Kriteri
- Konum uçları ve besleme noktaları CRUD/filtreleme uçları test edilip `200/201` döndürüyor.
