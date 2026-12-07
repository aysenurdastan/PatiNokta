# PatiNokta – Sokak Hayvanları Besleme Noktası ve Gönüllü Koordinasyon Platformu

**Öğrenci:** Ayşenur Daştan  
**Program:** Yapay Zekâ Operatörlüğü  
**Ders:** Yapay Zekâ Destekli Yazılım Geliştirme Süreçleri  
**Danışman Öğretim Elemanı:** Öğr. Gör. Celal DEMİR  

---

## 1. Proje Özeti

**PatiNokta**, şehir içi ve mahalle bazlı sokak hayvanı besleme noktalarının güncel durumunu (*Besleme Yapıldı* / *Besleme Bekliyor*) anlık olarak takip etmeyi ve gönüllü bireyler arasında düzenli bir iletişim ağı kurmayı amaçlayan web tabanlı bir koordinasyon platformudur. Platform, karmaşık kurulumlar gerektirmeden doğrudan tarayıcı üzerinden çalışarak kaynak israfını önlemeyi ve tüm bölgelerdeki sokak hayvanlarının düzenli olarak beslenmesini sağlamayı hedefler.

---

## 2. Problem Tanımı

Sokak hayvanlarının düzenli beslenmesi ve bakımı büyük ölçüde bireysel gönüllülerin çabalarıyla yürütülmektedir. Ancak mevcut durumda gönüllüler arasında merkezi, şeffaf ve anlık bir bilgi paylaşım mekanizması bulunmamaktadır. Bu eksiklik şu temel sorunlara yol açmaktadır:

* **Dengesiz Kaynak Dağılımı:** Aynı besleme noktasına gün içinde birden fazla gönüllü mama bırakırken, yoğun hayvan popülasyonuna sahip başka bölgeler uzun süre gözden kaçabilmektedir.
* **Güncel Durum Belirsizliği:** Bir bölgede en son ne zaman besleme yapıldığı, su veya mama ihtiyacının devam edip etmediği bilinmemektedir.
* **İletişim ve Koordinasyon Eksikliği:** Gönüllüler farklı sosyal medya veya mesajlaşma gruplarına dağıldığı için acil ihtiyaçlar (hasta/yaralı hayvan bildirimi, mama desteği talebi vb.) hızlıca organize edilememektedir.
* **Veri ve Takip Yetersizliği:** Hangi mahallelerde hayvan yoğunluğunun yüksek olduğu ve hangi noktaların düzenli destek gerektirdiği sistematik bir veritabanında tutulmamaktadır.

---

## 3. Çözüm Mimarisi

**PatiNokta**, yukarıdaki sorunları çözmek üzere modern, sade ve ölçeklenebilir bir istemci–sunucu (client–server) web mimarisiyle tasarlanmıştır.

### 3.1. İşlevsel Çözüm Akışı
* **Besleme Noktaları ve Durum Takibi:** Her bölge/mahalle için hayvan yoğunluğu (*Az / Orta / Çok*), tür (*Kedi / Köpek / Karışık*), son besleme zamanı ve anlık durum rozeti (*Besleme Yapıldı* – Yeşil / *Besleme Bekliyor* – Kırmızı) kartlar halinde sunulur.
* **Tek Tıkla Besleme Güncelleme:** Bir gönüllü mama veya su bıraktığında tek tıkla durumu *"Besleme Yapıldı"* olarak günceller. Belirlenen süre (örneğin 12 veya 24 saat) dolduğunda sistem ilgili noktayı otomatik olarak tekrar *"Besleme Bekliyor"* durumuna geçirir.
* **Gönüllü İletişim Alanı:** Her besleme noktasının altında gönüllülerin birbirine not bırakabileceği (ör. *"Akşam 19.00'da su ve kuru mama bırakacağım"*, *"Yavru kedi için destek gerekiyor"*) bir koordinasyon akışı yer alır.
* **Akıllı Filtreleme ve Yönetim:** Kullanıcılar *"Sadece Besleme Bekleyenler"* veya *"Yoğunluğu Çok Olanlar"* gibi filtrelerle öncelikli noktaları hızlıca bulabilir; yeni besleme noktası ekleyebilir.

### 3.2. Teknik Mimari ve Teknoloji Yığını
* **Ön Yüz (Frontend):** `React`, `Vite` ve `Tailwind CSS` kullanılarak hızlı, mobil uyumlu (responsive) ve yüksek okunabilirliğe sahip modern bir kullanıcı arayüzü geliştirilir.
* **Arka Yüz (Backend):** `Python 3.11` ve `Flask` ile RESTful API mimarisi kurulur. İş kuralları, durum güncellemeleri ve veri doğrulama süreçleri sunucu tarafında güvenli biçimde yönetilir.
* **Veritabanı ve Geçiş Yönetimi:** `PostgreSQL`, `SQLAlchemy` ve `Flask-Migrate` kullanılarak ilişkisel ve kalıcı veri yapısı oluşturulur. Temel tablolar:
  * `feeding_points`: Besleme noktası bilgileri, mahalle/bölge, yoğunluk ve güncel durum.
  * `feeding_logs`: Hangi noktada ne zaman besleme yapıldığının kayıt geçmişi.
  * `volunteer_notes`: Besleme noktalarına bağlı gönüllü iletişim ve koordinasyon notları.
* **Güvenlik ve Canlı Yayın:** Hassas yapılandırmalar `.env` ortam değişkenleriyle korunur; uygulama üretim (production) derlemesi ile SSL (HTTPS) destekli canlı sunucuda yayınlanır.

---

## 4. Hedef Kitle

* **Bireysel Hayvanseverler ve Gönüllüler:** Mahallesindeki sokak hayvanlarını düzenli besleyen ve diğer gönüllülerle eşgüdüm içinde hareket etmek isteyen vatandaşlar.
* **Yerel Hayvan Hakları Toplulukları ve Öğrenci Kulüpleri:** Belirli bölgelerde besleme takvimi oluşturan ve gönüllü organizasyonu yapan gruplar.
* **Belediye ve Veterinerlik Birimleri (İkincil Hedef Kitle):** Bölgesel hayvan yoğunluğunu ve besleme ihtiyacını gözlemlemek isteyen yerel destek ekipleri.

---

## 5. Kazanımlar

### 5.1. Toplumsal Kazanımlar
* **İsrafın Önlenmesi ve Adil Besleme:** Aynı noktaya gereksiz yığılma engellenir, ihmal edilen bölgelerdeki hayvanlara zamanında ulaşılır.
* **Güçlü Gönüllü Dayanışması:** Dağınık iletişim kanalları yerine nokta bazlı, düzenli ve şeffaf bir yardımlaşma kültürü oluşur.
* **Sürdürülebilir Takip:** Besleme geçmişi kayıt altına alınarak mahalle bazlı ihtiyaçlar görünür hale getirilir.

### 5.2. Teknik ve Akademik Kazanımlar
* **Uçtan Uca Yazılım Geliştirme Deneyimi:** İhtiyaç analizinden veritabanı tasarımına, API geliştirmeden modern arayüz tasarımına ve canlı SSL yayınına kadar tam kapsamlı bir yazılım yaşam döngüsü uygulanır.
* **Güvenli ve Bakımı Kolay Mimari:** Ortam değişkenleri (`.env`), veritabanı geçişleri (migration) ve katmanlı kod yapısı ile endüstri standartlarına uygun bir proje ortaya konur.
* **Yapay Zekâ Destekli Geliştirme Pratiği:** Planlama, dokümantasyon, kod inceleme ve hata ayıklama süreçlerinde yapay zekâ araçlarından verimli biçimde yararlanılır.