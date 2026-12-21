import { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Clock,
  HeartHandshake,
  Loader2,
  MapPin,
  MessageSquare,
  PawPrint,
  RefreshCw,
  Send,
  Stethoscope,
  Trash2,
  User,
  Utensils,
} from 'lucide-react';
import Modal from './Modal';
import {
  createPointNote,
  deletePointNote,
  extractErrorMessage,
  fetchPointDetail,
} from '../services/api';
import {
  formatDateTime,
  formatRelativeTime,
  getAnimalMeta,
  getDensityMeta,
  stripHtmlTags,
} from '../utils/formatters';

const MAX_AUTHOR_LENGTH = 100;
const MAX_NOTE_LENGTH = 500;

function DetailSkeleton() {
  return (
    <div className="space-y-5 animate-pulse" aria-hidden="true">
      <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 space-y-3">
        <div className="flex gap-2">
          <div className="h-6 w-32 rounded-full bg-slate-200" />
          <div className="h-6 w-24 rounded-lg bg-slate-200" />
          <div className="h-6 w-28 rounded-lg bg-slate-200" />
        </div>
        <div className="h-4 w-3/4 rounded bg-slate-200" />
        <div className="h-4 w-1/2 rounded bg-slate-200" />
      </div>
      <div className="space-y-2.5">
        <div className="h-5 w-44 rounded bg-slate-200" />
        <div className="h-16 w-full rounded-xl bg-slate-100" />
        <div className="h-16 w-full rounded-xl bg-slate-100" />
      </div>
      <div className="space-y-2.5">
        <div className="h-5 w-36 rounded bg-slate-200" />
        <div className="h-24 w-full rounded-xl bg-slate-100" />
      </div>
    </div>
  );
}

export default function PointDetailModal({
  isOpen,
  onClose,
  point,
  reloadVersion = 0,
  defaultAuthorName = '',
  isAdmin = false,
  onOpenFeed,
  onDeletePoint,
  onNoteCreated,
  onNoteDeleted,
  onShowToast,
  onNavigateToPolls,
  onNavigateToVets,
}) {
  const [detail, setDetail] = useState(null);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState('');

  // Yönetici not silme onay durumu
  const [deleteNoteTarget, setDeleteNoteTarget] = useState(null);
  const [isDeletingNote, setIsDeletingNote] = useState(false);

  // Yeni not formu
  const [authorName, setAuthorName] = useState('');
  const [message, setMessage] = useState('');
  const [isUrgent, setIsUrgent] = useState(false);
  const [noteErrors, setNoteErrors] = useState({});
  const [noteSubmitError, setNoteSubmitError] = useState('');
  const [isSubmittingNote, setIsSubmittingNote] = useState(false);

  const loadDetail = useCallback(async (pointId, signal) => {
    setLoading(true);
    setLoadError('');
    try {
      const data = await fetchPointDetail(pointId, signal);
      if (signal?.aborted) return;
      setDetail(data);
    } catch (error) {
      if (signal?.aborted || error.code === 'ERR_CANCELED') return;
      setLoadError(extractErrorMessage(error));
    } finally {
      if (!signal?.aborted) {
        setLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    if (!point?.id) {
      setDetail(null);
      setLoadError('');
      return undefined;
    }

    if (!isOpen) {
      return undefined;
    }

    // Farklı bir noktaya geçildiyse önceki noktanın verisini anında temizle
    setDetail((prev) => (prev && prev.id === point.id ? prev : null));

    const controller = new AbortController();
    loadDetail(point.id, controller.signal);
    return () => controller.abort();
  }, [isOpen, point?.id, reloadVersion, loadDetail]);

  // Farklı bir nokta açıldığında not formunu sıfırla
  useEffect(() => {
    if (!isOpen) return;
    setAuthorName(defaultAuthorName || '');
    setMessage('');
    setIsUrgent(false);
    setNoteErrors({});
    setNoteSubmitError('');
    setIsSubmittingNote(false);
    setDeleteNoteTarget(null);
    setIsDeletingNote(false);
  }, [isOpen, point?.id, defaultAuthorName]);

  const handleConfirmDeleteNote = async () => {
    if (!deleteNoteTarget || isDeletingNote || !point?.id) return;
    setIsDeletingNote(true);
    try {
      const response = await deletePointNote(deleteNoteTarget.id);
      const removedWasUrgent = Boolean(deleteNoteTarget.is_urgent);
      setDetail((prev) => {
        if (!prev) return prev;
        const remaining = (prev.volunteer_notes || []).filter(
          (item) => item.id !== deleteNoteTarget.id,
        );
        return {
          ...prev,
          note_count: Math.max(0, (prev.note_count ?? remaining.length + 1) - 1),
          urgent_note_count: Math.max(
            0,
            (prev.urgent_note_count ?? 0) - (removedWasUrgent ? 1 : 0),
          ),
          volunteer_notes: remaining,
        };
      });
      onNoteDeleted?.(point.id, deleteNoteTarget, response?.message);
      setDeleteNoteTarget(null);
    } catch (error) {
      onShowToast?.(extractErrorMessage(error), 'error', 'Not silinemedi');
    } finally {
      setIsDeletingNote(false);
    }
  };

  const handleNoteSubmit = async (event) => {
    event.preventDefault();
    if (isSubmittingNote || !point?.id) return;

    const nextErrors = {};
    const trimmedAuthor = authorName.trim();
    const cleanAuthor = stripHtmlTags(trimmedAuthor);
    const trimmedMessage = message.trim();
    const cleanMessage = stripHtmlTags(trimmedMessage);

    if (!cleanAuthor) {
      nextErrors.author_name = 'Gönüllü adı zorunludur.';
    } else if (cleanAuthor.length < 2) {
      nextErrors.author_name = 'Gönüllü adı en az 2 karakter olmalıdır.';
    } else if (cleanAuthor.length > MAX_AUTHOR_LENGTH) {
      nextErrors.author_name = `Gönüllü adı en fazla ${MAX_AUTHOR_LENGTH} karakter olabilir.`;
    }

    if (!cleanMessage) {
      nextErrors.message = 'Not mesajı boş bırakılamaz.';
    } else if (cleanMessage.length > MAX_NOTE_LENGTH) {
      nextErrors.message = `Not en fazla ${MAX_NOTE_LENGTH} karakter olabilir.`;
    }

    if (Object.keys(nextErrors).length > 0) {
      setNoteErrors(nextErrors);
      return;
    }

    setIsSubmittingNote(true);
    setNoteSubmitError('');

    try {
      const response = await createPointNote(point.id, {
        author_name: trimmedAuthor,
        message: trimmedMessage,
        is_urgent: isUrgent,
      });

      const createdNote = response.note;
      setDetail((prev) => {
        if (!prev) return prev;
        const existingNotes = prev.volunteer_notes || [];
        const updatedNotes = [createdNote, ...existingNotes]
          .sort((a, b) => {
            if (Boolean(a.is_urgent) !== Boolean(b.is_urgent)) {
              return a.is_urgent ? -1 : 1;
            }
            return (b.id || 0) - (a.id || 0);
          })
          .slice(0, 20);
        return {
          ...prev,
          note_count: (prev.note_count ?? existingNotes.length) + 1,
          urgent_note_count:
            (prev.urgent_note_count ?? 0) + (createdNote.is_urgent ? 1 : 0),
          volunteer_notes: updatedNotes,
        };
      });

      setMessage('');
      setIsUrgent(false);
      setNoteErrors({});
      onNoteCreated?.(point.id, createdNote, response.message);
    } catch (error) {
      const errMsg = extractErrorMessage(error);
      const serverField = error.response?.data?.field;
      if (serverField) {
        setNoteErrors((prev) => ({ ...prev, [serverField]: errMsg }));
      }
      setNoteSubmitError(errMsg);
    } finally {
      setIsSubmittingNote(false);
    }
  };

  const activePoint = detail || point;
  const isFed = activePoint?.status === 'fed';
  const animalMeta = getAnimalMeta(activePoint?.animal_type);
  const densityMeta = getDensityMeta(activePoint?.density);
  const feedingLogs = detail?.feeding_logs || [];
  const volunteerNotes = detail?.volunteer_notes || [];
  const urgentCount = detail?.urgent_note_count ?? activePoint?.urgent_note_count ?? 0;

  const locationSubtitle = activePoint
    ? `${activePoint.city} / ${activePoint.district} · ${activePoint.neighborhood}`
    : '';

  const footer = (
    <div className="flex flex-col-reverse gap-2.5 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:items-center">
        <button
          type="button"
          onClick={onClose}
          className="inline-flex min-h-[44px] w-full items-center justify-center rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-50 sm:w-auto"
        >
          Kapat
        </button>
        {isAdmin && activePoint && onDeletePoint && (
          <button
            type="button"
            onClick={() => onDeletePoint(activePoint)}
            className="inline-flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-xl border border-red-200 bg-[#FEF2F2] px-4 py-2 text-sm font-semibold text-[#DC2626] transition-colors hover:bg-red-100 sm:w-auto"
          >
            <Trash2 className="h-4 w-4" aria-hidden="true" />
            <span>Noktayı Sil</span>
          </button>
        )}
      </div>
      {activePoint && onOpenFeed && (
        <button
          type="button"
          onClick={() => onOpenFeed(activePoint)}
          className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-[#15803D] px-5 py-2 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-[#166534] sm:w-auto"
        >
          <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
          <span>{isFed ? 'Tekrar Besleme Bildir' : 'Besleme Bildir'}</span>
        </button>
      )}
    </div>
  );

  return (
    <>
    <Modal
      isOpen={isOpen && Boolean(point)}
      onClose={onClose}
      title={activePoint?.title || 'Besleme Noktası Detayı'}
      subtitle={locationSubtitle}
      icon={MapPin}
      iconClassName={
        urgentCount > 0
          ? 'bg-[#FEF2F2] text-[#DC2626] border-red-200'
          : isFed
            ? 'bg-[#F0FDF4] text-[#15803D] border-green-200'
            : 'bg-[#FFFBEB] text-[#D97706] border-amber-200'
      }
      size="2xl"
      disableClose={isSubmittingNote || isDeletingNote || Boolean(deleteNoteTarget)}
      footer={footer}
    >
      {loading && !detail ? (
        <DetailSkeleton />
      ) : loadError && !detail ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-red-200 bg-[#FEF2F2]/60 px-6 py-10 text-center">
          <AlertCircle className="h-8 w-8 text-[#DC2626]" aria-hidden="true" />
          <p className="mt-3 text-sm font-bold text-slate-900">
            Nokta detayları yüklenemedi
          </p>
          <p className="mt-1 max-w-sm text-xs leading-relaxed text-slate-600">
            {loadError}
          </p>
          <button
            type="button"
            onClick={() => point?.id && loadDetail(point.id)}
            className="mt-4 inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-50"
          >
            <RefreshCw className="h-4 w-4" aria-hidden="true" />
            <span>Tekrar Dene</span>
          </button>
        </div>
      ) : (
        activePoint && (
          <div className="space-y-6">
            {/* Nokta Özeti */}
            <section
              aria-label="Nokta bilgileri"
              className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4"
            >
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-bold ${
                    isFed
                      ? 'border-green-200 bg-[#F0FDF4] text-[#15803D]'
                      : 'border-red-200 bg-[#FEF2F2] text-[#DC2626]'
                  }`}
                >
                  {isFed ? (
                    <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  ) : (
                    <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  )}
                  <span>{isFed ? 'Besleme Yapıldı' : 'Besleme Bekliyor'}</span>
                </span>

                <span
                  className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-semibold ${animalMeta.badgeClass}`}
                >
                  <PawPrint className="h-3 w-3 shrink-0" aria-hidden="true" />
                  <span>{animalMeta.label}</span>
                </span>

                <span
                  className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-semibold ${densityMeta.badgeClass}`}
                >
                  <span
                    className={`h-2 w-2 rounded-full ${densityMeta.dotClass}`}
                    aria-hidden="true"
                  />
                  <span>{densityMeta.label}</span>
                </span>

                {urgentCount > 0 && (
                  <span className="inline-flex items-center gap-1 rounded-full border border-red-200 bg-[#FEF2F2] px-2.5 py-1 text-xs font-bold text-[#DC2626]">
                    <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span>{urgentCount} Acil Bildirim</span>
                  </span>
                )}
              </div>

              {activePoint.address_note && (
                <p className="mt-3 whitespace-pre-line break-words rounded-xl border border-slate-200/80 bg-white px-3.5 py-2.5 text-sm leading-relaxed text-slate-700">
                  {activePoint.address_note}
                </p>
              )}

              <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-1.5 text-xs font-medium text-slate-600">
                <span className="inline-flex items-center gap-1.5">
                  <Clock className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                  <span>
                    Son besleme:{' '}
                    <strong className="font-semibold text-slate-800">
                      {formatRelativeTime(activePoint.last_fed_at)}
                    </strong>
                    {activePoint.last_fed_at && (
                      <span className="text-slate-500">
                        {' '}
                        ({formatDateTime(activePoint.last_fed_at)})
                      </span>
                    )}
                  </span>
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Utensils className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                  <span>
                    <strong className="font-semibold text-slate-800">
                      {detail?.feeding_count ?? activePoint.feeding_count ?? 0}
                    </strong>{' '}
                    besleme kaydı
                  </span>
                </span>
              </div>
            </section>

            {/* Acil Durum Hızlı Kısayolları (kayıtlı acil not varsa üstte gösterilir) */}
            {urgentCount > 0 && (
              <section
                aria-label="Acil durum hızlı bağlantıları"
                className="rounded-2xl border border-red-200 bg-[#FEF2F2] p-4"
              >
                <div className="flex items-start gap-2.5">
                  <AlertTriangle
                    className="mt-0.5 h-5 w-5 shrink-0 text-[#DC2626]"
                    aria-hidden="true"
                  />
                  <div className="min-w-0 flex-1">
                    <h3 className="text-sm font-bold text-[#DC2626]">
                      Acil Durum – Hızlı Destek Kısayolları
                    </h3>
                    <p className="mt-0.5 text-xs leading-relaxed text-red-900/80">
                      Hasta veya yaralı bir hayvan için gönüllü tedavi desteği
                      başlatabilir ya da bölgedeki belediye veteriner
                      numaralarına hemen ulaşabilirsiniz.
                    </p>
                    <div className="mt-3 flex flex-col gap-2 sm:flex-row">
                      <button
                        type="button"
                        onClick={() => onNavigateToPolls?.(activePoint)}
                        className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-[#D97706] px-4 py-2 text-xs font-bold text-white shadow-sm transition-colors hover:bg-amber-700 sm:text-sm"
                      >
                        <HeartHandshake className="h-4 w-4 shrink-0" aria-hidden="true" />
                        <span>Tedavi Destek Anketi Aç</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onNavigateToVets?.(activePoint)}
                        className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-[#0284C7] px-4 py-2 text-xs font-bold text-white shadow-sm transition-colors hover:bg-sky-700 sm:text-sm"
                      >
                        <Stethoscope className="h-4 w-4 shrink-0" aria-hidden="true" />
                        <span>Belediye Veterinerlerini Gör</span>
                      </button>
                    </div>
                  </div>
                </div>
              </section>
            )}

            {/* Son Besleme Geçmişi */}
            <section aria-label="Son besleme geçmişi">
              <div className="mb-3 flex items-center justify-between gap-2">
                <h3 className="flex items-center gap-2 text-sm font-extrabold text-slate-900">
                  <Utensils className="h-4 w-4 text-[#15803D]" aria-hidden="true" />
                  <span>Son Besleme Geçmişi</span>
                  <span className="inline-flex h-5 min-w-[20px] items-center justify-center rounded-full bg-slate-100 px-1.5 text-xs font-bold text-slate-700">
                    {detail?.feeding_count ?? feedingLogs.length}
                  </span>
                </h3>
              </div>

              {feedingLogs.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50/50 px-4 py-5 text-center text-xs font-medium text-slate-500">
                  Bu nokta için henüz besleme kaydı girilmemiş. İlk beslemeyi
                  alttaki <strong className="text-slate-700">Besleme Bildir</strong>{' '}
                  butonuyla kaydedebilirsiniz.
                </div>
              ) : (
                <ul className="space-y-2.5">
                  {feedingLogs.map((log) => (
                    <li
                      key={log.id}
                      className="rounded-xl border border-slate-200 bg-white px-3.5 py-3 shadow-sm"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="inline-flex items-center gap-1.5 text-sm font-bold text-slate-900">
                            <User
                              className="h-3.5 w-3.5 text-slate-400"
                              aria-hidden="true"
                            />
                            {log.volunteer_name}
                          </span>
                          <span className="inline-flex items-center rounded-lg border border-green-200 bg-[#F0FDF4] px-2 py-0.5 text-xs font-semibold text-[#15803D]">
                            {log.food_type}
                          </span>
                        </div>
                        <time
                          dateTime={log.fed_at || undefined}
                          title={formatDateTime(log.fed_at)}
                          className="text-xs font-medium text-slate-500"
                        >
                          {formatRelativeTime(log.fed_at, 'Tarih bilinmiyor')}
                        </time>
                      </div>
                      {log.note && (
                        <p className="mt-1.5 whitespace-pre-line break-words text-xs leading-relaxed text-slate-600">
                          {log.note}
                        </p>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </section>

            {/* Gönüllü Notları */}
            <section aria-label="Gönüllü notları" className="space-y-4">
              <div className="flex items-center justify-between gap-2">
                <h3 className="flex items-center gap-2 text-sm font-extrabold text-slate-900">
                  <MessageSquare className="h-4 w-4 text-[#0284C7]" aria-hidden="true" />
                  <span>Gönüllü Notları</span>
                  <span className="inline-flex h-5 min-w-[20px] items-center justify-center rounded-full bg-slate-100 px-1.5 text-xs font-bold text-slate-700">
                    {detail?.note_count ?? volunteerNotes.length}
                  </span>
                </h3>
                {urgentCount > 0 && (
                  <span className="text-xs font-semibold text-[#DC2626]">
                    Acil notlar üstte listelenir
                  </span>
                )}
              </div>

              {volunteerNotes.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50/50 px-4 py-5 text-center text-xs font-medium text-slate-500">
                  Henüz gönüllü notu eklenmemiş. Aşağıdaki formdan mama kabı
                  durumu, hayvan sağlığı veya gözlemlerinizi paylaşabilirsiniz.
                </div>
              ) : (
                <ul className="space-y-2.5">
                  {volunteerNotes.map((note) => (
                    <li
                      key={note.id}
                      className={`rounded-xl border px-3.5 py-3 ${
                        note.is_urgent
                          ? 'border-red-200 bg-[#FEF2F2]/75'
                          : 'border-slate-200 bg-white shadow-sm'
                      }`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-sm font-bold text-slate-900">
                            {note.author_name}
                          </span>
                          {note.is_urgent && (
                            <span className="inline-flex items-center gap-1 rounded-full border border-red-200 bg-white px-2 py-0.5 text-[11px] font-bold text-[#DC2626]">
                              <AlertTriangle
                                className="h-3 w-3 shrink-0"
                                aria-hidden="true"
                              />
                              <span>Acil Durum</span>
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-1.5">
                          <time
                            dateTime={note.created_at || undefined}
                            title={formatDateTime(note.created_at)}
                            className="text-xs font-medium text-slate-500"
                          >
                            {formatRelativeTime(note.created_at, 'Tarih bilinmiyor')}
                          </time>
                          {isAdmin && (
                            <button
                              type="button"
                              onClick={() => setDeleteNoteTarget(note)}
                              aria-label={`${note.author_name} gönüllüsünün notunu sil`}
                              title="Yönetici: Notu sil"
                              className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl text-slate-400 transition-colors hover:bg-[#FEF2F2] hover:text-[#DC2626]"
                            >
                              <Trash2 className="h-4 w-4" aria-hidden="true" />
                            </button>
                          )}
                        </div>
                      </div>
                      <p className="mt-1.5 whitespace-pre-line break-words text-sm leading-relaxed text-slate-700">
                        {note.message}
                      </p>
                    </li>
                  ))}
                </ul>
              )}

              {/* Yeni Not Ekleme Formu */}
              <form
                onSubmit={handleNoteSubmit}
                noValidate
                className="space-y-3.5 rounded-2xl border border-slate-200 bg-slate-50/80 p-4"
              >
                <h4 className="text-sm font-bold text-slate-900">
                  Yeni Gönüllü Notu Ekle
                </h4>

                {noteSubmitError && (
                  <div
                    role="alert"
                    className="flex items-start gap-2 rounded-xl border border-red-200 bg-[#FEF2F2] px-3 py-2.5 text-xs font-medium text-[#DC2626]"
                  >
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>{noteSubmitError}</span>
                  </div>
                )}

                <div>
                  <label
                    htmlFor="note-author-name"
                    className="mb-1 block text-xs font-semibold text-slate-700"
                  >
                    Adınız / Gönüllü Adı{' '}
                    <span className="text-[#DC2626]" aria-hidden="true">*</span>
                  </label>
                  <input
                    id="note-author-name"
                    type="text"
                    required
                    aria-required="true"
                    value={authorName}
                    maxLength={MAX_AUTHOR_LENGTH}
                    disabled={isSubmittingNote}
                    aria-invalid={Boolean(noteErrors.author_name)}
                    aria-describedby={
                      noteErrors.author_name ? 'note-author-err' : undefined
                    }
                    onChange={(event) => {
                      setAuthorName(event.target.value);
                      if (noteErrors.author_name) {
                        setNoteErrors((prev) => ({ ...prev, author_name: '' }));
                      }
                      if (noteSubmitError) setNoteSubmitError('');
                    }}
                    placeholder="Örn. Mehmet Demir"
                    className={`min-h-[44px] w-full rounded-xl border bg-white px-3.5 text-sm text-slate-900 placeholder:text-slate-400 transition-colors focus:outline-none disabled:bg-slate-100 ${
                      noteErrors.author_name
                        ? 'border-[#DC2626] focus:border-[#DC2626]'
                        : 'border-slate-200 focus:border-[#15803D]'
                    }`}
                  />
                  {noteErrors.author_name && (
                    <p
                      id="note-author-err"
                      className="mt-1 text-xs font-medium text-[#DC2626]"
                    >
                      {noteErrors.author_name}
                    </p>
                  )}
                </div>

                <div>
                  <div className="mb-1 flex items-center justify-between gap-2">
                    <label
                      htmlFor="note-message"
                      className="block text-xs font-semibold text-slate-700"
                    >
                      Notunuz <span className="text-[#DC2626]" aria-hidden="true">*</span>
                    </label>
                    <span className="text-[11px] font-medium text-slate-400">
                      {message.length} / {MAX_NOTE_LENGTH}
                    </span>
                  </div>
                  <textarea
                    id="note-message"
                    rows={3}
                    required
                    aria-required="true"
                    value={message}
                    maxLength={MAX_NOTE_LENGTH}
                    disabled={isSubmittingNote}
                    aria-invalid={Boolean(noteErrors.message)}
                    aria-describedby={
                      noteErrors.message ? 'note-message-err' : undefined
                    }
                    onChange={(event) => {
                      setMessage(event.target.value);
                      if (noteErrors.message) {
                        setNoteErrors((prev) => ({ ...prev, message: '' }));
                      }
                      if (noteSubmitError) setNoteSubmitError('');
                    }}
                    placeholder="Gözlemlerinizi, eksik mama/su kabı bilgisini veya acil durumu yazın..."
                    className={`w-full resize-y rounded-xl border bg-white px-3.5 py-2.5 text-sm leading-relaxed text-slate-900 placeholder:text-slate-400 transition-colors focus:outline-none disabled:bg-slate-100 ${
                      noteErrors.message
                        ? 'border-[#DC2626] focus:border-[#DC2626]'
                        : 'border-slate-200 focus:border-[#15803D]'
                    }`}
                  />
                  {noteErrors.message && (
                    <p
                      id="note-message-err"
                      className="mt-1 text-xs font-medium text-[#DC2626]"
                    >
                      {noteErrors.message}
                    </p>
                  )}
                </div>

                {/* Acil Durum Onay Kutusu */}
                <div
                  className={`rounded-xl border transition-colors ${
                    isUrgent
                      ? 'border-red-300 bg-[#FEF2F2] text-red-900'
                      : 'border-slate-200 bg-white text-slate-800 hover:border-amber-300 hover:bg-[#FFFBEB]/50'
                  } ${isSubmittingNote ? 'opacity-60' : ''}`}
                >
                  <label
                    htmlFor="note-is-urgent"
                    className={`flex min-h-[48px] items-start gap-3 px-3.5 py-3 ${
                      isSubmittingNote ? 'cursor-not-allowed' : 'cursor-pointer'
                    }`}
                  >
                    <input
                      id="note-is-urgent"
                      type="checkbox"
                      checked={isUrgent}
                      disabled={isSubmittingNote}
                      onChange={(event) => setIsUrgent(event.target.checked)}
                      className="mt-0.5 h-5 w-5 shrink-0 cursor-pointer rounded border-slate-300 text-[#DC2626] accent-[#DC2626] focus:ring-[#DC2626]"
                    />
                    <div className="min-w-0 flex-1">
                      <span className="flex items-center gap-1.5 text-sm font-bold">
                        <AlertTriangle
                          className={`h-4 w-4 shrink-0 ${
                            isUrgent ? 'text-[#DC2626]' : 'text-[#D97706]'
                          }`}
                          aria-hidden="true"
                        />
                        <span>Acil Durum (Hasta / Yaralı Hayvan)</span>
                      </span>
                      <span className="mt-0.5 block text-xs text-slate-600">
                        İşaretlendiğinde not üstte vurgulanır ve aşağıdaki hızlı
                        destek kısayolları açılır.
                      </span>
                    </div>
                  </label>

                  {isUrgent && (
                    <div className="flex flex-col gap-2 border-t border-red-200/80 px-3.5 py-3 sm:flex-row">
                      <button
                        type="button"
                        disabled={isSubmittingNote}
                        onClick={() => onNavigateToPolls?.(activePoint)}
                        className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-xl bg-[#D97706] px-3.5 py-2 text-xs font-bold text-white shadow-sm transition-colors hover:bg-amber-700 disabled:opacity-60"
                      >
                        <HeartHandshake className="h-4 w-4 shrink-0" aria-hidden="true" />
                        <span>Tedavi Destek Anketi Aç</span>
                      </button>
                      <button
                        type="button"
                        disabled={isSubmittingNote}
                        onClick={() => onNavigateToVets?.(activePoint)}
                        className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-xl bg-[#0284C7] px-3.5 py-2 text-xs font-bold text-white shadow-sm transition-colors hover:bg-sky-700 disabled:opacity-60"
                      >
                        <Stethoscope className="h-4 w-4 shrink-0" aria-hidden="true" />
                        <span>Belediye Veterinerlerini Gör</span>
                      </button>
                    </div>
                  )}
                </div>

                <div className="flex justify-end">
                  <button
                    type="submit"
                    disabled={isSubmittingNote}
                    className={`inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold text-white shadow-sm transition-colors disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto ${
                      isUrgent
                        ? 'bg-[#DC2626] hover:bg-red-700'
                        : 'bg-[#0284C7] hover:bg-sky-700'
                    }`}
                  >
                    {isSubmittingNote ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                        <span>Gönderiliyor...</span>
                      </>
                    ) : (
                      <>
                        <Send className="h-4 w-4" aria-hidden="true" />
                        <span>{isUrgent ? 'Acil Notu Paylaş' : 'Notu Paylaş'}</span>
                      </>
                    )}
                  </button>
                </div>
              </form>
            </section>
          </div>
        )
      )}
    </Modal>

    {/* Yönetici Not Silme Onay Modalı */}
    <Modal
      isOpen={Boolean(deleteNoteTarget)}
      onClose={() => !isDeletingNote && setDeleteNoteTarget(null)}
      title="Gönüllü Notunu Sil"
      subtitle="Bu işlem geri alınamaz. Seçili not besleme noktasından kalıcı olarak silinecektir."
      icon={Trash2}
      iconClassName="bg-[#FEF2F2] text-[#DC2626] border-red-200"
      size="md"
      disableClose={isDeletingNote}
      footer={
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <button
            type="button"
            onClick={() => setDeleteNoteTarget(null)}
            disabled={isDeletingNote}
            className="inline-flex min-h-[44px] items-center justify-center rounded-xl border border-slate-200 bg-white px-4 text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-50"
          >
            Vazgeç
          </button>
          <button
            type="button"
            onClick={handleConfirmDeleteNote}
            disabled={isDeletingNote}
            className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-[#DC2626] px-4 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-red-700 disabled:opacity-60"
          >
            {isDeletingNote ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                <span>Siliniyor...</span>
              </>
            ) : (
              <>
                <Trash2 className="h-4 w-4" aria-hidden="true" />
                <span>Evet, Notu Sil</span>
              </>
            )}
          </button>
        </div>
      }
    >
      {deleteNoteTarget && (
        <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-sm">
          <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
            <span className="font-bold text-slate-900">
              {deleteNoteTarget.author_name}
            </span>
            <span>{formatDateTime(deleteNoteTarget.created_at)}</span>
          </div>
          <p className="mt-2 whitespace-pre-line break-words text-slate-700">
            {deleteNoteTarget.message}
          </p>
        </div>
      )}
    </Modal>
    </>
  );
}
