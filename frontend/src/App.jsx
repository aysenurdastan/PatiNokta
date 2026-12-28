import { lazy, Suspense, useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Bird,
  BookOpen,
  Cat,
  Dog,
  Loader2,
  PawPrint,
  Plus,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Trash2,
  Turtle,
} from 'lucide-react';
import AccountModal from './components/AccountModal';
import AddPointModal from './components/AddPointModal';
import AdminLoginModal from './components/AdminLoginModal';
import EmptyState from './components/EmptyState';
import FeedModal from './components/FeedModal';
import FilterBar from './components/FilterBar';
import LoginModal from './components/LoginModal';
import Modal from './components/Modal';
import Navbar from './components/Navbar';
import Pagination from './components/Pagination';
import PointCard from './components/PointCard';
import PointDetailModal from './components/PointDetailModal';
import RegisterModal from './components/RegisterModal';
import SeasonalAlertBanner from './components/SeasonalAlertBanner';
import SkeletonCard from './components/SkeletonCard';
import StatsBar from './components/StatsBar';
import Toast from './components/Toast';
import VolunteerContributionBadge from './components/VolunteerContributionBadge';
import { useDebounce } from './hooks/useDebounce';
import {
  AUTH_TOKEN_EVENT,
  deletePoint,
  extractErrorMessage,
  fetchCities,
  fetchCurrentUser,
  fetchDistricts,
  fetchPoints,
  fetchStats,
  getAuthToken,
  logoutUser,
} from './services/api';
import {
  readVolunteerContributions,
  recordVolunteerContribution,
  resetVolunteerContributions,
} from './utils/volunteerStats';

const ChatPage = lazy(() => import('./pages/ChatPage'));
const TreatmentPollsPage = lazy(() => import('./pages/TreatmentPollsPage'));
const VetContactsPage = lazy(() => import('./pages/VetContactsPage'));
const GuidesPage = lazy(() => import('./pages/GuidesPage'));

const INITIAL_FILTERS = {
  city: '',
  district: '',
  q: '',
  status: '',
  animal_type: '',
};

const POINTS_PER_PAGE = 9;

const QUICK_CARE_SPECIES = [
  { id: 'kedi', label: 'Kedi', icon: Cat },
  { id: 'kopek', label: 'Köpek', icon: Dog },
  { id: 'kus_karga', label: 'Kuş & Karga', icon: Bird },
  { id: 'kirpi', label: 'Kirpi', icon: Sparkles },
  { id: 'kaplumbaga', label: 'Kaplumbağa', icon: Turtle },
];

export default function App() {
  const [activeTab, setActiveTab] = useState('points');
  const [filters, setFilters] = useState(INITIAL_FILTERS);
  const [page, setPage] = useState(1);

  const [cities, setCities] = useState([]);
  const [districts, setDistricts] = useState([]);
  const [loadingCities, setLoadingCities] = useState(true);
  const [loadingDistricts, setLoadingDistricts] = useState(false);

  const [stats, setStats] = useState(null);
  const [loadingStats, setLoadingStats] = useState(true);

  const [points, setPoints] = useState([]);
  const [pagination, setPagination] = useState({
    page: 1,
    per_page: POINTS_PER_PAGE,
    total: 0,
    pages: 0,
    has_next: false,
    has_prev: false,
  });
  const [loadingPoints, setLoadingPoints] = useState(true);
  const [pointsError, setPointsError] = useState('');
  const [refreshKey, setRefreshKey] = useState(0);
  const [locationsVersion, setLocationsVersion] = useState(0);
  const [detailReloadVersion, setDetailReloadVersion] = useState(0);

  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [isLoginModalOpen, setIsLoginModalOpen] = useState(false);
  const [isRegisterModalOpen, setIsRegisterModalOpen] = useState(false);
  const [isAccountModalOpen, setIsAccountModalOpen] = useState(false);
  const [isAdminModalOpen, setIsAdminModalOpen] = useState(false);
  const [feedTargetPoint, setFeedTargetPoint] = useState(null);
  const [detailTargetPoint, setDetailTargetPoint] = useState(null);
  const [deleteTargetPoint, setDeleteTargetPoint] = useState(null);
  const [isDeletingPoint, setIsDeletingPoint] = useState(false);
  const [pollsPrefill, setPollsPrefill] = useState({ city: '', district: '', title: '' });
  const [vetsPrefill, setVetsPrefill] = useState({ city: '', district: '' });
  const [chatTargetCity, setChatTargetCity] = useState('');
  const [guideSpeciesTarget, setGuideSpeciesTarget] = useState('all');

  const [toast, setToast] = useState(null);
  const [currentUser, setCurrentUser] = useState(null);
  const [contributions, setContributions] = useState(() =>
    readVolunteerContributions(),
  );

  const isAdmin = currentUser?.role === 'admin';
  const adminUser = isAdmin ? currentUser : null;

  const debouncedSearch = useDebounce(filters.q, 300);

  const showToast = useCallback((message, type = 'info', title = '') => {
    setToast({
      id: Date.now(),
      type,
      title,
      message,
    });
  }, []);

  const clearToast = useCallback(() => {
    setToast(null);
  }, []);

  // Oturumda imzalı token varsa sayfa yenilendiğinde sunucu üzerinden doğrula
  useEffect(() => {
    let controller = null;

    const verifyAuthSession = () => {
      controller?.abort();
      const token = getAuthToken();
      if (!token) {
        setCurrentUser(null);
        return;
      }

      controller = new AbortController();
      fetchCurrentUser(controller.signal)
        .then((data) => {
          if (controller?.signal.aborted) return;
          setCurrentUser(data?.user || null);
        })
        .catch(() => {
          if (!controller?.signal.aborted) {
            setCurrentUser(null);
          }
        });
    };

    verifyAuthSession();
    window.addEventListener(AUTH_TOKEN_EVENT, verifyAuthSession);
    return () => {
      controller?.abort();
      window.removeEventListener(AUTH_TOKEN_EVENT, verifyAuthSession);
    };
  }, []);

  // İller ve genel istatistikleri ilk açılışta çek
  useEffect(() => {
    const controller = new AbortController();

    async function loadInitialMeta() {
      setLoadingCities(true);
      setLoadingStats(true);

      const [citiesResult, statsResult] = await Promise.allSettled([
        fetchCities(controller.signal),
        fetchStats(controller.signal),
      ]);

      if (controller.signal.aborted) return;

      if (citiesResult.status === 'fulfilled') {
        setCities(citiesResult.value);
      } else {
        showToast(extractErrorMessage(citiesResult.reason), 'error');
      }
      setLoadingCities(false);

      if (statsResult.status === 'fulfilled') {
        setStats(statsResult.value);
      }
      setLoadingStats(false);
    }

    loadInitialMeta();
    return () => controller.abort();
  }, [refreshKey, showToast]);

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
      .catch((error) => {
        if (!controller.signal.aborted && error.code !== 'ERR_CANCELED') {
          setDistricts([]);
          showToast(extractErrorMessage(error), 'error');
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setLoadingDistricts(false);
        }
      });

    return () => controller.abort();
  }, [filters.city, locationsVersion, showToast]);

  // Besleme noktalarını filtre + sayfalama ile canlı API'den çek
  useEffect(() => {
    if (activeTab !== 'points') return undefined;

    const controller = new AbortController();
    setLoadingPoints(true);
    setPointsError('');

    fetchPoints(
      {
        page,
        per_page: POINTS_PER_PAGE,
        city: filters.city,
        district: filters.district,
        status: filters.status,
        animal_type: filters.animal_type,
        q: debouncedSearch,
      },
      controller.signal,
    )
      .then((data) => {
        if (controller.signal.aborted) return;
        setPoints(data.items || []);
        setPagination(
          data.pagination || {
            page: 1,
            per_page: POINTS_PER_PAGE,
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
        setPointsError(msg);
        setPoints([]);
        showToast(msg, 'error', 'Veri alınamadı');
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setLoadingPoints(false);
        }
      });

    return () => controller.abort();
  }, [
    activeTab,
    page,
    filters.city,
    filters.district,
    filters.status,
    filters.animal_type,
    debouncedSearch,
    refreshKey,
    showToast,
  ]);

  const urgentNotesInView = useMemo(
    () =>
      points.reduce((sum, point) => sum + (point.urgent_note_count ?? 0), 0),
    [points],
  );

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
    setFilters(INITIAL_FILTERS);
    setPage(1);
    showToast('Tüm filtreler temizlendi.', 'info');
  }, [showToast]);

  const handlePageChange = useCallback((nextPage) => {
    setPage(nextPage);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const handleRefresh = useCallback(() => {
    setRefreshKey((prev) => prev + 1);
    showToast('Besleme noktaları yenileniyor...', 'info');
  }, [showToast]);

  const handleRequireAuth = useCallback(
    (reasonMessage = 'Bu işlem için lütfen giriş yapın.') => {
      setIsRegisterModalOpen(false);
      setIsLoginModalOpen(true);
      showToast(reasonMessage, 'info', 'Giriş Gerekli');
    },
    [showToast],
  );

  const handleNewPointClick = useCallback(() => {
    if (!currentUser) {
      handleRequireAuth('Yeni besleme noktası eklemek için lütfen giriş yapın.');
      return;
    }
    setIsAddModalOpen(true);
  }, [currentUser, handleRequireAuth]);

  const handleLoginClick = useCallback(() => {
    setIsRegisterModalOpen(false);
    setIsLoginModalOpen(true);
  }, []);

  const handleRegisterClick = useCallback(() => {
    setIsLoginModalOpen(false);
    setIsRegisterModalOpen(true);
  }, []);

  const handleAccountClick = useCallback(() => {
    setIsAccountModalOpen(true);
  }, []);

  const handleAdminClick = useCallback(() => {
    setIsAdminModalOpen(true);
  }, []);

  const handleAuthSuccess = useCallback(
    (response) => {
      const user = response?.user || null;
      if (user) {
        setCurrentUser(user);
      }
      const isRoleAdmin = user?.role === 'admin';
      showToast(
        response?.message ||
          (isRoleAdmin
            ? 'Yönetici girişi başarılı. Tüm sekmelerde moderasyon yetkisi aktif.'
            : 'Giriş başarılı. PatiNokta gönüllü oturumunuz açıldı.'),
        'success',
        isRoleAdmin ? 'Yönetici Girişi' : 'Hoş Geldiniz',
      );
    },
    [showToast],
  );

  const handleLogout = useCallback(async () => {
    try {
      await logoutUser();
    } catch {
      // Yerel token zaten temizlenir
    } finally {
      setCurrentUser(null);
      setDeleteTargetPoint(null);
      setIsAccountModalOpen(false);
      setIsAdminModalOpen(false);
      showToast('Oturumunuz güvenli şekilde kapatıldı.', 'info', 'Çıkış Yapıldı');
    }
  }, [showToast]);

  const handleRequestDeletePoint = useCallback((point) => {
    setDeleteTargetPoint(point);
  }, []);

  const handleConfirmDeletePoint = useCallback(async () => {
    if (!deleteTargetPoint || isDeletingPoint) return;
    setIsDeletingPoint(true);

    try {
      const response = await deletePoint(deleteTargetPoint.id);
      const shouldStepBack = points.length === 1 && page > 1;
      setPoints((prev) =>
        prev.filter((item) => item.id !== deleteTargetPoint.id),
      );
      setDetailTargetPoint((prev) =>
        prev && prev.id === deleteTargetPoint.id ? null : prev,
      );
      setDeleteTargetPoint(null);
      if (shouldStepBack) {
        setPage((prev) => Math.max(1, prev - 1));
      } else {
        setRefreshKey((prev) => prev + 1);
      }
      showToast(
        response?.message || 'Besleme noktası başarıyla silindi.',
        'success',
        'Nokta Silindi',
      );
    } catch (error) {
      showToast(extractErrorMessage(error), 'error', 'Nokta silinemedi');
    } finally {
      setIsDeletingPoint(false);
    }
  }, [deleteTargetPoint, isDeletingPoint, points.length, page, showToast]);

  const handleQuickFeedClick = useCallback(
    (point) => {
      if (!currentUser) {
        handleRequireAuth('Besleme bildirmek için lütfen giriş yapın.');
        return;
      }
      setFeedTargetPoint(point);
    },
    [currentUser, handleRequireAuth],
  );

  const handleSelectPoint = useCallback((point) => {
    setDetailTargetPoint(point);
  }, []);

  const handlePointCreated = useCallback(
    (response) => {
      const createdPoint = response?.point;
      const locationCreated = Boolean(response?.location_created);

      // Yeni eklenen nokta aktif filtrelerle gizleniyorsa çakışan filtreleri temizle
      if (createdPoint) {
        setFilters((prev) => {
          const next = { ...prev };
          let changed = false;

          if (prev.city && createdPoint.city && prev.city !== createdPoint.city) {
            next.city = '';
            next.district = '';
            changed = true;
          } else if (
            prev.district &&
            createdPoint.district &&
            prev.district.toLocaleLowerCase('tr-TR') !==
              createdPoint.district.toLocaleLowerCase('tr-TR')
          ) {
            next.district = '';
            changed = true;
          }

          if (prev.status === 'fed') {
            next.status = '';
            changed = true;
          }

          if (
            prev.animal_type &&
            createdPoint.animal_type &&
            prev.animal_type !== createdPoint.animal_type
          ) {
            next.animal_type = '';
            changed = true;
          }

          if (prev.q.trim()) {
            const needle = prev.q.trim().toLocaleLowerCase('tr-TR');
            const haystack = [
              createdPoint.title,
              createdPoint.city,
              createdPoint.district,
              createdPoint.neighborhood,
              createdPoint.address_note,
            ]
              .filter(Boolean)
              .join(' ')
              .toLocaleLowerCase('tr-TR');
            if (!haystack.includes(needle)) {
              next.q = '';
              changed = true;
            }
          }

          return changed ? next : prev;
        });
      }

      setPage(1);
      setActiveTab('points');
      setRefreshKey((prev) => prev + 1);
      if (locationCreated) {
        setLocationsVersion((prev) => prev + 1);
      }
      setContributions(recordVolunteerContribution('point'));

      showToast(
        locationCreated
          ? `"${createdPoint?.title || 'Yeni nokta'}" ve yeni konum bilgisi başarıyla kaydedildi.`
          : response?.message || 'Besleme noktası başarıyla eklendi.',
        'success',
        'Nokta Eklendi',
      );
    },
    [showToast],
  );

  const handlePointFed = useCallback(
    (response) => {
      const updatedPoint = response?.point;
      if (updatedPoint) {
        setPoints((prev) =>
          prev.map((item) =>
            item.id === updatedPoint.id
              ? {
                  ...item,
                  ...updatedPoint,
                  feeding_count: (item.feeding_count ?? 0) + 1,
                }
              : item,
          ),
        );
        setDetailTargetPoint((prev) =>
          prev && prev.id === updatedPoint.id
            ? {
                ...prev,
                ...updatedPoint,
                feeding_count: (prev.feeding_count ?? 0) + 1,
              }
            : prev,
        );
        setDetailReloadVersion((prev) => prev + 1);
      }

      setRefreshKey((prev) => prev + 1);
      setContributions(recordVolunteerContribution('feeding'));
      showToast(
        response?.message || 'Besleme kaydı oluşturuldu. Emeğiniz için teşekkürler!',
        'success',
        'Besleme Yapıldı',
      );
    },
    [showToast],
  );

  const handleNoteCreated = useCallback(
    (pointId, createdNote, serverMessage) => {
      const isUrgentNote = Boolean(createdNote?.is_urgent);
      setPoints((prev) =>
        prev.map((item) =>
          item.id === pointId
            ? {
                ...item,
                note_count: (item.note_count ?? 0) + 1,
                urgent_note_count:
                  (item.urgent_note_count ?? 0) + (isUrgentNote ? 1 : 0),
              }
            : item,
        ),
      );
      setDetailTargetPoint((prev) =>
        prev && prev.id === pointId
          ? {
              ...prev,
              note_count: (prev.note_count ?? 0) + 1,
              urgent_note_count:
                (prev.urgent_note_count ?? 0) + (isUrgentNote ? 1 : 0),
            }
          : prev,
      );
      setContributions(recordVolunteerContribution('note'));
      showToast(
        serverMessage ||
          (isUrgentNote
            ? 'Acil durum notu başarıyla eklendi.'
            : 'Gönüllü notu başarıyla eklendi.'),
        isUrgentNote ? 'warning' : 'success',
        isUrgentNote ? 'Acil Bildirim' : 'Not Eklendi',
      );
    },
    [showToast],
  );

  const handleNoteDeleted = useCallback(
    (pointId, deletedNote, serverMessage) => {
      const removedWasUrgent = Boolean(deletedNote?.is_urgent);
      setPoints((prev) =>
        prev.map((item) =>
          item.id === pointId
            ? {
                ...item,
                note_count: Math.max(0, (item.note_count ?? 1) - 1),
                urgent_note_count: Math.max(
                  0,
                  (item.urgent_note_count ?? 0) - (removedWasUrgent ? 1 : 0),
                ),
              }
            : item,
        ),
      );
      setDetailTargetPoint((prev) =>
        prev && prev.id === pointId
          ? {
              ...prev,
              note_count: Math.max(0, (prev.note_count ?? 1) - 1),
              urgent_note_count: Math.max(
                0,
                (prev.urgent_note_count ?? 0) - (removedWasUrgent ? 1 : 0),
              ),
            }
          : prev,
      );
      showToast(
        serverMessage || 'Gönüllü notu başarıyla silindi.',
        'success',
        'Not Silindi',
      );
    },
    [showToast],
  );

  const handlePollSupported = useCallback(() => {
    setContributions(recordVolunteerContribution('support'));
  }, []);

  const handleResetContributions = useCallback(() => {
    setContributions(resetVolunteerContributions());
    showToast('Bu cihazdaki gönüllü katkı sayacı sıfırlandı.', 'info');
  }, [showToast]);

  const handleOpenGuideForSpecies = useCallback((speciesId) => {
    setGuideSpeciesTarget(speciesId || 'all');
    setActiveTab('guides');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);
  const handleRefreshStats = useCallback(() => {
    fetchStats()
      .then((data) => setStats(data))
      .catch(() => {
        // İstatistik tazeleme hatası ana akışı kesmez
      });
  }, []);

  const handleSelectTab = useCallback((tab) => {
    setActiveTab(tab);
    if (tab !== 'polls') {
      setPollsPrefill({ city: '', district: '', title: '' });
    }
    if (tab !== 'vets') {
      setVetsPrefill({ city: '', district: '' });
    }
    if (tab !== 'chat') {
      setChatTargetCity('');
    }
  }, []);

  const handleNavigateToChatFromPoll = useCallback(
    (city) => {
      setChatTargetCity(city || 'Genel');
      setActiveTab('chat');
      showToast(
        city
          ? `${city} sohbet odası koordinasyon için açıldı.`
          : 'Gönüllü sohbet odası açıldı.',
        'info',
        'Sohbet Koordinasyonu',
      );
    },
    [showToast],
  );

  const handleNavigateToPollsFromPoint = useCallback(
    (point) => {
      setDetailTargetPoint(null);
      setPollsPrefill({
        city: point.city || '',
        district: point.district || '',
        title: point.title ? `${point.title} – Tedavi Desteği` : '',
      });
      setActiveTab('polls');
      showToast(
        `${point.city} / ${point.district} – "${point.title}" için Tedavi Anketleri sekmesine geçildi.`,
        'warning',
        'Tedavi Destek Anketi',
      );
    },
    [showToast],
  );

  const handleNavigateToVetsFromPoint = useCallback(
    (point) => {
      setDetailTargetPoint(null);
      setVetsPrefill({
        city: point.city || '',
        district: point.district || '',
      });
      setActiveTab('vets');
      showToast(
        `${point.city} / ${point.district} bölgesi için Belediye Veterinerleri sekmesine geçildi.`,
        'info',
        'Belediye Veterinerleri',
      );
    },
    [showToast],
  );

  const hasActiveFilters = Boolean(
    filters.city ||
      filters.district ||
      filters.q.trim() ||
      filters.status ||
      filters.animal_type,
  );

  return (
    <div className="patinokta-mesh-bg flex min-h-screen flex-col text-slate-900">
      <Navbar
        activeTab={activeTab}
        onSelectTab={handleSelectTab}
        onNewPointClick={handleNewPointClick}
        onLoginClick={handleLoginClick}
        onRegisterClick={handleRegisterClick}
        onLogoutClick={handleLogout}
        onAccountClick={handleAccountClick}
        onAdminClick={handleAdminClick}
        currentUser={currentUser}
        openPollsCount={stats?.open_polls ?? 0}
      />

      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 lg:px-8">
        {activeTab === 'points' && (
          <div className="space-y-6">
            {/* Mevsimsel Acil Hatırlatma Şeridi (Kapatılabilir) */}
            <SeasonalAlertBanner
              onOpenGuides={() => handleSelectTab('guides')}
            />

            {/* Üst Tanıtım Başlığı */}
            <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
              <div>
                <div className="flex flex-wrap items-center gap-2.5">
                  <h1 className="text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">
                    Besleme Noktaları
                  </h1>
                  {adminUser && (
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-200 bg-[#FFFBEB] px-3 py-1 text-xs font-bold text-[#B45309]">
                      <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Yönetici Modu Aktif</span>
                    </span>
                  )}
                </div>
                <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-slate-600">
                  Türkiye genelindeki sokak hayvanı besleme noktalarının anlık
                  durumunu takip edin, bölgenizdeki ihtiyaçlara hızla ulaşın.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2.5 self-start sm:self-auto">
                <button
                  type="button"
                  onClick={handleRefresh}
                  disabled={loadingPoints}
                  className="inline-flex min-h-[44px] shrink-0 items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white/95 px-4 py-2 text-sm font-semibold text-slate-700 shadow-card transition-colors hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  <RefreshCw
                    className={`h-4 w-4 ${loadingPoints ? 'animate-spin text-[#087E8B]' : 'text-slate-500'}`}
                    aria-hidden="true"
                  />
                  <span>Listeyi Yenile</span>
                </button>

                <button
                  type="button"
                  onClick={handleNewPointClick}
                  className="inline-flex min-h-[44px] shrink-0 items-center justify-center gap-2 rounded-xl bg-[#15803D] px-4 py-2 text-sm font-bold text-white shadow-sm transition-colors hover:bg-[#166534]"
                >
                  <Plus className="h-4 w-4" aria-hidden="true" />
                  <span>Yeni Besleme Noktası</span>
                </button>
              </div>
            </div>

            {/* 4 Özet İstatistik Kartı */}
            <StatsBar
              stats={stats}
              isLoading={loadingStats}
              activeStatusFilter={filters.status}
              urgentNotesInView={urgentNotesInView}
              onSelectStatusFilter={(statusValue) =>
                handleFilterChange('status', statusValue)
              }
              onOpenPollsTab={() => setActiveTab('polls')}
            />

            {/* Gönüllü Katkı Özeti Rozet Kartı */}
            <VolunteerContributionBadge
              contributions={contributions}
              onReset={handleResetContributions}
            />

            {/* Filtre ve Arama Çubuğu */}
            <FilterBar
              cities={cities}
              districts={districts}
              loadingCities={loadingCities}
              loadingDistricts={loadingDistricts}
              filters={filters}
              onChangeFilter={handleFilterChange}
              onResetFilters={handleResetFilters}
              totalResults={pagination.total}
              isFetching={loadingPoints}
            />

            {/* Besleme Noktaları Izgarası */}
            <section aria-label="Besleme noktaları listesi">
              {loadingPoints ? (
                <SkeletonCard count={6} />
              ) : pointsError ? (
                <EmptyState
                  icon={AlertTriangle}
                  title="Besleme noktaları yüklenemedi"
                  description={pointsError}
                  actionLabel="Tekrar Dene"
                  onAction={handleRefresh}
                />
              ) : points.length === 0 ? (
                <EmptyState
                  icon={PawPrint}
                  title={
                    hasActiveFilters
                      ? 'Filtrelere uygun nokta bulunamadı'
                      : 'Henüz besleme noktası eklenmemiş'
                  }
                  description={
                    hasActiveFilters
                      ? 'Seçtiğiniz il, ilçe veya arama kriterleriyle eşleşen besleme noktası yok. Filtreleri sıfırlayarak tüm noktaları görüntüleyebilirsiniz.'
                      : 'Türkiye genelinde ilk besleme noktasını ekleyerek gönüllü dayanışmasını başlatabilirsiniz.'
                  }
                  actionLabel={
                    hasActiveFilters ? 'Filtreleri Temizle' : 'Yeni Nokta Ekle'
                  }
                  onAction={
                    hasActiveFilters ? handleResetFilters : handleNewPointClick
                  }
                />
              ) : (
                <>
                  <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
                    {points.map((point) => (
                      <PointCard
                        key={point.id}
                        point={point}
                        onSelectPoint={handleSelectPoint}
                        onQuickFeedClick={handleQuickFeedClick}
                        currentUser={currentUser}
                        isAdmin={Boolean(adminUser)}
                        onDeletePoint={handleRequestDeletePoint}
                      />
                    ))}
                  </div>

                  <Pagination
                    pagination={pagination}
                    onPageChange={handlePageChange}
                  />
                </>
              )}
            </section>
          </div>
        )}

        {activeTab === 'chat' && (
          <Suspense fallback={<SkeletonCard count={3} />}>
            <ChatPage
              cities={cities}
              loadingCities={loadingCities}
              defaultCity={chatTargetCity || filters.city}
              targetRoom={chatTargetCity}
              currentUser={currentUser}
              defaultNickname={currentUser?.name || ''}
              isAdmin={isAdmin}
              onRequireAuth={handleRequireAuth}
              onShowToast={showToast}
            />
          </Suspense>
        )}

        {activeTab === 'polls' && (
          <Suspense fallback={<SkeletonCard count={6} ariaLabel="Tedavi destek anketleri yükleniyor" />}>
            <TreatmentPollsPage
              cities={cities}
              loadingCities={loadingCities}
              defaultCity={pollsPrefill.city}
              defaultDistrict={pollsPrefill.district}
              prefillPointTitle={pollsPrefill.title}
              currentUser={currentUser}
              defaultVolunteerName={currentUser?.name || ''}
              isAdmin={isAdmin}
              onRequireAuth={handleRequireAuth}
              onShowToast={showToast}
              onStatsChanged={handleRefreshStats}
              onPollSupported={handlePollSupported}
              onNavigateToChat={handleNavigateToChatFromPoll}
            />
          </Suspense>
        )}

        {activeTab === 'vets' && (
          <Suspense fallback={<SkeletonCard count={6} ariaLabel="Belediye veterinerleri yükleniyor" />}>
            <VetContactsPage
              cities={cities}
              loadingCities={loadingCities}
              defaultCity={vetsPrefill.city}
              defaultDistrict={vetsPrefill.district}
              isAdmin={Boolean(adminUser)}
              onShowToast={showToast}
              onStatsChanged={handleRefreshStats}
            />
          </Suspense>
        )}

        {activeTab === 'guides' && (
          <Suspense fallback={<SkeletonCard count={4} ariaLabel="Bakım ve beslenme rehberi yükleniyor" />}>
            <GuidesPage
              initialSpecies={guideSpeciesTarget}
              onSelectSpecies={setGuideSpeciesTarget}
              onNavigateToVets={() => handleSelectTab('vets')}
            />
          </Suspense>
        )}

        {/* Alt Hızlı Erişim Çubuğu: 5 Hayvan Türü Bakım & İlk Yardım Rehberi */}
        <section
          aria-label="Bakım rehberi hızlı tür erişimi"
          className="mt-10 rounded-2xl border border-teal-200/70 bg-white/90 p-4 shadow-card backdrop-blur-sm sm:px-5"
        >
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex items-center gap-2.5">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#0B3954] text-[#FFB703]">
                <BookOpen className="h-4 w-4" aria-hidden="true" />
              </span>
              <div>
                <h2 className="text-xs font-extrabold uppercase tracking-wider text-[#0B3954] sm:text-sm">
                  Bakım &amp; Beslenme Rehberi Hızlı Erişim
                </h2>
                <p className="text-xs text-slate-600">
                  Sokaktaki dostlarımız için türe göre ilk yardım ve güvenli beslenme kılavuzunu inceleyin:
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {QUICK_CARE_SPECIES.map((sp) => {
                const SpIcon = sp.icon;
                const isCurrent =
                  activeTab === 'guides' && guideSpeciesTarget === sp.id;
                return (
                  <button
                    key={sp.id}
                    type="button"
                    onClick={() => handleOpenGuideForSpecies(sp.id)}
                    className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-bold transition-all ${
                      isCurrent
                        ? 'border-[#0B3954] bg-[#0B3954] text-[#FFB703] shadow-sm'
                        : 'border-slate-200 bg-white text-slate-800 hover:border-[#087E8B] hover:bg-teal-50/60 hover:text-[#0B3954]'
                    }`}
                  >
                    <SpIcon className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>{sp.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </section>
      </main>

      <footer className="mt-8 border-t border-slate-200/80 bg-[#0B3954] text-slate-200">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-2 px-4 py-5 text-xs sm:flex-row sm:px-6 lg:px-8">
          <p className="font-semibold text-white">
            PatiNokta · Sokak Hayvanları İçin Gönüllü Dayanışma Platformu
          </p>
          <p className="text-teal-100/85">
            Besleme durumları her {stats?.feeding_reset_hours ?? 12} saatte bir
            otomatik olarak güncellenir.
          </p>
        </div>
      </footer>

      <AddPointModal
        isOpen={isAddModalOpen}
        onClose={() => setIsAddModalOpen(false)}
        cities={cities}
        loadingCities={loadingCities}
        defaultCity={filters.city}
        defaultDistrict={filters.district}
        onSuccess={handlePointCreated}
      />

      <FeedModal
        isOpen={Boolean(feedTargetPoint)}
        onClose={() => setFeedTargetPoint(null)}
        point={feedTargetPoint}
        currentUser={currentUser}
        defaultVolunteerName={currentUser?.name || ''}
        onSuccess={handlePointFed}
      />

      <PointDetailModal
        isOpen={Boolean(detailTargetPoint) && !feedTargetPoint && !deleteTargetPoint}
        onClose={() => setDetailTargetPoint(null)}
        point={detailTargetPoint}
        reloadVersion={detailReloadVersion}
        currentUser={currentUser}
        defaultAuthorName={currentUser?.name || ''}
        isAdmin={isAdmin}
        onRequireAuth={handleRequireAuth}
        onOpenFeed={(point) => handleQuickFeedClick(point)}
        onDeletePoint={handleRequestDeletePoint}
        onNoteCreated={handleNoteCreated}
        onNoteDeleted={handleNoteDeleted}
        onShowToast={showToast}
        onNavigateToPolls={handleNavigateToPollsFromPoint}
        onNavigateToVets={handleNavigateToVetsFromPoint}
      />

      <LoginModal
        isOpen={isLoginModalOpen}
        onClose={() => setIsLoginModalOpen(false)}
        onSuccess={handleAuthSuccess}
        onSwitchToRegister={handleRegisterClick}
      />

      <RegisterModal
        isOpen={isRegisterModalOpen}
        onClose={() => setIsRegisterModalOpen(false)}
        onSuccess={handleAuthSuccess}
        onSwitchToLogin={handleLoginClick}
      />

      <AccountModal
        isOpen={isAccountModalOpen}
        onClose={() => setIsAccountModalOpen(false)}
        currentUser={currentUser}
        onUserUpdated={(updatedUser) => {
          if (updatedUser) setCurrentUser(updatedUser);
          setRefreshKey((prev) => prev + 1);
        }}
        onLogout={handleLogout}
        onShowToast={showToast}
        onStatsChanged={() => {
          handleRefreshStats();
          setRefreshKey((prev) => prev + 1);
        }}
        onNavigateToPolls={() => handleSelectTab('polls')}
      />

      <AdminLoginModal
        isOpen={isAdminModalOpen}
        onClose={() => setIsAdminModalOpen(false)}
        adminUser={adminUser}
        onLoginSuccess={handleAuthSuccess}
        onLogoutSuccess={handleLogout}
      />

      {/* Yönetici Besleme Noktası Silme Onay Modalı */}
      <Modal
        isOpen={Boolean(deleteTargetPoint)}
        onClose={() => !isDeletingPoint && setDeleteTargetPoint(null)}
        title="Besleme Noktasını Sil"
        subtitle="Bu işlem geri alınamaz. Nokta ile birlikte tüm besleme geçmişi ve gönüllü notları kalıcı olarak silinecektir."
        icon={Trash2}
        iconClassName="bg-[#FEF2F2] text-[#DC2626] border-red-200"
        size="md"
        disableClose={isDeletingPoint}
        footer={
          <div className="flex flex-col-reverse gap-2.5 sm:flex-row sm:justify-end">
            <button
              type="button"
              onClick={() => setDeleteTargetPoint(null)}
              disabled={isDeletingPoint}
              className="inline-flex min-h-[44px] items-center justify-center rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-50"
            >
              Vazgeç
            </button>
            <button
              type="button"
              onClick={handleConfirmDeletePoint}
              disabled={isDeletingPoint}
              className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-[#DC2626] px-5 py-2 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-red-700 disabled:opacity-60"
            >
              {isDeletingPoint ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  <span>Siliniyor...</span>
                </>
              ) : (
                <>
                  <Trash2 className="h-4 w-4" aria-hidden="true" />
                  <span>Evet, Noktayı Sil</span>
                </>
              )}
            </button>
          </div>
        }
      >
        {deleteTargetPoint && (
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-sm">
            <p className="font-bold text-slate-900">{deleteTargetPoint.title}</p>
            <p className="mt-1 text-xs font-medium text-slate-600">
              {deleteTargetPoint.city} / {deleteTargetPoint.district} ·{' '}
              {deleteTargetPoint.neighborhood}
            </p>
          </div>
        )}
      </Modal>

      <Toast toast={toast} onClose={clearToast} />
    </div>
  );
}
