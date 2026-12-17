import { lazy, Suspense, useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  BookOpen,
  PawPrint,
  RefreshCw,
} from 'lucide-react';
import AddPointModal from './components/AddPointModal';
import EmptyState from './components/EmptyState';
import FeedModal from './components/FeedModal';
import FilterBar from './components/FilterBar';
import Navbar from './components/Navbar';
import Pagination from './components/Pagination';
import PointCard from './components/PointCard';
import PointDetailModal from './components/PointDetailModal';
import SkeletonCard from './components/SkeletonCard';
import StatsBar from './components/StatsBar';
import TabPlaceholder from './components/TabPlaceholder';
import Toast from './components/Toast';
import { useDebounce } from './hooks/useDebounce';
import {
  ADMIN_TOKEN_EVENT,
  extractErrorMessage,
  fetchAdminMe,
  fetchCities,
  fetchDistricts,
  fetchPoints,
  fetchStats,
  getAdminToken,
} from './services/api';

const ChatPage = lazy(() => import('./pages/ChatPage'));
const TreatmentPollsPage = lazy(() => import('./pages/TreatmentPollsPage'));
const VetContactsPage = lazy(() => import('./pages/VetContactsPage'));

const INITIAL_FILTERS = {
  city: '',
  district: '',
  q: '',
  status: '',
  animal_type: '',
};

const POINTS_PER_PAGE = 9;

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
  const [feedTargetPoint, setFeedTargetPoint] = useState(null);
  const [detailTargetPoint, setDetailTargetPoint] = useState(null);
  const [pollsPrefill, setPollsPrefill] = useState({ city: '', district: '', title: '' });
  const [vetsPrefill, setVetsPrefill] = useState({ city: '', district: '' });

  const [toast, setToast] = useState(null);
  const [adminUser, setAdminUser] = useState(null);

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

  // Oturumda yönetici tokenı varsa sunucu üzerinden doğrula
  useEffect(() => {
    let controller = null;

    const verifyAdminSession = () => {
      controller?.abort();
      const token = getAdminToken();
      if (!token) {
        setAdminUser(null);
        return;
      }

      controller = new AbortController();
      fetchAdminMe(controller.signal)
        .then((data) => {
          if (controller?.signal.aborted) return;
          const user = data?.user;
          setAdminUser(user && user.role === 'admin' ? user : null);
        })
        .catch(() => {
          if (!controller?.signal.aborted) {
            setAdminUser(null);
          }
        });
    };

    verifyAdminSession();
    window.addEventListener(ADMIN_TOKEN_EVENT, verifyAdminSession);
    return () => {
      controller?.abort();
      window.removeEventListener(ADMIN_TOKEN_EVENT, verifyAdminSession);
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

  const handleNewPointClick = useCallback(() => {
    setIsAddModalOpen(true);
  }, []);

  const handleAdminClick = useCallback(() => {
    showToast(
      'Yönetici girişi ve moderasyon paneli Faz 9 kapsamında aktif edilecektir.',
      'info',
      'Yönetici Paneli',
    );
  }, [showToast]);

  const handleQuickFeedClick = useCallback((point) => {
    setFeedTargetPoint(point);
  }, []);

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
  }, []);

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
    <div className="flex min-h-screen flex-col bg-[#F8FAFC] text-slate-900">
      <Navbar
        activeTab={activeTab}
        onSelectTab={handleSelectTab}
        onNewPointClick={handleNewPointClick}
        onAdminClick={handleAdminClick}
        openPollsCount={stats?.open_polls ?? 0}
      />

      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 lg:px-8">
        {activeTab === 'points' && (
          <div className="space-y-6">
            {/* Üst Tanıtım Başlığı */}
            <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
              <div>
                <h1 className="text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">
                  Besleme Noktaları
                </h1>
                <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-slate-600">
                  Türkiye genelindeki sokak hayvanı besleme noktalarının anlık
                  durumunu takip edin, bölgenizdeki ihtiyaçlara hızla ulaşın.
                </p>
              </div>

              <button
                type="button"
                onClick={handleRefresh}
                disabled={loadingPoints}
                className="inline-flex min-h-[44px] shrink-0 items-center justify-center gap-2 self-start rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 shadow-card transition-colors hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-60 sm:self-auto"
              >
                <RefreshCw
                  className={`h-4 w-4 ${loadingPoints ? 'animate-spin text-[#15803D]' : 'text-slate-500'}`}
                  aria-hidden="true"
                />
                <span>Listeyi Yenile</span>
              </button>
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
              defaultCity={filters.city}
              isAdmin={Boolean(adminUser)}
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
              isAdmin={Boolean(adminUser)}
              onShowToast={showToast}
              onStatsChanged={handleRefreshStats}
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
              onShowToast={showToast}
            />
          </Suspense>
        )}

        {activeTab === 'guides' && (
          <TabPlaceholder
            icon={BookOpen}
            badge="Faz 9 · Bilinçli Bakım & Beslenme"
            title="Bakım & Beslenme Rehberi"
            description="Yavru kedi/köpek ilk yardım ve bakım adımları, sokak hayvanları için güvenli ve yasaklı yiyecekler listesi ile mevsimsel uyarılar bu sekmede sunulacaktır."
            accentClass="bg-[#F0FDF4] text-[#15803D] border-green-200"
            highlights={[
              'Güvenli ✅ ve Yasaklı ⛔ yiyecekler hızlı rehberi',
              'Yavru kedi ve köpek acil bakım yönergeleri',
              'Yaz sıcakları ve kış soğukları için mevsimsel uyarılar',
            ]}
            onBackToPoints={() => setActiveTab('points')}
          />
        )}
      </main>

      <footer className="mt-12 border-t border-slate-200 bg-white">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-2 px-4 py-5 text-xs text-slate-500 sm:flex-row sm:px-6 lg:px-8">
          <p className="font-medium text-slate-600">
            PatiNokta · Sokak Hayvanları İçin Gönüllü Dayanışma Platformu
          </p>
          <p>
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
        onSuccess={handlePointFed}
      />

      <PointDetailModal
        isOpen={Boolean(detailTargetPoint) && !feedTargetPoint}
        onClose={() => setDetailTargetPoint(null)}
        point={detailTargetPoint}
        reloadVersion={detailReloadVersion}
        onOpenFeed={(point) => setFeedTargetPoint(point)}
        onNoteCreated={handleNoteCreated}
        onNavigateToPolls={handleNavigateToPollsFromPoint}
        onNavigateToVets={handleNavigateToVetsFromPoint}
      />

      <Toast toast={toast} onClose={clearToast} />
    </div>
  );
}
