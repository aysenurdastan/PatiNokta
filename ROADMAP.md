# 🐾 PatiNokta – Genişletilmiş Proje Yol Haritası (10 Fazlı Roadmap)

**PatiNokta**, Türkiye genelinde il/ilçe/mahalle bazlı sokak hayvanı besleme noktalarının durumunu (*Besleme Yapıldı / Besleme Bekliyor*) anlık takip etmeyi, gönüllülerin sohbet ekranında koordine olmasını, yaralı hayvanlar için tedavi destek anketleri açılmasını, belediye veteriner iletişim bilgilerine hızlı erişimi ve yavru/beslenme rehberlerini tek çatı altında sunan web tabanlı platformdur.

> **İlgili Proje Dokümanları (GitHub Ana Dizin):**
> * 📋 [Proje Künyesi (README.md)](README.md)
> * 📖 [Kullanım Kılavuzu (KULLANIM_KILAVUZU.md)](KULLANIM_KILAVUZU.md)
> * 📄 [Proje Makalesi (PROJE_MAKALESI.md)](PROJE_MAKALESI.md)

> **Token Dostu Antigravity IDE Kuralı:** Bağlam şişmesini önlemek ve yüksek kod kalitesi sağlamak için proje **10 bağımsız ve küçük faza** bölünmüştür. **Her faz ayrı bir yeni sohbet (New Chat) penceresinde** ilgili `/faz-X` komutu veya `@docs/roadmap/faz-X.md` dosyası çağrılarak çalıştırılacaktır.

---

## 1. Teknoloji Yığını ve Sürümleri

| Katman | Teknoloji | Sürüm | Kullanım Amacı |
| :--- | :--- | :--- | :--- |
| **Backend Dili** | Python | `3.11.x` | Ana sunucu tarafı geliştirme dili |
| **Web Framework** | Flask | `>=3.1.3` | Modüler REST API geliştirme |
| **ORM & Migration** | Flask-SQLAlchemy / Flask-Migrate | `>=3.1.1` / `>=4.1.0` | Veritabanı modelleme ve sürüm geçişleri |
| **Veritabanı** | PostgreSQL (`psycopg2-binary`) | `16.x` (`>=2.9.10`) | İlişkisel veri ve fotoğraf saklama (Canlı: PostgreSQL, Yerel: SQLite) |
| **Güvenlik & Araçlar** | Flask-CORS / Flask-Limiter / python-dotenv | `>=6.0.0` / `>=3.8.0` / `>=1.2.2` | CORS, hız sınırlama ve `.env` yönetimi |
| **Production Sunucu** | Gunicorn | `23.0.0` | Canlı ortam WSGI uygulama sunucusu |
| **Frontend Runtime** | Node.js / npm | `20.x LTS` | Ön yüz paket yönetimi ve derleme |
| **Frontend Framework** | React | `18.3.1` | Bileşen tabanlı kullanıcı arayüzü |
| **Build Aracı** | Vite | `6.0.x` | Hızlı geliştirme sunucusu ve production build |
| **Stil & İkonlar** | Tailwind CSS / Lucide React | `3.4.17` / `0.468.0` | Modern, duyarlı (responsive) tasarım ve ikonlar |
| **HTTP İstemcisi** | Axios | `^1.13.x` | Frontend–Backend API iletişimi |

---

## 2. Önceliklendirilen 4 Temel Kalite İlkesi

Antigravity IDE `.agent/rules/` klasöründeki 4 kural dosyası tüm fazlarda otomatik (`always_on`) uygulanır:

1. **Güvenlik:** `.agent/rules/01-guvenlik.md` — `.env` gizliliği, ORM parametreli sorgular, XSS temizliği, rate limiting, şifre hashleme ve girdi doğrulama.
2. **Performans ve Hız:** `.agent/rules/02-performans.md` — Veritabanı indeksleri, sayfalama, N+1 sorgu engelleme, debounce, hafif polling ve Vite kod bölme.
3. **Kullanıcı Deneyimi (UX):** `.agent/rules/03-ux-kullanici-deneyimi.md` — Mobil öncelikli tasarım, WCAG erişilebilirlik, renk körü dostu rozetler, yükleme iskeletleri ve sade Türkçe akış.
4. **Front-End Tasarım Kalitesi:** `.agent/rules/04-frontend-tasarim.md` — Tutarlı doğa dostu renk paleti, net tipografi hiyerarşisi, responsive ızgara düzeni ve modern kart estetiği.

---

## 3. Veritabanı Şeması Özeti

- `users`: Yönetici ve gönüllü hesapları (`id`, `name`, `email`, `password_hash`, `role`, `token_version`, `created_at`)
- `locations`: İl / İlçe / Mahalle hiyerarşisi (`id`, `city`, `district`, `neighborhood`, `is_custom`)
- `feeding_points`: Besleme noktaları (`id`, `owner_id`, `title`, `city`, `district`, `neighborhood`, `address_note`, `animal_type`, `density`, `status`, `last_fed_at`, `created_at`)
- `feeding_logs`: Besleme geçmişi (`id`, `point_id`, `user_id`, `volunteer_name`, `food_type`, `note`, `fed_at`)
- `volunteer_notes`: Nokta bazlı acil/normal notlar (`id`, `point_id`, `user_id`, `author_name`, `message`, `is_urgent`, `created_at`)
- `chat_messages`: Gönüllü sohbet odası mesajları (`id`, `user_id`, `room_city`, `sender_name`, `message`, `created_at`)
- `treatment_polls`: Yaralı hayvan tedavi destek ilanları (`id`, `owner_id`, `title`, `city`, `district`, `animal_type`, `image_url`, `is_wildlife`, `clinic_verified`, `is_sample`, `animal_info`, `estimated_cost`, `pledged_amount`, `status`, `contact_name`, `contact_phone`, `clinic_name`, `clinic_phone`, `location_detail`, `created_at`)
- `poll_votes`: Anket katılım/destek kayıtları (`id`, `poll_id`, `user_id`, `volunteer_name`, `support_type`, `pledge_amount`, `note`, `contact_info`, `created_at`)
- `vet_contacts`: Belediye veteriner iletişim rehberi (`id`, `city`, `district`, `institution_name`, `phone`, `emergency_line`, `working_hours`, `address`)
- `wildlife_emergencies`: Doğrudan yaban hayatı ve kuş acil ihbar hatları (`id`, `organization_name`, `phone_number`, `description`, `category`, `is_direct_line`)
- `uploaded_images`: Veritabanında kalıcı saklanan ilan fotoğrafları (`id`, `filename`, `content_type`, `data`, `size_bytes`, `uploader_id`, `created_at`)

---

## 4. 10 Fazlı Geliştirme Planı ve İlerleme Takibi (TODO)

- [x] **Faz 1:** [Proje Altyapısı, Genişletilmiş Veritabanı Modelleri, Migration ve `.env` Kurulumu](docs/roadmap/faz-01.md)
- [x] **Faz 2:** [Türkiye İl/İlçe/Mahalle Konum Altyapısı ve Besleme Noktaları REST API](docs/roadmap/faz-02.md)
- [x] **Faz 3:** [Gönüllü Sohbet (Chat) Odası ve Nokta İletişim Notları Backend API](docs/roadmap/faz-03.md)
- [x] **Faz 4:** [Yaralı Hayvan Tedavi Destek Anketi ve Belediye Veteriner İletişim Backend API](docs/roadmap/faz-04.md)
- [x] **Faz 5:** [Frontend Kurulumu, Tasarım Sistemi, Çok Sekmeli Navigasyon ve Ana Ekran](docs/roadmap/faz-05.md)
- [x] **Faz 6:** [İl/İlçe/Mahalle Seçicili Yeni Nokta Ekleme, Tek Tıkla Besleme ve Detay Modalı](docs/roadmap/faz-06.md)
- [x] **Faz 7:** [Gönüllü Sohbet (Chat) Ekranı ve Bölge Bazlı Mesajlaşma Arayüzü](docs/roadmap/faz-07.md)
- [x] **Faz 8:** [Yaralı Hayvan Tedavi Destek Anketi ve Belediye Veteriner Rehberi Arayüzü](docs/roadmap/faz-08.md)
- [x] **Faz 9:** [Yavru Bakım Rehberi, Güvenli/Yasaklı Yiyecekler, Mevsimsel Uyarı ve Yönetici Paneli](docs/roadmap/faz-09.md)
- [x] **Faz 10:** [Fonksiyonel/Uç Durum Testleri, Performans Optimizasyonu, Production Build ve Canlı SSL](docs/roadmap/faz-10.md)
