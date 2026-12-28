# 🚀 PatiNokta Canlı Yayın (Deployment) ve HTTPS/SSL Rehberi

> **Aktif Canlı Sunucu (HTTPS/SSL):** https://patinokta.vercel.app (Tam Yığın **Vercel Services** — `/api/*` Flask Backend + `/` React/Vite SPA + **PostgreSQL**)

Bu rehber, **PatiNokta** platformunu **Vercel Services + PostgreSQL (Neon / Supabase / Render PostgreSQL)** mimarisiyle veri kaybı olmadan ve **otomatik HTTPS (SSL)** sertifikasıyla canlıya almak için gereken tüm adımları içerir.

---

## 1. Canlı Mimari ve Kalıcılık Özeti

| Katman | Servis / Yapı | Kök Dizin | Açıklama |
| :--- | :--- | :--- | :--- |
| **Veritabanı** | Neon / Render PostgreSQL 16 (`psycopg2-binary`) | — | Kalıcı veritabanı + fotoğraflar (`uploaded_images` tablosu) |
| **Backend API** | Vercel Services (`wsgi:app`) veya Gunicorn | `backend/` | `/api/*` REST uçları, 7 günlük imzalı oturum |
| **Frontend UI** | Vercel Services (`vite build`) | `frontend/` | `/` React 18 SPA arayüzü |

> **Kritik Kalıcılık ve Güvenlik Kuralı:**
> - Production veya Vercel ortamında `DATABASE_URL` ya da `SECRET_KEY` eksikse uygulama geçici SQLite veya rastgele anahtar **kullanmaz**, açık hata vererek durur.
> - Yüklenen ilan fotoğrafları sunucusuz `/tmp` dizini yerine doğrudan PostgreSQL veritabanında (`uploaded_images`) saklanır ve `/api/uploads/<dosya>` adresinden sunulur.

---

## 2. Vercel Ortam Değişkenleri (Zorunlu)

Vercel Dashboard → Projeniz (`patinokta`) → **Settings** → **Environment Variables** bölümüne aşağıdaki değişkenleri ekleyin:

| Değişken Adı | Zorunluluk | Örnek / Açıklama |
| :--- | :--- | :--- |
| `DATABASE_URL` | **Zorunlu** | `postgresql://<kullanici>:<sifre>@<sunucu>/<veritabani>?sslmode=require` (`postgres://` girilse bile otomatik `postgresql://` yapılır) |
| `SECRET_KEY` | **Zorunlu** | En az 32 karakterlik güçlü rastgele anahtar (`python -c "import secrets; print(secrets.token_hex(32))"`) |
| `ADMIN_EMAIL` | **Zorunlu** | Yönetici hesabı e-postası (ör. `admin@patinokta.org`) |
| `ADMIN_PASSWORD` | **Zorunlu** | Güçlü yönetici şifresi (uygulama/seed bu hesap yoksa `role="admin"` olarak oluşturur, varsa rolünü korur) |
| `FLASK_ENV` | Önerilen | `production` |
| `CORS_ORIGINS` | Önerilen | `https://patinokta.vercel.app` (varsayılan olarak da dahildir) |
| `FEEDING_RESET_HOURS` | Opsiyonel | `12` (son beslemeden 12 saat sonra noktalar otomatik *Besleme Bekliyor* olur) |

---

## 3. Canlı Veritabanı Migration ve Seed Komutları

Şema değişiklikleri **Flask-Migrate** ile yönetilir. Canlı PostgreSQL veritabanına tabloları/güncellemeleri ve yönetici + başlangıç verilerini uygulamak için yerel terminalinizden (PowerShell) şu komutları çalıştırın:

```powershell
cd backend
.\venv\Scripts\Activate.ps1

$env:FLASK_APP="run.py"
$env:FLASK_ENV="production"
$env:SECRET_KEY="<en-az-32-karakterlik-canli-secret-key>"
$env:DATABASE_URL="postgresql://<kullanici>:<sifre>@<sunucu>/<veritabani>?sslmode=require"
$env:ADMIN_EMAIL="admin@patinokta.org"
$env:ADMIN_PASSWORD="<guclu-yonetici-sifreniz>"

flask db upgrade
python seed.py
```

- `flask db upgrade`: Tüm migration geçmişini (`uploaded_images`, `token_version`, `owner_id`/`user_id`, `clinic_verified=False` dahil) eksiksiz uygular.
- `python seed.py`: Yönetici hesabını (`role="admin"`), 81 il konumlarını, belediye veteriner rehberini, yaban hayatı acil hatlarını ve `[Örnek İlan]` olarak işaretlenmiş (`0500 000 00 00` örnek telefonlu) başlangıç kayıtlarını mükerrer kayıt oluşturmadan yükler/günceller.

---

## 4. Alternatif Yayın: Render Blueprint (`render.yaml`)

Backend'i ayrı bir WSGI servisinde çalıştırmak isterseniz depo kökündeki [`render.yaml`](render.yaml) dosyası `flask db upgrade && python seed.py && gunicorn "app:create_app()"` başlangıç komutuyla PostgreSQL + Gunicorn kurulumunu destekler. Bu senaryoda frontend tarafında `VITE_API_BASE_URL=https://<render-adresiniz>.onrender.com/api` tanımlanır.

---

## 5. Canlı Yayın Sonrası Doğrulama Listesi

- [ ] `https://patinokta.vercel.app/api/health` adresi `{"database": "connected", "status": "ok"}` döndürüyor.
- [ ] `ADMIN_EMAIL` ve `ADMIN_PASSWORD` ile yönetici girişi yapılabiliyor ve sayfa yenilendiğinde oturum (7 gün) korunuyor.
- [ ] Giriş yapmadan görüntüleme çalışıyor; yazma butonlarına tıklandığında giriş penceresi açılıyor.
- [ ] Fotoğraflı yeni ilan oluşturulduğunda görsel veritabanına kaydediliyor ve `/api/uploads/<dosya>` adresinden kalıcı olarak okunabiliyor.
