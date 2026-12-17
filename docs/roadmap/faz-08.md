# Faz 8: Yaralı Hayvan Tedavi Destek Anketi ve Belediye Veteriner Rehberi Arayüzü

> **Token Dostu Kural:** Yeni sohbette çalıştırın. Yalnızca Tedavi Destek Anketleri ve Belediye Veterinerleri ekranlarını geliştirin.

## Faz Amacı
Yaralı hayvanların tedavi masrafları için şeffaf katılım anketleri açılıp destek toplanabilmesini ve acil durumlarda belediye veterinerlerine tek tıkla ulaşılabilmesini sağlamak.

---

## Yapılacaklar Listesi (TODO)
- [x] `TreatmentPollsPage.jsx` (**Tedavi Anketleri** sekmesi):
  - [x] İl/ilçe filtresi ve **"+ Yeni Tedavi Anketi Aç"** butonu (`CreatePollModal.jsx`: Bölge, hayvan durumu, tahmini tedavi ücreti ₺).
  - [x] Her anket kartında: Bölge bilgisi, durum özeti, tahmini ücret ve toplanan taahhüt tutarını gösteren **görsel ilerleme çubuğu (progress bar)**, katılımcı sayısı.
  - [x] **"Destek Ol / Ankete Katıl"** modalı (`VotePollModal.jsx`): Destek türü (*Maddi Destek Taahhüdü*, *Veteriner Ulaşımı*, *Geçici Yuva*, *Duyuru Paylaşımı*), tutar (opsiyonel) ve gönüllü notu.
  - [x] Anket altındaki destekçi/katılımcı listesi ve yönetici için *"Tedavi Tamamlandı"* işaretleme butonu.
- [x] `VetContactsPage.jsx` (**Belediye Veterinerleri** sekmesi):
  - [x] Üstte sabit **Acil İhbar Kartı** (`ALO 153` Belediye İhbar Hattı + `112` Acil bilgilendirmesi).
  - [x] İl ve ilçe filtreli belediye veteriner işleri kartları (Kurum adı, çalışma saatleri, adres ve mobilde tek tıkla arama yapan `tel:` butonu).

## Tamamlanma Kriteri
- Yeni tedavi anketi açılabiliyor, destek oyu verildikçe ilerleme çubuğu güncelleniyor ve belediye veterinerleri il/ilçeye göre filtrelenip tek tıkla aranabiliyor.
