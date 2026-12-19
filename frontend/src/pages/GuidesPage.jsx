import { useId, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Baby,
  Ban,
  BookOpen,
  CheckCircle2,
  Droplets,
  Eye,
  HeartPulse,
  Info,
  Milk,
  PawPrint,
  RotateCcw,
  Search,
  ShieldAlert,
  Sparkles,
  Stethoscope,
  Thermometer,
  Utensils,
  X,
} from 'lucide-react';
import EmptyState from '../components/EmptyState';
import { useDebounce } from '../hooks/useDebounce';

const SUB_TABS = [
  {
    id: 'baby_care',
    label: 'Yavru Hayvan Bulunduğunda Ne Yapmalı?',
    shortLabel: 'Yavru Bakım Rehberi',
    icon: Baby,
  },
  {
    id: 'food_safety',
    label: 'Güvenli ve Yasaklı Yiyecekler',
    shortLabel: 'Güvenli / Yasaklı Yiyecekler',
    icon: Utensils,
  },
];

const BABY_CARE_STEPS = [
  {
    step: 1,
    title: 'Önce Anneyi Gözlemle (Hemen Ayırma)',
    badge: 'İlk Adım · Sabırlı Ol',
    icon: Eye,
    accent: {
      card: 'border-sky-200/90',
      badge: 'border-sky-200 bg-[#F0F9FF] text-[#0284C7]',
      stepBg: 'bg-[#0284C7] text-white',
      tipBg: 'border-sky-200/80 bg-[#F0F9FF]/70 text-sky-950',
    },
    summary:
      'Anne kedi veya köpek yiyecek aramak ya da yeni yuva bakmak için yavruların yanından kısa süreliğine ayrılmış olabilir. Annenin bakımı her zaman en yüksek hayatta kalma şansını sağlar.',
    checklist: [
      'Yavrular temiz, sakin, sıcak ve güvenli bir kuytudaysa dokunmadan 2–4 saat uzaktan gözlemleyin.',
      'Anne sizi gördüğünde yuvaya yaklaşmaktan çekinebilir; bu nedenle güvenli mesafe bırakın.',
      'Yalnızca araç trafiği, şiddetli soğuk/yağmur, yaralanma veya annenin dönmediği kesinleştiğinde yavruları koruma altına alın.',
    ],
    criticalNote:
      'Gereksiz yere anneden ayırmak yavrular için hayati risk oluşturur. Önce gözlemleyin, sonra müdahale edin.',
  },
  {
    step: 2,
    title: 'Vücut Isısını Koru (Sıcak Su Torbası / Havlu)',
    badge: 'Hayati Öncelik · Hipotermi',
    icon: Thermometer,
    accent: {
      card: 'border-amber-200/90',
      badge: 'border-amber-200 bg-[#FFFBEB] text-[#B45309]',
      stepBg: 'bg-[#D97706] text-white',
      tipBg: 'border-amber-200/80 bg-[#FFFBEB]/80 text-amber-950',
    },
    summary:
      'İlk 3 haftadaki yavrular kendi vücut ısılarını düzenleyemez ve hızla hipotermiye girebilir. Güvenli ve kademeli ısıtma, beslemeden bile önce gelir.',
    checklist: [
      'Karton kutu veya taşıma çantasının tabanına kuru polar/havlu serin; hava akımından koruyun.',
      'Sıcak su torbası veya ılık su dolu pet şişeyi mutlaka kalın bir havluya sararak kutunun bir köşesine koyun.',
      'Yavrunun bunalırsa uzaklaşabileceği serin bir boş alan bırakın; ısı kaynağı asla doğrudan cilde değmemelidir.',
    ],
    criticalNote:
      'Vücudu soğuk (hipotermik) bir yavruya kesinlikle süt veya mama vermeyin! Önce yavaşça ısıtın, çünkü soğuk mide sütü sindiremez.',
  },
  {
    step: 3,
    title: 'Doğru Besleme (İnek Sütü VERİLMEZ)',
    badge: 'Kritik Kural · Biberon Açısı',
    icon: Milk,
    accent: {
      card: 'border-red-200/90',
      badge: 'border-red-200 bg-[#FEF2F2] text-[#DC2626]',
      stepBg: 'bg-[#DC2626] text-white',
      tipBg: 'border-red-200/80 bg-[#FEF2F2]/85 text-red-950',
    },
    summary:
      'İnek sütü yüksek laktoz içeriği nedeniyle yavrularda şiddetli ishal ve ölümcül sıvı kaybına yol açar. Yalnızca türlerine uygun yavru süt tozu kullanılmalıdır.',
    checklist: [
      'Veteriner veya petshoptan yavru kedi/köpek süt tozu temin edin; ılık (~38°C, bileğinizde yakmayan sıcaklık) hazırlayın.',
      'Yavruyu kesinlikle sırt üstü yatırmayın! Doğal emme duruşu olan karın üstü (yüzüstü) pozisyonda tutun.',
      'Yavru biberonu veya iğnesiz enjektörü ağız kenarından damla damla, yavrunun emme hızına göre verin; zorla sıkmayın.',
    ],
    criticalNote:
      'Sırt üstü beslemek sütün akciğerlere kaçmasına (aspirasyon pnömonisi) neden olabilir. İnek sütü asla verilmez!',
  },
  {
    step: 4,
    title: 'Tuvalet Uyarımı ve Veteriner Kontrolü',
    badge: 'Bakım & Sağlık Takibi',
    icon: HeartPulse,
    accent: {
      card: 'border-green-200/90',
      badge: 'border-green-200 bg-[#F0FDF4] text-[#15803D]',
      stepBg: 'bg-[#15803D] text-white',
      tipBg: 'border-green-200/80 bg-[#F0FDF4]/80 text-green-950',
    },
    summary:
      '3–4 haftalıktan küçük yavrular kendi başlarına idrar ve dışkı yapamaz. Anne yalayarak uyarır; bu görevi her beslemeden sonra sizin üstlenmeniz gerekir.',
    checklist: [
      'Her besleme sonrasında ılık suyla hafif nemlendirilmiş pamuk veya gazlı bezle genital bölgeye nazik dairesel masaj yapın.',
      'Bölgeyi işlem sonrası nazikçe kurulayın; ıslak kalması üşümeye ve tahrişe yol açar.',
      'En kısa sürede genel muayene, yaş tahmini, göz/solunum kontrolü ve iç-dış parazit planı için veterinere danışın.',
    ],
    criticalNote:
      'Halsizlik, sürekli ağlama, göz akıntısı, ishal veya 24 saatten uzun dışkılamama durumunda vakit kaybetmeden veterinere başvurun.',
  },
];

const FEEDING_SCHEDULE = [
  { age: '0 – 1 Hafta', interval: 'Her 2 – 3 saatte bir (gece dahil)', note: 'Gözler kapalı, sık ve az miktar süt tozu' },
  { age: '1 – 2 Hafta', interval: 'Her 3 saatte bir', note: 'Gözler açılmaya başlar, tuvalet uyarımı şart' },
  { age: '2 – 4 Hafta', interval: 'Her 4 saatte bir', note: 'Hareketlenir, 4. haftada yaş mamaya geçiş başlar' },
  { age: '4 – 6 Hafta', interval: 'Günde 4 – 5 öğün', note: 'Süt tozu + ezilmiş yavru yaş mama + temiz su' },
];

const FOOD_ITEMS = [
  // --- GÜVENLİ YİYECEKLER ---
  {
    id: 'safe-commercial-food',
    name: 'Kaliteli Kuru ve Yaş Mama',
    safety: 'safe',
    animals: ['kedi', 'kopek'],
    category: 'Temel Beslenme',
    description:
      'Kedi ve köpeklerin vitamin, mineral ve taurin/protein ihtiyacını dengeli şekilde karşılayan en güvenli temel besindir. Mümkünse türüne ve yaşına uygun mama seçin.',
    tip: 'Köpek mamasını uzun süreli kedilere vermeyin; kedilerin ekstra taurine ihtiyacı vardır.',
  },
  {
    id: 'safe-water',
    name: 'Temiz ve Taze İçme Suyu',
    safety: 'safe',
    animals: ['kedi', 'kopek'],
    category: 'Temel İhtiyaç',
    description:
      'Özellikle kuru mama verilen noktalarda böbrek sağlığı için temiz içme suyu hayati önem taşır. Kaplar düzenli yıkanmalı ve su sık sık yenilenmelidir.',
    tip: 'Yazın gölge alanlara bırakın, kışın donmaya karşı günde 1–2 kez kontrol edin.',
  },
  {
    id: 'safe-boiled-chicken',
    name: 'Haşlanmış Tuzsuz ve Kemiksiz Tavuk / Hindi',
    safety: 'safe',
    animals: ['kedi', 'kopek'],
    category: 'Protein',
    description:
      'Derisi, kemiği ve yağı tamamen ayrılmış, tuzsuz ve baharatsız suda haşlanmış tavuk veya hindi eti hem kediler hem köpekler için yüksek kaliteli ve sindirimi kolay proteindir.',
    tip: 'Pişmiş kemikleri mutlaka ayıklayın; soğuyunca küçük lokmalar halinde sunun.',
  },
  {
    id: 'safe-pumpkin',
    name: 'Haşlanmış Sade Balkabağı',
    safety: 'safe',
    animals: ['kedi', 'kopek'],
    category: 'Sindirim Dostu',
    description:
      'Şekersiz, tuzsuz ve baharatsız haşlanıp püre yapılan balkabağı zengin lif içeriğiyle hem kabızlık hem de hafif sindirim hassasiyetlerinde destekleyicidir.',
    tip: '1–2 tatlı kaşığı ölçüsünde mamaya karıştırılarak verilebilir.',
  },
  {
    id: 'safe-boiled-egg',
    name: 'Tam Pişmiş Haşlanmış Yumurta',
    safety: 'safe',
    animals: ['kedi', 'kopek'],
    category: 'Protein',
    description:
      'Tuz ve yağ eklenmeden tam katı haşlanmış yumurta güçlü bir protein ve aminoasit kaynağıdır; ölçülü olarak haftada 1–2 kez verilebilir.',
    tip: 'Çiğ yumurta akı vermeyin; mutlaka tam pişmiş olsun.',
  },
  {
    id: 'safe-fish',
    name: 'Haşlanmış Kılçıksız Balık (Somon / Hamsi)',
    safety: 'safe',
    animals: ['kedi', 'kopek'],
    category: 'Omega-3',
    description:
      'Tuzsuz suda haşlanmış ve tüm kılçıkları özenle ayıklanmış balık, Omega-3 yağ asitleri sayesinde tüy ve deri sağlığını destekler.',
    tip: 'Haftada 1–2 kez ödül olarak verin; tek besin kaynağı yapmayın.',
  },
  {
    id: 'safe-carrot-zucchini',
    name: 'Haşlanmış Tuzsuz Havuç ve Kabak',
    safety: 'safe',
    animals: ['kedi', 'kopek'],
    category: 'Sebze',
    description:
      'Düşük kalorili, lif ve vitamin açısından zengin bu sebzeler özellikle köpekler için harika bir destekleyici öğündür; kediler de az miktarda püre halinde tüketebilir.',
    tip: 'Boğulma riskine karşı küçük parçalar halinde veya ezerek verin.',
  },
  {
    id: 'safe-rice-oats',
    name: 'Haşlanmış Tuzsuz Pirinç veya Yulaf Lapası',
    safety: 'safe',
    animals: ['kopek', 'kedi'],
    category: 'Mide Dostu',
    description:
      'Mide hassasiyeti veya hafif ishal dönemlerinde haşlanmış tavuk göğsüyle karıştırılan tuzsuz pirinç lapası, özellikle köpeklerde sindirimi rahatlatır.',
    tip: 'Kediler zorunlu etçildir; pirinci yalnızca çok az miktarda ve etle birlikte sunun.',
  },
  {
    id: 'safe-apple',
    name: 'Çekirdeksiz Elma Dilimleri',
    safety: 'safe',
    animals: ['kopek'],
    category: 'Meyve (Ölçülü)',
    description:
      'Çekirdekleri ve sapı tamamen çıkarılmış küçük elma dilimleri köpekler için ferahlatıcı, C vitamini ve lif içeren sağlıklı bir atıştırmalıktır.',
    tip: 'Elma çekirdekleri eser miktarda siyanür bileşiği içerir; mutlaka temizleyin.',
  },

  // --- YASAKLI / ZEHİRLİ YİYECEKLER ---
  {
    id: 'danger-chocolate',
    name: 'Çikolata, Kakao ve Kafeinli İçecekler',
    safety: 'forbidden',
    animals: ['kedi', 'kopek'],
    category: 'Yüksek Zehirlenme Riski',
    description:
      'İçerdiği teobromin ve kafein kedi ve köpekler tarafından metabolize edilemez. Kusma, şiddetli kalp ritim bozukluğu, titreme, nöbet ve ölümcül zehirlenmeye yol açar.',
    tip: 'Bitter çikolata ve kakao tozu çok daha yüksek teobromin içerir; az miktarı bile acildir.',
  },
  {
    id: 'danger-onion-garlic',
    name: 'Soğan, Sarımsak, Pırasa ve Frenk Soğanı',
    safety: 'forbidden',
    animals: ['kedi', 'kopek'],
    category: 'Kan Hücresi Hasarı',
    description:
      'Çiğ, pişmiş, kurutulmuş veya toz halinde bile kırmızı kan hücrelerini parçalayarak hemolitik anemiye (kansızlık) ve organ hasarına neden olur.',
    tip: 'Soğanlı ve sarımsaklı ev yemeklerinin suyunu dahi sokak hayvanlarına vermeyin.',
  },
  {
    id: 'danger-grapes',
    name: 'Üzüm ve Kuru Üzüm (Kuş Üzümü Dahil)',
    safety: 'forbidden',
    animals: ['kedi', 'kopek'],
    category: 'Böbrek Yetmezliği',
    description:
      'Çok az miktarda üzüm veya kuru üzüm dahi kedi ve köpeklerde ani ve geri döndürülemez akut böbrek yetmezliğine yol açabilir.',
    tip: 'Üzümlü kek, aşure, pilav ve kurabiye artıkları kesinlikle verilmemelidir.',
  },
  {
    id: 'danger-cooked-bones',
    name: 'Pişmiş Tavuk, Balık ve Küçük Et Kemikleri',
    safety: 'forbidden',
    animals: ['kedi', 'kopek'],
    category: 'İç Kanama & Boğulma',
    description:
      'Pişen kemikler kırılganlaşır ve jilet gibi sivri kıymıklara ayrılır. Boğaza saplanma, diş kırılması, yemek borusu veya bağırsak yırtılması ile iç kanamaya neden olur.',
    tip: 'Tavuk artığı verecekseniz tüm kemikleri ve kıkırdak uçlarını mutlaka ayıklayın.',
  },
  {
    id: 'danger-cow-milk',
    name: 'İnek Sütü, Krema ve Tuzlu Süt Ürünleri',
    safety: 'forbidden',
    animals: ['kedi', 'kopek'],
    category: 'Sindirim & Sıvı Kaybı',
    description:
      'Yetişkin kedi ve köpeklerin çoğu laktozu sindiremez. Şiddetli ishal, gaz sancısı ve özellikle yavru hayvanlarda ölümcül su kaybına (dehidrasyon) sebep olur.',
    tip: 'Yavrular için yalnızca veteriner onaylı yavru süt tozu; yetişkinler için temiz su verin.',
  },
  {
    id: 'danger-spicy-salty',
    name: 'Baharatlı, Tuzlu, Salçalı ve Yağlı Ev Yemekleri',
    safety: 'forbidden',
    animals: ['kedi', 'kopek'],
    category: 'Pankreatit & Tuz Zehirlenmesi',
    description:
      'Yüksek tuz böbrek yükünü artırır ve tuz zehirlenmesine yol açabilir; ağır yağlar pankreatiti tetikler; baharat ve salça mide ülseri ile şiddetli gastrite neden olur.',
    tip: 'Salam, sucuk, sosis ve cips gibi işlenmiş gıdalar da aşırı tuz ve koruyucu içerir.',
  },
  {
    id: 'danger-xylitol',
    name: 'Ksilitol (Şekersiz Sakız, Tatlandırıcılar)',
    safety: 'forbidden',
    animals: ['kopek', 'kedi'],
    category: 'Acil Toksik Etki',
    description:
      'Özellikle köpeklerde dakikalar içinde aşırı insülin salınımına, tehlikeli kan şekeri düşüşüne (hipoglisemi), nöbetlere ve karaciğer yetmezliğine yol açar.',
    tip: 'Şekersiz fıstık ezmesi, diyet tatlı ve pastane artıklarını paylaşmayın.',
  },
  {
    id: 'danger-raw-dough',
    name: 'Çiğ Mayalı Hamur ve Küflü Ekmek',
    safety: 'forbidden',
    animals: ['kedi', 'kopek'],
    category: 'Mide Şişmesi & Toksin',
    description:
      'Çiğ mayalı hamur sıcak midede kabarmaya devam ederek şiddetli gaz sıkışmasına ve etanol (alkol) üretimine yol açar. Küflü ekmek ise nöbet tetikleyen mikotoksinler taşır.',
    tip: 'Bayat/küflenmiş ekmek ve hamur artıklarını besleme noktalarına bırakmayın.',
  },
  {
    id: 'danger-raw-meat',
    name: 'Çiğ Et, Çiğ Sakatat ve Çiğ Balık',
    safety: 'forbidden',
    animals: ['kedi', 'kopek'],
    category: 'Parazit & Enfeksiyon',
    description:
      'Salmonella, E. coli ve tehlikeli iç parazitlerin bulaşma riski taşır. Ayrıca çiğ balıktaki tiaminaz enzimi kedilerde B1 vitamini eksikliğine ve nörolojik sorunlara neden olur.',
    tip: 'Et ve balığı mutlaka iyice haşlayıp kemiksiz/kılçıksız ve soğutulmuş olarak sunun.',
  },
];

const ANIMAL_FILTERS = [
  { value: 'all', label: 'Tümü (Kedi & Köpek)' },
  { value: 'kedi', label: 'Kedi' },
  { value: 'kopek', label: 'Köpek' },
];

const SAFETY_FILTERS = [
  { value: 'all', label: 'Tüm Yiyecekler' },
  { value: 'safe', label: 'Güvenli' },
  { value: 'forbidden', label: 'Yasaklı / Zehirli' },
];

function normalizeTr(value) {
  return typeof value === 'string'
    ? value.trim().toLocaleLowerCase('tr-TR')
    : '';
}

function FoodCard({ item }) {
  const isSafe = item.safety === 'safe';
  const hasCat = item.animals.includes('kedi');
  const hasDog = item.animals.includes('kopek');

  return (
    <article
      className={`flex flex-col justify-between rounded-2xl border p-5 shadow-card transition-shadow hover:shadow-card-hover ${
        isSafe
          ? 'border-green-200 bg-white'
          : 'border-red-200 bg-[#FEF2F2]/45'
      }`}
    >
      <div>
        {/* Renk körü dostu durum rozeti (İkon + Metin) + Kategori */}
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

        {/* Yiyecek Adı */}
        <h3 className="mt-3.5 text-base font-extrabold leading-snug text-slate-900">
          {item.name}
        </h3>

        {/* Açıklama */}
        <p className="mt-2 text-sm leading-relaxed text-slate-700">
          {item.description}
        </p>

        {/* Önemli Not / İpucu */}
        {item.tip && (
          <div
            className={`mt-3.5 flex items-start gap-2 rounded-xl border px-3 py-2.5 text-xs leading-relaxed ${
              isSafe
                ? 'border-green-200/70 bg-[#F0FDF4]/60 text-green-950'
                : 'border-red-200/80 bg-white/90 text-red-950'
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
        {hasCat && (
          <span className="inline-flex items-center gap-1 rounded-lg border border-sky-200 bg-[#F0F9FF] px-2.5 py-0.5 text-[11px] font-semibold text-[#0284C7]">
            <PawPrint className="h-3 w-3 shrink-0" aria-hidden="true" />
            <span>Kedi</span>
          </span>
        )}
        {hasDog && (
          <span className="inline-flex items-center gap-1 rounded-lg border border-amber-200 bg-[#FFFBEB] px-2.5 py-0.5 text-[11px] font-semibold text-[#B45309]">
            <PawPrint className="h-3 w-3 shrink-0" aria-hidden="true" />
            <span>Köpek</span>
          </span>
        )}
      </div>
    </article>
  );
}

export default function GuidesPage({ onNavigateToVets }) {
  const [activeSubTab, setActiveSubTab] = useState('baby_care');
  const [animalFilter, setAnimalFilter] = useState('all');
  const [safetyFilter, setSafetyFilter] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');

  const searchInputId = useId();
  const tabRefs = useRef([]);
  const debouncedSearch = useDebounce(searchQuery, 300);

  const handleSubTabKeyDown = (event, index) => {
    let nextIndex = null;
    if (event.key === 'ArrowRight') {
      nextIndex = (index + 1) % SUB_TABS.length;
    } else if (event.key === 'ArrowLeft') {
      nextIndex = (index - 1 + SUB_TABS.length) % SUB_TABS.length;
    } else if (event.key === 'Home') {
      nextIndex = 0;
    } else if (event.key === 'End') {
      nextIndex = SUB_TABS.length - 1;
    }
    if (nextIndex !== null) {
      event.preventDefault();
      setActiveSubTab(SUB_TABS[nextIndex].id);
      tabRefs.current[nextIndex]?.focus();
    }
  };

  const filteredFoods = useMemo(() => {
    const needle = normalizeTr(debouncedSearch);
    return FOOD_ITEMS.filter((item) => {
      if (animalFilter !== 'all' && !item.animals.includes(animalFilter)) {
        return false;
      }
      if (safetyFilter !== 'all' && item.safety !== safetyFilter) {
        return false;
      }
      if (!needle) return true;
      const haystack = normalizeTr(
        `${item.name} ${item.category} ${item.description} ${item.tip}`,
      );
      return haystack.includes(needle);
    });
  }, [animalFilter, safetyFilter, debouncedSearch]);

  const safeFoods = useMemo(
    () => filteredFoods.filter((item) => item.safety === 'safe'),
    [filteredFoods],
  );

  const forbiddenFoods = useMemo(
    () => filteredFoods.filter((item) => item.safety === 'forbidden'),
    [filteredFoods],
  );

  const hasFoodFilters =
    animalFilter !== 'all' ||
    safetyFilter !== 'all' ||
    searchQuery.trim().length > 0;

  const handleResetFoodFilters = () => {
    setAnimalFilter('all');
    setSafetyFilter('all');
    setSearchQuery('');
  };

  return (
    <div className="space-y-6">
      {/* Üst Başlık */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <div className="inline-flex items-center gap-1.5 rounded-full border border-green-200 bg-[#F0FDF4] px-3 py-1 text-xs font-bold text-[#15803D]">
            <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Bilinçli Bakım ve Güvenli Besleme</span>
          </div>
          <h1 className="mt-2.5 text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">
            Bakım &amp; Beslenme Rehberi
          </h1>
          <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-slate-600">
            Sokakta yardıma muhtaç bir yavru bulduğunuzda izleyeceğiniz doğru
            ilk yardım adımları ile kedi ve köpekler için güvenli/yasaklı
            yiyeceklerin hızlı başvuru listesi.
          </p>
        </div>

        {onNavigateToVets && (
          <button
            type="button"
            onClick={onNavigateToVets}
            className="inline-flex min-h-[44px] shrink-0 items-center justify-center gap-2 self-start rounded-xl border border-sky-200 bg-[#F0F9FF] px-4 py-2 text-sm font-semibold text-[#0284C7] transition-colors hover:bg-sky-100 sm:self-auto"
          >
            <Stethoscope className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Belediye Veterinerleri</span>
          </button>
        )}
      </div>

      {/* 2 Alt Sekme Seçici */}
      <div
        role="tablist"
        aria-label="Rehber alt sekmeleri"
        className="grid grid-cols-1 gap-2.5 rounded-2xl border border-slate-200 bg-white p-2 shadow-card sm:grid-cols-2"
      >
        {SUB_TABS.map((tab, index) => {
          const Icon = tab.icon;
          const isActive = activeSubTab === tab.id;
          return (
            <button
              key={tab.id}
              ref={(el) => {
                tabRefs.current[index] = el;
              }}
              id={`guide-tab-${tab.id}`}
              type="button"
              role="tab"
              tabIndex={isActive ? 0 : -1}
              aria-selected={isActive}
              aria-controls={`guide-panel-${tab.id}`}
              onClick={() => setActiveSubTab(tab.id)}
              onKeyDown={(event) => handleSubTabKeyDown(event, index)}
              className={`flex min-h-[52px] items-center justify-center gap-2.5 rounded-xl px-4 py-3 text-sm font-bold transition-all ${
                isActive
                  ? 'bg-[#15803D] text-white shadow-sm'
                  : 'bg-slate-50 text-slate-700 hover:bg-slate-100 hover:text-slate-900'
              }`}
            >
              <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span className="text-center leading-snug">{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* ALT SEKME 1: Yavru Hayvan Bulunduğunda Ne Yapmalı? */}
      {activeSubTab === 'baby_care' && (
        <section
          id="guide-panel-baby_care"
          role="tabpanel"
          aria-labelledby="guide-tab-baby_care"
          className="space-y-6"
        >
          {/* Acil Altın Kural Şeridi */}
          <div className="flex flex-col gap-3 rounded-2xl border border-red-200 bg-[#FEF2F2] p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
            <div className="flex items-start gap-3">
              <span
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-red-200 bg-white text-[#DC2626]"
                aria-hidden="true"
              >
                <ShieldAlert className="h-5 w-5" />
              </span>
              <div>
                <h2 className="text-sm font-extrabold text-[#DC2626] sm:text-base">
                  Hayati Hatırlatma: Önce Isıt, İnek Sütü Verme, Karın Üstü Besle!
                </h2>
                <p className="mt-1 text-xs leading-relaxed text-red-950/90 sm:text-sm">
                  Soğuk (üşümüş) bir yavruyu beslemek veya inek sütü içirmek
                  hayati tehlike oluşturur. Aşağıdaki 4 adımı sırasıyla uygulayın.
                </p>
              </div>
            </div>
          </div>

          {/* 4 Adımlı Görsel Kartlar */}
          <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
            {BABY_CARE_STEPS.map((item) => {
              const Icon = item.icon;
              return (
                <article
                  key={item.step}
                  className={`flex flex-col justify-between rounded-2xl border bg-white p-5 shadow-card sm:p-6 ${item.accent.card}`}
                >
                  <div>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span
                        className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1 text-xs font-extrabold ${item.accent.stepBg}`}
                      >
                        <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        <span>Adım {item.step}</span>
                      </span>
                      <span
                        className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${item.accent.badge}`}
                      >
                        {item.badge}
                      </span>
                    </div>

                    <h3 className="mt-4 text-lg font-extrabold leading-snug text-slate-900">
                      {item.title}
                    </h3>

                    <p className="mt-2 text-sm leading-relaxed text-slate-600">
                      {item.summary}
                    </p>

                    <ul className="mt-4 space-y-2.5">
                      {item.checklist.map((point, index) => (
                        <li
                          key={index}
                          className="flex items-start gap-2.5 text-sm leading-relaxed text-slate-700"
                        >
                          <CheckCircle2
                            className="mt-0.5 h-4 w-4 shrink-0 text-[#15803D]"
                            aria-hidden="true"
                          />
                          <span>{point}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div
                    className={`mt-5 flex items-start gap-2 rounded-xl border px-3.5 py-3 text-xs font-medium leading-relaxed ${item.accent.tipBg}`}
                  >
                    <AlertTriangle
                      className="mt-0.5 h-4 w-4 shrink-0"
                      aria-hidden="true"
                    />
                    <span>{item.criticalNote}</span>
                  </div>
                </article>
              );
            })}
          </div>

          {/* Yaşa Göre Hızlı Besleme Sıklığı Özeti */}
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-card sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <span className="flex h-9 w-9 items-center justify-center rounded-xl border border-green-200 bg-[#F0FDF4] text-[#15803D]">
                  <Droplets className="h-4 w-4" aria-hidden="true" />
                </span>
                <div>
                  <h2 className="text-base font-extrabold text-slate-900">
                    Yaşa Göre Yavru Besleme Sıklığı (Özet)
                  </h2>
                  <p className="text-xs text-slate-500">
                    Kesin miktar ve sağlık değerlendirmesi için veteriner hekim görüşü esastır.
                  </p>
                </div>
              </div>
              {onNavigateToVets && (
                <button
                  type="button"
                  onClick={onNavigateToVets}
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#0284C7] px-4 py-2 text-xs font-bold text-white shadow-sm transition-colors hover:bg-sky-700 sm:text-sm"
                >
                  <Stethoscope className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>Yakındaki Belediye Veterinerini Bul</span>
                </button>
              )}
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
                  <p className="mt-2.5 text-sm font-bold text-slate-900">
                    {row.interval}
                  </p>
                  <p className="mt-1 text-xs leading-relaxed text-slate-600">
                    {row.note}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* ALT SEKME 2: Güvenli ve Yasaklı Yiyecekler */}
      {activeSubTab === 'food_safety' && (
        <section
          id="guide-panel-food_safety"
          role="tabpanel"
          aria-labelledby="guide-tab-food_safety"
          className="space-y-6"
        >
          {/* Filtre & Arama Çubuğu */}
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-card sm:p-5">
            <div className="grid grid-cols-1 gap-3 lg:grid-cols-12">
              {/* Arama Kutusu (300ms debounce) */}
              <div className="relative lg:col-span-5">
                <label htmlFor={searchInputId} className="sr-only">
                  Yiyecek veya etken madde ara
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
                  placeholder="Yiyecek ara (örn. çikolata, tavuk, süt, kemik)..."
                  className="min-h-[44px] w-full rounded-xl border border-slate-200 bg-slate-50/70 pl-10 pr-10 text-sm text-slate-900 placeholder:text-slate-400 transition-colors focus:border-[#15803D] focus:bg-white focus:outline-none"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    aria-label="Yiyecek aramasını temizle"
                    className="absolute right-0 top-1/2 flex min-h-[44px] min-w-[44px] -translate-y-1/2 items-center justify-center rounded-xl text-slate-400 transition-colors hover:bg-slate-200/70 hover:text-slate-700"
                  >
                    <X className="h-4 w-4" aria-hidden="true" />
                  </button>
                )}
              </div>

              {/* Kedi / Köpek Filtresi */}
              <div
                className="flex flex-wrap items-center gap-2 lg:col-span-7 lg:justify-end"
                role="group"
                aria-label="Hayvan türü filtresi"
              >
                {ANIMAL_FILTERS.map((option) => {
                  const isSelected = animalFilter === option.value;
                  return (
                    <button
                      key={option.value}
                      type="button"
                      aria-pressed={isSelected}
                      onClick={() => setAnimalFilter(option.value)}
                      className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border px-3.5 py-2 text-sm font-semibold transition-all ${
                        isSelected
                          ? 'border-[#15803D] bg-[#15803D] text-white shadow-sm'
                          : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50'
                      }`}
                    >
                      <PawPrint className="h-4 w-4 shrink-0" aria-hidden="true" />
                      <span>{option.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Güvenlik Durumu Hızlı Filtresi & Sayaç */}
            <div className="mt-4 flex flex-col gap-3 border-t border-slate-100 pt-4 sm:flex-row sm:items-center sm:justify-between">
              <div
                className="flex flex-wrap items-center gap-2"
                role="group"
                aria-label="Güvenlik durumu filtresi"
              >
                {SAFETY_FILTERS.map((option) => {
                  const isSelected = safetyFilter === option.value;
                  let activeClass =
                    'border-slate-900 bg-slate-900 text-white shadow-sm';
                  if (isSelected && option.value === 'safe') {
                    activeClass =
                      'border-[#15803D] bg-[#15803D] text-white shadow-sm';
                  } else if (isSelected && option.value === 'forbidden') {
                    activeClass =
                      'border-[#DC2626] bg-[#DC2626] text-white shadow-sm';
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
                          : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50'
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

              <div className="flex flex-wrap items-center gap-3">
                <span className="text-xs font-semibold text-slate-500">
                  {safeFoods.length} güvenli · {forbiddenFoods.length} yasaklı
                </span>
                {hasFoodFilters && (
                  <button
                    type="button"
                    onClick={handleResetFoodFilters}
                    className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-bold text-slate-700 transition-colors hover:bg-slate-100"
                  >
                    <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Filtreleri Temizle</span>
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* Sonuçlar */}
          {filteredFoods.length === 0 ? (
            <EmptyState
              icon={Search}
              title="Aramanızla eşleşen yiyecek bulunamadı"
              description="Farklı bir kelime deneyin veya hayvan türü / güvenlik filtrelerini sıfırlayarak tüm listeyi görüntüleyin."
              actionLabel="Filtreleri Temizle"
              onAction={handleResetFoodFilters}
            />
          ) : (
            <div className="space-y-8">
              {/* ⛔ Kesinlikle Yasaklı / Zehirli Yiyecekler (Önce kritik güvenlik bilgisi veya seçime göre) */}
              {forbiddenFoods.length > 0 && (
                <section aria-label="Kesinlikle yasaklı ve zehirli yiyecekler">
                  <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-red-200 bg-[#FEF2F2] px-4 py-3.5">
                    <div className="flex items-center gap-2.5">
                      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#DC2626] text-white">
                        <Ban className="h-5 w-5" aria-hidden="true" />
                      </span>
                      <div>
                        <h2 className="text-base font-extrabold text-[#DC2626] sm:text-lg">
                          Kesinlikle Yasaklı / Zehirli Yiyecekler
                        </h2>
                        <p className="text-xs font-medium text-red-900/80">
                          Aşağıdaki gıdalar ciddi zehirlenme, organ hasarı veya iç kanama riski taşır.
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

              {/* ✅ Verilebilecek Güvenli Yiyecekler */}
              {safeFoods.length > 0 && (
                <section aria-label="Verilebilecek güvenli yiyecekler">
                  <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-green-200 bg-[#F0FDF4] px-4 py-3.5">
                    <div className="flex items-center gap-2.5">
                      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#15803D] text-white">
                        <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
                      </span>
                      <div>
                        <h2 className="text-base font-extrabold text-[#15803D] sm:text-lg">
                          Verilebilecek Güvenli Yiyecekler
                        </h2>
                        <p className="text-xs font-medium text-green-900/80">
                          Tuzsuz, baharatsız, kılçıksız/kemiksiz ve taze olarak güvenle paylaşılabilir.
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

              {/* Alt Bilgilendirme Kutusu */}
              <div className="flex items-start gap-3 rounded-2xl border border-slate-200 bg-white p-4 text-xs leading-relaxed text-slate-600 shadow-card sm:text-sm">
                <Sparkles
                  className="mt-0.5 h-5 w-5 shrink-0 text-[#15803D]"
                  aria-hidden="true"
                />
                <p>
                  <strong className="font-bold text-slate-900">
                    Zehirlenme Şüphesinde Ne Yapmalı?
                  </strong>{' '}
                  Bir kedi veya köpeğin yasaklı bir gıda tükettiğinden
                  şüpheleniyorsanız kendi başınıza kusturmaya çalışmayın; zaman
                  kaybetmeden en yakın veteriner kliniği veya belediye veteriner
                  hattıyla iletişime geçin.
                </p>
              </div>
            </div>
          )}
        </section>
      )}
    </div>
  );
}
