"""Türkiye 81 il ve örnek ilçe/mahalle başlangıç veri seti ile dinamik konum yardımcıları."""

from __future__ import annotations

from app import db
from app.models import Location

_TURKISH_ALPHABET = "0123456789abcçdefgğhıijklmnoöprsştuüvyz"
_TURKISH_ORDER = {char: idx for idx, char in enumerate(_TURKISH_ALPHABET)}


def turkish_lower(text: str) -> str:
    """Türkçe büyük/küçük harf kurallarına (İ->i, I->ı) uygun küçük harfe çevirir."""
    return text.replace("İ", "i").replace("I", "ı").lower()


def turkish_sort_key(text: str) -> list[int]:
    """Türkçe alfabetik sıralama anahtarı üretir."""
    lowered = turkish_lower(text.strip())
    return [_TURKISH_ORDER.get(ch, 100 + ord(ch)) for ch in lowered]


# Türkiye'nin 81 ili için başlangıç ilçe ve mahalle hiyerarşisi.
# Kullanıcılar yeni ilçe veya mahalle girdiğinde locations tablosuna is_custom=True olarak eklenir.
TURKIYE_LOCATIONS: dict[str, dict[str, list[str]]] = {
    "Adana": {
        "Seyhan": ["Ziyapaşa", "Cemalpaşa", "Reşatbey", "Gazipaşa"],
        "Çukurova": ["Turgut Özal", "Güzelyalı", "Mahfesığmaz"],
        "Yüreğir": ["Atakent", "Sinanpaşa", "Yavuzlar"],
    },
    "Adıyaman": {
        "Merkez": ["Altınşehir", "Bahçelievler", "Siteler"],
        "Kahta": ["Fatih", "Girne", "Yeni Mahalle"],
    },
    "Afyonkarahisar": {
        "Merkez": ["Cumhuriyet", "Dumlupınar", "Uydukent"],
        "Sandıklı": ["Çakır", "Ece", "Hisar"],
    },
    "Ağrı": {
        "Merkez": ["Cumhuriyet", "Leylek Pınar", "Yavuz"],
        "Doğubayazıt": ["Abdigör", "Ahmedi Hani", "Çiftepınar"],
    },
    "Aksaray": {
        "Merkez": ["Bahçesaray", "Taşpazar", "Zafer"],
        "Ortaköy": ["Esentepe", "Kızılay", "Plevne"],
    },
    "Amasya": {
        "Merkez": ["Dere", "Hacılar Meydanı", "Şeyhcui"],
        "Merzifon": ["Bahçelievler", "Camikebir", "Sofular"],
    },
    "Ankara": {
        "Çankaya": [
            "Bahçelievler",
            "Kızılay",
            "Ayrancı",
            "Çayyolu",
            "Tunalı Hilmi",
            "Dikmen",
        ],
        "Keçiören": ["Etlik", "Aktepe", "Kalaba", "Subayevleri"],
        "Yenimahalle": ["Batıkent", "Demetevler", "Çayyolu", "Ragıp Tüzün"],
        "Mamak": ["Abidinpaşa", "Akdere", "Tuzluçayır"],
        "Etimesgut": ["Eryaman", "Elvankent", "Bağlıca"],
        "Gölbaşı": ["Bahçelievler", "İncek", "Seğmenler"],
    },
    "Antalya": {
        "Muratpaşa": ["Lara", "Fener", "Şirinyalı", "Konuksever"],
        "Konyaaltı": ["Hurma", "Liman", "Uncalı", "Arapsuyu"],
        "Kepez": ["Kültür", "Sütçüler", "Varsak"],
        "Alanya": ["Mahmutlar", "Oba", "Saray"],
    },
    "Ardahan": {
        "Merkez": ["Atatürk", "İnönü", "Karagöl"],
        "Göle": ["Fevzi Çakmak", "Kubilay Bey", "Salimbey"],
    },
    "Artvin": {
        "Merkez": ["Çarşı", "Orta Mahalle", "Yeni Mahalle"],
        "Hopa": ["Bucak", "Merkez Kuledibi", "Sundura"],
    },
    "Aydın": {
        "Efeler": ["Adnan Menderes", "Girne", "Mimar Sinan"],
        "Kuşadası": ["Cumhuriyet", "Davutlar", "Türkmen"],
        "Nazilli": ["Altıntaş", "Kurtuluş", "Yeni Mahalle"],
    },
    "Balıkesir": {
        "Altıeylül": ["Bahçelievler", "Gümüşçeşme", "Plevne"],
        "Karesi": ["Atatürk", "Paşa Alanı", "Toygar"],
        "Bandırma": ["17 Eylül", "İhsaniye", "Paşakent"],
        "Edremit": ["Akçay", "Altınoluk", "Güre"],
    },
    "Bartın": {
        "Merkez": [
            "Kemerköprü",
            "Kırtepe",
            "Orduyeri",
            "Gölbucağı",
            "Demirciler",
            "Tuna",
            "Hürriyet",
            "Karaçay",
            "Kutlubeyyazıcılar",
        ],
        "Amasra": ["Kaleşah", "Kum", "Boztepe", "Fatih"],
        "Ulus": ["Kaldırım", "Meşi", "Samat"],
        "Kurucaşile": ["İskele", "Liman", "Ömerler"],
    },
    "Batman": {
        "Merkez": ["Belde", "Gültepe", "Kültür"],
        "Kozluk": ["Kemer", "Pınarbaşı", "Tepecik"],
    },
    "Bayburt": {
        "Merkez": ["Gençosman", "Şingah", "Zahid"],
        "Demirözü": ["Esentepe", "Şirin", "Yelken"],
    },
    "Bilecik": {
        "Merkez": ["Bahçelievler", "Beşiktaş", "Hürriyet"],
        "Bozüyük": ["4 Eylül", "Kasımpaşa", "Yeni Mahalle"],
    },
    "Bingöl": {
        "Merkez": ["Bahçelievler", "Kültür", "Yenişehir"],
        "Genç": ["Cumhuriyet", "Kültür", "Yenişehir"],
    },
    "Bitlis": {
        "Merkez": ["Beşminare", "Hüsrevpaşa", "İnönü"],
        "Tatvan": ["Aydınlar", "Cumhuriyet", "Sahil"],
    },
    "Bolu": {
        "Merkez": ["Bahçelievler", "Borazanlar", "İzzet Baysal", "Tabaklar"],
        "Gerede": ["Demirciler", "Kitirler", "Orta"],
    },
    "Burdur": {
        "Merkez": ["Bahçelievler", "Konak", "Yeni Mahalle"],
        "Bucak": ["Atatürk", "Konak", "Oğuzhan"],
    },
    "Bursa": {
        "Nilüfer": ["Görükle", "Özlüce", "Beşevler", "Ataevler"],
        "Osmangazi": ["Çekirge", "Altıparmak", "Kükürtlü"],
        "Yıldırım": ["Erikli", "Millet", "Setbaşı"],
        "Mudanya": ["Bademli", "Güzelyalı", "Halitpaşa"],
    },
    "Çanakkale": {
        "Merkez": ["Barbaros", "Cevatpaşa", "Esenler", "Kepez"],
        "Biga": ["İstiklal", "Sakarya", "Şirintepe"],
    },
    "Çankırı": {
        "Merkez": ["Abdulhalik Renda", "Buğday Pazarı", "Cumhuriyet"],
        "Çerkeş": ["İstasyon", "Karalar", "Yeni Mahalle"],
    },
    "Çorum": {
        "Merkez": ["Bahçelievler", "Buharaevler", "Ulukavak"],
        "Sungurlu": ["Akçay", "Bahçelievler", "Fatih"],
    },
    "Denizli": {
        "Pamukkale": ["Kınıklı", "Çamlaraltı", "Bağbaşı"],
        "Merkezefendi": ["Adalet", "Bahçelievler", "Yenişehir"],
    },
    "Diyarbakır": {
        "Kayapınar": ["Diclekent", "Fırat", "Huzurevleri"],
        "Bağlar": ["Bağcılar", "Mevlana Halit", "Selahattin Eyyubi"],
        "Yenişehir": ["Cumhuriyet", "Kooperatifler", "Ofis"],
    },
    "Düzce": {
        "Merkez": ["Aziziye", "Cedidiye", "Kültür", "Kalıcı Konutlar"],
        "Akçakoca": ["Cumhuriyet", "Osmaniye", "Yalı"],
    },
    "Edirne": {
        "Merkez": ["1. Murat", "Fatih", "Şükrüpaşa"],
        "Keşan": ["Aşağı Zaferiye", "İspat Cami", "Yukarı Zaferiye"],
    },
    "Elazığ": {
        "Merkez": ["Abdullahpaşa", "Ataşehir", "Çaydaçıra", "Kültür"],
        "Kovancılar": ["Bağlar", "Çarşıbaşı", "Tuna"],
    },
    "Erzincan": {
        "Merkez": ["Atatürk", "Cumhuriyet", "İnönü", "Yavuz Selim"],
        "Tercan": ["Hürriyet", "Kazım Karabekir", "Yavuz Selim"],
    },
    "Erzurum": {
        "Yakutiye": ["Lalapaşa", "Muratpaşa", "Rabia Ana"],
        "Palandöken": ["Adnan Menderes", "Hüseyin Avni Ulaş", "Yıldızkent"],
        "Aziziye": ["Dadaşkent", "Ilıca", "Saltuklu"],
    },
    "Eskişehir": {
        "Tepebaşı": ["Batıkent", "Bağlar", "Esentepe", "Yenibağlar"],
        "Odunpazarı": ["Büyükdere", "Vişnelik", "Sümer", "Gökmeydan"],
    },
    "Gaziantep": {
        "Şahinbey": ["Akkent", "Binevler", "Karataş", "Üniversite"],
        "Şehitkamil": ["Batıkent", "Emek", "İbrahimli"],
    },
    "Giresun": {
        "Merkez": ["Çıtlakkale", "Gedikkaya", "Teyyaredüzü"],
        "Bulancak": ["Ballıca", "Bulancak", "İsmetpaşa"],
    },
    "Gümüşhane": {
        "Merkez": ["Bağlarbaşı", "Hasanbey", "Karaer"],
        "Kelkit": ["Atatürk", "Bahçelievler", "Cumhuriyet"],
    },
    "Hakkari": {
        "Merkez": ["Biçer", "Bulak", "Pehlivan"],
        "Yüksekova": ["Cengiz Topel", "Esentepe", "Güngör"],
    },
    "Hatay": {
        "Antakya": ["Akevler", "Cumhuriyet", "Odabaşı"],
        "İskenderun": ["Cumhuriyet", "Karaağaç", "Mustafa Kemal"],
        "Defne": ["Armutlu", "Harbiye", "Sümerler"],
    },
    "Iğdır": {
        "Merkez": ["Bağlar", "Cumhuriyet", "Söğütlü"],
        "Tuzluca": ["Cumhuriyet", "Pınarbaşı", "Yeni Mahalle"],
    },
    "Isparta": {
        "Merkez": ["Bahçelievler", "Çünür", "Fatih", "Modernevler"],
        "Eğirdir": ["Altınkum", "Kale", "Yazla"],
    },
    "İstanbul": {
        "Kadıköy": ["Caferağa", "Fenerbahçe", "Göztepe", "Kozyatağı", "Moda", "Suadiye"],
        "Beşiktaş": ["Abbasağa", "Akatlar", "Bebek", "Etiler", "Levent", "Ortaköy"],
        "Üsküdar": ["Acıbadem", "Altunizade", "Beylerbeyi", "Çengelköy", "Kuzguncuk"],
        "Şişli": ["Fulya", "Harbiye", "Mecidiyeköy", "Nişantaşı"],
        "Bakırköy": ["Ataköy", "Florya", "Yeşilköy", "Zuhuratbaba"],
        "Maltepe": ["Altayçeşme", "Bağlarbaşı", "Cevizli", "İdealtepe"],
        "Beyoğlu": ["Cihangir", "Galata", "Gümüşsuyu", "Karaköy"],
    },
    "İzmir": {
        "Konak": ["Alsancak", "Göztepe", "Güzelyalı", "Hatay", "Kültür"],
        "Karşıyaka": ["Bostanlı", "Mavişehir", "Alaybey", "Bahçelievler"],
        "Bornova": ["Erzene", "Evka 3", "Kazımdirik", "Özkanlar"],
        "Buca": ["Adatepe", "Efeler", "Şirinyer", "Tınaztepe"],
        "Urla": ["İskele", "Kalabak", "Yelaltı"],
        "Çeşme": ["Alaçatı", "Ilıca", "İsmet İnönü"],
    },
    "Kahramanmaraş": {
        "Onikişubat": ["Binevler", "Haydar Bey", "Tekerek"],
        "Dulkadiroğlu": ["Bağlarbaşı", "İsmetpaşa", "Namık Kemal"],
    },
    "Karabük": {
        "Merkez": ["100. Yıl", "Bayır", "Ergenekon", "Yeşil Mahalle"],
        "Safranbolu": ["Bağlarbaşı", "Barış", "Esentepe"],
    },
    "Karaman": {
        "Merkez": ["Alacasuluk", "Cedit", "Üniversite"],
        "Ermenek": ["Çınarlısu", "Keçipazar", "Seyran"],
    },
    "Kars": {
        "Merkez": ["Faikbey", "Ortakapı", "Yenişehir"],
        "Sarıkamış": ["Cumhuriyet", "İnönü", "Tepe"],
    },
    "Kastamonu": {
        "Merkez": ["İnönü", "Kuzeykent", "Mehmet Akif Ersoy"],
        "Tosya": ["Bahçelievler", "Cumhuriyet", "Yavuz Selim"],
    },
    "Kayseri": {
        "Melikgazi": ["Alpaslan", "Gültepe", "Köşk", "Yıldırım Beyazıt"],
        "Kocasinan": ["Erciyesevler", "Fevzi Çakmak", "Sahabiye"],
        "Talas": ["Bahçelievler", "Mevlana", "Yenidoğan"],
    },
    "Kırıkkale": {
        "Merkez": ["Bağlarbaşı", "Gürler", "Yaylacık"],
        "Yahşihan": ["Bayraktepe", "Seyrantepe", "Yenişehir"],
    },
    "Kırklareli": {
        "Merkez": ["Bademlik", "Karakaş", "İstasyon"],
        "Lüleburgaz": ["Atatürk", "Cumhuriyet", "Hürriyet"],
    },
    "Kırşehir": {
        "Merkez": ["Ahi Evran", "Bağbaşı", "Medrese"],
        "Kaman": ["Cuma", "Gaffar", "Yeni Mahalle"],
    },
    "Kilis": {
        "Merkez": ["Ekrem Çetin", "Mehmet Rıfat Kazancıoğlu", "Yavuz Sultan Selim"],
        "Musabeyli": ["Cumhuriyet", "Pınar", "Yeni"],
    },
    "Kocaeli": {
        "İzmit": ["Alikahya", "Yahya Kaptan", "Yenişehir", "Körfez"],
        "Gebze": ["Arapçeşme", "Güzeller", "Tatlıkuyu"],
        "Başiskele": ["Bahçecik", "Kullar", "Yuvacık"],
    },
    "Konya": {
        "Selçuklu": ["Bosna Hersek", "Sancak", "Yazır", "Feritpaşa"],
        "Meram": ["Alavardı", "Havzan", "Melikşah"],
        "Karatay": ["Akabe", "Fetih", "Hacıveyiszade"],
    },
    "Kütahya": {
        "Merkez": ["Bahçelievler", "Cumhuriyet", "Fatih", "Yıldırım Beyazıt"],
        "Tavşanlı": ["Ada", "Durak", "Yeni Mahalle"],
    },
    "Malatya": {
        "Battalgazi": ["Çöşnük", "Fırat", "İnönü"],
        "Yeşilyurt": ["Bostanbaşı", "Karakavak", "Turgut Özal"],
    },
    "Manisa": {
        "Yunusemre": ["Güzelyurt", "Laleli", "Muradiye"],
        "Şehzadeler": ["Anafartalar", "Şehitler", "Yarhasanlar"],
        "Akhisar": ["Atatürk", "Efendi", "Hürriyet"],
    },
    "Mardin": {
        "Artuklu": ["13 Mart", "Nur", "Yenişehir"],
        "Kızıltepe": ["Cumhuriyet", "Tepebaşı", "Yeni Mahalle"],
    },
    "Mersin": {
        "Yenişehir": ["Barbaros", "Çiftlikköy", "Güvenevler", "Pozcu"],
        "Mezitli": ["Fatih", "Menderes", "Viranşehir"],
        "Toroslar": ["Akbelen", "Çağdaşkent", "Halkkent"],
        "Tarsus": ["Atatürk", "Bağlar", "Şehitmustafa"],
    },
    "Muğla": {
        "Menteşe": ["Emirbeyazıt", "Kötekli", "Orhaniye"],
        "Bodrum": ["Bitez", "Gümbet", "Turgutreis", "Yalıkavak"],
        "Fethiye": ["Akarca", "Babataşı", "Foça"],
        "Marmaris": ["Armutalan", "İçmeler", "Siteler"],
    },
    "Muş": {
        "Merkez": ["Hürriyet", "Kültür", "Sunay"],
        "Bulanık": ["Bahçelievler", "İnönü", "Zafer"],
    },
    "Nevşehir": {
        "Merkez": ["2000 Evler", "Bahçelievler", "Güzelyurt"],
        "Ürgüp": ["Bahçelievler", "Cumhuriyet", "Kavaklıönü"],
    },
    "Niğde": {
        "Merkez": ["Aşağı Kayabaşı", "Efendibey", "Selçuk"],
        "Bor": ["Acıgöl", "Başpınar", "Mehmetçik"],
    },
    "Ordu": {
        "Altınordu": ["Akyazı", "Bahçelievler", "Cumhuriyet", "Şarkiye"],
        "Ünye": ["Atatürk", "Burunucu", "Kaledere"],
        "Fatsa": ["Dolunay", "Mustafa Kemal Paşa", "Sakarya"],
    },
    "Osmaniye": {
        "Merkez": ["Alibeyli", "Fakıuşağı", "Rahime Hatun"],
        "Kadirli": ["Bağ", "Cemalpaşa", "Şehit Mehmet Hallaç"],
    },
    "Rize": {
        "Merkez": ["Alipaşa", "Çarşı", "Fener", "Piriçelebi"],
        "Çayeli": ["Büyüktaşhane", "Eskipazar", "Yenipazar"],
    },
    "Sakarya": {
        "Adapazarı": ["Cumhuriyet", "Şeker", "Yahyalı"],
        "Serdivan": ["Arabacıalanı", "Bahçelievler", "İstiklal", "Kemalpaşa"],
        "Erenler": ["Bağlar", "Dilmen", "Yeşiltepe"],
    },
    "Samsun": {
        "Atakum": ["Atakent", "Cumhuriyet", "Körfez", "Mimarsinan"],
        "İlkadım": ["19 Mayıs", "Bahçelievler", "Kale", "Zafer"],
        "Canik": ["Belediyeevleri", "Karşıyaka", "Kuzey Yıldızı"],
    },
    "Siirt": {
        "Merkez": ["Bahçelievler", "Barış", "Kooperatif"],
        "Kurtalan": ["Cumhuriyet", "Sümer", "Yenidoğan"],
    },
    "Sinop": {
        "Merkez": ["Ada", "Gelincik", "Kaleyazısı", "Yeni Mahalle"],
        "Boyabat": ["Camikebir", "Esentepe", "Kumluk"],
    },
    "Sivas": {
        "Merkez": ["Atatürk", "İstasyon", "Kümbet", "Yenişehir"],
        "Şarkışla": ["Damlaca", "Gültekin", "Yıldırım"],
    },
    "Şanlıurfa": {
        "Haliliye": ["Bahçelievler", "Devteyşti", "Karşıyaka"],
        "Karaköprü": ["Akpıyar", "Batıkent", "Doğukent"],
        "Eyyübiye": ["Direkli", "Eyüpnebi", "Yenice"],
    },
    "Şırnak": {
        "Merkez": ["Atatürk", "Dicle", "Gündoğdu"],
        "Cizre": ["Cudi", "Dicle", "Konak"],
    },
    "Tekirdağ": {
        "Süleymanpaşa": ["100. Yıl", "Altınova", "Hürriyet"],
        "Çorlu": ["Esentepe", "Kazımiye", "Muhittin", "Reşadiye"],
        "Çerkezköy": ["Fevzipaşa", "Gazi Mustafa Kemalpaşa", "İstasyon"],
    },
    "Tokat": {
        "Merkez": ["Ali Paşa", "Karşıyaka", "Yeşilırmak"],
        "Erbaa": ["Atatürk", "Cumhuriyet", "Erek"],
    },
    "Trabzon": {
        "Ortahisar": ["Boztepe", "Çukurçayır", "Kalkınma", "Konaklar", "Meydan"],
        "Akçaabat": ["Dürbinar", "Söğütlü", "Yaylacık"],
        "Yomra": ["Kaşüstü", "Sancak", "Yenice"],
    },
    "Tunceli": {
        "Merkez": ["Atatürk", "Cumhuriyet", "Moğultay"],
        "Pertek": ["Camiikebir", "İstiklal", "Soğukpınar"],
    },
    "Uşak": {
        "Merkez": ["Atatürk", "Cumhuriyet", "Fatih", "Kemalöz"],
        "Banaz": ["Cumhuriyet", "Dilek", "Şehitler"],
    },
    "Van": {
        "İpekyolu": ["Bahçıvan", "Cumhuriyet", "Halilağa", "Şerefiye"],
        "Edremit": ["Eminpaşa", "Erdemkent", "Süphan"],
        "Tuşba": ["Abdurrahman Gazi", "İskele", "Kalecik"],
    },
    "Yalova": {
        "Merkez": ["Adnan Menderes", "Bahçelievler", "Fevzi Çakmak", "Süleymanbey"],
        "Çınarcık": ["Çamlık", "Harmanlar", "Taşliman"],
    },
    "Yozgat": {
        "Merkez": ["Aşağı Nohutlu", "Bahçeşehir", "Fatih"],
        "Sorgun": ["Agahefendi", "Bahçelievler", "Karşıyaka"],
    },
    "Zonguldak": {
        "Merkez": ["Bahçelievler", "İncivez", "Meşrutiyet", "Tepebaşı"],
        "Karadeniz Ereğli": ["Bağlık", "Bozhane", "Kavaklık", "Müftü"],
        "Çaycuma": ["Çay", "İstasyon", "Yeni Mahalle"],
    },
}

TURKIYE_CITIES: list[str] = sorted(TURKIYE_LOCATIONS.keys(), key=turkish_sort_key)

assert len(TURKIYE_CITIES) == 81, f"81 il bekleniyor, bulunan: {len(TURKIYE_CITIES)}"


def iter_seed_locations() -> list[tuple[str, str, str]]:
    """Seed işlemi için (city, district, neighborhood) demet listesini döndürür."""
    records: list[tuple[str, str, str]] = []
    for city in TURKIYE_CITIES:
        districts = TURKIYE_LOCATIONS[city]
        for district, neighborhoods in districts.items():
            for neighborhood in neighborhoods:
                records.append((city, district, neighborhood))
    return records


def find_canonical_city(city_name: str) -> str | None:
    """Büyük/küçük harf duyarsız olarak 81 il içinden resmi il adını döndürür."""
    target = turkish_lower(city_name.strip())
    for city in TURKIYE_CITIES:
        if turkish_lower(city) == target:
            return city
    return None


def ensure_location_exists(
    city: str,
    district: str,
    neighborhood: str,
    *,
    is_custom: bool = True,
) -> tuple[Location, bool]:
    """Konum veritabanında yoksa dinamik olarak ekler; (Location, created) döndürür."""
    canonical_city = find_canonical_city(city) or city.strip()
    clean_district = district.strip()
    clean_neighborhood = neighborhood.strip()

    target_district = turkish_lower(clean_district)
    target_neighborhood = turkish_lower(clean_neighborhood)

    # SQLite Türkçe harflerde (İ/ı/Ç/Ğ/Ö/Ş/Ü) lower() desteği sınırlı olduğundan
    # il bazında kayıtları çekip Türkçe kurallarıyla karşılaştırıyoruz.
    city_locations = Location.query.filter_by(city=canonical_city).all()
    for loc in city_locations:
        if (
            turkish_lower(loc.district) == target_district
            and turkish_lower(loc.neighborhood) == target_neighborhood
        ):
            return loc, False

    location = Location(
        city=canonical_city,
        district=clean_district,
        neighborhood=clean_neighborhood,
        is_custom=is_custom,
    )
    db.session.add(location)
    db.session.flush()
    return location, True
