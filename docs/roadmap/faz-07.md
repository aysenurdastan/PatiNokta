# Faz 7: Gönüllü Sohbet (Chat) Ekranı ve Bölge Bazlı Mesajlaşma Arayüzü

> **Token Dostu Kural:** Yeni sohbette çalıştırın. Yalnızca Gönüllü Sohbet ekranını geliştirin.

## Faz Amacı
Gönüllülerin kendi aralarında genel odada veya kendi illerine özel sohbet odalarında anlık koordine olabilecekleri, modern ve hızlı bir sohbet arayüzü oluşturmak.

---

## Yapılacaklar Listesi (TODO)
- [ ] `ChatPage.jsx` bileşenini oluştur ve navigasyondaki **Gönüllü Sohbet** sekmesine bağla.
- [ ] Oda seçici: **"Türkiye Geneli"** + kullanıcının seçebileceği **81 İl** odası.
- [ ] Mesaj listesi alanı: Gönderen adı, saat/göreceli zaman, kendi gönderdiği mesajların sağda farklı tonda görünmesi, yeni mesaj geldiğinde otomatik en alta kaydırma.
- [ ] Hafif periyodik güncelleme (`5–8 sn` aralıkla `after_id` üzerinden yeni mesaj çekme; sekme arka plandaysa duraklatma).
- [ ] Gönüllü takma adı (localStorage'da hatırlanır) + mesaj giriş kutusu (500 karakter sayacı, `Enter` ile gönderme, `isSubmitting` kilidi).
- [ ] Yönetici girişi yapıldıysa mesajların yanında uygunsuz mesajı silme butonu.

## Tamamlanma Kriteri
- İki farklı tarayıcı sekmesinden aynı il odasına mesaj yazıldığında diğer sekmede birkaç saniye içinde hatasız görünüyor.
