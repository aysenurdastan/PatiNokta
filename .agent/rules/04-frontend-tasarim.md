---
trigger: always_on
description: PatiNokta front-end tasarım kalitesi kuralları
---

# Front-End Tasarım Kalitesi Kuralları (Zorunlu)

1. **Tutarlı Renk Paleti:**
   - Ana Marka Rengi (Doğa Yeşili): `#15803D` (Hover: `#166534`)
   - Acil / Besleme Bekliyor / Yasaklı: `#DC2626` (Yumuşak zemin: `#FEF2F2`)
   - Uyarı / Tedavi Anketi / Kehribar: `#D97706` (Yumuşak zemin: `#FFFBEB`)
   - Bilgi / Sohbet / Veteriner Vurgusu: `#0284C7` (Yumuşak zemin: `#F0F9FF`)
   - Sayfa Arka Planı: `#F8FAFC` | Kart Yüzeyi: `#FFFFFF` | Kenarlık: `#E2E8F0`
2. **Tipografi ve Hiyerarşi:** Temiz sans-serif yazı tipi, net başlık/gövde/rozet kontrastı ve ferah satır aralığı korunur.
3. **Responsive Izgara:** Kartlar masaüstünde 3 sütun (`lg:grid-cols-3`), tablette 2 sütun (`md:grid-cols-2`), mobilde 1 sütun (`grid-cols-1`) düzenindedir.
4. **Modern Kart ve Sekme Estetiği:** `rounded-2xl` köşeler, ince `border-slate-200` kenarlıklar ve hafif gölgeler kullanılır; görsel karmaşadan kaçınılır.
5. **Özenli Türkçe:** Tüm butonlar, ilerleme çubukları, rehber kartları ve zaman ifadeleri (*"5 dk önce"*) kusursuz Türkçe ile yazılır.
