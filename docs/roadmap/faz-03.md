# Faz 3: Gönüllü Sohbet (Chat) Odası ve Nokta İletişim Notları Backend API

> **Token Dostu Kural:** Yeni sohbette çalıştırın. Yalnızca gönüllü sohbet odası ve nokta bazlı iletişim notları API'lerini geliştirin.

## Faz Amacı
Gönüllülerin kendi aralarında genel veya il bazlı sohbet edebileceği mesajlaşma API'sini ve besleme noktası altındaki acil/normal gönüllü notları API'sini güvenli şekilde oluşturmak.

---

## Yapılacaklar Listesi (TODO)
- [x] `backend/app/routes/chat.py` oluştur ve `create_app()` içine kaydet:
  - [x] `GET /api/chat/messages`: Seçilen oda (`room_city="Genel"` veya il adı) için son 50 mesajı kronolojik sırada getir (`after_id` parametresiyle yeni mesajları hafif çekme desteği).
  - [x] `POST /api/chat/messages`: Yeni sohbet mesajı gönder (`room_city`, `sender_name`, `message`). HTML temizliği, boş mesaj engeli, max 500 karakter ve `Flask-Limiter` spam koruması uygula.
  - [x] `DELETE /api/chat/messages/<id>`: Yalnızca yönetici tarafından uygunsuz mesajı silme.
- [x] `backend/app/routes/notes.py` oluştur ve `create_app()` içine kaydet:
  - [x] `GET /api/points/<id>/notes`: Acil notlar üstte olacak şekilde nokta notlarını listele.
  - [x] `POST /api/points/<id>/notes`: Gönüllü notu ve `is_urgent` (Acil Durum) bildirimi ekle.
  - [x] `DELETE /api/notes/<id>`: Yönetici yetkisiyle not silme.

## Tamamlanma Kriteri
- Sohbet mesajları gönderilip okunabiliyor, `after_id` ile yalnızca yeni mesajlar geliyor ve spam/XSS koruması aktif.
