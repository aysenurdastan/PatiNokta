# 🐾 PatiNokta – Sokak Hayvanları Besleme Noktası ve Gönüllü Koordinasyon Platformu

**PatiNokta**, Türkiye genelinde il/ilçe/mahalle bazlı sokak hayvanı besleme noktalarının durumunu (*Besleme Yapıldı / Besleme Bekliyor*) anlık takip etmeyi, gönüllülerin sohbet odalarında koordine olmasını, yaralı hayvanlar için tedavi destek anketleri açılmasını, belediye veteriner iletişim bilgilerine hızlı erişimi ve yavru/beslenme rehberlerini tek platformda sunan web tabanlı bir uygulamadır.

---

## 📋 Proje Künyesi

| Proje Künye Alanı | Proje Bilgileri |
| :--- | :--- |
| **Projenin Adı** | **PatiNokta** – Sokak Hayvanları Besleme Noktası ve Gönüllü Koordinasyon Platformu |
| **Projenin Konusu ve Amacı** | İl/ilçe/mahalle bazlı besleme noktalarının anlık takibini, gönüllü sohbet koordinasyonunu, yaralı hayvan tedavi destek anketlerini, belediye veteriner iletişim erişimini ve bilinçli besleme/yavru bakım rehberliğini tek web platformunda birleştirmek. |
| **Kullanılan Temel Teknolojiler** | Python 3.11, Flask 3.1, PostgreSQL 16, SQLAlchemy, Flask-Migrate, Flask-Limiter, React 18, Vite 6, Tailwind CSS 3 |
| **Canlı Sunucu (Demo) URL** | *(Aşama F tamamlandığında eklenecektir)* |
| **GitHub Kaynak Kod Linki** | https://github.com/aysenurdastan/PatiNokta |
| **Öğrencinin Adı Soyadı** | Ayşenur Daştan |
| **Program** | Yapay Zekâ Operatörlüğü |
| **Dersin Adı** | Yapay Zeka ve Bulut Teknolojileri |
| **Danışman Öğretim Elemanı** | Öğr. Gör. Celal DEMİR |
| **Teslim Tarihi** | *(Final teslim tarihinde eklenecektir)* |

---

## ✨ Temel Özellikler

* 📍 **81 İl / İlçe / Mahalle Besleme Takibi:** Kayıtlı konum hiyerarşisi ve yeni bölge/mahalle ekleme desteğiyle tek tıkla *"Besleme Yapıldı"* bildirimi ve 12 saat sonunda otomatik *"Besleme Bekliyor"* güncellemesi.
* 💬 **Gönüllü Sohbet (Chat) Odaları:** Türkiye Geneli ve il bazlı odalarda gönüllüler arası anlık koordinasyon.
* 🩺 **Yaralı Hayvan Tedavi Destek Anketleri:** Bölge, hayvan durumu ve tahmini tedavi tutarıyla destek anketi açma, taahhüt/ulaşım/geçici yuva katılımı ve ilerleme çubuğu takibi.
* 🏥 **Belediye Veterinerleri İletişim Rehberi:** İl/ilçe bazlı belediye veteriner işleri, `ALO 153` acil ihbar kartı ve mobilde tek tıkla arama (`tel:`).
* 🍼 **Yavru Bakım & Güvenli/Yasaklı Yiyecekler Rehberi:** Yavru hayvan bulunduğunda yapılacaklar ve kedi/köpekler için güvenli/zehirli yiyecekler bilgilendirme sekmesi.
* 🌦️ **Mevsimsel Acil Uyarı & Gönüllü Katkı Özeti:** Kış/yaz mevsimsel hatırlatmalar ve gönüllü katkı rozetleri.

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
# .env içindeki SECRET_KEY ve ADMIN_PASSWORD alanlarını güncelleyin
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

### 3. Otomatik Testler ve Production Build
```bash
# Backend uç durum & güvenlik testleri
.\backend\venv\Scripts\python.exe -m unittest discover -s backend/tests -v

# Frontend production build
cd frontend && npm run build
```

---

## 📄 Proje Dokümantasyonu ve Yol Haritası

* 👉 **[Proje Makalesini Görüntüle (patinokta_proje_makalesi.md)](patinokta_proje_makalesi.md)**
* 🗺️ **[10 Fazlı Proje Yol Haritasını Görüntüle (ROADMAP.md)](ROADMAP.md)**
* 🚀 **[Canlı Yayın (Render/Neon + Vercel/Netlify) ve SSL Rehberi (DEPLOY.md)](DEPLOY.md)**
