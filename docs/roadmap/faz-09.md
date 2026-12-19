# Faz 9: Yavru Bakım Rehberi, Güvenli/Yasaklı Yiyecekler, Mevsimsel Uyarı ve Yönetici Paneli

> **Token Dostu Kural:** Yeni sohbette çalıştırın. Yalnızca bilgilendirme rehberleri, ek kullanıcı dostu özellikler ve yönetici panelini tamamlayın.

## Faz Amacı
Yavru hayvan bulunduğunda yapılacaklar rehberini, kedi/köpekler için güvenli ve yasaklı yiyecekler sekmesini, mevsimsel su/barınak acil uyarı şeridini ve yönetici giriş modalını tamamlamak.

---

## Yapılacaklar Listesi (TODO)
- [x] `GuidesPage.jsx` (**Bakım & Beslenme Rehberi** sekmesi — 2 alt sekmeli yapı):
  - [x] **Alt Sekme 1 – Yavru Hayvan Bulunduğunda Ne Yapmalı?:**
    - Adım adım görsel kartlar: 1) Önce anneyi gözlemle (hemen ayırma), 2) Vücut ısısını koruma (sıcak su torbası/havlu), 3) Doğru besleme (inek sütü VERİLMEZ, süt tozu ve biberon açısı), 4) Tuvalet uyarımı ve veteriner kontrolü.
  - [x] **Alt Sekme 2 – Güvenli ve Yasaklı Yiyecekler:**
    - Kedi / Köpek filtresi ve arama kutusu.
    - ✅ **Verilebilecek Güvenli Yiyecekler** (yeşil kartlar: haşlanmış tuzsuz tavuk, kaliteli kuru/yaş mama, temiz içme suyu, haşlanmış balkabağı vb.).
    - ⛔ **Kesinlikle Yasaklı / Zehirli Yiyecekler** (kırmızı uyarı kartları: çikolata, soğan/sarımsak, üzüm/kuru üzüm, pişmiş tavuk kemiği, inek sütü, baharatlı/tuzlu ev yemekleri — her birinin neden zararlı olduğu kısa açıklamayla).
- [x] **Ek Değer Katan Özellikler:**
  - [x] Ana sayfa üstünde kapatılabilir **Mevsimsel Acil Hatırlatma Şeridi** (Kış: *"Aracınızı çalıştırmadan önce kaputa vurun, barınakları kontrol edin"* / Yaz: *"Gölge alanlara temiz su kabı bırakmayı unutmayın"*).
  - [x] **Gönüllü Katkı Özeti:** Gönüllünün bu oturumda/cihazda yaptığı besleme ve destek sayısını gösteren motive edici küçük rozet kartı.
- [x] `AdminLoginModal.jsx`: Yönetici giriş/çıkış akışı ve tüm sekmelerde (nokta, sohbet, anket) onay pencereli yönetim butonları.

## Tamamlanma Kriteri
- Rehber sekmeleri mobil ve masaüstünde kolayca okunuyor, yasaklı yiyecekler net vurgulanıyor ve yönetici girişiyle silme/kapatma işlemleri sorunsuz çalışıyor.
