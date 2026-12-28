# PatiNokta – Sokak Hayvanları Besleme Noktası ve Gönüllü Koordinasyon Platformu

**Öğrenci:** Ayşenur Daştan  
**Program:** Yapay Zekâ Operatörlüğü  
**Ders:** Yapay Zeka ve Bulut Teknolojileri  
**Danışman Öğretim Elemanı:** Öğr. Gör. Celal DEMİR  

---

## 1. Proje Özeti

**PatiNokta**, Türkiye genelinde il, ilçe ve mahalle bazlı sokak hayvanı besleme noktalarının güncel durumunun (*Besleme Yapıldı / Besleme Bekliyor*) anlık olarak takip edilmesini, gönüllülerin kendi aralarında sohbet ekranı üzerinden koordine olmasını, yaralı hayvanlar için tedavi destek ilanları açılmasını, belediye veteriner iletişim bilgilerine hızla ulaşılmasını ve bilinçli besleme/yavru bakım rehberlerinin paylaşılmasını sağlayan web tabanlı bir koordinasyon platformudur.

## 2. Problem Tanımı

Sokak hayvanlarına yönelik bireysel destek ve besleme çabaları, merkezi bir koordinasyon eksikliği nedeniyle çeşitli sorunlara yol açmaktadır:

* **Kaynak İsrafı ve Dengesiz Besleme:** Gönüllüler hangi mahallede yakın zamanda besleme yapıldığını göremediği için aynı noktalara üst üste mama bırakılmakta, bazı bölgeler ise uzun süre gözden kaçmaktadır.
* **Gönüllüler Arası İletişim Kopukluğu:** Aynı il veya mahallede faaliyet gösteren gönüllülerin anlık haberleşebileceği, acil durumları paylaşabileceği düzenli bir sohbet ve koordinasyon alanı bulunmamaktadır.
* **Yaralı Hayvan Tedavisi ve Resmi İletişim Zorluğu:** Yaralı veya hasta bir hayvan bulunduğunda tedavi masraflarını ortaklaşa karşılamak için gönüllüleri bir araya getirmek ve ilgili belediyenin veteriner işleri iletişim bilgilerine hızlıca ulaşmak zaman kaybına neden olmaktadır.
* **Yanlış Besleme ve Yavru Bakımı Bilgi Eksikliği:** İyi niyetle verilen zararlı yiyecekler (*çikolata, soğan, inek sütü, pişmiş kemik vb.*) veya yavru hayvanlara yapılan hatalı müdahaleler ciddi sağlık riskleri oluşturmaktadır.

## 3. Çözüm Mimarisi

PatiNokta; güvenlik, performans, kullanıcı deneyimi (UX) ve modern ön yüz tasarım ilkeleri öncelenerek 10 fazlı, modüler bir istemci–sunucu (Client–Server) mimarisiyle tasarlanmıştır:

* **Ön Yüz (Frontend):** React 18, Vite 6 ve Tailwind CSS 3 kullanılarak mobil öncelikli, yüksek kontrastlı, renk körü dostu (*ikon + metin destekli*) ve 5 ana sekmeli (*Besleme Noktaları, Gönüllü Sohbet, Tedavi Destek, Belediye Veterinerleri, Bakım & Beslenme Rehberi*) bir arayüz geliştirilmiştir.
* **Arka Yüz (Backend):** Python 3.11 ve Flask 3.1 ile modüler RESTful API uçları oluşturulmuştur. Son beslemenin üzerinden **12 saat** geçen noktalar otomatik olarak *"Besleme Bekliyor"* durumuna geçer; yazma işlemleri imzalı oturum/Bearer kimlik doğrulaması (`@require_auth`) ve hız sınırlama (`Flask-Limiter`) ile korunur.
* **Veritabanı Katmanı:** PostgreSQL 16 (yerel geliştirme için SQLite uyumlu) ve SQLAlchemy ORM (`Flask-Migrate`) üzerinde 11 ilişkisel tablo (`users`, `locations`, `feeding_points`, `feeding_logs`, `volunteer_notes`, `chat_messages`, `treatment_polls`, `poll_votes`, `vet_contacts`, `wildlife_emergencies`, `uploaded_images`) yapılandırılmıştır. Yüklenen fotoğraflar sunucusuz (serverless) ortamlarda veri kaybı olmaması için doğrudan veritabanında saklanır.
* **Güvenlik ve Canlı Yayın:** `.env` gizli anahtar yönetimi, SQL enjeksiyonu ve XSS koruması, şifre hashleme, şifre değişiminde eski oturum anahtarlarının geçersizleştirilmesi, iletişim telefonları/destekçi gizliliği, üretim derlemesi (`vite build` + Vercel Services) ve HTTPS (SSL) sertifikası ile https://patinokta.vercel.app adresinde güvenli canlı erişim sağlanır.

## 4. Hedef Kitle

* **Bireysel Hayvanseverler ve Gönüllüler:** Mahallelerindeki besleme noktalarını takip etmek, diğer gönüllülerle haberleşmek ve doğru bakım bilgilerine ulaşmak isteyen vatandaşlar.
* **Yerel Hayvan Hakları Toplulukları ve Öğrenci Kulüpleri:** Bölgesel besleme planlarını koordine eden ve yaralı hayvanlar için tedavi desteği organize eden ekipler.
* **Yerel Yönetimler ve İlgili Birimler:** Mahalle bazlı hayvan yoğunluğunu ve acil ihbar ihtiyaçlarını gözlemlemek isteyen topluluk temsilcileri.

## 5. Kazanımlar ve Beklenen Etkiler

* **Etkin Kaynak Kullanımı:** Mama ve su desteğinin il/ilçe/mahalle genelinde dengeli dağıtılması sağlanarak israf önlenir.
* **Hızlı Müdahale ve Dayanışma:** Gönüllü sohbet odaları, fotoğraflı tedavi destek ilanları ve tek tıkla aranabilen belediye veteriner rehberi sayesinde yaralı hayvanlara müdahale süresi kısalır.
* **Bilinçli Hayvan Bakımı:** Yavru bakım adımları, güvenli/yasaklı yiyecek listesi ve mevsimsel uyarılarla yanlış besleme kaynaklı sağlık sorunları azaltılır.
* **Teknik ve Mesleki Kazanım:** Çok modüllü veritabanı tasarımı, token dostu 10 fazlı AI destekli yazılım geliştirme, güvenlik kuralları ve SSL destekli bulut dağıtımı uçtan uca uygulanmış olur.
