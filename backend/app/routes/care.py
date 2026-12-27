"""Kedi, Köpek, Kuş & Karga, Kirpi ve Kaplumbağa için ilk yardım ve beslenme rehberi API uçları."""

from __future__ import annotations

from flask import Blueprint, jsonify, request

from app.validators import validate_choice

care_bp = Blueprint("care", __name__, url_prefix="/api/care")

ALLOWED_CARE_SPECIES = ("kedi", "kopek", "kus_karga", "kirpi", "kaplumbaga")
ALLOWED_FOOD_SAFETY = ("safe", "forbidden")

CARE_CATEGORIES: tuple[dict, ...] = (
    {
        "id": "kedi",
        "label": "Kedi",
        "short_label": "Kedi",
        "is_wildlife": False,
        "summary": (
            "Sokak kedileri zorunlu etçildir (taurin ihtiyacı yüksektir). "
            "Yavru veya yaralı kedi bulunduğunda önce vücut ısısı korunmalı, inek sütü kesinlikle verilmemelidir."
        ),
        "emergency_warning": "Soğuk (hipotermik) yavru kediye süt/mama vermeyin; önce havluya sarılı ılık su şişesiyle yavaşça ısıtın.",
        "first_aid_steps": [
            "Anne kediyi ayırmadan önce güvenli mesafeden 2–3 saat gözlemleyin; trafik veya yaralanma varsa koruma altına alın.",
            "Hava delikli kutu içine kuru polar/havlu serin; ılık su şişesini havluya sararak bir köşeye yerleştirin.",
            "Yavruları asla sırt üstü beslemeyin; karın üstü doğal duruşta yalnızca yavru kedi süt tozu kullanın.",
            "Açık yara, topallama veya solunum güçlüğü varsa kliniğe veya belediye veteriner birimine ulaştırın.",
        ],
    },
    {
        "id": "kopek",
        "label": "Köpek",
        "short_label": "Köpek",
        "is_wildlife": False,
        "summary": (
            "Ürkek veya yaralı sokak köpeklerine ani hamle yapmadan sakin ses tonuyla yaklaşın. "
            "Pişmiş kemikler iç kanama riski taşır; temiz su her mevsim hayati önemdedir."
        ),
        "emergency_warning": "Trafik kazası geçiren köpeği sarsmadan düz bir plaka/battaniye üzerinde sabitleyerek veterinere nakledin.",
        "first_aid_steps": [
            "Ağrı nedeniyle savunma tepkisi gösterebileceğinden yavaş yaklaşın ve göz temasını yumuşak tutun.",
            "Kanama varsa temiz gazlı bezle aşırı bastırmadan tampon uygulayın.",
            "Sıcak havalarda gölgeye alıp taze su sunun; zorla su içirmeye çalışmayın.",
            "ALO 153 Hayvan Ambulansı veya en yakın veteriner kliniği ile konum paylaşarak nakil sağlayın.",
        ],
    },
    {
        "id": "kus_karga",
        "label": "Kuş & Karga",
        "short_label": "Kuş & Karga",
        "is_wildlife": True,
        "summary": (
            "Kanadı düşük, uçamayan veya kedi saldırısına uğramış kuş ve kargalarda stres en büyük risktir. "
            "Karanlık, sessiz ve hava delikli karton kutuya alın; gagadan şırıngayla zorla su sıkmayın."
        ),
        "emergency_warning": "Kuşların soluk borusu dil kökündedir; ağzına zorla su damlatmak akciğere kaçıp boğulmaya yol açar!",
        "first_aid_steps": [
            "Tel kafes yerine kanat tüylerini kırmayacak, yanları kalemle delinmiş karanlık bir karton kutuya yerleştirin.",
            "Tabana havlu değil, tırnakların takılmayacağı kağıt havlu serin ve kutuyu sessiz/ılık bir odada tutun.",
            "Yuvadan yeni atlamış sağlıklı yavru kargaları (fledgling) ebeveynleri yerde besler; tehlike yoksa hemen doğadan koparmayın.",
            "Kanat kırığı veya kedi ısırığı varsa zaman kaybetmeden DKMP veya Kuş Acil hattını doğrudan arayın.",
        ],
    },
    {
        "id": "kirpi",
        "label": "Kirpi",
        "short_label": "Kirpi",
        "is_wildlife": True,
        "summary": (
            "Kirpiler gececil yaban hayvanlarıdır. Gündüz güneş altında hareketsiz, yan yatmış veya sineklenmiş bir kirpi "
            "acil yardıma muhtaçtır. Kalın eldiven veya katlanmış havluyla nazikçe kutuya alın."
        ),
        "emergency_warning": "Kirpilere ASLA inek sütü ve ekmek vermeyin! Süt ölümcül ishal ve sıvı kaybına yol açar.",
        "first_aid_steps": [
            "Bahçe eldiveni veya kalın havlu kullanarak yüksek kenarlı, hava alan bir karton kutuya alın.",
            "Vücudu soğuksa havluya sarılı ılık su dolu pet şişeyi kutunun bir kenarına koyarak hipotermiyi önleyin.",
            "İlk enerji desteği için sığ bir kapta temiz içme suyu ve yüksek et oranlı yaş/kuru kedi maması sunun.",
            "Yaralı, kene/sinek larvası yoğun veya çok küçük yavru kirpiler için doğrudan DKMP Yaban Hayatı hattını arayın.",
        ],
    },
    {
        "id": "kaplumbaga",
        "label": "Kaplumbağa",
        "short_label": "Kaplumbağa",
        "is_wildlife": True,
        "summary": (
            "Kara kaplumbağaları yüzemez; su kaplumbağalarıyla karıştırılıp gölete bırakılmamalıdır! "
            "Kabuk kırıklarında kabuk canlı kemik dokusudur ve veteriner onarımıyla iyileşebilir."
        ),
        "emergency_warning": "Kara kaplumbağasını asla derin suya bırakmayın! Yoldan karşıya geçiyorsa yalnızca baktığı yöne doğru güvenle taşıyın.",
        "first_aid_steps": [
            "Araç yolunda bulduğunuz sağlıklı kara kaplumbağasını geldiği yöne değil, gitmekte olduğu yöndeki güvenli yeşilliğe bırakın.",
            "Kabuk çatlağı veya kırığı varsa yarayı serum fizyolojik/temiz suyla nazikçe tozdan arındırıp temiz gazlı bezle koruyun.",
            "Kabuk kırığına yapıştırıcı, silikon veya krem sürmeyin; doğrudan veteriner hekime veya DKMP ekibine ulaştırın.",
            "Kuru, oda sıcaklığında ve doğrudan yakıcı güneş almayan havadar bir kutuda nakledin.",
        ],
    },
)

CARE_FOOD_ITEMS: tuple[dict, ...] = (
    # --- KEDİ & KÖPEK ---
    {
        "id": "safe-commercial-food",
        "name": "Kaliteli Kuru ve Yaş Kedi/Köpek Maması",
        "safety": "safe",
        "animals": ["kedi", "kopek"],
        "category": "Temel Beslenme",
        "description": "Kedi ve köpeklerin vitamin, mineral ve taurin/protein ihtiyacını dengeli şekilde karşılayan en güvenli temel besindir.",
        "tip": "Köpek mamasını uzun süreli kedilere vermeyin; kedilerin ekstra taurine ihtiyacı vardır.",
    },
    {
        "id": "safe-fresh-water",
        "name": "Temiz ve Sığ Kapta Taze İçme Suyu",
        "safety": "safe",
        "animals": ["kedi", "kopek", "kus_karga", "kirpi", "kaplumbaga"],
        "category": "Hayati İhtiyaç",
        "description": "Tüm sokak ve yaban hayvanları için temiz su hayati önem taşır. Kuş, kirpi ve kaplumbağalar için devrilmeyen sığ kaplar kullanın.",
        "tip": "Kuş ve kirpilerin boğulmaması için su derinliği 2–3 cm'yi geçmemeli, içine temiz bir taş konulmalıdır.",
    },
    {
        "id": "safe-boiled-chicken",
        "name": "Haşlanmış Tuzsuz ve Kemiksiz Tavuk / Hindi",
        "safety": "safe",
        "animals": ["kedi", "kopek", "kus_karga", "kirpi"],
        "category": "Güvenli Protein",
        "description": "Tuzsuz, baharatsız ve kemikleri tamamen ayıklanmış haşlanmış tavuk/hindi eti kedi, köpek, karga ve kirpiler için güvenli proteindir.",
        "tip": "Pişmiş kemikleri kesinlikle ayıklayın; soğuduktan sonra küçük parçalar halinde sunun.",
    },
    {
        "id": "safe-boiled-egg",
        "name": "Tam Pişmiş Tuzsuz Haşlanmış Yumurta",
        "safety": "safe",
        "animals": ["kedi", "kopek", "kus_karga", "kirpi"],
        "category": "Yüksek Enerji & Protein",
        "description": "Tuz ve yağ eklenmeden katı haşlanmış yumurta özellikle güçten düşmüş karga, yavru kuş, kirpi, kedi ve köpekler için güçlü bir destektir.",
        "tip": "Kargalar ve kirpiler için küçük küpler halinde ezerek verebilirsiniz.",
    },
    # --- KUŞ & KARGA ÖZEL ---
    {
        "id": "safe-soaked-kibble-crow",
        "name": "Ilık Suda Yumuşatılmış Kedi Maması (Karga & Böcekçil Kuş)",
        "safety": "safe",
        "animals": ["kus_karga", "kirpi"],
        "category": "Karga & Kirpi Acil Besini",
        "description": "Yüksek proteinli kaliteli yavru kedi kuru mamasının ılık suda şişirilip yumuşatılmış hali yaralı karga, saksağan ve kirpiler için pratik ilk besindir.",
        "tip": "Kuru mamayı kuşlara sert halde vermeyin; su çekip sünger kıvamına gelmesini bekleyin.",
    },
    {
        "id": "safe-grains-seeds-bird",
        "name": "Tuzsuz Kuş Yemi, Darı, Yulaf ve Çekirdeksiz Meyve",
        "safety": "safe",
        "animals": ["kus_karga"],
        "category": "Tohumcul & Hepçil Kuşlar",
        "description": "Güvercin, kumru ve serçeler için buğday, darı ve sade yulaf; kargalar için ek olarak tuzsuz ceviz içi ve çekirdeksiz elma/üzüm tanesi güvenlidir.",
        "tip": "Kavrulmuş ve tuzlanmış kuruyemişleri kesinlikle kuşlara vermeyin.",
    },
    # --- KİRPİ ÖZEL ---
    {
        "id": "safe-hedgehog-wetfood",
        "name": "Tahılsız Etli Kedi Yaş Maması & Böcek Proteini (Kirpi)",
        "safety": "safe",
        "animals": ["kirpi"],
        "category": "Kirpi Beslenmesi",
        "description": "Doğada böcekçil olan kirpiler için tavuklu/etli kedi yaş maması (jölesiz/sossuz) ve kuru kedi maması en uygun acil şehir besinidir.",
        "tip": "Balıklı mamalar yerine tavuklu veya hindili kedi mamasını tercih edin.",
    },
    # --- KAPLUMBAĞA ÖZEL ---
    {
        "id": "safe-tortoise-greens",
        "name": "Karahindiba Yaprağı, Yonca, Ebegümeci ve Koyu Yeşil Otlar",
        "safety": "safe",
        "animals": ["kaplumbaga"],
        "category": "Kara Kaplumbağası Doğal Besini",
        "description": "Kara kaplumbağaları kalsiyumca zengin yabani otlarla beslenir. İlaçsız karahindiba, yonca, roka, rendelenmiş kabak ve havuç güvenlidir.",
        "tip": "Yol kenarı egzozlu veya tarım ilaçlı otları toplamayın; temiz suyla yıkayıp sunun.",
    },
    # --- YASAKLI / ZEHİRLİ GIDALAR ---
    {
        "id": "danger-cow-milk-all",
        "name": "İnek Sütü, Krema ve Tuzlu Peynir/Süt Ürünleri",
        "safety": "forbidden",
        "animals": ["kedi", "kopek", "kus_karga", "kirpi", "kaplumbaga"],
        "category": "Ölümcül İshal & Sıvı Kaybı",
        "description": "Kirpi, kedi, köpek, kuş ve kaplumbağalar laktozu sindiremez! Özellikle kirpilerde ve yavru kedilerde hızla ölümcül dehidrasyona neden olur.",
        "tip": "Sokaktaki hiçbir hayvana inek sütü bırakmayın; her zaman yalnızca temiz içme suyu verin.",
    },
    {
        "id": "danger-bread-pastries",
        "name": "Ekmek, Simit, Poğaça ve Hamur İşleri",
        "safety": "forbidden",
        "animals": ["kus_karga", "kirpi", "kaplumbaga", "kedi", "kopek"],
        "category": "Besin Yetersizliği & Kursak Mantarı",
        "description": "Islak/bayat ekmek kuşlarda kursak ekşimesi, mantar enfeksiyonu ve 'melek kanat' deformasyonuna; kirpi ve kaplumbağalarda ciddi sindirim bozukluğuna yol açar.",
        "tip": "Kuşlara ve kirpilere suya doğranmış ekmek yerine uygun tohum veya ıslatılmış mama verin.",
    },
    {
        "id": "danger-chocolate-caffeine",
        "name": "Çikolata, Kakao, Şekerli Gıdalar ve Kafein",
        "safety": "forbidden",
        "animals": ["kedi", "kopek", "kus_karga", "kirpi", "kaplumbaga"],
        "category": "Yüksek Zehirlenme Riski",
        "description": "Teobromin ve kafein tüm evcil ve yaban hayvanlarında kalp ritim bozukluğu, nöbet ve ölümcül toksisiteye yol açar.",
        "tip": "Çikolatalı bisküvi ve şekerli atıştırmalıkları asla hayvanlarla paylaşmayın.",
    },
    {
        "id": "danger-onion-garlic-spices",
        "name": "Soğan, Sarımsak, Salçalı, Tuzlu ve Baharatlı Ev Yemekleri",
        "safety": "forbidden",
        "animals": ["kedi", "kopek", "kus_karga", "kirpi", "kaplumbaga"],
        "category": "Kan Hücresi & Böbrek Hasarı",
        "description": "Soğan ve sarımsak kan hücrelerini parçalar; tuz ve baharat ise özellikle kuş ve kirpilerde akut böbrek yetmezliği ile tuz zehirlenmesine yol açar.",
        "tip": "Ev yemeği suyunu veya tuzlu kuruyemişleri sokak/yaban hayvanlarına vermeyin.",
    },
    {
        "id": "danger-cooked-bones",
        "name": "Pişmiş Tavuk, Balık ve Kırılgan Kemikler",
        "safety": "forbidden",
        "animals": ["kedi", "kopek", "kirpi", "kus_karga"],
        "category": "İç Kanama & Yırtılma",
        "description": "Pişmiş kemikler jilet gibi kıymıklara ayrılarak yemek borusu ve bağırsak yırtılmasına yol açar.",
        "tip": "Haşlanmış et verirken tüm kemik ve kılçıkları mutlaka ayıklayın.",
    },
    {
        "id": "danger-avocado-bird",
        "name": "Avokado ve Meyve Çekirdekleri (Elma/Kiraz Çekirdeği)",
        "safety": "forbidden",
        "animals": ["kus_karga", "kedi", "kopek"],
        "category": "Kuşlar İçin Akut Toksik",
        "description": "Avokadodaki persin maddesi kuşlarda dakikalar-saatler içinde kalp yetmezliği ve solunum durmasına yol açar; meyve çekirdekleri siyanür bileşiği içerir.",
        "tip": "Kuşlara meyve verirken çekirdeklerini tamamen çıkarın ve avokadodan kesinlikle uzak tutun.",
    },
    {
        "id": "danger-catfood-for-tortoise",
        "name": "Kara Kaplumbağasına Kedi/Köpek Maması ve İşlenmiş Et Vermek",
        "safety": "forbidden",
        "animals": ["kaplumbaga"],
        "category": "Kabuk Deformasyonu & Böbrek Yetmezliği",
        "description": "Kara kaplumbağaları otçuldur; yüksek hayvansal protein içeren kedi/köpek maması böbreklerini tahrip eder ve kalıcı kabuk deformasyonuna neden olur.",
        "tip": "Kara kaplumbağalarına yalnızca kalsiyumca zengin yeşil yapraklı otlar ve sebze sunun.",
    },
    {
        "id": "danger-grapes-xylitol",
        "name": "Üzüm / Kuru Üzüm ve Ksilitollü (Tatlandırıcılı) Ürünler",
        "safety": "forbidden",
        "animals": ["kedi", "kopek", "kirpi"],
        "category": "Akut Böbrek & Karaciğer Hasarı",
        "description": "Üzüm kedi ve köpeklerde akut böbrek yetmezliğine; şekersiz ürünlerdeki ksilitol ise ölümcül kan şekeri düşüşüne yol açar.",
        "tip": "Üzümlü kek, kurabiye ve tatlandırıcılı gıdaları besleme noktalarına bırakmayın.",
    },
)


@care_bp.get("/guides")
def get_care_guides():
    species = validate_choice(
        request.args.get("species"),
        "Hayvan türü",
        ALLOWED_CARE_SPECIES,
        field="species",
        required=False,
    )
    safety = validate_choice(
        request.args.get("safety"),
        "Güvenlik sınıfı",
        ALLOWED_FOOD_SAFETY,
        field="safety",
        required=False,
    )

    categories = [
        cat for cat in CARE_CATEGORIES if not species or cat["id"] == species
    ]
    food_items = [
        item
        for item in CARE_FOOD_ITEMS
        if (not species or species in item["animals"])
        and (not safety or item["safety"] == safety)
    ]

    return (
        jsonify(
            {
                "categories": categories,
                "food_items": food_items,
                "species_list": [
                    {"id": cat["id"], "label": cat["label"], "is_wildlife": cat["is_wildlife"]}
                    for cat in CARE_CATEGORIES
                ],
                "total_categories": len(categories),
                "total_food_items": len(food_items),
            }
        ),
        200,
    )
