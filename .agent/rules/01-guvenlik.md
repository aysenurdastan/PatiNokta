---
trigger: always_on
description: PatiNokta backend ve frontend güvenlik kuralları
---

# Güvenlik Kuralları (Zorunlu)

1. **Gizli Bilgi Yönetimi:** Veritabanı şifresi, `SECRET_KEY` veya yönetici şifresi asla kaynak koda yazılmaz. Tüm hassas değerler `.env` dosyasından okunur; `.env` dosyası `.gitignore` içindedir.
2. **SQL Enjeksiyonu Koruması:** Ham SQL string birleştirme yasaktır. Tüm sorgular SQLAlchemy ORM ile parametreli yazılır.
3. **Girdi Doğrulama ve XSS Koruması:**
   - Sohbet mesajları, anket açıklamaları, nokta başlıkları ve gönüllü notları dahil tüm kullanıcı girdilerinde HTML/script etiketleri temizlenir ve maksimum karakter sınırı doğrulanır.
   - Frontend'de `dangerouslySetInnerHTML` kullanılmaz.
4. **Yetkilendirme ve Şifre Güvenliği:** Şifreler `werkzeug.security.generate_password_hash` ile hashlenir. Yönetici silme/kapatma uçları sunucu tarafında imzalı token ile korunur.
5. **CORS ve Hız Sınırlama:** `Flask-CORS` yalnızca `.env` içindeki `CORS_ORIGINS` adreslerine izin verir. Yazma uçlarında (`POST`, `DELETE`) ve sohbet mesajı göndermede `Flask-Limiter` ile spam koruması uygulanır.
6. **Güvenli Hata Mesajları:** Üretim ortamında stack trace gizlenir; istemciye yalnızca anlaşılır Türkçe hata mesajları döndürülür.
