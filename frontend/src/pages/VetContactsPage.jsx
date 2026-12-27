import { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Bird,
  Building2,
  Check,
  Clock,
  Copy,
  Filter,
  Loader2,
  MapPin,
  Phone,
  PhoneCall,
  RefreshCw,
  RotateCcw,
  Search,
  Siren,
  Stethoscope,
  Trash2,
  Trees,
  X,
} from 'lucide-react';
import EmptyState from '../components/EmptyState';
import Modal from '../components/Modal';
import Pagination from '../components/Pagination';
import SkeletonCard from '../components/SkeletonCard';
import { useDebounce } from '../hooks/useDebounce';
import {
  deleteVet,
  extractErrorMessage,
  fetchDistricts,
  fetchVets,
  fetchWildlifeEmergencies,
} from '../services/api';
import { toTelHref } from '../utils/formatters';

const VETS_PER_PAGE = 9;

const FALLBACK_WILDLIFE_LINES = [
  {
    id: 'dkmp',
    organization_name: 'DKMP Yaban Hayatı İhbar Hattı',
    shortLabel: 'DKMP Direkt Hat',
    phone_number: '0312 207 50 00',
    category: 'dkmp',
  },
  {
    id: 'yaban_kurtarma',
    organization_name: 'DKMP 112 Yaban Hayatı Kurtarma',
    shortLabel: '112 Yaban Ekibi',
    phone_number: '112',
    category: 'yaban_kurtarma',
  },
  {
    id: 'kus_acil',
    organization_name: 'Kuş & Karga Acil Danışma',
    shortLabel: 'Kuş Acil',
    phone_number: '0212 473 70 70',
    category: 'kus_acil',
  },
];

function getInitialFilters(defaultCity = '', defaultDistrict = '') {
  return {
    city: defaultCity || '',
    district: defaultDistrict || '',
    q: '',
  };
}

export default function VetContactsPage({
  cities = [],
  loadingCities = false,
  defaultCity = '',
  defaultDistrict = '',
  isAdmin = false,
  onShowToast,
  onStatsChanged,
}) {
  const [filters, setFilters] = useState(() =>
    getInitialFilters(defaultCity, defaultDistrict),
  );
  const [page, setPage] = useState(1);
  const [districts, setDistricts] = useState([]);
  const [loadingDistricts, setLoadingDistricts] = useState(false);

  const [vets, setVets] = useState([]);
  const [pagination, setPagination] = useState({
    page: 1,
    per_page: VETS_PER_PAGE,
    total: 0,
    pages: 0,
    has_next: false,
    has_prev: false,
  });
  const [loadingVets, setLoadingVets] = useState(true);
  const [vetsError, setVetsError] = useState('');
  const [refreshKey, setRefreshKey] = useState(0);
  const [copiedKey, setCopiedKey] = useState('');
  const [deleteTargetVet, setDeleteTargetVet] = useState(null);
  const [deletingVetId, setDeletingVetId] = useState(null);
  const [wildlifeLines, setWildlifeLines] = useState(FALLBACK_WILDLIFE_LINES);
  const copyTimerRef = useRef(null);

  const debouncedSearch = useDebounce(filters.q, 300);

  useEffect(() => {
    const controller = new AbortController();
    fetchWildlifeEmergencies({}, controller.signal)
      .then((data) => {
        if (!controller.signal.aborted && Array.isArray(data?.items) && data.items.length > 0) {
          setWildlifeLines(data.items.slice(0, 3));
        }
      })
      .catch(() => {
        // Yedek numaralar gösterilmeye devam eder
      });
    return () => controller.abort();
  }, []);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current) {
        clearTimeout(copyTimerRef.current);
      }
    };
  }, []);

  // Dışarıdan (örn. Nokta Detay modalından) bölge aktarılırsa filtreyi güncelle
  useEffect(() => {
    if (!defaultCity && !defaultDistrict) return;
    setFilters((prev) => ({
      ...prev,
      city: defaultCity || '',
      district: defaultDistrict || '',
    }));
    setPage(1);
  }, [defaultCity, defaultDistrict]);

  // Seçilen ile göre ilçeleri dinamik çek
  useEffect(() => {
    if (!filters.city) {
      setDistricts([]);
      setLoadingDistricts(false);
      return undefined;
    }

    const controller = new AbortController();
    setLoadingDistricts(true);

    fetchDistricts(filters.city, controller.signal)
      .then((list) => {
        if (!controller.signal.aborted) {
          setDistricts(list);
        }
      })
      .catch(() => {
        if (!controller.signal.aborted) {
          setDistricts([]);
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setLoadingDistricts(false);
        }
      });

    return () => controller.abort();
  }, [filters.city]);

  // Belediye veteriner kayıtlarını API'den çek
  useEffect(() => {
    const controller = new AbortController();
    setLoadingVets(true);
    setVetsError('');

    fetchVets(
      {
        page,
        per_page: VETS_PER_PAGE,
        city: filters.city,
        district: filters.district,
        q: debouncedSearch,
      },
      controller.signal,
    )
      .then((data) => {
        if (controller.signal.aborted) return;
        setVets(data.items || []);
        setPagination(
          data.pagination || {
            page: 1,
            per_page: VETS_PER_PAGE,
            total: 0,
            pages: 0,
            has_next: false,
            has_prev: false,
          },
        );
      })
      .catch((error) => {
        if (controller.signal.aborted || error.code === 'ERR_CANCELED') return;
        const msg = extractErrorMessage(error);
        setVetsError(msg);
        setVets([]);
        onShowToast?.(msg, 'error', 'Veteriner rehberi alınamadı');
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setLoadingVets(false);
        }
      });

    return () => controller.abort();
  }, [page, filters.city, filters.district, debouncedSearch, refreshKey, onShowToast]);

  const handleFilterChange = useCallback((field, value) => {
    setPage(1);
    setFilters((prev) => {
      if (field === 'city') {
        return { ...prev, city: value, district: '' };
      }
      return { ...prev, [field]: value };
    });
  }, []);

  const handleResetFilters = useCallback(() => {
    setFilters(getInitialFilters('', ''));
    setPage(1);
    onShowToast?.('Veteriner rehberi filtreleri temizlendi.', 'info');
  }, [onShowToast]);

  const handleRefresh = useCallback(() => {
    setRefreshKey((prev) => prev + 1);
    onShowToast?.('Belediye veteriner rehberi yenileniyor...', 'info');
  }, [onShowToast]);

  const handleConfirmDeleteVet = useCallback(async () => {
    if (!deleteTargetVet || deletingVetId !== null) return;
    const target = deleteTargetVet;
    setDeletingVetId(target.id);

    try {
      const response = await deleteVet(target.id);
      const shouldStepBack = vets.length === 1 && page > 1;
      setVets((prev) => prev.filter((item) => item.id !== target.id));
      setDeleteTargetVet(null);
      if (shouldStepBack) {
        setPage((prev) => Math.max(1, prev - 1));
      } else {
        setRefreshKey((prev) => prev + 1);
      }
      onStatsChanged?.();
      onShowToast?.(
        response?.message || 'Belediye veteriner kaydı başarıyla silindi.',
        'success',
        'Kayıt Silindi',
      );
    } catch (error) {
      onShowToast?.(extractErrorMessage(error), 'error', 'Kayıt silinemedi');
    } finally {
      setDeletingVetId(null);
    }
  }, [deleteTargetVet, deletingVetId, vets.length, page, onStatsChanged, onShowToast]);

  const handlePageChange = useCallback((nextPage) => {
    setPage(nextPage);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const handleCopyPhone = useCallback(
    async (key, phoneText) => {
      if (!phoneText) return;
      let copied = false;

      try {
        if (navigator.clipboard?.writeText) {
          await navigator.clipboard.writeText(phoneText);
          copied = true;
        }
      } catch {
        copied = false;
      }

      if (!copied) {
        try {
          const textarea = document.createElement('textarea');
          textarea.value = phoneText;
          textarea.setAttribute('readonly', '');
          textarea.style.position = 'fixed';
          textarea.style.opacity = '0';
          document.body.appendChild(textarea);
          textarea.select();
          copied = document.execCommand('copy');
          document.body.removeChild(textarea);
        } catch {
          copied = false;
        }
      }

      if (copied) {
        setCopiedKey(key);
        if (copyTimerRef.current) {
          clearTimeout(copyTimerRef.current);
        }
        copyTimerRef.current = setTimeout(() => {
          setCopiedKey('');
        }, 2000);
        onShowToast?.(`${phoneText} panoya kopyalandı.`, 'success');
      } else {
        onShowToast?.('Numara kopyalanamadı. Lütfen manuel seçip kopyalayın.', 'error');
      }
    },
    [onShowToast],
  );

  const activeFilterCount = [
    filters.city,
    filters.district,
    filters.q.trim(),
  ].filter(Boolean).length;

  const hasActiveFilters = activeFilterCount > 0;

  return (
    <div className="space-y-6">
      {/* Üst Başlık */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <div className="inline-flex items-center gap-1.5 rounded-full border border-sky-200 bg-[#F0F9FF] px-3 py-1 text-xs font-bold text-[#0284C7]">
            <Stethoscope className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Hızlı İletişim ve Acil Destek</span>
          </div>
          <h1 className="mt-2.5 text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">
            Belediye Veteriner Rehberi
          </h1>
          <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-slate-600">
            İl ve ilçe bazlı belediye veteriner işleri müdürlükleri, çalışma saatleri,
            adres bilgileri ve tek dokunuşla aranabilir iletişim hatları.
          </p>
        </div>

        <button
          type="button"
          onClick={handleRefresh}
          disabled={loadingVets}
          className="inline-flex min-h-[44px] shrink-0 items-center justify-center gap-2 self-start rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 shadow-card transition-colors hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-60 sm:self-auto"
        >
          <RefreshCw
            className={`h-4 w-4 ${loadingVets ? 'animate-spin text-[#0284C7]' : 'text-slate-500'}`}
            aria-hidden="true"
          />
          <span>Listeyi Yenile</span>
        </button>
      </div>

      {/* Üstte Sabit Acil İhbar Kartı */}
      <section
        aria-label="Acil ihbar hatları"
        className="rounded-2xl border border-red-200 bg-[#FEF2F2] p-5 shadow-card sm:p-6"
      >
        <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-start gap-3.5">
            <span
              className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#DC2626] text-white shadow-sm"
              aria-hidden="true"
            >
              <Siren className="h-6 w-6" />
            </span>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-lg font-extrabold tracking-tight text-slate-900">
                  Acil İhbar Hattı · 7/24
                </h2>
                <span className="inline-flex items-center gap-1 rounded-full border border-red-300 bg-white px-2.5 py-0.5 text-xs font-bold text-[#DC2626]">
                  <AlertTriangle className="h-3 w-3" aria-hidden="true" />
                  <span>Öncelikli Yardım</span>
                </span>
              </div>
              <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-slate-700">
                Yaralı, hasta veya yardıma muhtaç bir sokak hayvanı gördüğünüzde
                bulunduğunuz belediyenin hayvan ambulansı ve veteriner ekibi için{' '}
                <strong className="font-bold text-slate-900">ALO 153</strong>’ü arayın.
                Trafik kazası veya hayati tehlike oluşturan acil durumlarda{' '}
                <strong className="font-bold text-slate-900">112 Acil Çağrı Merkezi</strong>{' '}
                ile iletişime geçin.
              </p>
            </div>
          </div>

          <div className="flex flex-col gap-2.5 sm:flex-row lg:shrink-0">
            <a
              href="tel:153"
              aria-label="ALO 153 Belediye İhbar Hattını ara"
              className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-[#DC2626] px-5 py-2.5 text-sm font-extrabold text-white shadow-sm transition-colors hover:bg-red-700"
            >
              <PhoneCall className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>ALO 153 · Belediye İhbar</span>
            </a>
            <a
              href="tel:112"
              aria-label="112 Acil Çağrı Merkezini ara"
              className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl border border-red-300 bg-white px-5 py-2.5 text-sm font-extrabold text-[#DC2626] shadow-sm transition-colors hover:bg-red-50"
            >
              <Phone className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>112 · Acil Çağrı</span>
            </a>
          </div>
        </div>
      </section>

      {/* Küçük, Düzenli Ek Bilgi Kartı: Kuş, Karga ve Yaban Canlıları Doğrudan İletişim */}
      <aside
        aria-label="Kuş ve yaban canlıları ek iletişim bilgisi"
        className="rounded-2xl border border-slate-200 bg-white p-4 shadow-card sm:px-5"
      >
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-start gap-3">
            <span
              className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-teal-200 bg-teal-50 text-[#087E8B]"
              aria-hidden="true"
            >
              <Bird className="h-4 w-4" />
            </span>
            <div className="min-w-0">
              <h3 className="text-sm font-bold text-slate-900">
                Ek Bilgi: Yaralı Kuş, Karga ve Yaban Canlıları Doğrudan Hatları
              </h3>
              <p className="mt-0.5 text-xs leading-relaxed text-slate-600">
                Kedi ve köpek dışındaki yaralı kuş, kirpi veya kaplumbağa vakalarında belediye santraline ek olarak doğrudan ilgili birimlere ulaşabilirsiniz:
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 lg:shrink-0">
            {wildlifeLines.map((line) => {
              const label =
                line.category === 'dkmp'
                  ? 'DKMP'
                  : line.category === 'kus_acil'
                    ? 'Kuş Acil'
                    : 'Yaban Kurtarma';
              const LineIcon = line.category === 'kus_acil' ? Bird : Trees;
              const href = toTelHref(line.phone_number) || 'tel:112';
              return (
                <a
                  key={line.id || line.category}
                  href={href}
                  title={`${line.organization_name} (${line.phone_number})`}
                  className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-bold text-[#0B3954] transition-colors hover:border-[#087E8B] hover:bg-teal-50"
                >
                  <LineIcon className="h-3.5 w-3.5 shrink-0 text-[#087E8B]" aria-hidden="true" />
                  <span>{label}:</span>
                  <span className="font-extrabold text-[#087E8B]">{line.phone_number}</span>
                </a>
              );
            })}
          </div>
        </div>
      </aside>

      {/* İl / İlçe / Arama Filtre Çubuğu */}
      <section
        aria-label="Belediye veterineri filtreleri"
        className="rounded-2xl border border-slate-200 bg-white p-4 shadow-card sm:p-5"
      >
        <div className="grid grid-cols-1 gap-3 md:grid-cols-12">
          {/* Arama */}
          <div className="relative md:col-span-5">
            <label htmlFor="vet-search-input" className="sr-only">
              Kurum adı, telefon veya adres ara
            </label>
            <Search
              className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
            <input
              id="vet-search-input"
              type="search"
              value={filters.q}
              maxLength={100}
              onChange={(event) => handleFilterChange('q', event.target.value)}
              placeholder="Kurum adı, telefon, ilçe veya adres ara..."
              className="min-h-[44px] w-full rounded-xl border border-slate-200 bg-white pl-10 pr-11 text-sm text-slate-900 placeholder:text-slate-400 transition-colors focus:border-[#0284C7] focus:bg-white focus:outline-none"
            />
            {filters.q && (
              <button
                type="button"
                onClick={() => handleFilterChange('q', '')}
                aria-label="Aramayı temizle"
                className="absolute right-0 top-1/2 flex min-h-[44px] min-w-[44px] -translate-y-1/2 items-center justify-center rounded-xl text-slate-400 transition-colors hover:bg-slate-200/70 hover:text-slate-700"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            )}
          </div>

          {/* İl */}
          <div className="relative md:col-span-4">
            <label htmlFor="vet-city-select" className="sr-only">
              İl seçin
            </label>
            <MapPin
              className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
            <select
              id="vet-city-select"
              value={filters.city}
              disabled={loadingCities}
              onChange={(event) => handleFilterChange('city', event.target.value)}
              className="min-h-[44px] w-full rounded-xl border border-slate-200 bg-white pl-10 pr-8 text-sm font-medium text-slate-900 transition-colors focus:border-[#0284C7] focus:bg-white focus:outline-none disabled:cursor-wait disabled:opacity-60"
            >
              <option value="">
                {loadingCities ? 'İller yükleniyor...' : 'Tüm İller (81 İl)'}
              </option>
              {cities.map((city) => (
                <option key={city} value={city}>
                  {city}
                </option>
              ))}
            </select>
          </div>

          {/* İlçe */}
          <div className="relative md:col-span-3">
            <label htmlFor="vet-district-select" className="sr-only">
              İlçe seçin
            </label>
            <select
              id="vet-district-select"
              value={filters.district}
              disabled={!filters.city || loadingDistricts}
              onChange={(event) => handleFilterChange('district', event.target.value)}
              className="min-h-[44px] w-full rounded-xl border border-slate-200 bg-white px-3.5 pr-8 text-sm font-medium text-slate-900 transition-colors focus:border-[#0284C7] focus:bg-white focus:outline-none disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-500"
            >
              <option value="">
                {!filters.city
                  ? 'Önce il seçin'
                  : loadingDistricts
                    ? 'İlçeler yükleniyor...'
                    : 'Tüm İlçeler'}
              </option>
              {districts.map((district) => (
                <option key={district} value={district}>
                  {district}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Alt Sonuç Özeti + Temizle */}
        <div className="mt-3.5 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3 text-xs font-medium text-slate-500">
          <span className="inline-flex items-center gap-1.5">
            <Filter className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
            {loadingVets
              ? 'Veteriner kayıtları güncelleniyor...'
              : `${pagination.total} belediye veteriner kaydı listeleniyor`}
          </span>

          <div className="flex flex-wrap items-center gap-3">
            {filters.city && (
              <span className="text-slate-600">
                Bölge:{' '}
                <strong className="font-semibold text-slate-800">
                  {filters.city}
                  {filters.district ? ` / ${filters.district}` : ''}
                </strong>
              </span>
            )}
            {hasActiveFilters && (
              <button
                type="button"
                onClick={handleResetFilters}
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-100"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Temizle ({activeFilterCount})</span>
              </button>
            )}
          </div>
        </div>
      </section>

      {/* Veteriner Kartları */}
      <section aria-label="Belediye veteriner işleri listesi">
        {loadingVets ? (
          <SkeletonCard count={6} ariaLabel="Belediye veterinerleri yükleniyor" />
        ) : vetsError ? (
          <EmptyState
            icon={AlertTriangle}
            title="Veteriner rehberi yüklenemedi"
            description={vetsError}
            actionLabel="Tekrar Dene"
            onAction={handleRefresh}
          />
        ) : vets.length === 0 ? (
          <EmptyState
            icon={Stethoscope}
            title={
              hasActiveFilters
                ? 'Seçilen bölgede kayıtlı veteriner bulunamadı'
                : 'Henüz veteriner kaydı eklenmemiş'
            }
            description={
              hasActiveFilters
                ? 'Bu il veya ilçe için rehberde henüz kayıt yok. Acil durumlarda üstteki ALO 153 veya 112 hatlarını kullanabilir, ya da filtreleri temizleyebilirsiniz.'
                : 'Acil durumlarda üstteki ALO 153 Belediye İhbar Hattı üzerinden destek alabilirsiniz.'
            }
            actionLabel={hasActiveFilters ? 'Filtreleri Temizle' : undefined}
            onAction={hasActiveFilters ? handleResetFilters : undefined}
          />
        ) : (
          <>
            <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
              {vets.map((vet) => {
                const phoneHref = toTelHref(vet.phone);
                const emergencyHref = toTelHref(vet.emergency_line);
                const is247 = Boolean(
                  vet.working_hours &&
                    vet.working_hours.toLocaleLowerCase('tr-TR').includes('7/24'),
                );

                return (
                  <article
                    key={vet.id}
                    className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-card transition-shadow hover:shadow-card-hover"
                  >
                    <div>
                      {/* Bölge ve 7/24 Rozeti */}
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1.5 rounded-full border border-sky-200 bg-[#F0F9FF] px-3 py-1 text-xs font-bold text-[#0369A1]">
                          <MapPin className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                          <span>
                            {vet.city} / {vet.district}
                          </span>
                        </span>

                        {is247 && (
                          <span className="inline-flex items-center gap-1 rounded-full border border-green-200 bg-[#F0FDF4] px-2.5 py-0.5 text-[11px] font-bold text-[#15803D]">
                            <Clock className="h-3 w-3 shrink-0" aria-hidden="true" />
                            <span>7/24</span>
                          </span>
                        )}
                      </div>

                      {/* Kurum Adı */}
                      <h2 className="mt-3 flex items-start gap-2 text-base font-extrabold leading-snug text-slate-900">
                        <Building2
                          className="mt-0.5 h-5 w-5 shrink-0 text-[#0284C7]"
                          aria-hidden="true"
                        />
                        <span>{vet.institution_name}</span>
                      </h2>

                      {/* Çalışma Saatleri & Adres */}
                      <dl className="mt-4 space-y-2.5 text-sm text-slate-600">
                        <div className="flex items-start gap-2.5">
                          <dt className="sr-only">Çalışma saatleri</dt>
                          <Clock
                            className="mt-0.5 h-4 w-4 shrink-0 text-slate-400"
                            aria-hidden="true"
                          />
                          <dd className="leading-snug">
                            {vet.working_hours || 'Çalışma saatleri belirtilmemiş'}
                          </dd>
                        </div>

                        {vet.address && (
                          <div className="flex items-start gap-2.5">
                            <dt className="sr-only">Adres</dt>
                            <MapPin
                              className="mt-0.5 h-4 w-4 shrink-0 text-slate-400"
                              aria-hidden="true"
                            />
                            <dd className="whitespace-pre-line leading-snug">
                              {vet.address}
                            </dd>
                          </div>
                        )}
                      </dl>
                    </div>

                    {/* Tek Tıkla Arama & Kopyalama Butonları */}
                    <div className="mt-5 flex flex-col gap-2 border-t border-slate-100 pt-4">
                      {phoneHref ? (
                        <div className="flex items-stretch gap-2">
                          <a
                            href={phoneHref}
                            aria-label={`${vet.institution_name} telefonunu ara: ${vet.phone}`}
                            className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-xl bg-[#0284C7] px-4 py-2 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-[#0369A1]"
                          >
                            <Phone className="h-4 w-4 shrink-0" aria-hidden="true" />
                            <span>{vet.phone}</span>
                          </a>
                          <button
                            type="button"
                            onClick={() => handleCopyPhone(`phone-${vet.id}`, vet.phone)}
                            aria-label={
                              copiedKey === `phone-${vet.id}`
                                ? 'Telefon numarası kopyalandı'
                                : `${vet.phone} numarasını kopyala`
                            }
                            title={
                              copiedKey === `phone-${vet.id}` ? 'Kopyalandı' : 'Numarayı kopyala'
                            }
                            className={`inline-flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-xl border transition-colors ${
                              copiedKey === `phone-${vet.id}`
                                ? 'border-green-300 bg-[#F0FDF4] text-[#15803D]'
                                : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                            }`}
                          >
                            {copiedKey === `phone-${vet.id}` ? (
                              <Check className="h-4 w-4" aria-hidden="true" />
                            ) : (
                              <Copy className="h-4 w-4" aria-hidden="true" />
                            )}
                          </button>
                        </div>
                      ) : (
                        <div className="inline-flex min-h-[44px] w-full items-center justify-center rounded-xl border border-slate-200 bg-slate-50 px-4 py-2 text-sm font-medium text-slate-500">
                          {vet.phone || 'Telefon bilgisi yok'}
                        </div>
                      )}

                      {emergencyHref && (
                        <div className="flex items-stretch gap-2">
                          <a
                            href={emergencyHref}
                            aria-label={`${vet.institution_name} acil ihbar hattını ara: ${vet.emergency_line}`}
                            className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-xl border border-red-200 bg-[#FEF2F2] px-4 py-2 text-xs font-bold text-[#DC2626] transition-colors hover:bg-red-100/80"
                          >
                            <PhoneCall className="h-4 w-4 shrink-0" aria-hidden="true" />
                            <span>Acil Hat: {vet.emergency_line}</span>
                          </a>
                          <button
                            type="button"
                            onClick={() =>
                              handleCopyPhone(`emergency-${vet.id}`, vet.emergency_line)
                            }
                            aria-label={
                              copiedKey === `emergency-${vet.id}`
                                ? 'Acil hat numarası kopyalandı'
                                : `${vet.emergency_line} acil hattını kopyala`
                            }
                            title={
                              copiedKey === `emergency-${vet.id}`
                                ? 'Kopyalandı'
                                : 'Acil hattı kopyala'
                            }
                            className={`inline-flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-xl border transition-colors ${
                              copiedKey === `emergency-${vet.id}`
                                ? 'border-green-300 bg-[#F0FDF4] text-[#15803D]'
                                : 'border-red-200 bg-white text-[#DC2626] hover:bg-[#FEF2F2]'
                            }`}
                          >
                            {copiedKey === `emergency-${vet.id}` ? (
                              <Check className="h-4 w-4" aria-hidden="true" />
                            ) : (
                              <Copy className="h-4 w-4" aria-hidden="true" />
                            )}
                          </button>
                        </div>
                      )}

                      {isAdmin && (
                        <button
                          type="button"
                          disabled={deletingVetId === vet.id}
                          onClick={() => setDeleteTargetVet(vet)}
                          aria-label={`${vet.institution_name} kaydını sil`}
                          className="inline-flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-xl border border-red-200 bg-[#FEF2F2] px-3.5 py-2 text-xs font-bold text-[#DC2626] transition-colors hover:bg-red-100 disabled:cursor-not-allowed disabled:opacity-60"
                        >
                          {deletingVetId === vet.id ? (
                            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                          ) : (
                            <Trash2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                          )}
                          <span>Yönetici: Kaydı Sil</span>
                        </button>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>

            <Pagination
              pagination={pagination}
              onPageChange={handlePageChange}
              itemLabel="belediye veteriner kaydı"
              itemLabelFrom="kayıttan"
            />
          </>
        )}
      </section>

      {/* Yönetici Veteriner Kaydı Silme Onay Modalı */}
      <Modal
        isOpen={Boolean(deleteTargetVet)}
        onClose={() => deletingVetId === null && setDeleteTargetVet(null)}
        title="Veteriner Kaydını Sil"
        subtitle="Bu işlem geri alınamaz. Seçili belediye veteriner iletişim kaydı rehberden kalıcı olarak kaldırılacaktır."
        icon={Trash2}
        iconClassName="bg-[#FEF2F2] text-[#DC2626] border-red-200"
        size="md"
        disableClose={deletingVetId !== null}
        footer={
          <div className="flex flex-col-reverse gap-2.5 sm:flex-row sm:justify-end">
            <button
              type="button"
              onClick={() => setDeleteTargetVet(null)}
              disabled={deletingVetId !== null}
              className="inline-flex min-h-[44px] items-center justify-center rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-50"
            >
              Vazgeç
            </button>
            <button
              type="button"
              onClick={handleConfirmDeleteVet}
              disabled={deletingVetId !== null}
              className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-[#DC2626] px-5 py-2 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-red-700 disabled:opacity-60"
            >
              {deletingVetId !== null ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  <span>Siliniyor...</span>
                </>
              ) : (
                <>
                  <Trash2 className="h-4 w-4" aria-hidden="true" />
                  <span>Evet, Kaydı Sil</span>
                </>
              )}
            </button>
          </div>
        }
      >
        {deleteTargetVet && (
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-sm">
            <p className="font-bold text-slate-900">
              {deleteTargetVet.institution_name}
            </p>
            <p className="mt-1 text-xs font-medium text-slate-600">
              {deleteTargetVet.city} / {deleteTargetVet.district} ·{' '}
              {deleteTargetVet.phone}
            </p>
          </div>
        )}
      </Modal>
    </div>
  );
}
