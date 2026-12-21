import { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  Banknote,
  Building2,
  Car,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Copy,
  Filter,
  HeartHandshake,
  Home,
  Loader2,
  MapPin,
  MessageCircle,
  Navigation,
  Phone,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  Share2,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  User,
  Users,
  X,
} from 'lucide-react';
import CreatePollModal from '../components/CreatePollModal';
import EmptyState from '../components/EmptyState';
import Modal from '../components/Modal';
import Pagination from '../components/Pagination';
import SkeletonCard from '../components/SkeletonCard';
import VotePollModal from '../components/VotePollModal';
import { useDebounce } from '../hooks/useDebounce';
import {
  deletePoll,
  extractErrorMessage,
  fetchDistricts,
  fetchPollDetail,
  fetchPolls,
  updatePollStatus,
} from '../services/api';
import {
  buildPollAnnouncementText,
  formatCurrency,
  formatDateTime,
  formatRelativeTime,
  getSupportTypeMeta,
  toTelHref,
  toWhatsAppHref,
} from '../utils/formatters';

const POLLS_PER_PAGE = 9;

const STATUS_FILTER_OPTIONS = [
  { value: '', label: 'Tümü', icon: null },
  { value: 'aktif', label: 'Destek Bekliyor', icon: Clock },
  { value: 'tamamlandi', label: 'Tedavi Tamamlandı', icon: CheckCircle2 },
];

const SUPPORT_ICONS = {
  maddi_destek: Banknote,
  veteriner_ulasim: Car,
  gecici_yuva: Home,
  paylasim: Share2,
};

function getInitialFilters(defaultCity = '', defaultDistrict = '') {
  return {
    city: defaultCity || '',
    district: defaultDistrict || '',
    status: '',
    q: '',
  };
}

export default function TreatmentPollsPage({
  cities = [],
  loadingCities = false,
  defaultCity = '',
  defaultDistrict = '',
  prefillPointTitle = '',
  defaultVolunteerName = '',
  isAdmin = false,
  onShowToast,
  onStatsChanged,
  onPollSupported,
  onNavigateToChat,
}) {
  const [filters, setFilters] = useState(() =>
    getInitialFilters(defaultCity, defaultDistrict),
  );
  const [page, setPage] = useState(1);
  const [districts, setDistricts] = useState([]);
  const [loadingDistricts, setLoadingDistricts] = useState(false);

  const [polls, setPolls] = useState([]);
  const [pagination, setPagination] = useState({
    page: 1,
    per_page: POLLS_PER_PAGE,
    total: 0,
    pages: 0,
    has_next: false,
    has_prev: false,
  });
  const [loadingPolls, setLoadingPolls] = useState(true);
  const [pollsError, setPollsError] = useState('');
  const [refreshKey, setRefreshKey] = useState(0);

  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [voteTargetPoll, setVoteTargetPoll] = useState(null);
  const [statusConfirmTarget, setStatusConfirmTarget] = useState(null);
  const [updatingPollId, setUpdatingPollId] = useState(null);
  const [deleteConfirmTarget, setDeleteConfirmTarget] = useState(null);
  const [deletingPollId, setDeletingPollId] = useState(null);

  // Anket bazlı destekçi listesi (N+1 önlemek için yalnızca açıldığında yüklenir)
  const [expandedPollIds, setExpandedPollIds] = useState(() => new Set());
  const [votesByPoll, setVotesByPoll] = useState({});
  const [loadingVotes, setLoadingVotes] = useState({});
  const [voteErrors, setVoteErrors] = useState({});
  const [expandedDescriptions, setExpandedDescriptions] = useState(() => new Set());

  const debouncedSearch = useDebounce(filters.q, 300);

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

  // Seçilen ile göre ilçeleri yükle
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

  // Tedavi anketlerini API'den çek
  useEffect(() => {
    const controller = new AbortController();
    setLoadingPolls(true);
    setPollsError('');

    fetchPolls(
      {
        page,
        per_page: POLLS_PER_PAGE,
        city: filters.city,
        district: filters.district,
        status: filters.status,
        q: debouncedSearch,
      },
      controller.signal,
    )
      .then((data) => {
        if (controller.signal.aborted) return;
        setPolls(data.items || []);
        setPagination(
          data.pagination || {
            page: 1,
            per_page: POLLS_PER_PAGE,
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
        setPollsError(msg);
        setPolls([]);
        onShowToast?.(msg, 'error', 'Anketler alınamadı');
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setLoadingPolls(false);
        }
      });

    return () => controller.abort();
  }, [
    page,
    filters.city,
    filters.district,
    filters.status,
    debouncedSearch,
    refreshKey,
    onShowToast,
  ]);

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
    onShowToast?.('Anket filtreleri temizlendi.', 'info');
  }, [onShowToast]);

  const handleRefresh = useCallback(() => {
    setVotesByPoll({});
    setVoteErrors({});
    setRefreshKey((prev) => prev + 1);
    onShowToast?.('Tedavi anketleri yenileniyor...', 'info');
  }, [onShowToast]);

  const loadPollVotes = useCallback(async (pollId) => {
    setLoadingVotes((prev) => ({ ...prev, [pollId]: true }));
    setVoteErrors((prev) => {
      const next = { ...prev };
      delete next[pollId];
      return next;
    });

    try {
      const detail = await fetchPollDetail(pollId);
      setVotesByPoll((prev) => ({
        ...prev,
        [pollId]: Array.isArray(detail?.votes) ? detail.votes : [],
      }));
    } catch (error) {
      setVoteErrors((prev) => ({
        ...prev,
        [pollId]: extractErrorMessage(error),
      }));
    } finally {
      setLoadingVotes((prev) => ({ ...prev, [pollId]: false }));
    }
  }, []);

  const handleToggleSupporters = useCallback(
    (pollId) => {
      setExpandedPollIds((prev) => {
        const next = new Set(prev);
        if (next.has(pollId)) {
          next.delete(pollId);
        } else {
          next.add(pollId);
          if (votesByPoll[pollId] === undefined && !loadingVotes[pollId]) {
            loadPollVotes(pollId);
          }
        }
        return next;
      });
    },
    [votesByPoll, loadingVotes, loadPollVotes],
  );

  const handleToggleDescription = useCallback((pollId) => {
    setExpandedDescriptions((prev) => {
      const next = new Set(prev);
      if (next.has(pollId)) {
        next.delete(pollId);
      } else {
        next.add(pollId);
      }
      return next;
    });
  }, []);

  const handlePollCreated = useCallback(
    (response) => {
      const created = response?.poll;
      if (created) {
        setFilters((prev) => {
          const next = { ...prev };
          let changed = false;
          if (prev.city && prev.city !== created.city) {
            next.city = '';
            next.district = '';
            changed = true;
          } else if (
            prev.district &&
            prev.district.toLocaleLowerCase('tr-TR') !==
              created.district.toLocaleLowerCase('tr-TR')
          ) {
            next.district = '';
            changed = true;
          }
          if (prev.status === 'tamamlandi') {
            next.status = '';
            changed = true;
          }
          if (prev.q.trim()) {
            next.q = '';
            changed = true;
          }
          return changed ? next : prev;
        });
      }
      setPage(1);
      setRefreshKey((prev) => prev + 1);
      onPollSupported?.(response);
      onStatsChanged?.();
      onShowToast?.(
        response?.message || 'Tedavi destek anketi başarıyla oluşturuldu.',
        'success',
        'Anket Yayınlandı',
      );
    },
    [onPollSupported, onShowToast, onStatsChanged],
  );

  const handlePollVoted = useCallback(
    (response) => {
      const updatedPoll = response?.poll;
      const createdVote = response?.vote;

      if (updatedPoll) {
        setPolls((prev) =>
          prev.map((item) => (item.id === updatedPoll.id ? updatedPoll : item)),
        );
        if (createdVote) {
          setVotesByPoll((prev) => {
            if (prev[updatedPoll.id] === undefined) return prev;
            return {
              ...prev,
              [updatedPoll.id]: [createdVote, ...prev[updatedPoll.id]].slice(0, 50),
            };
          });
        }
      }

      onPollSupported?.(response);
      onShowToast?.(
        response?.message || 'Desteğiniz kaydedildi. Dayanışmanız için teşekkürler!',
        'success',
        'Destek Kaydedildi',
      );
    },
    [onPollSupported, onShowToast],
  );

  const handleConfirmStatusUpdate = useCallback(async () => {
    if (!statusConfirmTarget || updatingPollId !== null) return;
    const { poll, nextStatus } = statusConfirmTarget;
    setUpdatingPollId(poll.id);

    try {
      const response = await updatePollStatus(poll.id, nextStatus);
      const updatedPoll = response?.poll;
      if (updatedPoll) {
        setPolls((prev) =>
          prev.map((item) => (item.id === updatedPoll.id ? updatedPoll : item)),
        );
      }
      setStatusConfirmTarget(null);
      setRefreshKey((prev) => prev + 1);
      onStatsChanged?.();
      onShowToast?.(
        response?.message ||
          (nextStatus === 'tamamlandi'
            ? 'Anket "Tedavi Tamamlandı" olarak işaretlendi.'
            : 'Anket yeniden aktif duruma getirildi.'),
        'success',
        nextStatus === 'tamamlandi' ? 'Tedavi Tamamlandı' : 'Anket Yeniden Açıldı',
      );
    } catch (error) {
      onShowToast?.(extractErrorMessage(error), 'error', 'Durum güncellenemedi');
    } finally {
      setUpdatingPollId(null);
    }
  }, [statusConfirmTarget, updatingPollId, onShowToast, onStatsChanged]);

  const handleConfirmDeletePoll = useCallback(async () => {
    if (!deleteConfirmTarget || deletingPollId !== null) return;
    const target = deleteConfirmTarget;
    setDeletingPollId(target.id);

    try {
      const response = await deletePoll(target.id);
      const shouldStepBack = polls.length === 1 && page > 1;
      setPolls((prev) => prev.filter((item) => item.id !== target.id));
      setDeleteConfirmTarget(null);
      if (shouldStepBack) {
        setPage((prev) => Math.max(1, prev - 1));
      } else {
        setRefreshKey((prev) => prev + 1);
      }
      onStatsChanged?.();
      onShowToast?.(
        response?.message || 'Tedavi destek anketi başarıyla silindi.',
        'success',
        'Anket Silindi',
      );
    } catch (error) {
      onShowToast?.(extractErrorMessage(error), 'error', 'Anket silinemedi');
    } finally {
      setDeletingPollId(null);
    }
  }, [deleteConfirmTarget, deletingPollId, polls.length, page, onShowToast, onStatsChanged]);

  const handlePageChange = useCallback((nextPage) => {
    setPage(nextPage);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const handleCopyAnnouncement = useCallback(
    async (poll) => {
      const pageUrl =
        typeof window !== 'undefined' ? window.location.href : '';
      const text = buildPollAnnouncementText(poll, pageUrl);

      try {
        if (navigator.clipboard && window.isSecureContext) {
          await navigator.clipboard.writeText(text);
        } else {
          const textarea = document.createElement('textarea');
          textarea.value = text;
          textarea.setAttribute('readonly', '');
          textarea.style.position = 'fixed';
          textarea.style.left = '-9999px';
          document.body.appendChild(textarea);
          textarea.select();
          document.execCommand('copy');
          document.body.removeChild(textarea);
        }
        onShowToast?.('Duyuru metni kopyalandı', 'success', 'Kopyalandı');
      } catch {
        onShowToast?.(
          'Duyuru metni kopyalanamadı. Tarayıcı izinlerini kontrol edin.',
          'error',
          'Kopyalama Hatası',
        );
      }
    },
    [onShowToast],
  );

  const activeFilterCount = [
    filters.city,
    filters.district,
    filters.status,
    filters.q.trim(),
  ].filter(Boolean).length;

  const hasActiveFilters = activeFilterCount > 0;

  return (
    <div className="space-y-6">
      {/* Üst Başlık */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <div className="inline-flex items-center gap-1.5 rounded-full border border-amber-200 bg-[#FFFBEB] px-3 py-1 text-xs font-bold text-[#B45309]">
            <HeartHandshake className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Şeffaf Gönüllü Dayanışması</span>
          </div>
          <h1 className="mt-2.5 text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">
            Tedavi Destek Anketleri
          </h1>
          <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-slate-600">
            Yaralı veya hasta sokak hayvanları için tahmini tedavi masrafı,
            veteriner ulaşımı ve geçici yuva dayanışmasını il/ilçe bazında koordine edin.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 self-start sm:self-auto">
          <button
            type="button"
            onClick={handleRefresh}
            disabled={loadingPolls}
            className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 shadow-card transition-colors hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-60"
          >
            <RefreshCw
              className={`h-4 w-4 ${loadingPolls ? 'animate-spin text-[#D97706]' : 'text-slate-500'}`}
              aria-hidden="true"
            />
            <span>Yenile</span>
          </button>

          <button
            type="button"
            onClick={() => setIsCreateOpen(true)}
            className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-[#D97706] px-4 py-2 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-[#B45309]"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>Yeni Tedavi Anketi Aç</span>
          </button>
        </div>
      </div>

      {/* Filtre Çubuğu */}
      <section
        aria-label="Tedavi anketi filtreleri"
        className="rounded-2xl border border-slate-200 bg-white p-4 shadow-card sm:p-5"
      >
        <div className="grid grid-cols-1 gap-3 md:grid-cols-12">
          {/* Arama */}
          <div className="relative md:col-span-5">
            <label htmlFor="poll-search-input" className="sr-only">
              Anket başlığı, hayvan durumu veya ilçe ara
            </label>
            <Search
              className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
            <input
              id="poll-search-input"
              type="search"
              value={filters.q}
              maxLength={100}
              onChange={(event) => handleFilterChange('q', event.target.value)}
              placeholder="Başlık, hayvan durumu veya ilçe ara..."
              className="min-h-[44px] w-full rounded-xl border border-slate-200 bg-slate-50/70 pl-10 pr-10 text-sm text-slate-900 placeholder:text-slate-400 transition-colors focus:border-[#D97706] focus:bg-white focus:outline-none"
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
            <label htmlFor="poll-city-select" className="sr-only">
              İl seçin
            </label>
            <MapPin
              className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
            <select
              id="poll-city-select"
              value={filters.city}
              disabled={loadingCities}
              onChange={(event) => handleFilterChange('city', event.target.value)}
              className="min-h-[44px] w-full rounded-xl border border-slate-200 bg-slate-50/70 pl-10 pr-8 text-sm font-medium text-slate-800 transition-colors focus:border-[#D97706] focus:bg-white focus:outline-none disabled:cursor-wait disabled:opacity-60"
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
            <label htmlFor="poll-district-select" className="sr-only">
              İlçe seçin
            </label>
            <select
              id="poll-district-select"
              value={filters.district}
              disabled={!filters.city || loadingDistricts}
              onChange={(event) => handleFilterChange('district', event.target.value)}
              className="min-h-[44px] w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 pr-8 text-sm font-medium text-slate-800 transition-colors focus:border-[#D97706] focus:bg-white focus:outline-none disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-400"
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

        {/* Durum Filtreleri + Temizle */}
        <div className="mt-4 flex flex-col gap-3 border-t border-slate-100 pt-4 sm:flex-row sm:items-center sm:justify-between">
          <div
            className="flex flex-wrap items-center gap-2"
            role="group"
            aria-label="Anket durumu filtresi"
          >
            {STATUS_FILTER_OPTIONS.map((option) => {
              const Icon = option.icon;
              const isSelected = filters.status === option.value;

              let activeStyle = 'bg-slate-900 text-white border-slate-900 shadow-sm';
              if (isSelected && option.value === 'aktif') {
                activeStyle = 'bg-[#D97706] text-white border-[#D97706] shadow-sm';
              } else if (isSelected && option.value === 'tamamlandi') {
                activeStyle = 'bg-[#15803D] text-white border-[#15803D] shadow-sm';
              }

              return (
                <button
                  key={option.value || 'all-poll-status'}
                  type="button"
                  aria-pressed={isSelected}
                  onClick={() => handleFilterChange('status', option.value)}
                  className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border px-3.5 py-2 text-sm font-semibold transition-all ${
                    isSelected
                      ? activeStyle
                      : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50'
                  }`}
                >
                  {Icon && <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />}
                  <span>{option.label}</span>
                </button>
              );
            })}
          </div>

          {hasActiveFilters && (
            <button
              type="button"
              onClick={handleResetFilters}
              className="inline-flex min-h-[44px] items-center justify-center gap-1.5 self-start rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-100 sm:self-auto"
            >
              <RotateCcw className="h-4 w-4" aria-hidden="true" />
              <span>Temizle ({activeFilterCount})</span>
            </button>
          )}
        </div>

        {/* Sonuç Özeti */}
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs font-medium text-slate-500">
          <span className="inline-flex items-center gap-1.5">
            <Filter className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
            {loadingPolls
              ? 'Anketler güncelleniyor...'
              : `${pagination.total} tedavi anketi listeleniyor`}
          </span>
          {filters.city && (
            <span className="text-slate-600">
              Bölge:{' '}
              <strong className="font-semibold text-slate-800">
                {filters.city}
                {filters.district ? ` / ${filters.district}` : ''}
              </strong>
            </span>
          )}
        </div>
      </section>

      {/* Anket Listesi */}
      <section aria-label="Tedavi destek anketleri listesi">
        {loadingPolls ? (
          <SkeletonCard count={6} ariaLabel="Tedavi destek anketleri yükleniyor" />
        ) : pollsError ? (
          <EmptyState
            icon={AlertTriangle}
            title="Tedavi anketleri yüklenemedi"
            description={pollsError}
            actionLabel="Tekrar Dene"
            onAction={handleRefresh}
          />
        ) : polls.length === 0 ? (
          <EmptyState
            icon={HeartHandshake}
            title={
              hasActiveFilters
                ? 'Filtrelere uygun tedavi anketi bulunamadı'
                : 'Henüz tedavi destek anketi açılmamış'
            }
            description={
              hasActiveFilters
                ? 'Seçtiğiniz il, ilçe veya durum kriterleriyle eşleşen anket yok. Filtreleri temizleyebilir veya yeni bir anket başlatabilirsiniz.'
                : 'Yaralı veya tedavi bekleyen bir can dostumuz için ilk destek anketini hemen açabilirsiniz.'
            }
            actionLabel={
              hasActiveFilters ? 'Filtreleri Temizle' : 'Yeni Tedavi Anketi Aç'
            }
            onAction={
              hasActiveFilters ? handleResetFilters : () => setIsCreateOpen(true)
            }
            secondaryActionLabel={hasActiveFilters ? 'Yeni Anket Aç' : undefined}
            onSecondaryAction={
              hasActiveFilters ? () => setIsCreateOpen(true) : undefined
            }
          />
        ) : (
          <>
            <div className="grid grid-cols-1 items-start gap-5 md:grid-cols-2 lg:grid-cols-3">
              {polls.map((poll) => {
                const isCompleted = poll.status === 'tamamlandi';
                const progress = Math.min(
                  100,
                  Math.max(0, Number(poll.progress_percent ?? 0)),
                );
                const hasTargetCost = Number(poll.estimated_cost ?? 0) > 0;
                const isGoalReached = hasTargetCost && progress >= 100;
                const participantCount = Number(poll.participant_count ?? 0);
                const supportCounts = poll.support_counts || {};
                const isSupportersOpen = expandedPollIds.has(poll.id);
                const votes = votesByPoll[poll.id];
                const isVotesLoading = Boolean(loadingVotes[poll.id]);
                const votesError = voteErrors[poll.id];
                const isLongInfo = (poll.animal_info || '').length > 180;
                const isInfoExpanded = expandedDescriptions.has(poll.id);
                const isUpdating = updatingPollId === poll.id;

                const nonZeroSupports = Object.entries(supportCounts).filter(
                  ([, count]) => Number(count) > 0,
                );
                const clinicTelHref = toTelHref(poll.clinic_phone);
                const contactTelHref = toTelHref(poll.contact_phone);
                const whatsappContactHref = toWhatsAppHref(
                  poll.contact_phone || '',
                  `Merhaba, PatiNokta üzerindeki "${poll.title}" tedavi destek anketi hakkında iletişime geçiyorum.`,
                );
                const pageUrl =
                  typeof window !== 'undefined' ? window.location.href : '';
                const announcementText = buildPollAnnouncementText(poll, pageUrl);
                const whatsappShareHref = `https://wa.me/?text=${encodeURIComponent(announcementText)}`;
                const hasContactOrClinicInfo = Boolean(
                  poll.clinic_name ||
                    poll.clinic_phone ||
                    poll.contact_name ||
                    poll.contact_phone ||
                    poll.location_detail,
                );

                return (
                  <article
                    key={poll.id}
                    className={`flex flex-col overflow-hidden rounded-2xl border bg-white shadow-card transition-shadow hover:shadow-card-hover ${
                      isCompleted ? 'border-slate-200/90' : 'border-slate-200'
                    }`}
                  >
                    <div className="flex flex-1 flex-col p-5">
                      {/* Üst Durum Rozeti & Tarih */}
                      <div className="flex items-center justify-between gap-2">
                        {isCompleted ? (
                          <span className="inline-flex items-center gap-1.5 rounded-full border border-green-200 bg-[#F0FDF4] px-3 py-1 text-xs font-bold text-[#15803D]">
                            <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                            <span>Tedavi Tamamlandı</span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-200 bg-[#FFFBEB] px-3 py-1 text-xs font-bold text-[#B45309]">
                            <Clock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                            <span>Destek Bekliyor</span>
                          </span>
                        )}

                        <time
                          dateTime={poll.created_at || undefined}
                          title={formatDateTime(poll.created_at)}
                          className="text-xs font-medium text-slate-400"
                        >
                          {formatRelativeTime(poll.created_at, 'Yeni')}
                        </time>
                      </div>

                      {/* Başlık ve Bölge */}
                      <h2 className="mt-3 text-base font-extrabold leading-snug text-slate-900 sm:text-lg">
                        {poll.title}
                      </h2>
                      <p className="mt-1.5 inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600">
                        <MapPin
                          className={`h-3.5 w-3.5 shrink-0 ${
                            isCompleted ? 'text-[#15803D]' : 'text-[#D97706]'
                          }`}
                          aria-hidden="true"
                        />
                        <span>
                          {poll.city} / {poll.district}
                        </span>
                      </p>

                      {/* Durum Özeti */}
                      <div className="mt-3">
                        <p
                          className={`whitespace-pre-line text-sm leading-relaxed text-slate-600 ${
                            isLongInfo && !isInfoExpanded ? 'line-clamp-3' : ''
                          }`}
                        >
                          {poll.animal_info}
                        </p>
                        {isLongInfo && (
                          <button
                            type="button"
                            onClick={() => handleToggleDescription(poll.id)}
                            className="mt-1 text-xs font-semibold text-[#D97706] hover:underline"
                          >
                            {isInfoExpanded ? 'Daha az göster' : 'Devamını oku'}
                          </button>
                        )}
                      </div>

                      {/* Klinik, Konum ve İletişim Detayları */}
                      {hasContactOrClinicInfo && (
                        <div className="mt-3.5 space-y-1.5 rounded-xl border border-sky-100 bg-[#F0F9FF]/70 p-3 text-xs text-slate-700">
                          {(poll.clinic_name || poll.clinic_phone) && (
                            <p className="flex items-start gap-2">
                              <Building2
                                className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#0284C7]"
                                aria-hidden="true"
                              />
                              <span className="min-w-0">
                                <strong className="font-bold text-slate-900">
                                  Klinik:
                                </strong>{' '}
                                {[poll.clinic_name, poll.clinic_phone]
                                  .filter(Boolean)
                                  .join(' · ')}
                              </span>
                            </p>
                          )}
                          {(poll.contact_name || poll.contact_phone) && (
                            <p className="flex items-start gap-2">
                              <User
                                className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#15803D]"
                                aria-hidden="true"
                              />
                              <span className="min-w-0">
                                <strong className="font-bold text-slate-900">
                                  İlan Sahibi:
                                </strong>{' '}
                                {[poll.contact_name, poll.contact_phone]
                                  .filter(Boolean)
                                  .join(' · ')}
                              </span>
                            </p>
                          )}
                          {poll.location_detail && (
                            <p className="flex items-start gap-2">
                              <Navigation
                                className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#D97706]"
                                aria-hidden="true"
                              />
                              <span className="min-w-0">
                                <strong className="font-bold text-slate-900">
                                  Konum:
                                </strong>{' '}
                                {poll.location_detail}
                              </span>
                            </p>
                          )}
                        </div>
                      )}

                      {/* Güvenlik ve Teyit Uyarısı Şeridi */}
                      <div
                        role="note"
                        className="mt-3.5 flex items-start gap-2 rounded-xl border border-amber-200 bg-[#FFFBEB] px-3 py-2.5 text-[11px] font-medium leading-relaxed text-[#92400E]"
                      >
                        <ShieldAlert
                          className="mt-0.5 h-4 w-4 shrink-0 text-[#D97706]"
                          aria-hidden="true"
                        />
                        <span>
                          PatiNokta üzerinden doğrudan ödeme alınmaz. Maddi destek
                          öncesi ilgili veteriner kliniğini arayarak teyit ediniz.
                        </span>
                      </div>

                      {/* İlerleme Çubuğu */}
                      <div className="mt-4 rounded-xl border border-slate-100 bg-slate-50/80 p-3.5">
                        {hasTargetCost ? (
                          <>
                            <div className="flex items-baseline justify-between gap-2">
                              <div>
                                <span className="text-lg font-extrabold tracking-tight text-slate-900">
                                  {formatCurrency(poll.pledged_amount)}
                                </span>
                                <span className="ml-1 text-xs font-medium text-slate-500">
                                  / {formatCurrency(poll.estimated_cost)}
                                </span>
                              </div>
                              <span
                                className={`rounded-lg px-2 py-0.5 text-xs font-extrabold ${
                                  isCompleted || isGoalReached
                                    ? 'bg-[#F0FDF4] text-[#15803D]'
                                    : 'bg-[#FFFBEB] text-[#B45309]'
                                }`}
                              >
                                %{progress}
                              </span>
                            </div>

                            <div
                              role="progressbar"
                              aria-label={`Tedavi destek ilerlemesi: yüzde ${progress}`}
                              aria-valuenow={progress}
                              aria-valuemin={0}
                              aria-valuemax={100}
                              className="mt-2.5 h-2.5 w-full overflow-hidden rounded-full bg-slate-200"
                            >
                              <div
                                className={`h-full rounded-full transition-all duration-500 ${
                                  isCompleted || isGoalReached
                                    ? 'bg-[#15803D]'
                                    : 'bg-[#D97706]'
                                }`}
                                style={{ width: `${progress}%` }}
                              />
                            </div>

                            <div className="mt-2 flex items-center justify-between text-xs text-slate-500">
                              <span>
                                {isGoalReached
                                  ? 'Hedef tutara ulaşıldı'
                                  : `Kalan: ${formatCurrency(poll.remaining_amount)}`}
                              </span>
                              <span className="inline-flex items-center gap-1 font-semibold text-slate-700">
                                <Users className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                                {participantCount} katılımcı
                              </span>
                            </div>
                          </>
                        ) : (
                          <div className="flex items-center justify-between gap-2 text-xs">
                            <div>
                              <span className="font-bold text-slate-800">
                                Dayanışma Odaklı Anket
                              </span>
                              <p className="mt-0.5 text-slate-500">
                                {Number(poll.pledged_amount) > 0
                                  ? `Ek maddi taahhüt: ${formatCurrency(poll.pledged_amount)}`
                                  : 'Ulaşım, geçici yuva veya paylaşım desteği'}
                              </p>
                            </div>
                            <span className="inline-flex shrink-0 items-center gap-1 font-semibold text-slate-700">
                              <Users className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                              {participantCount} katılımcı
                            </span>
                          </div>
                        )}

                        {nonZeroSupports.length > 0 && (
                          <div className="mt-2.5 flex flex-wrap gap-1.5 border-t border-slate-200/70 pt-2.5">
                            {nonZeroSupports.map(([type, count]) => {
                              const meta = getSupportTypeMeta(type);
                              const SupportIcon = SUPPORT_ICONS[type] || HeartHandshake;
                              return (
                                <span
                                  key={type}
                                  className={`inline-flex items-center gap-1 rounded-lg border px-2 py-0.5 text-[11px] font-semibold ${meta.badgeClass}`}
                                >
                                  <SupportIcon className="h-3 w-3 shrink-0" aria-hidden="true" />
                                  <span>
                                    {meta.shortLabel}: {count}
                                  </span>
                                </span>
                              );
                            })}
                          </div>
                        )}
                      </div>

                      {/* Aksiyon Butonları */}
                      <div className="mt-4 flex flex-col gap-2">
                        {!isCompleted ? (
                          <button
                            type="button"
                            onClick={() => setVoteTargetPoll(poll)}
                            className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-[#15803D] px-4 py-2 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-[#166534]"
                          >
                            <HeartHandshake className="h-4 w-4" aria-hidden="true" />
                            <span>Destek Ol / Ankete Katıl</span>
                          </button>
                        ) : (
                          <div className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-green-200 bg-[#F0FDF4]/60 px-4 py-2 text-sm font-semibold text-[#15803D]">
                            <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                            <span>Tedavi Süreci Tamamlandı</span>
                          </div>
                        )}

                        {/* Hızlı İletişim Butonları (Klinik / Gönüllü / WhatsApp) */}
                        {(clinicTelHref || contactTelHref || whatsappContactHref) && (
                          <div className="flex flex-wrap gap-2">
                            {clinicTelHref && (
                              <a
                                href={clinicTelHref}
                                className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border border-sky-200 bg-[#F0F9FF] px-3 py-2 text-xs font-bold text-[#0284C7] transition-colors hover:bg-sky-100/80"
                              >
                                <Phone className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                                <span>Kliniği Ara</span>
                              </a>
                            )}
                            {contactTelHref && (
                              <a
                                href={contactTelHref}
                                className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-700 transition-colors hover:bg-slate-50"
                              >
                                <Phone className="h-3.5 w-3.5 shrink-0 text-[#15803D]" aria-hidden="true" />
                                <span>Gönüllüyü Ara</span>
                              </a>
                            )}
                            {whatsappContactHref && (
                              <a
                                href={whatsappContactHref}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border border-green-200 bg-[#F0FDF4] px-3 py-2 text-xs font-bold text-[#15803D] transition-colors hover:bg-green-100/80"
                              >
                                <MessageCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                                <span>WhatsApp ile Ulaş</span>
                              </a>
                            )}
                          </div>
                        )}

                        {/* İl Sohbet Odasında Koordinasyon */}
                        {onNavigateToChat && (
                          <button
                            type="button"
                            onClick={() => onNavigateToChat(poll.city)}
                            className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-sky-200 bg-white px-3.5 py-2 text-xs font-bold text-[#0284C7] transition-colors hover:bg-[#F0F9FF]"
                          >
                            <MessageCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                            <span className="truncate">
                              {poll.city} Sohbet Odasında Koordine Ol
                            </span>
                          </button>
                        )}

                        {/* Duyuruyu Paylaş */}
                        <div className="grid grid-cols-2 gap-2">
                          <a
                            href={whatsappShareHref}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-2 text-xs font-semibold text-slate-700 transition-colors hover:border-green-300 hover:bg-[#F0FDF4] hover:text-[#15803D]"
                          >
                            <Share2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                            <span className="truncate">WhatsApp&apos;ta Paylaş</span>
                          </a>
                          <button
                            type="button"
                            onClick={() => handleCopyAnnouncement(poll)}
                            className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-2 text-xs font-semibold text-slate-700 transition-colors hover:border-slate-300 hover:bg-slate-100"
                          >
                            <Copy className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                            <span className="truncate">Duyuru Metnini Kopyala</span>
                          </button>
                        </div>

                        {isAdmin && (
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              disabled={isUpdating || deletingPollId === poll.id}
                              onClick={() =>
                                setStatusConfirmTarget({
                                  poll,
                                  nextStatus: isCompleted ? 'aktif' : 'tamamlandi',
                                })
                              }
                              className={`inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-bold transition-colors disabled:cursor-not-allowed disabled:opacity-60 ${
                                isCompleted
                                  ? 'border-amber-200 bg-[#FFFBEB] text-[#B45309] hover:bg-amber-100/80'
                                  : 'border-emerald-300 bg-white text-[#15803D] hover:bg-[#F0FDF4]'
                              }`}
                            >
                              {isUpdating ? (
                                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                              ) : (
                                <ShieldCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
                              )}
                              <span>
                                {isCompleted
                                  ? 'Anketi Yeniden Aç'
                                  : 'Tedavi Tamamlandı'}
                              </span>
                            </button>

                            <button
                              type="button"
                              disabled={isUpdating || deletingPollId === poll.id}
                              onClick={() => setDeleteConfirmTarget(poll)}
                              aria-label={`${poll.title} anketini sil`}
                              title="Yönetici: Anketi sil"
                              className="inline-flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-xl border border-red-200 bg-[#FEF2F2] text-[#DC2626] transition-colors hover:bg-red-100 disabled:cursor-not-allowed disabled:opacity-60"
                            >
                              {deletingPollId === poll.id ? (
                                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                              ) : (
                                <Trash2 className="h-4 w-4" aria-hidden="true" />
                              )}
                            </button>
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Destekçi / Katılımcı Listesi (Açılır Bölüm) */}
                    <div className="border-t border-slate-100 bg-slate-50/60">
                      <button
                        type="button"
                        aria-expanded={isSupportersOpen}
                        aria-controls={`poll-supporters-${poll.id}`}
                        onClick={() => handleToggleSupporters(poll.id)}
                        className="flex min-h-[44px] w-full items-center justify-between gap-2 px-5 py-2.5 text-xs font-bold text-slate-700 transition-colors hover:bg-slate-100/80"
                      >
                        <span className="inline-flex items-center gap-1.5">
                          <Users className="h-4 w-4 text-slate-500" aria-hidden="true" />
                          <span>
                            {isSupportersOpen
                              ? 'Katılımcıları Gizle'
                              : `Destekçiler ve Katılımcılar (${participantCount})`}
                          </span>
                        </span>
                        {isSupportersOpen ? (
                          <ChevronUp className="h-4 w-4 text-slate-500" aria-hidden="true" />
                        ) : (
                          <ChevronDown className="h-4 w-4 text-slate-500" aria-hidden="true" />
                        )}
                      </button>

                      {isSupportersOpen && (
                        <div
                          id={`poll-supporters-${poll.id}`}
                          className="border-t border-slate-200/70 px-5 py-3.5"
                        >
                          {isVotesLoading ? (
                            <div className="flex items-center justify-center gap-2 py-4 text-xs font-medium text-slate-500">
                              <Loader2 className="h-4 w-4 animate-spin text-[#D97706]" aria-hidden="true" />
                              <span>Katılımcılar yükleniyor...</span>
                            </div>
                          ) : votesError ? (
                            <div className="rounded-xl border border-red-200 bg-[#FEF2F2] p-3 text-center text-xs text-[#DC2626]">
                              <p>{votesError}</p>
                              <button
                                type="button"
                                onClick={() => loadPollVotes(poll.id)}
                                className="mt-2 font-bold underline"
                              >
                                Tekrar dene
                              </button>
                            </div>
                          ) : !votes || votes.length === 0 ? (
                            <p className="py-2 text-center text-xs text-slate-500">
                              Henüz katılımcı kaydı yok.
                              {!isCompleted ? ' İlk desteği siz verebilirsiniz.' : ''}
                            </p>
                          ) : (
                            <ul className="max-h-64 space-y-2.5 overflow-y-auto pr-1">
                              {votes.map((vote) => {
                                const meta = getSupportTypeMeta(vote.support_type);
                                const SupportIcon =
                                  SUPPORT_ICONS[vote.support_type] || HeartHandshake;
                                return (
                                  <li
                                    key={vote.id}
                                    className="rounded-xl border border-slate-200/80 bg-white p-3 text-xs"
                                  >
                                    <div className="flex items-start justify-between gap-2">
                                      <span className="font-bold text-slate-900">
                                        {vote.volunteer_name}
                                      </span>
                                      <time
                                        dateTime={vote.created_at || undefined}
                                        title={formatDateTime(vote.created_at)}
                                        className="shrink-0 text-[11px] text-slate-400"
                                      >
                                        {formatRelativeTime(vote.created_at, 'Yeni')}
                                      </time>
                                    </div>

                                    <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                                      <span
                                        className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-semibold ${meta.badgeClass}`}
                                      >
                                        <SupportIcon
                                          className="h-3 w-3 shrink-0"
                                          aria-hidden="true"
                                        />
                                        <span>{meta.label}</span>
                                      </span>
                                      {Number(vote.pledge_amount) > 0 && (
                                        <span className="rounded-md bg-slate-900 px-2 py-0.5 text-[11px] font-bold text-white">
                                          {formatCurrency(vote.pledge_amount)}
                                        </span>
                                      )}
                                    </div>

                                    {vote.contact_info && (
                                      <p className="mt-2 flex items-center gap-1.5 text-[11px] font-semibold text-[#0284C7]">
                                        <Phone
                                          className="h-3 w-3 shrink-0"
                                          aria-hidden="true"
                                        />
                                        {toTelHref(vote.contact_info) ? (
                                          <a
                                            href={toTelHref(vote.contact_info)}
                                            className="hover:underline"
                                          >
                                            İletişim: {vote.contact_info}
                                          </a>
                                        ) : (
                                          <span>İletişim: {vote.contact_info}</span>
                                        )}
                                      </p>
                                    )}

                                    {vote.note && (
                                      <p className="mt-2 whitespace-pre-line leading-relaxed text-slate-600">
                                        {vote.note}
                                      </p>
                                    )}
                                  </li>
                                );
                              })}
                            </ul>
                          )}
                        </div>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>

            <Pagination
              pagination={pagination}
              onPageChange={handlePageChange}
              itemLabel="tedavi anketi"
              itemLabelFrom="anketten"
            />
          </>
        )}
      </section>

      {/* Yeni Anket Modalı */}
      <CreatePollModal
        isOpen={isCreateOpen}
        onClose={() => setIsCreateOpen(false)}
        cities={cities}
        loadingCities={loadingCities}
        defaultCity={filters.city || defaultCity}
        defaultDistrict={filters.district || defaultDistrict}
        defaultTitle={prefillPointTitle}
        defaultContactName={defaultVolunteerName}
        onSuccess={handlePollCreated}
      />

      {/* Destek Ol Modalı */}
      <VotePollModal
        isOpen={Boolean(voteTargetPoll)}
        onClose={() => setVoteTargetPoll(null)}
        poll={voteTargetPoll}
        defaultVolunteerName={defaultVolunteerName}
        onSuccess={handlePollVoted}
      />

      {/* Yönetici Durum Güncelleme Onay Modalı */}
      <Modal
        isOpen={Boolean(statusConfirmTarget)}
        onClose={() => setStatusConfirmTarget(null)}
        title={
          statusConfirmTarget?.nextStatus === 'tamamlandi'
            ? 'Tedavi Tamamlandı Olarak İşaretle'
            : 'Anketi Yeniden Aktif Et'
        }
        subtitle="Bu işlem yönetici yetkisiyle anketin katılım durumunu günceller."
        icon={ShieldCheck}
        iconClassName={
          statusConfirmTarget?.nextStatus === 'tamamlandi'
            ? 'bg-[#F0FDF4] text-[#15803D] border-green-200'
            : 'bg-[#FFFBEB] text-[#D97706] border-amber-200'
        }
        size="md"
        disableClose={updatingPollId !== null}
        footer={
          <div className="flex flex-col-reverse gap-2.5 sm:flex-row sm:justify-end">
            <button
              type="button"
              onClick={() => setStatusConfirmTarget(null)}
              disabled={updatingPollId !== null}
              className="inline-flex min-h-[44px] items-center justify-center rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-50"
            >
              Vazgeç
            </button>
            <button
              type="button"
              onClick={handleConfirmStatusUpdate}
              disabled={updatingPollId !== null}
              className={`inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl px-5 py-2 text-sm font-semibold text-white shadow-sm transition-colors disabled:opacity-60 ${
                statusConfirmTarget?.nextStatus === 'tamamlandi'
                  ? 'bg-[#15803D] hover:bg-[#166534]'
                  : 'bg-[#D97706] hover:bg-[#B45309]'
              }`}
            >
              {updatingPollId !== null && (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              )}
              <span>
                {statusConfirmTarget?.nextStatus === 'tamamlandi'
                  ? 'Evet, Tamamlandı İşaretle'
                  : 'Evet, Yeniden Aç'}
              </span>
            </button>
          </div>
        }
      >
        {statusConfirmTarget && (
          <p className="text-sm leading-relaxed text-slate-600">
            <strong className="font-bold text-slate-900">
              “{statusConfirmTarget.poll.title}”
            </strong>{' '}
            anketini{' '}
            {statusConfirmTarget.nextStatus === 'tamamlandi'
              ? '“Tedavi Tamamlandı” olarak kapatmak istediğinize emin misiniz? Kapatılan ankete yeni destek oyu eklenemez.'
              : 'yeniden aktif duruma getirmek istediğinize emin misiniz?'}
          </p>
        )}
      </Modal>

      {/* Yönetici Anket Silme Onay Modalı */}
      <Modal
        isOpen={Boolean(deleteConfirmTarget)}
        onClose={() => deletingPollId === null && setDeleteConfirmTarget(null)}
        title="Tedavi Anketini Sil"
        subtitle="Bu işlem geri alınamaz. Anket ve tüm katılım/destek kayıtları kalıcı olarak silinecektir."
        icon={Trash2}
        iconClassName="bg-[#FEF2F2] text-[#DC2626] border-red-200"
        size="md"
        disableClose={deletingPollId !== null}
        footer={
          <div className="flex flex-col-reverse gap-2.5 sm:flex-row sm:justify-end">
            <button
              type="button"
              onClick={() => setDeleteConfirmTarget(null)}
              disabled={deletingPollId !== null}
              className="inline-flex min-h-[44px] items-center justify-center rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-50"
            >
              Vazgeç
            </button>
            <button
              type="button"
              onClick={handleConfirmDeletePoll}
              disabled={deletingPollId !== null}
              className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-[#DC2626] px-5 py-2 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-red-700 disabled:opacity-60"
            >
              {deletingPollId !== null ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  <span>Siliniyor...</span>
                </>
              ) : (
                <>
                  <Trash2 className="h-4 w-4" aria-hidden="true" />
                  <span>Evet, Anketi Sil</span>
                </>
              )}
            </button>
          </div>
        }
      >
        {deleteConfirmTarget && (
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-sm">
            <p className="font-bold text-slate-900">
              {deleteConfirmTarget.title}
            </p>
            <p className="mt-1 text-xs font-medium text-slate-600">
              {deleteConfirmTarget.city} / {deleteConfirmTarget.district} ·{' '}
              {deleteConfirmTarget.participant_count ?? 0} katılımcı
            </p>
          </div>
        )}
      </Modal>
    </div>
  );
}
