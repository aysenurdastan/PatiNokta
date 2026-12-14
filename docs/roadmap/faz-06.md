# Faz 6: İl/İlçe/Mahalle Seçicili Yeni Nokta Ekleme, Besleme ve Detay Modalı

> **Token Dostu Kural:** Yeni sohbette çalıştırın. Yalnızca besleme noktası etkileşim modallarını (ekleme, besleme, detay/notlar) geliştirin.

## Faz Amacı
Gönüllülerin kayıtlı il/ilçe/mahalle listesinden seçim yaparak (veya yeni mahalle ekleyerek) besleme noktası oluşturabilmesini, tek tıkla besleme bildirebilmesini ve nokta detaylarını yönetebilmesini sağlamak.

---

## Yapılacaklar Listesi (TODO)
- [ ] `AddPointModal.jsx`:
  - [ ] Kademeli konum seçimi: İl seç → İlçe seç (veya yeni yaz) → Mahalle seç (veya yeni yaz).
  - [ ] Nokta Başlığı, Kısa Adres Tarifi, Hayvan Türü (`Kedi`, `Köpek`, `Karışık`) ve Yoğunluk (`Az`, `Orta`, `Çok`) alanları.
  - [ ] İstemci doğrulaması ve çift tıklama kilidi (`isSubmitting`).
- [ ] `FeedModal.jsx`: Gönüllü adı (boşsa "Anonim Gönüllü"), bırakılan içerik (`Kuru Mama`, `Su`, `Yaş Mama`, `Mama + Su`) ve kısa not ile tek tıkla "Besleme Yapıldı" bildirimi.
- [ ] `PointDetailModal.jsx`:
  - [ ] Nokta bilgileri, son besleme geçmişi ve gönüllü notları listesi.
  - [ ] Yeni not ekleme ve **"Acil Durum (Hasta / Yaralı Hayvan)"** onay kutusu.
  - [ ] Acil durumlarda tek tıkla *"Tedavi Destek Anketi Aç"* veya *"Belediye Veterinerlerini Gör"* kısayol bağlantısı.

## Tamamlanma Kriteri
- Yeni nokta ekleme, besleme bildirimi ve nokta notları veritabanına kalıcı olarak kaydedilip ekranda anında güncelleniyor.
