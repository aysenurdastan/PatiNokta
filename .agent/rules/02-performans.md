---
trigger: always_on
description: PatiNokta performans ve hız kuralları
---

# Performans ve Hız Kuralları (Zorunlu)

1. **Veritabanı İndeksleme:** Sık sorgulanan alanlarda (`city`, `district`, `status`, `point_id`, `room_city`, `poll_id`) mutlaka `index=True` tanımlanır.
2. **Sayfalama (Pagination):** Besleme noktaları, sohbet geçmişi, anketler ve veteriner rehberi listelerinde sayfalama (`page`, `per_page`) veya son N kayıt sınırı uygulanır.
3. **N+1 Sorgu Önleme:** İlişkili veriler `joinedload` veya tekil toplu sorgularla çekilir.
4. **Frontend Ağ Verimliliği:**
   - Arama kutularında en az `300ms` debounce uygulanır.
   - Sohbet ekranında gereksiz yük oluşturmayan hafif periyodik güncelleme (`5–8 sn` polling) ve sekme pasifken duraklatma uygulanır.
   - Form gönderimlerinde çift tıklama kilidi (`isSubmitting`) kullanılır.
5. **Hafif Paket ve Kod Bölme:** Sekme bazlı sayfalar (Rehberler, Veterinerler, Anketler, Sohbet) mümkün olduğunca hafif bileşenlerle yazılır; `vite build` ile optimize edilir.
