# 🚀 PatiNokta Canlı Yayın (Deployment) ve HTTPS/SSL Rehberi

> **Aktif Canlı Sunucu (HTTPS/SSL):** https://patinokta.vercel.app (Tam Yığın **Vercel Services** — `/api/*` Flask Backend + `/` React/Vite SPA)

Bu rehber, **PatiNokta** platformunu ücretsiz bulut servisleri üzerinde **PostgreSQL + Flask/Gunicorn (Backend) + React/Vite (Frontend)** veya tek projede **Vercel Services** mimarisiyle ve **otomatik HTTPS (SSL)** sertifikasıyla canlıya almak için gereken tüm adımları içerir.

---

## 1. Canlı Mimari Özeti

| Katman | Önerilen Servis | Kök Dizin | HTTPS (SSL) |
| :--- | :--- | :--- | :--- |
| **Veritabanı** | Render PostgreSQL veya Neon PostgreSQL 16 | — | Zorunlu SSL (`sslmode=require`) |
| **Backend API** | Render Web Service (`gunicorn "app:create_app()"`) | `backend/` | Otomatik Let's Encrypt HTTPS |
| **Frontend UI** | Vercel veya Netlify Static Site (`vite build`) | `frontend/` | Otomatik HTTPS (SSL) |

> **Önemli Güvenlik Kuralı:** `SECRET_KEY`, `DATABASE_URL` ve `ADMIN_PASSWORD` değerleri asla GitHub deposuna yazılmaz; yalnızca Render / Vercel panelindeki **Environment Variables** bölümünden tanımlanır.

---

## 2. Backend ve PostgreSQL Yayını (Render)

### Seçenek A: `render.yaml` Blueprint ile Tek Tıkla Kurulum (Önerilen)

Depo kökünde hazır bulunan [`render.yaml`](render.yaml) dosyası hem `patinokta-db` (PostgreSQL) veritabanını hem de `patinokta-backend` (Python 3.11 + Gunicorn) servisini otomatik oluşturur:

1. [Render Dashboard](https://dashboard.render.com) hesabınıza giriş yapın.
2. **New +** → **Blueprint** seçeneğine tıklayın ve GitHub üzerindeki `PatiNokta` deposunu seçin.
3. Render `render.yaml` dosyasını otomatik tanıyacaktır. Kurulum ekranında şu 3 ortam değişkenini girin:
   - `CORS_ORIGINS`: Frontend yayına alındıktan sonra elde edeceğiniz HTTPS adresini girin (ör. `https://patinokta.vercel.app`). Başlangıçta geçici olarak `http://localhost:5173` yazıp frontend yayını bitince güncelleyebilirsiniz.
   - `ADMIN_EMAIL`: Yönetici giriş e-posta adresi (ör. `admin@patinokta.org`).
   - `ADMIN_PASSWORD`: Güçlü bir yönetici parolası (en az 12 karakter, harf/rakam/sembol içeren).
4. **Apply** butonuna tıklayın.
   - Render önce PostgreSQL veritabanını oluşturur, ardından `pip install -r requirements.txt` ile bağımlılıkları kurar.
   - Başlangıç komutu (`flask db upgrade && python seed.py && gunicorn "app:create_app()" ...`) tüm 10 veritabanı tablosunu ve başlangıç verilerini (idempotent olarak, tekrar çalışsa da çoğaltmadan) otomatik oluşturur ve uygulamayı başlatır.
5. Kurulum tamamlandığında backend HTTPS adresinizi not alın (ör. `https://patinokta-backend.onrender.com`).

### Seçenek B: Neon PostgreSQL + Render Manuel Kurulum

Veritabanını **Neon** üzerinde barındırmak isterseniz:

1. [Neon Console](https://console.neon.tech) üzerinden yeni bir PostgreSQL 16 projesi oluşturun ve `postgresql://...sslmode=require` bağlantı adresini kopyalayın.
2. Render'da **New +** → **Web Service** oluşturun ve `PatiNokta` deposunu bağlayın:
   - **Root Directory:** `backend`
   - **Runtime:** `Python 3`
   - **Build Command:** `pip install -r requirements.txt`
   - **Start Command:** `flask db upgrade && python seed.py && gunicorn "app:create_app()" --bind 0.0.0.0:$PORT --workers 2 --threads 4 --timeout 120`
   - **Health Check Path:** `/api/health`
3. **Environment Variables** sekmesinde aşağıdaki değişkenleri ekleyin:

| Değişken | Örnek / Açıklama |
| :--- | :--- |
| `PYTHON_VERSION` | `3.11.9` |
| `FLASK_APP` | `run.py` |
| `FLASK_ENV` | `production` |
| `SECRET_KEY` | En az 32 byte rastgele anahtar (`python -c "import secrets; print(secrets.token_hex(32))"`) |
| `DATABASE_URL` | Neon veya Render PostgreSQL bağlantı adresi (`postgresql://...`) |
| `CORS_ORIGINS` | Canlı frontend HTTPS adresi (ör. `https://patinokta.vercel.app`) |
| `FEEDING_RESET_HOURS` | `12` |
| `ADMIN_NAME` | `PatiNokta Yönetici` |
| `ADMIN_EMAIL` | Yönetici e-postası |
| `ADMIN_PASSWORD` | Güçlü yönetici şifresi |

---

## 3. İlk Veritabanı Verilerinin (Seed) Yüklenmesi

`backend/seed.py` betiği **idempotent** (tekrar çalıştırıldığında mükerrer kayıt oluşturmayan) yapıda yazılmıştır ve `render.yaml` içindeki `startCommand` ile her yayında otomatik olarak çalışır. İsterseniz yerel bilgisayardan canlı `DATABASE_URL` ile manuel de çalıştırabilirsiniz:

- **Render Shell (ücretli plan)** veya **yerel bilgisayardan canlı `DATABASE_URL` ile**:

```bash
cd backend
# Windows PowerShell örneği (canlı DB bağlantı adresinizle):
$env:FLASK_APP="run.py"
$env:DATABASE_URL="postgresql://<kullanici>:<sifre>@<sunucu>/<veritabani>?sslmode=require"
$env:ADMIN_NAME="PatiNokta Yönetici"
$env:ADMIN_EMAIL="admin@patinokta.org"
$env:ADMIN_PASSWORD="<guclu-yonetici-sifreniz>"
python -m flask db upgrade
python seed.py
```

### Backend Sağlık ve SSL Doğrulaması

Tarayıcıda veya terminalde canlı API adresinizi açın:

```text
https://<render-backend-adresiniz>.onrender.com/api/health
```

Beklenen yanıt (`200 OK`):

```json
{
  "database": "connected",
  "status": "ok"
}
```

---

## 4. Frontend Yayını (Vercel veya Netlify)

### Seçenek A: Vercel (Önerilen)

`frontend/vercel.json` dosyası SPA yönlendirmesi ve güvenlik başlıkları için hazır durumdadır.

1. [Vercel Dashboard](https://vercel.com) → **Add New…** → **Project** bölümünden `PatiNokta` GitHub deposunu seçin.
2. Proje ayarlarını yapın:
   - **Framework Preset:** `Vite`
   - **Root Directory:** `frontend`
   - **Build Command:** `npm run build`
   - **Output Directory:** `dist`
3. **Environment Variables** bölümüne ekleyin:
   - `VITE_API_BASE_URL` = `https://<render-backend-adresiniz>.onrender.com/api` *(sonunda `/` olmadan)*
4. **Deploy** butonuna tıklayın. Vercel otomatik olarak HTTPS (SSL) sertifikalı canlı bir URL üretir (ör. `https://patinokta.vercel.app`).

### Seçenek B: Netlify

1. [Netlify](https://app.netlify.com) → **Add new site** → **Import an existing project** → `PatiNokta` deposunu seçin.
2. Yapılandırma:
   - **Base directory:** `frontend`
   - **Build command:** `npm run build`
   - **Publish directory:** `frontend/dist`
3. **Environment variables** altına `VITE_API_BASE_URL=https://<render-backend-adresiniz>.onrender.com/api` ekleyin ve dağıtımı başlatın.

---

## 5. CORS Eşleştirmesi ve Canlı Son Kontrol Listesi

Frontend HTTPS adresiniz oluştuktan sonra mutlaka şu son adımları tamamlayın:

1. **Render CORS Güncellemesi:** Render → `patinokta-backend` → **Environment** → `CORS_ORIGINS` değerini canlı frontend adresinizle güncelleyin (ör. `https://patinokta.vercel.app`, sonunda `/` olmadan) ve servisi yeniden başlatın.
2. **SSL & Sağlık Kontrolü:**
   - [ ] Frontend `https://...` adresi geçerli SSL kilidi ile açılıyor.
   - [ ] `https://<backend>/api/health` yanıtı `{"status": "ok", "database": "connected"}` dönüyor.
   - [ ] Tüm 5 sekme (Besleme Noktaları, Gönüllü Sohbet, Tedavi Anketleri, Belediye Veterinerleri, Bakım & Beslenme Rehberi) konsol hatası olmadan yükleniyor.
   - [ ] Yeni nokta ekleme, besleme bildirimi, sohbet mesajı ve yönetici girişi canlı PostgreSQL üzerinde kalıcı olarak çalışıyor.
3. **Dokümantasyon Güncellemesi:**
   - [ ] Alınan canlı HTTPS (SSL) URL'yi [`README.md`](README.md) içindeki **Canlı Sunucu (Demo) URL** satırına ve **Final Proje Formu**na ekleyin.
