# Faz 5: Frontend Kurulumu, Tasarım Sistemi, Navigasyon ve Ana Ekran

> **Token Dostu Kural:** Yeni sohbette çalıştırın. Yalnızca React/Vite kurulumu, ortak tasarım bileşenleri ve ana besleme noktaları listesine odaklanın.

## Faz Amacı
React 18 + Vite 6 + Tailwind CSS 3 ön yüzünü kurmak, çok sekmeli temiz navigasyonu oluşturmak ve ana besleme noktaları ekranını canlı API verileriyle bağlamak.

---

## Yapılacaklar Listesi (TODO)
- [x] `frontend/` içinde Vite + React + Tailwind CSS + `lucide-react` + `axios` kurulumunu yap.
- [x] `frontend/.env.example` ve `frontend/.env` (`VITE_API_BASE_URL=http://127.0.0.1:5000/api`) oluştur.
- [x] `frontend/src/services/api.js` içinde merkezi Axios istemcisini ve Türkçe hata yakalayıcıyı yaz.
- [x] `Navbar.jsx`: Marka logosu + 5 ana sekme (**Besleme Noktaları**, **Gönüllü Sohbet**, **Tedavi Anketleri**, **Belediye Veterinerleri**, **Bakım & Beslenme Rehberi**) + **"+ Yeni Nokta"** ve **"Yönetici"** butonları (mobilde temiz menü).
- [x] `StatsBar.jsx`: 4 özet kart (Toplam Nokta, Besleme Bekliyor, Bugün Beslenen, Aktif Tedavi Anketi / Acil Not).
- [x] `FilterBar.jsx`: İl/İlçe filtresi, arama (`300ms` debounce), hızlı durum filtreleri ve tür filtresi.
- [x] `PointCard.jsx`, `Pagination.jsx`, `SkeletonCard.jsx`, `EmptyState.jsx` ve `Toast.jsx` bileşenlerini oluştur.

## Tamamlanma Kriteri
- Frontend açıldığında ana ekranda besleme noktaları listeleniyor, filtreler ve sekmeler arası geçiş sorunsuz çalışıyor.
