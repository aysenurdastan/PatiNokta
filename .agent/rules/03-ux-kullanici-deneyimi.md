---
trigger: always_on
description: PatiNokta kullanıcı deneyimi (UX) ve erişilebilirlik kuralları
---

# Kullanıcı Deneyimi (UX) ve Erişilebilirlik Kuralları (Zorunlu)

1. **Sade ve Sezgisel Navigasyon:** Besleme Noktaları, Gönüllü Sohbet, Tedavi Anketleri, Belediye Veterinerleri ve Bakım/Beslenme Rehberi sekmeleri tek tıkla erişilebilir olur.
2. **Renk Körü Dostu Durum Göstergeleri:** Durumlar yalnızca renkle değil ikon + metinle birlikte gösterilir (Yeşil + ✓ *"Besleme Yapıldı"*, Kırmızı + ! *"Besleme Bekliyor"*, Yasaklı Yiyecek ⛔ / Güvenli ✅).
3. **Erişilebilirlik (WCAG 2.1 AA):** Yüksek renk kontrastı, semantik HTML, `aria-label`, `Esc` ile modal kapatma ve klavye (`Tab`) desteği zorunludur.
4. **Anlaşılır Geri Bildirimler:** Yükleme sırasında `SkeletonCard`, boş sonuçta `EmptyState` ve her işlemde kısa Türkçe `Toast` bildirimi gösterilir.
5. **Mobil Öncelikli Tasarım:** Sokakta telefondan tek elle rahat kullanım için tüm butonlar en az `44x44px` dokunma alanına sahiptir; telefon numaraları mobilde tek tıkla aranabilir (`tel:`) olur.
