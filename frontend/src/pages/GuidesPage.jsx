import { useEffect, useId, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Ban,
  Bird,
  BookOpen,
  Cat,
  CheckCircle2,
  Dog,
  Droplets,
  HeartPulse,
  Info,
  PawPrint,
  PhoneCall,
  RotateCcw,
  Search,
  ShieldAlert,
  Sparkles,
  Stethoscope,
  Turtle,
  Utensils,
  X,
} from 'lucide-react';
import EmptyState from '../components/EmptyState';
import { useDebounce } from '../hooks/useDebounce';
import { fetchCareGuides } from '../services/api';

const SPECIES_TABS = [
  { id: 'all', label: 'Tümü (5 Tür)', icon: PawPrint, wildlife: false },
  { id: 'kedi', label: 'Kedi', icon: Cat, wildlife: false },
  { id: 'kopek', label: 'Köpek', icon: Dog, wildlife: false },
  { id: 'kus_karga', label: 'Kuş & Karga', icon: Bird, wildlife: true },
  { id: 'kirpi', label: 'Kirpi', icon: Sparkles, wildlife: true },
  { id: 'kaplumbaga', label: 'Kaplumbağa', icon: Turtle, wildlife: true },
];

const FALLBACK_CATEGORIES = [
  {
    id: 'kedi',
    label: 'Kedi',
    is_wildlife: false,
    summary:
      'Sokak kedileri zorunlu etçildir (taurin ihtiyacı yüksektir). Yavru veya yaralı kedi bulunduğunda önce vücut ısısı korunmalı, inek sütü kesinlikle verilmemelidir.',
    emergency_warning:
      'Soğuk (hipotermik) yavru kediye süt/mama vermeyin; önce havluya sarılı ılık su şişesiyle yavaşça ısıtın.',
    first_aid_steps: [
      'Anne kediyi ayırmadan önce güvenli mesafeden 2–3 saat gözlemleyin; trafik veya yaralanma varsa koruma altına alın.',
      'Hava delikli kutu içine kuru polar/havlu serin; ılık su şişesini havluya sararak bir köşeye yerleştirin.',
      'Yavruları asla sırt üstü beslemeyin; karın üstü doğal duruşta yalnızca yavru kedi süt tozu kullanın.',
      'Açık yara, topallama veya solunum güçlüğü varsa kliniğe veya belediye veteriner birimine ulaştırın.',
    ],
  },
  {
    id: 'kopek',
    label: 'Köpek',
    is_wildlife: false,
    summary:
      'Ürkek veya yaralı sokak köpeklerine ani hamle yapmadan sakin ses tonuyla yaklaşın. Pişmiş kemikler iç kanama riski taşır; temiz su her mevsim hayati önemdedir.',
    emergency_warning:
      'Trafik kazası geçiren köpeği sarsmadan düz bir plaka/battaniye üzerinde sabitleyerek veterinere nakledin.',
    first_aid_steps: [
      'Ağrı nedeniyle savunma tepkisi gösterebileceğinden yavaş yaklaşın ve göz temasını yumuşak tutun.',
      'Kanama varsa temiz gazlı bezle aşırı bastırmadan tampon uygulayın.',
      'Sıcak havalarda gölgeye alıp taze su sunun; zorla su içirmeye çalışmayın.',
      'ALO 153 Hayvan Ambulansı veya en yakın veteriner kliniği ile konum paylaşarak nakil sağlayın.',
    ],
  },
  {
    id: 'kus_karga',
    label: 'Kuş & Karga',
    is_wildlife: true,
    summary:
      'Kanadı düşük, uçamayan veya kedi saldırısına uğramış kuş ve kargalarda stres en büyük risktir. Karanlık, sessiz ve hava delikli karton kutuya alın; gagadan şırıngayla zorla su sıkmayın.',
    emergency_warning:
      'Kuşların soluk borusu dil kökündedir; ağzına zorla su damlatmak akciğere kaçıp boğulmaya yol açar!',
    first_aid_steps: [
      'Tel kafes yerine kanat tüylerini kırmayacak, yanları kalemle delinmiş karanlık bir karton kutuya yerleştirin.',
      'Tabana havlu değil, tırnakların takılmayacağı kağıt havlu serin ve kutuyu sessiz/ılık bir odada tutun.',
      'Yuvadan yeni atlamış sağlıklı yavru kargaları ebeveynleri yerde besler; tehlike yoksa doğadan koparmayın.',
      'Kanat kırığı veya kedi ısırığı varsa zaman kaybetmeden DKMP veya Kuş Acil hattını doğrudan arayın.',
    ],
  },
  {
    id: 'kirpi',
    label: 'Kirpi',
    is_wildlife: true,
    summary:
      'Kirpiler gececil yaban hayvanlarıdır. Gündüz güneş altında hareketsiz, yan yatmış veya sineklenmiş bir kirpi acil yardıma muhtaçtır. Kalın eldiven veya katlanmış havluyla nazikçe kutuya alın.',
    emergency_warning:
      'Kirpilere ASLA inek sütü ve ekmek vermeyin! Süt ölümcül ishal ve sıvı kaybına yol açar.',
    first_aid_steps: [
      'Bahçe eldiveni veya kalın havlu kullanarak yüksek kenarlı, hava alan bir karton kutuya alın.',
      'Vücudu soğuksa havluya sarılı ılık su dolu pet şişeyi kutunun bir kenarına koyarak hipotermiyi önleyin.',
      'İlk enerji desteği için sığ bir kapta temiz içme suyu ve yüksek et oranlı yaş/kuru kedi maması sunun.',
      'Yaralı, kene/sinek larvası yoğun veya çok küçük yavru kirpiler için doğrudan DKMP Yaban Hayatı hattını arayın.',
    ],
  },
  {
    id: 'kaplumbaga',
    label: 'Kaplumbağa',
    is_wildlife: true,
    summary:
      'Kara kaplumbağaları yüzemez; su kaplumbağalarıyla karıştırılıp gölete bırakılmamalıdır! Kabuk kırıklarında kabuk canlı kemik dokusudur ve veteriner onarımıyla iyileşebilir.',
    emergency_warning:
      'Kara kaplumbağasını asla derin suya bırakmayın! Yoldan karşıya geçiyorsa yalnızca baktığı yöne doğru güvenle taşıyın.',
    first_aid_steps: [
      'Araç yolunda bulduğunuz sağlıklı kara kaplumbağasını geldiği yöne değil, gitmekte olduğu yöndeki güvenli yeşilliğe bırakın.',
      'Kabuk çatlağı veya kırığı varsa yarayı temiz suyla nazikçe tozdan arındırıp temiz gazlı bezle koruyun.',
      'Kabuk kırığına yapıştırıcı, silikon veya krem sürmeyin; doğrudan veteriner hekime veya DKMP ekibine ulaştırın.',
      'Kuru, oda sıcaklığında ve doğrudan yakıcı güneş almayan havadar bir kutuda nakledin.',
    ],
  },
];

const FALLBACK_FOOD_ITEMS = [
  {
    id: 'safe-commercial-food',
    name: 'Kaliteli Kuru ve Yaş Kedi/Köpek Maması',
    safety: 'safe',
    animals: ['kedi', 'kopek'],
    category: 'Temel Beslenme',
    description:
      'Kedi ve köpeklerin vitamin, mineral ve taurin/protein ihtiyacını dengeli şekilde karşılayan en güvenli temel besindir.',
    tip: 'Köpek mamasını uzun süreli kedilere vermeyin; kedilerin ekstra taurine ihtiyacı vardır.',
  },
  {
    id: 'safe-fresh-water',
    name: 'Temiz ve Sığ Kapta Taze İçme Suyu',
    safety: 'safe',
    animals: ['kedi', 'kopek', 'kus_karga', 'kirpi', 'kaplumbaga'],
    category: 'Hayati İhtiyaç',
    description:
      'Tüm sokak ve yaban hayvanları için temiz su hayati önem taşır. Kuş, kirpi ve kaplumbağalar için devrilmeyen sığ kaplar kullanın.',
    tip: "Kuş ve kirpilerin boğulmaması için su derinliği 2–3 cm'yi geçmemeli, içine temiz bir taş konulmalıdır.",
  },
  {
    id: 'safe-boiled-chicken',
    name: 'Haşlanmış Tuzsuz ve Kemiksiz Tavuk / Hindi',
    safety: 'safe',
    animals: ['kedi', 'kopek', 'kus_karga', 'kirpi'],
    category: 'Güvenli Protein',
    description:
      'Tuzsuz, baharatsız ve kemikleri tamamen ayıklanmış haşlanmış tavuk/hindi eti kedi, köpek, karga ve kirpiler için güvenli proteindir.',
    tip: 'Pişmiş kemikleri kesinlikle ayıklayın; soğuduktan sonra küçük parçalar halinde sunun.',
  },
  {
    id: 'safe-boiled-egg',
    name: 'Tam Pişmiş Tuzsuz Haşlanmış Yumurta',
    safety: 'safe',
    animals: ['kedi', 'kopek', 'kus_karga', 'kirpi'],
    category: 'Yüksek Enerji & Protein',
    description:
      'Tuz ve yağ eklenmeden katı haşlanmış yumurta özellikle güçten düşmüş karga, yavru kuş, kirpi, kedi ve köpekler için güçlü bir destektir.',
    tip: 'Kargalar ve kirpiler için küçük küpler halinde ezerek verebilirsiniz.',
  },
  {
    id: 'safe-soaked-kibble-crow',
    name: 'Ilık Suda Yumuşatılmış Kedi Maması (Karga & Kirpi)',
    safety: 'safe',
    animals: ['kus_karga', 'kirpi'],
    category: 'Karga & Kirpi Acil Besini',
    description:
      'Yüksek proteinli kaliteli yavru kedi kuru mamasının ılık suda şişirilip yumuşatılmış hali yaralı karga, saksağan ve kirpiler için pratik ilk besindir.',
    tip: 'Kuru mamayı kuşlara sert halde vermeyin; su çekip sünger kıvamına gelmesini bekleyin.',
  },
  {
    id: 'safe-grains-seeds-bird',
    name: 'Tuzsuz Kuş Yemi, Darı, Yulaf ve Çekirdeksiz Meyve',
    safety: 'safe',
    animals: ['kus_karga'],
    category: 'Tohumcul & Hepçil Kuşlar',
    description:
      'Güvercin, kumru ve serçeler için buğday, darı ve sade yulaf; kargalar için ek olarak tuzsuz ceviz içi ve çekirdeksiz elma tanesi güvenlidir.',
    tip: 'Kavrulmuş ve tuzlanmış kuruyemişleri kesinlikle kuşlara vermeyin.',
  },
  {
    id: 'safe-hedgehog-wetfood',
    name: 'Tahılsız Etli Kedi Yaş Maması & Böcek Proteini (Kirpi)',
    safety: 'safe',
    animals: ['kirpi'],
    category: 'Kirpi Beslenmesi',
    description:
      'Doğada böcekçil olan kirpiler için tavuklu/etli kedi yaş maması (jölesiz/sossuz) ve kuru kedi maması en uygun acil şehir besinidir.',
    tip: 'Balıklı mamalar yerine tavuklu veya hindili kedi mamasını tercih edin.',
  },
  {
    id: 'safe-tortoise-greens',
    name: 'Karahindiba Yaprağı, Yonca, Ebegümeci ve Koyu Yeşil Otlar',
    safety: 'safe',
    animals: ['kaplumbaga'],
    category: 'Kara Kaplumbağası Doğal Besini',
    description:
      'Kara kaplumbağaları kalsiyumca zengin yabani otlarla beslenir. İlaçsız karahindiba, yonca, roka, rendelenmiş kabak ve havuç güvenlidir.',
    tip: 'Yol kenarı egzozlu veya tarım ilaçlı otları toplamayın; temiz suyla yıkayıp sunun.',
  },
  {
    id: 'danger-cow-milk-all',
    name: 'İnek Sütü, Krema ve Tuzlu Peynir/Süt Ürünleri',
    safety: 'forbidden',
    animals: ['kedi', 'kopek', 'kus_karga', 'kirpi', 'kaplumbaga'],
    category: 'Ölümcül İshal & Sıvı Kaybı',
    description:
      'Kirpi, kedi, köpek, kuş ve kaplumbağalar laktozu sindiremez! Özellikle kirpilerde ve yavru kedilerde hızla ölümcül dehidrasyona neden olur.',
    tip: 'Sokaktaki hiçbir hayvana inek sütü bırakmayın; her zaman yalnızca temiz içme suyu verin.',
  },
  {
    id: 'danger-bread-pastries',
    name: 'Ekmek, Simit, Poğaça ve Hamur İşleri',
    safety: 'forbidden',
    animals: ['kus_karga', 'kirpi', 'kaplumbaga', 'kedi', 'kopek'],
    category: 'Besin Yetersizliği & Kursak Mantarı',
    description:
      "Islak/bayat ekmek kuşlarda kursak ekşimesi, mantar enfeksiyonu ve 'melek kanat' deformasyonuna; kirpi ve kaplumbağalarda ciddi sindirim bozukluğuna yol açar.",
    tip: 'Kuşlara ve kirpilere suya doğranmış ekmek yerine uygun tohum veya ıslatılmış mama verin.',
  },
  {
    id: 'danger-chocolate-caffeine',
    name: 'Çikolata, Kakao, Şekerli Gıdalar ve Kafein',
    safety: 'forbidden',
    animals: ['kedi', 'kopek', 'kus_karga', 'kirpi', 'kaplumbaga'],
    category: 'Yüksek Zehirlenme Riski',
    description:
      'Teobromin ve kafein tüm evcil ve yaban hayvanlarında kalp ritim bozukluğu, nöbet ve ölümcül toksisiteye yol açar.',
    tip: 'Çikolatalı bisküvi ve şekerli atıştırmalıkları asla hayvanlarla paylaşmayın.',
  },
  {
    id: 'danger-onion-garlic-spices',
    name: 'Soğan, Sarımsak, Salçalı, Tuzlu ve Baharatlı Ev Yemekleri',
    safety: 'forbidden',
    animals: ['kedi', 'kopek', 'kus_karga', 'kirpi', 'kaplumbaga'],
    category: 'Kan Hücresi & Böbrek Hasarı',
    description:
      'Soğan ve sarımsak kan hücrelerini parçalar; tuz ve baharat ise özellikle kuş ve kirpilerde akut böbrek yetmezliği ile tuz zehirlenmesine yol açar.',
    tip: 'Ev yemeği suyunu veya tuzlu kuruyemişleri sokak/yaban hayvanlarına vermeyin.',
  },
  {
    id: 'danger-cooked-bones',
    name: 'Pişmiş Tavuk, Balık ve Kırılgan Kemikler',
    safety: 'forbidden',
    animals: ['kedi', 'kopek', 'kirpi', 'kus_karga'],
    category: 'İç Kanama & Yırtılma',
    description:
      'Pişmiş kemikler jilet gibi kıymıklara ayrılarak yemek borusu ve bağırsak yırtılmasına yol açar.',
    tip: 'Haşlanmış et verirken tüm kemik ve kılçıkları mutlaka ayıklayın.',
  },
  {
    id: 'danger-avocado-bird',
    name: 'Avokado ve Meyve Çekirdekleri (Elma/Kiraz Çekirdeği)',
    safety: 'forbidden',
    animals: ['kus_karga', 'kedi', 'kopek'],
    category: 'Kuşlar İçin Akut Toksik',
    description:
      'Avokadodaki persin maddesi kuşlarda kısa sürede kalp yetmezliği ve solunum durmasına yol açar; meyve çekirdekleri siyanür bileşiği içerir.',
    tip: 'Kuşlara meyve verirken çekirdeklerini tamamen çıkarın ve avokadodan kesinlikle uzak tutun.',
  },
  {
    id: 'danger-catfood-for-tortoise',
    name: 'Kara Kaplumbağasına Kedi/Köpek Maması ve İşlenmiş Et Vermek',
    safety: 'forbidden',
    animals: ['kaplumbaga'],
    category: 'Kabuk Deformasyonu & Böbrek Yetmezliği',
    description:
      'Kara kaplumbağaları otçuldur; yüksek hayvansal protein içeren kedi/köpek maması böbreklerini tahrip eder ve kalıcı kabuk deformasyonuna neden olur.',
    tip: 'Kara kaplumbağalarına yalnızca kalsiyumca zengin yeşil yapraklı otlar ve sebze sunun.',
  },
  {
    id: 'danger-grapes-xylitol',
    name: 'Üzüm / Kuru Üzüm ve Ksilitollü (Tatlandırıcılı) Ürünler',
    safety: 'forbidden',
    animals: ['kedi', 'kopek', 'kirpi'],
    category: 'Akut Böbrek & Karaciğer Hasarı',
    description:
      'Üzüm kedi ve köpeklerde akut böbrek yetmezliğine; şekersiz ürünlerdeki ksilitol ise ölümcül kan şekeri düşüşüne yol açar.',
    tip: 'Üzümlü kek, kurabiye ve tatlandırıcılı gıdaları besleme noktalarına bırakmayın.',
  },
];

const FEEDING_SCHEDULE = [
  { age: '0 – 1 Hafta', interval: 'Her 2 – 3 saatte bir (gece dahil)', note: 'Gözler kapalı, sık ve az miktar yavru süt tozu' },
  { age: '1 – 2 Hafta', interval: 'Her 3 saatte bir', note: 'Gözler açılmaya başlar, her öğün sonrası tuvalet uyarımı şart' },
  { age: '2 – 4 Hafta', interval: 'Her 4 saatte bir', note: 'Hareketlenir, 4. haftada yavru yaş mamaya geçiş başlar' },
  { age: '4 – 6 Hafta', interval: 'Günde 4 – 5 öğün', note: 'Ezilmiş yavru yaş mama + temiz sığ su' },
];

const SAFETY_FILTERS = [
  { value: 'all', label: 'Tüm Gıdalar' },
  { value: 'safe', label: 'Güvenli' },
  { value: 'forbidden', label: 'Yasaklı / Zehirli' },
];

const SPECIES_LABEL_MAP = {
  kedi: { label: 'Kedi', badgeClass: 'border-sky-200 bg-sky-50 text-sky-800' },
  kopek: { label: 'Köpek', badgeClass: 'border-amber-200 bg-amber-50 text-amber-800' },
  kus_karga: { label: 'Kuş & Karga', badgeClass: 'border-teal-200 bg-teal-50 text-[#0B3954]' },
  kirpi: { label: 'Kirpi', badgeClass: 'border-orange-200 bg-orange-50 text-orange-900' },
  kaplumbaga: { label: 'Kaplumbağa', badgeClass: 'border-emerald-200 bg-emerald-50 text-emerald-900' },
};

function getCategoryIcon(speciesId) {
  switch (speciesId) {
    case 'kopek':
      return Dog;
    case 'kus_karga':
      return Bird;
    case 'kirpi':
      return Sparkles;
    case 'kaplumbaga':
      return Turtle;
    default:
      return Cat;
  }
}

function normalizeTr(value) {
  return typeof value === 'string'
    ? value.trim().toLocaleLowerCase('tr-TR')
    : '';
}

function FoodCard({ item }) {
  const isSafe = item.safety === 'safe';

  return (
    <article
      className={`flex flex-col justify-between rounded-2xl border p-5 shadow-card transition-shadow hover:shadow-card-hover ${
        isSafe
          ? 'border-green-200 bg-white'
          : 'border-red-200 bg-[#FEF2F2]/60'
      }`}
    >
      <div>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span
            className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-bold ${
              isSafe
                ? 'border-green-200 bg-[#F0FDF4] text-[#15803D]'
                : 'border-red-200 bg-[#FEF2F2] text-[#DC2626]'
            }`}
          >
            {isSafe ? (
              <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            ) : (
              <Ban className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            )}
            <span>{isSafe ? 'Güvenli' : 'Kesinlikle Yasaklı'}</span>
          </span>

          <span className="rounded-lg border border-slate-200 bg-white px-2.5 py-0.5 text-[11px] font-semibold text-slate-600">
            {item.category}
          </span>
        </div>

        <h3 className="mt-3.5 text-base font-extrabold leading-snug text-slate-900">
          {item.name}
        </h3>

        <p className="mt-2 text-sm leading-relaxed text-slate-700">
          {item.description}
        </p>

        {item.tip && (
          <div
            className={`mt-3.5 flex items-start gap-2 rounded-xl border px-3 py-2.5 text-xs leading-relaxed ${
              isSafe
                ? 'border-green-200/70 bg-[#F0FDF4]/60 text-green-950'
                : 'border-red-200/80 bg-white/95 text-red-950'
            }`}
          >
            {isSafe ? (
              <Info
                className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#15803D]"
                aria-hidden="true"
              />
            ) : (
              <AlertTriangle
                className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#DC2626]"
                aria-hidden="true"
              />
            )}
            <span>{item.tip}</span>
          </div>
        )}
      </div>

      {/* Tür Etiketleri */}
      <div className="mt-4 flex flex-wrap items-center gap-1.5 border-t border-slate-200/70 pt-3">
        {(item.animals || []).map((spId) => {
          const meta = SPECIES_LABEL_MAP[spId] || {
            label: spId,
            badgeClass: 'border-slate-200 bg-slate-100 text-slate-700',
          };
          return (
            <span
              key={spId}
              className={`inline-flex items-center gap-1 rounded-lg border px-2 py-0.5 text-[11px] font-bold ${meta.badgeClass}`}
            >
              <span>{meta.label}</span>
            </span>
          );
        })}
      </div>
    </article>
  );
}

export default function GuidesPage({
  initialSpecies = 'all',
  onSelectSpecies,
  onNavigateToVets,
}) {
  const [selectedSpecies, setSelectedSpecies] = useState(initialSpecies || 'all');
  const [activeSection, setActiveSection] = useState('all'); // 'all' | 'first_aid' | 'food_safety'
  const [safetyFilter, setSafetyFilter] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [categories, setCategories] = useState(FALLBACK_CATEGORIES);
  const [foodItems, setFoodItems] = useState(FALLBACK_FOOD_ITEMS);

  const searchInputId = useId();
  const debouncedSearch = useDebounce(searchQuery, 300);

  useEffect(() => {
    setSelectedSpecies(initialSpecies || 'all');
  }, [initialSpecies]);

  useEffect(() => {
    const controller = new AbortController();
    fetchCareGuides({}, controller.signal)
      .then((data) => {
        if (controller.signal.aborted) return;
        if (Array.isArray(data?.categories) && data.categories.length > 0) {
          setCategories(data.categories);
        }
        if (Array.isArray(data?.food_items) && data.food_items.length > 0) {
          setFoodItems(data.food_items);
        }
      })
      .catch(() => {
        // Çevrimdışı veya ağ gecikmesinde yerleşik rehber kesintisiz çalışır
      });

    return () => controller.abort();
  }, []);

  const handleSpeciesChange = (nextSpecies) => {
    setSelectedSpecies(nextSpecies);
    onSelectSpecies?.(nextSpecies);
  };

  const visibleCategories = useMemo(() => {
    if (selectedSpecies === 'all') return categories;
    return categories.filter((cat) => cat.id === selectedSpecies);
  }, [categories, selectedSpecies]);

  const filteredFoods = useMemo(() => {
    const needle = normalizeTr(debouncedSearch);
    return foodItems.filter((item) => {
      if (
        selectedSpecies !== 'all' &&
        !(item.animals || []).includes(selectedSpecies)
      ) {
        return false;
      }
      if (safetyFilter !== 'all' && item.safety !== safetyFilter) {
        return false;
      }
      if (!needle) return true;
      const haystack = normalizeTr(
        `${item.name} ${item.category} ${item.description} ${item.tip || ''}`,
      );
      return haystack.includes(needle);
    });
  }, [foodItems, selectedSpecies, safetyFilter, debouncedSearch]);

  const safeFoods = useMemo(
    () => filteredFoods.filter((item) => item.safety === 'safe'),
    [filteredFoods],
  );

  const forbiddenFoods = useMemo(
    () => filteredFoods.filter((item) => item.safety === 'forbidden'),
    [filteredFoods],
  );

  const hasFilters =
    selectedSpecies !== 'all' ||
    safetyFilter !== 'all' ||
    searchQuery.trim().length > 0;

  const handleResetFilters = () => {
    handleSpeciesChange('all');
    setSafetyFilter('all');
    setSearchQuery('');
  };

  const showCatDogSchedule =
    selectedSpecies === 'all' ||
    selectedSpecies === 'kedi' ||
    selectedSpecies === 'kopek';

  return (
    <div className="space-y-6">
      {/* Üst Başlık */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <div className="inline-flex items-center gap-1.5 rounded-full border border-green-200 bg-[#F0FDF4] px-3 py-1 text-xs font-extrabold text-[#15803D]">
            <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Bilinçli Bakım ve Güvenli Besleme</span>
          </div>
          <h1 className="mt-2.5 text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">
            Bakım &amp; Beslenme Rehberi
          </h1>
          <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-slate-600">
            Sokak hayvanları başta olmak üzere <strong>Kedi, Köpek, Kuş &amp; Karga, Kirpi ve Kaplumbağa</strong> için
            doğru ilk müdahale adımları, güvenli besinler ve hayati risk taşıyan yasaklı gıdalar.
          </p>
        </div>

        {onNavigateToVets && (
          <button
            type="button"
            onClick={onNavigateToVets}
            className="inline-flex min-h-[44px] shrink-0 items-center justify-center gap-2 self-start rounded-xl border border-teal-200 bg-white/95 px-4 py-2 text-sm font-bold text-[#0B3954] shadow-card transition-colors hover:bg-teal-50 sm:self-auto"
          >
            <Stethoscope className="h-4 w-4 shrink-0 text-[#087E8B]" aria-hidden="true" />
            <span>Belediye Veterinerleri</span>
          </button>
        )}
      </div>

      {/* 5 Hayvan Türü Kategori Seçici Çubuğu */}
      <section
        aria-label="Hayvan türü seçimi"
        className="rounded-2xl border border-slate-200 bg-white/95 p-3.5 shadow-card backdrop-blur-sm sm:p-4"
      >
        <div className="flex flex-wrap items-center gap-2">
          {SPECIES_TABS.map((sp) => {
            const Icon = sp.icon;
            const isSelected = selectedSpecies === sp.id;
            return (
              <button
                key={sp.id}
                type="button"
                aria-pressed={isSelected}
                onClick={() => handleSpeciesChange(sp.id)}
                className={`inline-flex min-h-[44px] items-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-extrabold transition-all sm:text-sm ${
                  isSelected
                    ? 'border-[#0B3954] bg-[#0B3954] text-[#FFB703] shadow-sm'
                    : 'border-slate-200 bg-white text-slate-700 hover:border-[#087E8B] hover:bg-teal-50/40'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{sp.label}</span>
                {sp.wildlife && (
                  <span
                    className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold ${
                      isSelected
                        ? 'bg-white/15 text-teal-100'
                        : 'bg-teal-50 text-[#087E8B]'
                    }`}
                  >
                    Yaban
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* Görünüm Bölümü Seçici */}
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3">
          <div className="flex flex-wrap items-center gap-2">
            {[
              { id: 'all', label: 'İlk Yardım + Beslenme (Tümü)', icon: BookOpen },
              { id: 'first_aid', label: 'İlk Yardım Adımları', icon: HeartPulse },
              { id: 'food_safety', label: 'Güvenli & Yasaklı Gıdalar', icon: Utensils },
            ].map((sec) => {
              const SecIcon = sec.icon;
              const isActive = activeSection === sec.id;
              return (
                <button
                  key={sec.id}
                  type="button"
                  onClick={() => setActiveSection(sec.id)}
                  className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold transition-colors ${
                    isActive
                      ? 'bg-[#087E8B] text-white'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200/70'
                  }`}
                >
                  <SecIcon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>{sec.label}</span>
                </button>
              );
            })}
          </div>

          {hasFilters && (
            <button
              type="button"
              onClick={handleResetFilters}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-100"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Tüm Türleri Göster</span>
            </button>
          )}
        </div>
      </section>

      {/* BÖLÜM 1: Türlere Göre İlk Yardım ve Doğru Müdahale Kartları */}
      {(activeSection === 'all' || activeSection === 'first_aid') && (
        <section aria-label="Türlere göre ilk yardım yönergeleri" className="space-y-5">
          <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
            {visibleCategories.map((cat) => {
              const CatIcon = getCategoryIcon(cat.id);
              const isWildlife = Boolean(cat.is_wildlife);

              return (
                <article
                  key={cat.id}
                  className={`flex flex-col justify-between overflow-hidden rounded-2xl border bg-white shadow-card ${
                    isWildlife ? 'border-teal-200' : 'border-slate-200'
                  }`}
                >
                  <div
                    aria-hidden="true"
                    className={`h-1.5 w-full ${
                      isWildlife
                        ? 'bg-gradient-to-r from-[#0B3954] via-[#087E8B] to-[#FFB703]'
                        : 'bg-gradient-to-r from-[#15803D] to-emerald-400'
                    }`}
                  />

                  <div className="flex flex-1 flex-col justify-between p-5 sm:p-6">
                    <div>
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2.5">
                          <span
                            className={`flex h-10 w-10 items-center justify-center rounded-xl ${
                              isWildlife
                                ? 'bg-[#0B3954] text-[#FFB703]'
                                : 'bg-[#F0FDF4] text-[#15803D] ring-1 ring-green-200'
                            }`}
                          >
                            <CatIcon className="h-5 w-5" aria-hidden="true" />
                          </span>
                          <div>
                            <h2 className="text-lg font-extrabold text-slate-900">
                              {cat.label} İlk Yardım Rehberi
                            </h2>
                          </div>
                        </div>

                        <span
                          className={`rounded-full px-2.5 py-1 text-[11px] font-extrabold ${
                            isWildlife
                              ? 'bg-teal-50 text-[#087E8B] ring-1 ring-teal-200'
                              : 'bg-green-50 text-[#15803D] ring-1 ring-green-200'
                          }`}
                        >
                          {isWildlife ? 'Yaban Hayatı · DKMP' : 'Sokak Hayvanı'}
                        </span>
                      </div>

                      <p className="mt-3 text-sm leading-relaxed text-slate-600">
                        {cat.summary}
                      </p>

                      {/* Kritik Uyarı Kutusu */}
                      {cat.emergency_warning && (
                        <div className="mt-3.5 flex items-start gap-2 rounded-xl border border-red-200 bg-[#FEF2F2] px-3.5 py-2.5 text-xs font-bold leading-relaxed text-[#DC2626]">
                          <ShieldAlert
                            className="mt-0.5 h-4 w-4 shrink-0"
                            aria-hidden="true"
                          />
                          <span>{cat.emergency_warning}</span>
                        </div>
                      )}

                      {/* Adım Adım Yönergeler */}
                      <ul className="mt-4 space-y-2.5">
                        {(cat.first_aid_steps || []).map((stepText, idx) => (
                          <li
                            key={idx}
                            className="flex items-start gap-2.5 text-sm leading-relaxed text-slate-700"
                          >
                            <CheckCircle2
                              className="mt-0.5 h-4 w-4 shrink-0 text-[#087E8B]"
                              aria-hidden="true"
                            />
                            <span>{stepText}</span>
                          </li>
                        ))}
                      </ul>
                    </div>

                    {isWildlife && (
                      <div className="mt-5 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-teal-200 bg-teal-50/60 px-3.5 py-2.5 text-xs">
                        <span className="font-bold text-[#0B3954]">
                          Yaban hayatı vakalarında doğrudan arayın:
                        </span>
                        <div className="flex flex-wrap items-center gap-2">
                          <a
                            href="tel:03122075000"
                            className="inline-flex min-h-[36px] items-center gap-1 rounded-lg bg-[#0B3954] px-2.5 py-1 font-extrabold text-[#FFB703] hover:bg-[#082C41]"
                          >
                            <PhoneCall className="h-3 w-3" aria-hidden="true" />
                            <span>DKMP</span>
                          </a>
                          {cat.id === 'kus_karga' && (
                            <a
                              href="tel:02124737070"
                              className="inline-flex min-h-[36px] items-center gap-1 rounded-lg bg-[#087E8B] px-2.5 py-1 font-extrabold text-white hover:bg-[#0a93a2]"
                            >
                              <PhoneCall className="h-3 w-3" aria-hidden="true" />
                              <span>Kuş Acil</span>
                            </a>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                </article>
              );
            })}
          </div>

          {/* Kedi & Köpek Yavruları İçin Besleme Sıklığı Özeti */}
          {showCatDogSchedule && (
            <div className="rounded-2xl border border-slate-200 bg-white/95 p-5 shadow-card">
              <div className="flex items-center gap-2.5">
                <span className="flex h-9 w-9 items-center justify-center rounded-xl border border-green-200 bg-[#F0FDF4] text-[#15803D]">
                  <Droplets className="h-4 w-4" aria-hidden="true" />
                </span>
                <div>
                  <h3 className="text-base font-extrabold text-slate-900">
                    Yavru Kedi &amp; Köpek Besleme Sıklığı (Özet Tablo)
                  </h3>
                  <p className="text-xs text-slate-500">
                    İnek sütü kesinlikle verilmez; yalnızca yavru süt tozuyla karın üstü pozisyonda beslenir.
                  </p>
                </div>
              </div>

              <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                {FEEDING_SCHEDULE.map((row) => (
                  <div
                    key={row.age}
                    className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5"
                  >
                    <span className="inline-block rounded-lg bg-white px-2.5 py-1 text-xs font-extrabold text-[#15803D] ring-1 ring-inset ring-green-200">
                      {row.age}
                    </span>
                    <p className="mt-2 text-sm font-bold text-slate-900">
                      {row.interval}
                    </p>
                    <p className="mt-1 text-xs leading-relaxed text-slate-600">
                      {row.note}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>
      )}

      {/* BÖLÜM 2: Güvenli ve Yasaklı Gıdalar */}
      {(activeSection === 'all' || activeSection === 'food_safety') && (
        <section aria-label="Güvenli ve yasaklı gıdalar" className="space-y-6">
          {/* Arama & Güvenlik Filtresi */}
          <div className="rounded-2xl border border-slate-200 bg-white/95 p-4 shadow-card sm:p-5">
            <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
              <div className="relative flex-1 lg:max-w-md">
                <label htmlFor={searchInputId} className="sr-only">
                  Gıda veya besin ara
                </label>
                <Search
                  className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                  aria-hidden="true"
                />
                <input
                  id={searchInputId}
                  type="search"
                  value={searchQuery}
                  maxLength={80}
                  onChange={(event) => setSearchQuery(event.target.value)}
                  placeholder="Gıda ara (örn. tavuk, süt, çikolata, kemik, ekmek)..."
                  className="min-h-[44px] w-full rounded-xl border border-slate-200 bg-white pl-10 pr-10 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#087E8B] focus:bg-white focus:outline-none"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    aria-label="Gıda aramasını temizle"
                    className="absolute right-0 top-1/2 flex min-h-[44px] min-w-[44px] -translate-y-1/2 items-center justify-center rounded-xl text-slate-400 hover:text-slate-700"
                  >
                    <X className="h-4 w-4" aria-hidden="true" />
                  </button>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {SAFETY_FILTERS.map((option) => {
                  const isSelected = safetyFilter === option.value;
                  let activeClass = 'border-[#0B3954] bg-[#0B3954] text-white';
                  if (isSelected && option.value === 'safe') {
                    activeClass = 'border-[#15803D] bg-[#15803D] text-white';
                  } else if (isSelected && option.value === 'forbidden') {
                    activeClass = 'border-[#DC2626] bg-[#DC2626] text-white';
                  }
                  return (
                    <button
                      key={option.value}
                      type="button"
                      aria-pressed={isSelected}
                      onClick={() => setSafetyFilter(option.value)}
                      className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-bold transition-all sm:text-sm ${
                        isSelected
                          ? activeClass
                          : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      {option.value === 'safe' && (
                        <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                      )}
                      {option.value === 'forbidden' && (
                        <Ban className="h-4 w-4 shrink-0" aria-hidden="true" />
                      )}
                      <span>{option.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {filteredFoods.length === 0 ? (
            <EmptyState
              icon={Search}
              title="Eşleşen gıda kaydı bulunamadı"
              description="Farklı bir anahtar kelime deneyin veya tür / güvenlik filtrelerini sıfırlayın."
              actionLabel="Filtreleri Temizle"
              onAction={handleResetFilters}
            />
          ) : (
            <div className="space-y-8">
              {forbiddenFoods.length > 0 && (
                <section aria-label="Kesinlikle yasaklı ve zehirli gıdalar">
                  <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-red-200 bg-[#FEF2F2] px-4 py-3.5">
                    <div className="flex items-center gap-2.5">
                      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#DC2626] text-white">
                        <Ban className="h-5 w-5" aria-hidden="true" />
                      </span>
                      <div>
                        <h2 className="text-base font-extrabold text-[#DC2626] sm:text-lg">
                          Kesinlikle Yasaklı / Zehirli Gıdalar
                        </h2>
                        <p className="text-xs font-medium text-red-900/80">
                          Süt, ekmek, tuzlu/baharatlı yemek ve pişmiş kemikler ciddi hayati tehlike oluşturur.
                        </p>
                      </div>
                    </div>
                    <span className="rounded-full border border-red-200 bg-white px-3 py-1 text-xs font-extrabold text-[#DC2626]">
                      {forbiddenFoods.length} yasaklı gıda
                    </span>
                  </div>

                  <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
                    {forbiddenFoods.map((item) => (
                      <FoodCard key={item.id} item={item} />
                    ))}
                  </div>
                </section>
              )}

              {safeFoods.length > 0 && (
                <section aria-label="Verilebilecek güvenli gıdalar">
                  <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-green-200 bg-[#F0FDF4] px-4 py-3.5">
                    <div className="flex items-center gap-2.5">
                      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#15803D] text-white">
                        <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
                      </span>
                      <div>
                        <h2 className="text-base font-extrabold text-[#15803D] sm:text-lg">
                          Verilebilecek Güvenli Gıdalar
                        </h2>
                        <p className="text-xs font-medium text-green-900/80">
                          Hayvan türüne uygun, tuzsuz, baharatsız ve temiz içerikler güvenle sunulabilir.
                        </p>
                      </div>
                    </div>
                    <span className="rounded-full border border-green-200 bg-white px-3 py-1 text-xs font-extrabold text-[#15803D]">
                      {safeFoods.length} güvenli gıda
                    </span>
                  </div>

                  <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
                    {safeFoods.map((item) => (
                      <FoodCard key={item.id} item={item} />
                    ))}
                  </div>
                </section>
              )}
            </div>
          )}
        </section>
      )}
    </div>
  );
}
