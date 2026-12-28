# 🐾 PatiNokta – Sokak Hayvanları Besleme Noktası ve Gönüllü Koordinasyon Platformu

**PatiNokta**, Türkiye genelinde 81 il, ilçe ve mahalle bazlı sokak hayvanı besleme noktalarının durumunu (*Besleme Yapıldı / Besleme Bekliyor*) kart ve liste üzerinden anlık takip etmeyi, gönüllülerin sohbet odalarında koordine olmasını, yaralı hayvanlar için fotoğraflı tedavi destek ilanları açılmasını, belediye veteriner iletişim bilgilerine hızlı erişimi ve yavru/beslenme rehberlerini tek platformda sunan web tabanlı bir uygulamadır.

---

## 📋 Proje Künyesi

| Proje Künye Alanı | Proje Bilgileri |
| :--- | :--- |
| **Projenin Adı** | **PatiNokta** – Sokak Hayvanları Besleme Noktası ve Gönüllü Koordinasyon Platformu |
| **Projenin Konusu ve Amacı** | İl/ilçe/mahalle bazlı besleme noktalarının anlık takibini (12 saatlik otomatik sıfırlama), gönüllü sohbet koordinasyonunu, fotoğraflı yaralı hayvan tedavi destek ilanlarını, belediye veteriner iletişim erişimini ve bilinçli besleme/yavru bakım rehberliğini tek web platformunda birleştirmek. |
| **Kullanılan Temel Teknolojiler** | Python 3.11, Flask 3.1.3, PostgreSQL 16 (`psycopg2-binary`), SQLAlchemy, Flask-Migrate, Flask-CORS 6, Flask-Limiter, React 18, Vite 6, Tailwind CSS 3 |
| **Canlı Sunucu (Demo) URL** | https://patinokta.vercel.app |
| **GitHub Kaynak Kod Linki** | https://github.com/aysenurdastan/PatiNokta |
| **Öğrencinin Adı Soyadı** | Ayşenur Daştan |
| **Öğrenci Numarası** | `[Öğrenci Numaranızı Giriniz]` |
| **Program** | Yapay Zekâ Operatörlüğü |
| **Ders Kodu ve Adı** | `[Ders Kodunu Giriniz]` – Yapay Zeka ve Bulut Teknolojileri |
| **Danışman Öğretim Elemanı** | Öğr. Gör. Celal DEMİR |
| **Teslim Tarihi** | `[GG.AA.YYYY - Teslim Tarihini Giriniz]` |

---

## ✨ Temel Özellikler

* 📍 **81 İl / İlçe / Mahalle Besleme Takibi:** Harita/GPS karmaşası olmadan kayıtlı konum hiyerarşisi ve yeni bölge/mahalle ekleme desteğiyle tek tıkla *"Besleme Yapıldı"* bildirimi ve **12 saat** sonunda otomatik *"Besleme Bekliyor"* güncellemesi.
* 🔐 **Güvenli Üyelik, Sahiplik ve Hesabım Paneli:** Görüntüleme herkese açık; besleme bildirme, nokta/ilan/not ekleme, fotoğraf yükleme, destek olma ve sohbet yazma giriş zorunludur (`401`). 7 günlük oturum, şifre değiştiğinde eski token'ları geçersiz kılma ve **Hesabım → İlanlarım** yönetimi bulunur.
* 💬 **Gönüllü Sohbet (Chat) Odaları:** Türkiye Geneli ve 81 il bazlı odalarda gönüllüler arası koordinasyon.
* 🩺 **Fotoğraflı Tedavi Destek İlanları:** Veritabanı tabanlı kalıcı fotoğraf yükleme (`/api/uploads/<dosya>`) veya `frontend/public/images/polls/` görselleri, yalnızca yönetici onaylı **Klinik Teyitli** rozeti ve telefon/destekçi gizlilik koruması.
* 🏥 **Belediye Veterinerleri & Yaban Hayatı Hatları:** İl/ilçe bazlı belediye veteriner işleri, `ALO 153`, `112` ve doğrudan DKMP/Kuş Acil hatları (`tel:`).
* 🍼 **Yavru Bakım & Güvenli/Yasaklı Yiyecekler Rehberi:** Yavru hayvan bulunduğunda yapılacaklar ve kedi, köpek, kuş/karga, kirpi, kaplumbağa için güvenli/zehirli yiyecekler rehberi.

---

## 🚀 Yerel Kurulum ve Çalıştırma

### 1. Backend (Flask API)
```bash
cd backend
python -m venv venv
# Windows PowerShell:
.\venv\Scripts\Activate.ps1
pip install -r requirements.txt
copy .env.example .env
# .env içindeki SECRET_KEY, ADMIN_EMAIL ve ADMIN_PASSWORD alanlarını güncelleyin
flask db upgrade
python seed.py
python run.py
```

### 2. Frontend (React + Vite)
```bash
cd frontend
npm install
copy .env.example .env
npm run dev
```

### 3. Vercel Canlı Ortam Değişkenleri (Özet)
Vercel üzerinde canlı yayın için aşağıdaki ortam değişkenleri zorunludur:
- `DATABASE_URL` (`postgresql://...` — PostgreSQL bağlantı adresi)
- `SECRET_KEY` (En az 32 karakterli güçlü rastgele anahtar)
- `ADMIN_EMAIL` (Yönetici e-posta adresi)
- `ADMIN_PASSWORD` (Güçlü yönetici şifresi)

### 4. Otomatik Testler ve Production Build
```bash
# Backend uç durum & güvenlik testleri
.\backend\venv\Scripts\python.exe -m unittest discover -s backend/tests -v

# Frontend production build
cd frontend && npm run build
```

---

## 📄 Proje Dokümantasyonu

* 📖 **[Kullanım Kılavuzunu Görüntüle (KULLANIM_KILAVUZU.md)](KULLANIM_KILAVUZU.md)**
* 👉 **[Proje Makalesini Görüntüle (PROJE_MAKALESI.md)](PROJE_MAKALESI.md)**
* 🗺️ **[10 Fazlı Proje Yol Haritasını Görüntüle (ROADMAP.md)](ROADMAP.md)**
* 🚀 **[Canlı Yayın (Vercel Services + PostgreSQL) ve SSL Rehberi (DEPLOY.md)](DEPLOY.md)**
