import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  ArrowDown,
  Globe,
  Loader2,
  MapPin,
  MessageCircle,
  PauseCircle,
  RefreshCw,
  Search,
  Send,
  ShieldCheck,
  Trash2,
  User,
  Wifi,
  X,
} from 'lucide-react';
import EmptyState from '../components/EmptyState';
import Modal from '../components/Modal';
import { useDebounce } from '../hooks/useDebounce';
import {
  deleteChatMessage,
  extractErrorMessage,
  fetchChatMessages,
  sendChatMessage,
} from '../services/api';
import {
  formatClockTime,
  formatDateSeparator,
  formatDateTime,
  formatRelativeTime,
  stripHtmlTags,
} from '../utils/formatters';

const GENERAL_ROOM = 'Genel';
const GENERAL_ROOM_LABEL = 'Türkiye Geneli';
const POLL_INTERVAL_MS = 6000;
const FETCH_LIMIT = 50;
const MAX_NICKNAME_LENGTH = 100;
const MIN_NICKNAME_LENGTH = 2;
const MAX_MESSAGE_LENGTH = 500;
const NEAR_BOTTOM_THRESHOLD_PX = 160;
const NICKNAME_STORAGE_KEY = 'patinokta_volunteer_nickname';
const SESSION_SENT_IDS_KEY = 'patinokta_chat_sent_ids';

function normalizeTr(value) {
  return typeof value === 'string'
    ? value.trim().toLocaleLowerCase('tr-TR')
    : '';
}

function readStoredNickname() {
  try {
    return localStorage.getItem(NICKNAME_STORAGE_KEY) || '';
  } catch {
    return '';
  }
}

function writeStoredNickname(value) {
  try {
    if (value) {
      localStorage.setItem(NICKNAME_STORAGE_KEY, value);
    } else {
      localStorage.removeItem(NICKNAME_STORAGE_KEY);
    }
  } catch {
    // Tarayıcı depolama erişimi kısıtlıysa sessizce devam et
  }
}

function readSessionSentIds() {
  try {
    const raw = sessionStorage.getItem(SESSION_SENT_IDS_KEY);
    if (!raw) return new Set();
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return new Set();
    return new Set(parsed.filter((item) => typeof item === 'number'));
  } catch {
    return new Set();
  }
}

function persistSessionSentIds(idSet) {
  try {
    const trimmed = Array.from(idSet).slice(-200);
    sessionStorage.setItem(SESSION_SENT_IDS_KEY, JSON.stringify(trimmed));
  } catch {
    // Tarayıcı depolama erişimi kısıtlıysa sessizce devam et
  }
}

function mergeUniqueMessages(existing, incoming) {
  if (!incoming || incoming.length === 0) return existing;
  const seen = new Set(existing.map((item) => item.id));
  const additions = incoming.filter((item) => item && !seen.has(item.id));
  if (additions.length === 0) return existing;
  return [...existing, ...additions].sort((a, b) => a.id - b.id);
}

function ChatMessageSkeleton() {
  return (
    <div
      className="flex flex-col gap-4 py-2"
      aria-busy="true"
      aria-label="Mesajlar yükleniyor"
    >
      {[
        { align: 'start', width: 'w-3/4 sm:w-2/3' },
        { align: 'end', width: 'w-2/3 sm:w-1/2' },
        { align: 'start', width: 'w-4/5 sm:w-3/5' },
        { align: 'end', width: 'w-1/2 sm:w-2/5' },
      ].map((item, idx) => (
        <div
          key={idx}
          className={`flex flex-col ${item.align === 'end' ? 'items-end' : 'items-start'}`}
        >
          <div className="mb-1.5 h-3 w-28 animate-pulse rounded bg-slate-200" />
          <div
            className={`h-16 animate-pulse rounded-2xl ${item.width} ${
              item.align === 'end' ? 'bg-green-100' : 'bg-slate-200/80'
            }`}
          />
        </div>
      ))}
    </div>
  );
}

export default function ChatPage({
  cities = [],
  loadingCities = false,
  defaultCity = '',
  targetRoom = '',
  defaultNickname = '',
  isAdmin = false,
  onShowToast,
}) {
  const roomSelectId = useId();
  const roomSearchId = useId();
  const nicknameId = useId();
  const messageId = useId();

  const [selectedRoom, setSelectedRoom] = useState(
    () => targetRoom || defaultCity || GENERAL_ROOM,
  );
  const [roomSearch, setRoomSearch] = useState('');
  const debouncedRoomSearch = useDebounce(roomSearch, 300);

  const [messages, setMessages] = useState([]);
  const [loadingMessages, setLoadingMessages] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isPageVisible, setIsPageVisible] = useState(() =>
    typeof document === 'undefined'
      ? true
      : document.visibilityState === 'visible',
  );
  const [reloadTick, setReloadTick] = useState(0);
  const [nowTick, setNowTick] = useState(0);

  const [nickname, setNickname] = useState(
    () => defaultNickname || readStoredNickname(),
  );
  const [messageText, setMessageText] = useState('');
  const [formError, setFormError] = useState('');
  const [nicknameError, setNicknameError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [sentMessageIds, setSentMessageIds] = useState(() =>
    readSessionSentIds(),
  );
  const [hasUnreadBelow, setHasUnreadBelow] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const messagesContainerRef = useRef(null);
  const messageInputRef = useRef(null);
  const lastIdRef = useRef(null);
  const knownIdsRef = useRef(new Set());
  const activeRoomRef = useRef(selectedRoom);
  const isPollingRef = useRef(false);
  const pendingScrollRef = useRef(null); // 'instant' | 'smooth' | null
  const isNearBottomRef = useRef(true);

  useEffect(() => {
    activeRoomRef.current = selectedRoom;
  }, [selectedRoom]);

  // Tedavi anketi gibi başka bir sekmeden doğrudan il odasına yönlendirilirse odayı aç
  useEffect(() => {
    if (targetRoom) {
      setSelectedRoom(targetRoom);
    }
  }, [targetRoom]);

  // Kullanıcı giriş yaptığında adını sohbet takma adı alanına otomatik doldur (düzenlenebilir)
  useEffect(() => {
    if (defaultNickname) {
      setNickname(defaultNickname);
    }
  }, [defaultNickname]);

  // Eğer iller yüklendikten sonra seçili oda listede yoksa Genel odaya dön
  useEffect(() => {
    if (
      selectedRoom !== GENERAL_ROOM &&
      cities.length > 0 &&
      !cities.includes(selectedRoom)
    ) {
      setSelectedRoom(GENERAL_ROOM);
    }
  }, [cities, selectedRoom]);

  // Göreceli zaman etiketlerini 30 sn'de bir hafifçe yenile
  useEffect(() => {
    const timer = window.setInterval(() => {
      setNowTick((prev) => prev + 1);
    }, 30000);
    return () => window.clearInterval(timer);
  }, []);

  // Sekme görünürlüğünü takip et (arka plandayken polling duraklatılır)
  useEffect(() => {
    const handleVisibilityChange = () => {
      setIsPageVisible(document.visibilityState === 'visible');
    };
    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () =>
      document.removeEventListener('visibilitychange', handleVisibilityChange);
  }, []);

  const filteredCities = useMemo(() => {
    const needle = normalizeTr(debouncedRoomSearch);
    if (!needle) return cities;
    return cities.filter((city) => normalizeTr(city).includes(needle));
  }, [cities, debouncedRoomSearch]);

  const scrollToBottom = useCallback((behavior = 'smooth') => {
    const container = messagesContainerRef.current;
    if (!container) return;
    container.scrollTo({
      top: container.scrollHeight,
      behavior,
    });
    isNearBottomRef.current = true;
    setHasUnreadBelow(false);
    setUnreadCount(0);
  }, []);

  const handleMessagesScroll = useCallback(() => {
    const container = messagesContainerRef.current;
    if (!container) return;
    const distanceFromBottom =
      container.scrollHeight - container.scrollTop - container.clientHeight;
    const nearBottom = distanceFromBottom <= NEAR_BOTTOM_THRESHOLD_PX;
    isNearBottomRef.current = nearBottom;
    if (nearBottom) {
      setHasUnreadBelow(false);
      setUnreadCount(0);
    }
  }, []);

  // Mesajlar güncellendiğinde bekleyen otomatik kaydırmayı çalıştır
  useEffect(() => {
    if (!pendingScrollRef.current) return;
    const behavior = pendingScrollRef.current;
    pendingScrollRef.current = null;
    requestAnimationFrame(() => {
      scrollToBottom(behavior);
    });
  }, [messages, scrollToBottom]);

  // Oda değiştiğinde veya manuel tam yenilemede son mesajları yükle
  useEffect(() => {
    const controller = new AbortController();
    setLoadingMessages(true);
    setLoadError('');
    setMessages([]);
    setHasUnreadBelow(false);
    setUnreadCount(0);
    lastIdRef.current = null;
    knownIdsRef.current = new Set();
    isNearBottomRef.current = true;

    fetchChatMessages(
      { room_city: selectedRoom, limit: FETCH_LIMIT },
      controller.signal,
    )
      .then((data) => {
        if (controller.signal.aborted) return;
        const incoming = Array.isArray(data?.messages) ? data.messages : [];
        knownIdsRef.current = new Set(incoming.map((item) => item.id));
        setMessages(incoming);
        const lastId =
          typeof data?.last_id === 'number'
            ? data.last_id
            : incoming.length > 0
              ? incoming[incoming.length - 1].id
              : 0;
        lastIdRef.current = lastId;
        pendingScrollRef.current = 'instant';
      })
      .catch((error) => {
        if (controller.signal.aborted || error.code === 'ERR_CANCELED') return;
        const msg = extractErrorMessage(error);
        setLoadError(msg);
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setLoadingMessages(false);
          setIsRefreshing(false);
        }
      });

    return () => controller.abort();
  }, [selectedRoom, reloadTick]);

  // Yeni mesajları after_id üzerinden çeken hafif fonksiyon
  const pollNewMessages = useCallback(
    async (room, signal, { silent = true } = {}) => {
      if (isPollingRef.current) return;
      isPollingRef.current = true;
      if (!silent) setIsRefreshing(true);

      try {
        const afterId =
          typeof lastIdRef.current === 'number' ? lastIdRef.current : 0;
        const data = await fetchChatMessages(
          { room_city: room, after_id: afterId, limit: FETCH_LIMIT },
          signal,
        );

        if (signal?.aborted || activeRoomRef.current !== room) return;
        const incoming = Array.isArray(data?.messages) ? data.messages : [];

        if (typeof data?.last_id === 'number') {
          lastIdRef.current = Math.max(lastIdRef.current ?? 0, data.last_id);
        }

        if (incoming.length > 0) {
          const newestId = incoming[incoming.length - 1].id;
          lastIdRef.current = Math.max(lastIdRef.current ?? 0, newestId);

          const freshMessages = incoming.filter(
            (item) => item && !knownIdsRef.current.has(item.id),
          );

          if (freshMessages.length > 0) {
            freshMessages.forEach((item) => knownIdsRef.current.add(item.id));
            if (isNearBottomRef.current) {
              pendingScrollRef.current = 'smooth';
            } else {
              setHasUnreadBelow(true);
              setUnreadCount((prev) => prev + freshMessages.length);
            }
            setMessages((prev) => mergeUniqueMessages(prev, freshMessages));
          }
        }
      } catch (error) {
        if (signal?.aborted || error.code === 'ERR_CANCELED') return;
        if (!silent) {
          onShowToast?.(extractErrorMessage(error), 'error', 'Yenilenemedi');
        }
      } finally {
        isPollingRef.current = false;
        if (!silent && !signal?.aborted) {
          setIsRefreshing(false);
        }
      }
    },
    [onShowToast],
  );

  // Periyodik polling (6 sn); sekme arka plandaysa veya ilk yükleme sürüyorsa duraklat
  useEffect(() => {
    if (loadingMessages || loadError || !isPageVisible) {
      return undefined;
    }

    const controller = new AbortController();

    const intervalId = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        pollNewMessages(selectedRoom, controller.signal, { silent: true });
      }
    }, POLL_INTERVAL_MS);

    return () => {
      window.clearInterval(intervalId);
      controller.abort();
    };
  }, [selectedRoom, loadingMessages, loadError, isPageVisible, pollNewMessages]);

  // Sekme arka plandan ön plana döndüğünde tek seferlik hızlı senkronizasyon
  const wasHiddenRef = useRef(false);
  useEffect(() => {
    if (!isPageVisible) {
      wasHiddenRef.current = true;
      return undefined;
    }
    if (wasHiddenRef.current && !loadingMessages && !loadError) {
      wasHiddenRef.current = false;
      const controller = new AbortController();
      pollNewMessages(selectedRoom, controller.signal, { silent: true });
      return () => controller.abort();
    }
    wasHiddenRef.current = false;
    return undefined;
  }, [isPageVisible, loadingMessages, loadError, selectedRoom, pollNewMessages]);

  const handleRoomChange = useCallback((nextRoom) => {
    if (!nextRoom || nextRoom === selectedRoom) return;
    setSelectedRoom(nextRoom);
    setFormError('');
  }, [selectedRoom]);

  const handleManualRefresh = useCallback(() => {
    if (loadError) {
      setIsRefreshing(true);
      setReloadTick((prev) => prev + 1);
      return;
    }
    pollNewMessages(selectedRoom, undefined, { silent: false });
  }, [loadError, pollNewMessages, selectedRoom]);

  const handleNicknameChange = (event) => {
    const value = event.target.value;
    setNickname(value);
    writeStoredNickname(value);
    if (nicknameError) setNicknameError('');
  };

  const handleMessageChange = (event) => {
    const value = event.target.value.slice(0, MAX_MESSAGE_LENGTH);
    setMessageText(value);
    if (formError) setFormError('');
  };

  const handleSendMessage = async (event) => {
    event?.preventDefault();
    if (isSubmitting) return;

    const cleanNickname = stripHtmlTags(nickname);
    const cleanMessage = stripHtmlTags(messageText);

    let hasError = false;
    if (cleanNickname.length < MIN_NICKNAME_LENGTH) {
      setNicknameError(
        `Gönüllü takma adı en az ${MIN_NICKNAME_LENGTH} karakter olmalıdır.`,
      );
      hasError = true;
    } else if (cleanNickname.length > MAX_NICKNAME_LENGTH) {
      setNicknameError(
        `Gönüllü takma adı en fazla ${MAX_NICKNAME_LENGTH} karakter olabilir.`,
      );
      hasError = true;
    } else {
      setNicknameError('');
    }

    if (cleanMessage.length < 1) {
      setFormError('Lütfen göndermek için bir mesaj yazın.');
      hasError = true;
    } else if (cleanMessage.length > MAX_MESSAGE_LENGTH) {
      setFormError(
        `Mesaj en fazla ${MAX_MESSAGE_LENGTH} karakter olabilir.`,
      );
      hasError = true;
    } else {
      setFormError('');
    }

    if (hasError) return;

    setIsSubmitting(true);
    const targetRoom = selectedRoom;

    try {
      const response = await sendChatMessage({
        room_city: targetRoom,
        sender_name: cleanNickname,
        message: cleanMessage,
      });

      writeStoredNickname(cleanNickname);
      if (nickname !== cleanNickname) {
        setNickname(cleanNickname);
      }

      const created = response?.chat_message;
      if (
        created &&
        created.room_city === targetRoom &&
        activeRoomRef.current === targetRoom
      ) {
        lastIdRef.current = Math.max(lastIdRef.current ?? 0, created.id);
        knownIdsRef.current.add(created.id);
        setSentMessageIds((prev) => {
          const next = new Set(prev);
          next.add(created.id);
          persistSessionSentIds(next);
          return next;
        });
        pendingScrollRef.current = 'smooth';
        setMessages((prev) => mergeUniqueMessages(prev, [created]));
      }

      setMessageText('');
      requestAnimationFrame(() => {
        messageInputRef.current?.focus();
      });
    } catch (error) {
      const msg = extractErrorMessage(error);
      setFormError(msg);
      onShowToast?.(msg, 'error', 'Mesaj gönderilemedi');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleMessageKeyDown = (event) => {
    if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent?.isComposing) {
      event.preventDefault();
      handleSendMessage();
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget || isDeleting) return;
    setIsDeleting(true);

    try {
      const response = await deleteChatMessage(deleteTarget.id);
      knownIdsRef.current.delete(deleteTarget.id);
      setMessages((prev) => prev.filter((item) => item.id !== deleteTarget.id));
      onShowToast?.(
        response?.message || 'Sohbet mesajı başarıyla silindi.',
        'success',
        'Mesaj Silindi',
      );
      setDeleteTarget(null);
    } catch (error) {
      onShowToast?.(extractErrorMessage(error), 'error', 'Silme başarısız');
    } finally {
      setIsDeleting(false);
    }
  };

  const normalizedNickname = normalizeTr(nickname);
  const activeRoomLabel =
    selectedRoom === GENERAL_ROOM ? GENERAL_ROOM_LABEL : `${selectedRoom} Odası`;
  const messagePlaceholder =
    selectedRoom === GENERAL_ROOM
      ? 'Türkiye Geneli odasına mesaj yazın... (Göndermek için Enter)'
      : `${selectedRoom} odasına mesaj yazın... (Göndermek için Enter)`;
  const charCount = messageText.length;
  const charCountClass =
    charCount >= 480
      ? 'font-bold text-[#DC2626]'
      : charCount >= 420
        ? 'font-semibold text-[#D97706]'
        : 'text-slate-500';

  // Mesajları gün ayırıcıları ile grupla
  const timelineItems = useMemo(() => {
    const items = [];
    let previousDateKey = '';

    messages.forEach((msg) => {
      const dateLabel = formatDateSeparator(msg.created_at);
      if (dateLabel && dateLabel !== previousDateKey) {
        items.push({ type: 'date', key: `date-${dateLabel}`, label: dateLabel });
        previousDateKey = dateLabel;
      }
      items.push({ type: 'message', key: `msg-${msg.id}`, data: msg });
    });

    return items;
  }, [messages]);

  return (
    <div className="space-y-5">
      {/* Üst Başlık */}
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
        <div>
          <div className="inline-flex items-center gap-1.5 rounded-full border border-sky-200 bg-[#F0F9FF] px-3 py-1 text-xs font-semibold text-[#0284C7]">
            <MessageCircle className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Gönüllü İletişim Ağı</span>
          </div>
          <h1 className="mt-2 text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">
            Gönüllü Sohbet
          </h1>
          <p className="mt-1 max-w-2xl text-sm leading-relaxed text-slate-600">
            Türkiye geneli veya ilinize özel sohbet odalarında yakındaki
            gönüllülerle mama paylaşımı, nöbet ve acil durum koordinasyonu yapın.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {isAdmin && (
            <span className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border border-amber-200 bg-[#FFFBEB] px-3 py-1.5 text-xs font-bold text-[#D97706]">
              <ShieldCheck className="h-4 w-4" aria-hidden="true" />
              <span>Yönetici Moderasyonu Aktif</span>
            </span>
          )}
          <span
            className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold ${
              isPageVisible
                ? 'border-green-200 bg-[#F0FDF4] text-[#15803D]'
                : 'border-slate-200 bg-slate-100 text-slate-600'
            }`}
            aria-live="polite"
          >
            {isPageVisible ? (
              <>
                <Wifi className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Canlı (6 sn)</span>
              </>
            ) : (
              <>
                <PauseCircle className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Arka planda duraklatıldı</span>
              </>
            )}
          </span>
        </div>
      </div>

      {/* Mobil / Tablet Oda Seçici */}
      <div className="rounded-2xl border border-slate-200 bg-white p-3.5 shadow-card lg:hidden">
        <label
          htmlFor={roomSelectId}
          className="mb-1.5 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-slate-500"
        >
          <MapPin className="h-3.5 w-3.5 text-[#0284C7]" aria-hidden="true" />
          <span>Sohbet Odası Seçin</span>
        </label>
        <div className="flex items-center gap-2">
          <select
            id={roomSelectId}
            value={selectedRoom}
            disabled={loadingCities}
            onChange={(event) => handleRoomChange(event.target.value)}
            className="min-h-[44px] w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 text-sm font-semibold text-slate-900 transition-colors focus:border-[#0284C7] focus:bg-white focus:outline-none disabled:cursor-wait disabled:opacity-60"
          >
            <option value={GENERAL_ROOM}>🌍 {GENERAL_ROOM_LABEL}</option>
            <optgroup label="81 İl Odaları">
              {cities.map((city) => (
                <option key={city} value={city}>
                  {city}
                </option>
              ))}
            </optgroup>
          </select>
        </div>
      </div>

      {/* Ana İki Sütunlu Sohbet Alanı */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Masaüstü Oda Listesi (Sol Kenar Çubuğu) */}
        <aside
          aria-label="Sohbet odaları"
          className="hidden flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-card lg:col-span-4 lg:flex lg:h-[calc(100vh-15rem)] lg:min-h-[540px] lg:max-h-[760px] xl:col-span-3"
        >
          <div className="border-b border-slate-200 p-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-extrabold tracking-tight text-slate-900">
                Sohbet Odaları
              </h2>
              <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-600">
                {cities.length > 0 ? `${cities.length + 1} oda` : '—'}
              </span>
            </div>

            <div className="relative mt-3">
              <label htmlFor={roomSearchId} className="sr-only">
                İl odası ara
              </label>
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                aria-hidden="true"
              />
              <input
                id={roomSearchId}
                type="search"
                value={roomSearch}
                onChange={(event) => setRoomSearch(event.target.value)}
                maxLength={60}
                placeholder="İl ara..."
                className="min-h-[44px] w-full rounded-xl border border-slate-200 bg-slate-50/70 pl-9 pr-9 text-sm text-slate-900 placeholder:text-slate-400 transition-colors focus:border-[#0284C7] focus:bg-white focus:outline-none"
              />
              {roomSearch && (
                <button
                  type="button"
                  onClick={() => setRoomSearch('')}
                  aria-label="İl aramasını temizle"
                  className="absolute right-1 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-slate-200/70 hover:text-slate-700"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              )}
            </div>
          </div>

          <nav
            aria-label="İl sohbet odaları listesi"
            className="flex-1 overflow-y-auto p-2.5"
          >
            {/* Türkiye Geneli Odası (Sabit Üstte) */}
            <button
              type="button"
              onClick={() => handleRoomChange(GENERAL_ROOM)}
              aria-current={selectedRoom === GENERAL_ROOM ? 'true' : undefined}
              className={`flex min-h-[44px] w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-left text-sm font-semibold transition-colors ${
                selectedRoom === GENERAL_ROOM
                  ? 'bg-[#F0F9FF] text-[#0284C7] ring-1 ring-inset ring-sky-200'
                  : 'text-slate-700 hover:bg-slate-50 hover:text-slate-900'
              }`}
            >
              <span
                className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${
                  selectedRoom === GENERAL_ROOM
                    ? 'bg-[#0284C7] text-white'
                    : 'bg-slate-100 text-slate-500'
                }`}
              >
                <Globe className="h-4 w-4" aria-hidden="true" />
              </span>
              <span className="truncate">{GENERAL_ROOM_LABEL}</span>
            </button>

            <div className="my-2.5 flex items-center gap-2 px-2">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                81 İl Odaları
              </span>
              <span className="h-px flex-1 bg-slate-100" />
            </div>

            {loadingCities ? (
              <div className="space-y-1.5 px-1">
                {Array.from({ length: 8 }).map((_, idx) => (
                  <div
                    key={idx}
                    className="h-10 animate-pulse rounded-xl bg-slate-100"
                  />
                ))}
              </div>
            ) : filteredCities.length === 0 ? (
              <p className="px-3 py-6 text-center text-xs font-medium text-slate-500">
                &ldquo;{debouncedRoomSearch.trim()}&rdquo; ile eşleşen il
                bulunamadı.
              </p>
            ) : (
              <ul className="space-y-0.5">
                {filteredCities.map((city) => {
                  const isActive = selectedRoom === city;
                  return (
                    <li key={city}>
                      <button
                        type="button"
                        onClick={() => handleRoomChange(city)}
                        aria-current={isActive ? 'true' : undefined}
                        className={`flex min-h-[44px] w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-sm font-medium transition-colors ${
                          isActive
                            ? 'bg-[#F0F9FF] font-semibold text-[#0284C7] ring-1 ring-inset ring-sky-200'
                            : 'text-slate-700 hover:bg-slate-50 hover:text-slate-900'
                        }`}
                      >
                        <MapPin
                          className={`h-4 w-4 shrink-0 ${
                            isActive ? 'text-[#0284C7]' : 'text-slate-400'
                          }`}
                          aria-hidden="true"
                        />
                        <span className="truncate">{city}</span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </nav>
        </aside>

        {/* Sağ Mesajlaşma Paneli */}
        <section
          aria-label={`${activeRoomLabel} mesajları`}
          className="flex h-[calc(100vh-19rem)] min-h-[480px] max-h-[760px] flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-card lg:col-span-8 lg:h-[calc(100vh-15rem)] lg:min-h-[540px] xl:col-span-9"
        >
          {/* Oda Üst Çubuğu */}
          <header className="flex items-center justify-between gap-3 border-b border-slate-200 bg-white px-4 py-3.5 sm:px-5">
            <div className="flex min-w-0 items-center gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-sky-200 bg-[#F0F9FF] text-[#0284C7]">
                {selectedRoom === GENERAL_ROOM ? (
                  <Globe className="h-5 w-5" aria-hidden="true" />
                ) : (
                  <MapPin className="h-5 w-5" aria-hidden="true" />
                )}
              </span>
              <div className="min-w-0">
                <h2 className="truncate text-base font-extrabold tracking-tight text-slate-900 sm:text-lg">
                  {activeRoomLabel}
                </h2>
                <p className="truncate text-xs font-medium text-slate-500">
                  {loadingMessages
                    ? 'Mesajlar yükleniyor...'
                    : `${messages.length} mesaj görüntüleniyor (son ${FETCH_LIMIT} kayıt)`}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={handleManualRefresh}
              disabled={loadingMessages || isRefreshing}
              aria-label="Mesajları yenile"
              className="inline-flex min-h-[44px] shrink-0 items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-60 sm:px-3.5 sm:text-sm"
            >
              <RefreshCw
                className={`h-4 w-4 ${
                  isRefreshing ? 'animate-spin text-[#0284C7]' : 'text-slate-500'
                }`}
                aria-hidden="true"
              />
              <span className="hidden sm:inline">Yenile</span>
            </button>
          </header>

          {/* Mesaj Akışı */}
          <div className="relative flex-1 overflow-hidden bg-[#F8FAFC]">
            <div
              ref={messagesContainerRef}
              onScroll={handleMessagesScroll}
              role="log"
              aria-live="polite"
              aria-relevant="additions"
              className="h-full overflow-y-auto px-4 py-4 sm:px-6"
            >
              {loadingMessages ? (
                <ChatMessageSkeleton />
              ) : loadError ? (
                <div className="flex h-full items-center justify-center">
                  <EmptyState
                    icon={AlertTriangle}
                    title="Mesajlar yüklenemedi"
                    description={loadError}
                    actionLabel="Tekrar Dene"
                    onAction={handleManualRefresh}
                  />
                </div>
              ) : messages.length === 0 ? (
                <div className="flex h-full items-center justify-center">
                  <EmptyState
                    icon={MessageCircle}
                    title="Bu odada henüz mesaj yok"
                    description={`${activeRoomLabel} için ilk mesajı siz yazın; yakındaki gönüllülerle mama, su veya acil durum bilgisi paylaşın.`}
                    actionLabel="İlk Mesajı Yaz"
                    onAction={() => messageInputRef.current?.focus()}
                  />
                </div>
              ) : (
                <div className="flex flex-col gap-3" data-tick={nowTick}>
                  {timelineItems.map((item) => {
                    if (item.type === 'date') {
                      return (
                        <div
                          key={item.key}
                          className="my-2 flex items-center justify-center"
                        >
                          <span className="rounded-full border border-slate-200 bg-white px-3 py-1 text-[11px] font-semibold text-slate-600 shadow-sm">
                            {item.label}
                          </span>
                        </div>
                      );
                    }

                    const msg = item.data;
                    const isOwn =
                      sentMessageIds.has(msg.id) ||
                      (normalizedNickname.length >= MIN_NICKNAME_LENGTH &&
                        normalizeTr(msg.sender_name) === normalizedNickname);
                    const clockTime = formatClockTime(msg.created_at);
                    const relativeTime = formatRelativeTime(
                      msg.created_at,
                      'Az önce',
                    );

                    return (
                      <article
                        key={item.key}
                        className={`flex flex-col ${
                          isOwn ? 'items-end' : 'items-start'
                        }`}
                      >
                        {/* Gönderen Adı & Zaman */}
                        <div
                          className={`mb-1 flex items-center gap-2 px-1 text-xs ${
                            isOwn ? 'flex-row-reverse' : 'flex-row'
                          }`}
                        >
                          <span
                            className={`max-w-[200px] truncate font-bold ${
                              isOwn ? 'text-[#15803D]' : 'text-slate-800'
                            }`}
                          >
                            {msg.sender_name}
                            {isOwn && (
                              <span className="ml-1 font-medium text-slate-500">
                                (Siz)
                              </span>
                            )}
                          </span>
                          <time
                            dateTime={msg.created_at || undefined}
                            title={formatDateTime(msg.created_at)}
                            className="shrink-0 text-[11px] font-medium text-slate-500"
                          >
                            {clockTime ? `${clockTime} · ` : ''}
                            {relativeTime}
                          </time>
                        </div>

                        {/* Mesaj Balonu + Yönetici Silme Butonu */}
                        <div
                          className={`flex max-w-[88%] items-end gap-1.5 sm:max-w-[75%] ${
                            isOwn ? 'flex-row-reverse' : 'flex-row'
                          }`}
                        >
                          <div
                            className={`rounded-2xl px-4 py-2.5 text-sm leading-relaxed shadow-sm ${
                              isOwn
                                ? 'rounded-br-md bg-[#15803D] text-white'
                                : 'rounded-bl-md border border-slate-200 bg-white text-slate-900'
                            }`}
                          >
                            <p className="whitespace-pre-wrap break-words">
                              {msg.message}
                            </p>
                          </div>

                          {isAdmin && (
                            <button
                              type="button"
                              onClick={() => setDeleteTarget(msg)}
                              aria-label={`${msg.sender_name} kullanıcısının mesajını sil`}
                              title="Uygunsuz mesajı sil"
                              className="inline-flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-xl text-slate-400 transition-colors hover:bg-[#FEF2F2] hover:text-[#DC2626]"
                            >
                              <Trash2 className="h-4 w-4" aria-hidden="true" />
                            </button>
                          )}
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Yukarı kaydırıldığında yeni mesaj uyarısı */}
            {hasUnreadBelow && (
              <button
                type="button"
                onClick={() => scrollToBottom('smooth')}
                className="absolute bottom-3 left-1/2 inline-flex min-h-[44px] -translate-x-1/2 items-center gap-1.5 rounded-full bg-[#0284C7] px-4 py-2 text-xs font-bold text-white shadow-lg transition-transform hover:scale-[1.02] hover:bg-sky-700"
              >
                <ArrowDown className="h-4 w-4" aria-hidden="true" />
                <span>
                  {unreadCount > 1
                    ? `${unreadCount} yeni mesaj`
                    : 'Yeni mesaj var'}
                </span>
              </button>
            )}
          </div>

          {/* Alt Mesaj Gönderme Formu */}
          <form
            onSubmit={handleSendMessage}
            noValidate
            className="border-t border-slate-200 bg-white p-3.5 sm:p-4"
          >
            {/* Gönüllü Takma Adı */}
            <div className="mb-2.5 flex flex-col gap-1 sm:flex-row sm:items-center sm:gap-3">
              <label
                htmlFor={nicknameId}
                className="flex shrink-0 items-center gap-1.5 text-xs font-bold text-slate-700"
              >
                <User className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                <span>Takma Adınız</span>
              </label>
              <div className="flex-1 sm:max-w-xs">
                <input
                  id={nicknameId}
                  type="text"
                  value={nickname}
                  onChange={handleNicknameChange}
                  maxLength={MAX_NICKNAME_LENGTH}
                  autoComplete="nickname"
                  placeholder="Örn: Ayşe K. veya PatiDostu"
                  aria-invalid={Boolean(nicknameError)}
                  className={`min-h-[44px] w-full rounded-xl border px-3 text-sm text-slate-900 placeholder:text-slate-400 transition-colors focus:bg-white focus:outline-none ${
                    nicknameError
                      ? 'border-red-300 bg-[#FEF2F2] focus:border-[#DC2626]'
                      : 'border-slate-200 bg-slate-50/70 focus:border-[#15803D]'
                  }`}
                />
              </div>
              <span className="hidden text-[11px] font-medium text-slate-400 md:inline">
                Tarayıcınızda hatırlanır
              </span>
            </div>

            {nicknameError && (
              <p
                role="alert"
                className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-[#DC2626]"
              >
                <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>{nicknameError}</span>
              </p>
            )}

            {/* Mesaj Giriş Kutusu + Gönder Butonu */}
            <div className="flex items-end gap-2">
              <div className="flex-1">
                <label htmlFor={messageId} className="sr-only">
                  Mesajınız
                </label>
                <textarea
                  ref={messageInputRef}
                  id={messageId}
                  rows={2}
                  value={messageText}
                  onChange={handleMessageChange}
                  onKeyDown={handleMessageKeyDown}
                  maxLength={MAX_MESSAGE_LENGTH}
                  disabled={isSubmitting}
                  placeholder={messagePlaceholder}
                  aria-invalid={Boolean(formError)}
                  className={`block min-h-[56px] max-h-36 w-full resize-y rounded-xl border px-3.5 py-2.5 text-sm leading-relaxed text-slate-900 placeholder:text-slate-400 transition-colors focus:bg-white focus:outline-none disabled:cursor-not-allowed disabled:opacity-60 ${
                    formError
                      ? 'border-red-300 bg-[#FEF2F2] focus:border-[#DC2626]'
                      : 'border-slate-200 bg-slate-50/70 focus:border-[#15803D]'
                  }`}
                />
              </div>

              <button
                type="submit"
                disabled={isSubmitting}
                aria-label="Mesajı gönder"
                className="inline-flex min-h-[56px] min-w-[56px] shrink-0 items-center justify-center gap-2 rounded-xl bg-[#15803D] px-4 text-sm font-bold text-white shadow-sm transition-colors hover:bg-[#166534] active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-60 sm:px-5"
              >
                {isSubmitting ? (
                  <Loader2
                    className="h-5 w-5 animate-spin"
                    aria-hidden="true"
                  />
                ) : (
                  <Send className="h-4 w-4" aria-hidden="true" />
                )}
                <span className="hidden sm:inline">
                  {isSubmitting ? 'Gönderiliyor' : 'Gönder'}
                </span>
              </button>
            </div>

            {/* Alt Bilgi & Karakter Sayacı */}
            <div className="mt-1.5 flex items-center justify-between gap-2 text-[11px]">
              <div className="min-w-0">
                {formError ? (
                  <p
                    role="alert"
                    className="flex items-center gap-1 font-semibold text-[#DC2626]"
                  >
                    <AlertCircle
                      className="h-3.5 w-3.5 shrink-0"
                      aria-hidden="true"
                    />
                    <span className="truncate">{formError}</span>
                  </p>
                ) : (
                  <span className="text-slate-500">
                    Enter: Gönder · Shift+Enter: Yeni satır
                  </span>
                )}
              </div>
              <span
                className={`shrink-0 tabular-nums ${charCountClass}`}
                aria-live="polite"
              >
                {charCount} / {MAX_MESSAGE_LENGTH}
              </span>
            </div>
          </form>
        </section>
      </div>

      {/* Yönetici Mesaj Silme Onay Modalı */}
      <Modal
        isOpen={Boolean(deleteTarget)}
        onClose={() => !isDeleting && setDeleteTarget(null)}
        title="Mesajı Sil"
        subtitle="Bu işlem geri alınamaz. Uygunsuz mesaj sohbet odasından kalıcı olarak kaldırılacaktır."
        icon={Trash2}
        iconClassName="bg-[#FEF2F2] text-[#DC2626] border-red-200"
        size="md"
        disableClose={isDeleting}
        footer={
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <button
              type="button"
              onClick={() => setDeleteTarget(null)}
              disabled={isDeleting}
              className="inline-flex min-h-[44px] items-center justify-center rounded-xl border border-slate-200 bg-white px-4 text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
            >
              Vazgeç
            </button>
            <button
              type="button"
              onClick={handleConfirmDelete}
              disabled={isDeleting}
              className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-[#DC2626] px-4 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {isDeleting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  <span>Siliniyor...</span>
                </>
              ) : (
                <>
                  <Trash2 className="h-4 w-4" aria-hidden="true" />
                  <span>Evet, Mesajı Sil</span>
                </>
              )}
            </button>
          </div>
        }
      >
        {deleteTarget && (
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-sm">
            <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
              <span className="font-bold text-slate-800">
                {deleteTarget.sender_name}
              </span>
              <span>{formatDateTime(deleteTarget.created_at)}</span>
            </div>
            <p className="mt-2 whitespace-pre-wrap break-words text-slate-700">
              {deleteTarget.message}
            </p>
          </div>
        )}
      </Modal>
    </div>
  );
}
