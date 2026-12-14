# Faz 1: Proje Altyapısı, Genişletilmiş Veritabanı Modelleri ve `.env` Kurulumu

> **Token Dostu Kural:** Bu fazı yeni bir sohbette (New Chat) çalıştırın. Yalnızca bu fazdaki backend temel kurulumunu yapın.

## Faz Amacı
Backend klasör yapısını, `.env` ayarlarını, genişletilmiş tüm veritabanı modellerini (konumlar, besleme noktaları, sohbet, tedavi anketleri, belediye veterinerleri) ve ilk migration geçişini hatasız kurmak.

---

## Yapılacaklar Listesi (TODO)
- [ ] `backend/` ve `frontend/` ana klasörlerini oluştur.
- [ ] `backend/requirements.txt` dosyasını sabit sürümlerle yaz (`Flask==3.1.0`, `Flask-SQLAlchemy==3.1.1`, `Flask-Migrate==4.1.0`, `psycopg2-binary==2.9.10`, `Flask-CORS==5.0.0`, `Flask-Limiter==3.8.0`, `python-dotenv==1.0.1`, `gunicorn==23.0.0`).
- [ ] `backend/.env.example` ve yerel `backend/.env` dosyasını oluştur (`DATABASE_URL=sqlite:///patinokta_dev.db`, `SECRET_KEY`, `FLASK_ENV=development`, `CORS_ORIGINS=http://localhost:5173`, `FEEDING_RESET_HOURS=12`).
- [ ] `backend/app/config.py`, `backend/app/__init__.py` (`create_app`, `Migrate(..., render_as_batch=True)`, `/api/health`) ve `backend/run.py` dosyalarını yaz.
- [ ] `backend/app/models.py` içinde şu 9 modeli ve indekslerini tanımla:
  - [ ] `User`, `Location`, `FeedingPoint`, `FeedingLog`, `VolunteerNote`, `ChatMessage`, `TreatmentPoll`, `PollVote`, `VetContact`.
- [ ] Sanal ortamı (`venv`) kur, paketleri yükle, `flask db init`, `flask db migrate -m "ilk tablolar"` ve `flask db upgrade` komutlarını çalıştır.

## Tamamlanma Kriteri
- `GET http://127.0.0.1:5000/api/health` isteği `200 OK` ve `{"status": "ok", "database": "connected"}` döndürüyor.
- `docs/roadmap/faz-01.md` ve `ROADMAP.md` güncellendi.
