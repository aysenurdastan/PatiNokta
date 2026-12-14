# Faz 4: Yaralı Hayvan Tedavi Destek Anketi ve Belediye Veteriner İletişim API

> **Token Dostu Kural:** Yeni sohbette çalıştırın. Yalnızca tedavi anketleri ve belediye veteriner rehberi backend uçlarını yazın.

## Faz Amacı
Yaralı hayvan bulunduğunda tedavi masrafı ve destek katılımı için anket açılabilmesini ve il/ilçe bazlı belediye veteriner iletişim bilgilerinin sorgulanabilmesini sağlamak.

---

## Yapılacaklar Listesi (TODO)
- [x] `backend/app/routes/polls.py` oluştur ve `create_app()` içine kaydet:
  - [x] `GET /api/polls`: İl/ilçe ve durum (`aktif` / `tamamlandi`) filtreli tedavi destek anketlerini, toplam katılım sayısını ve taahhüt edilen destek tutarını (`pledged_amount` / `estimated_cost`) hesaplayarak listele.
  - [x] `POST /api/polls`: Yeni yaralı hayvan tedavi destek anketi aç (`title`, `city`, `district`, `animal_info`, `estimated_cost`).
  - [x] `POST /api/polls/<id>/vote`: Ankete katılım/destek oyu ekle (`volunteer_name`, `support_type`: `maddi_destek` | `veteriner_ulasim` | `gecici_yuva` | `paylasim`, `pledge_amount`, `note`). `pledged_amount` toplamını otomatik güncelle.
  - [x] `PATCH /api/polls/<id>/status` ve `DELETE /api/polls/<id>`: Yönetici tarafından anketi "Tedavi Tamamlandı" olarak kapatma veya silme.
- [x] `backend/app/routes/vets.py` oluştur ve `create_app()` içine kaydet:
  - [x] `GET /api/vets`: İl (`city`), ilçe (`district`) ve arama (`q`) destekli belediye veteriner iletişim bilgilerini listele.
  - [x] `POST /api/vets`: Yeni belediye veteriner veya acil ihbar hattı kaydı ekleme (yönetici veya gönüllü önerisi).

## Tamamlanma Kriteri
- Tedavi anketi açma, destek oyu kullanma (yüzde hesaplaması) ve belediye veteriner listeleme uçları hatasız çalışıyor.
