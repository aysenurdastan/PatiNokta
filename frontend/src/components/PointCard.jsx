import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  ChevronRight,
  Clock,
  MapPin,
  MessageSquare,
  PawPrint,
  Trash2,
  Utensils,
} from 'lucide-react';
import {
  formatRelativeTime,
  getAnimalMeta,
  getDensityMeta,
} from '../utils/formatters';

export default function PointCard({
  point,
  onSelectPoint,
  onQuickFeedClick,
  currentUser = null,
  isAdmin = false,
  onDeletePoint,
}) {
  const isFed = point.status === 'fed';
  const canDelete =
    Boolean(isAdmin) ||
    Boolean(
      currentUser?.id &&
        point.owner_id &&
        Number(point.owner_id) === Number(currentUser.id),
    );
  const animalMeta = getAnimalMeta(point.animal_type);
  const densityMeta = getDensityMeta(point.density);
  const urgentCount = point.urgent_note_count ?? 0;
  const noteCount = point.note_count ?? 0;
  const feedingCount = point.feeding_count ?? 0;

  return (
    <article
      className={`group flex flex-col justify-between rounded-2xl border bg-white p-5 shadow-card transition-all hover:-translate-y-0.5 hover:shadow-card-hover ${
        isFed ? 'border-slate-200' : 'border-red-200/80'
      }`}
    >
      <div>
        {/* Üst Rozet Satırı: Renk Körü Dostu Durum (İkon + Metin) + Acil Not */}
        <div className="flex flex-wrap items-center justify-between gap-2">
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

          {urgentCount > 0 ? (
            <span className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-[#FFFBEB] px-2.5 py-1 text-xs font-bold text-[#D97706]">
              <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>{urgentCount} Acil Not</span>
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 text-xs font-medium text-slate-500">
              <Clock className="h-3.5 w-3.5 shrink-0 text-slate-400" aria-hidden="true" />
              <span>{formatRelativeTime(point.last_fed_at)}</span>
            </span>
          )}
        </div>

        {/* Başlık ve Konum */}
        <div className="mt-3.5">
          <h3 className="text-base font-bold leading-snug text-slate-900 transition-colors group-hover:text-[#15803D]">
            {point.title}
          </h3>
          <p className="mt-1.5 flex items-start gap-1.5 text-xs font-medium text-slate-600">
            <MapPin
              className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-400"
              aria-hidden="true"
            />
            <span>
              {point.city} / {point.district} · {point.neighborhood}
            </span>
          </p>
        </div>

        {/* Adres Notu */}
        {point.address_note && (
          <p className="mt-3 line-clamp-2 rounded-xl bg-slate-50 px-3 py-2 text-xs leading-relaxed text-slate-600">
            {point.address_note}
          </p>
        )}

        {/* Etiketler: Tür ve Yoğunluk */}
        <div className="mt-3.5 flex flex-wrap items-center gap-2">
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
        </div>

        {/* Alt Meta Sayaçları */}
        <div className="mt-3.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500">
          <span className="inline-flex items-center gap-1">
            <Utensils className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
            <span>{feedingCount} besleme kaydı</span>
          </span>
          <span className="inline-flex items-center gap-1">
            <MessageSquare className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
            <span>{noteCount} gönüllü notu</span>
          </span>
          {urgentCount > 0 && (
            <span className="inline-flex items-center gap-1">
              <Clock className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
              <span>{formatRelativeTime(point.last_fed_at)}</span>
            </span>
          )}
        </div>
      </div>

      {/* Kart Aksiyon Butonları */}
      <div className="mt-5 flex items-center gap-2.5 border-t border-slate-100 pt-4">
        <button
          type="button"
          onClick={() => onQuickFeedClick(point)}
          className={`inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-xl px-3.5 py-2 text-sm font-semibold transition-colors ${
            isFed
              ? 'border border-green-200 bg-[#F0FDF4] text-[#15803D] hover:bg-green-100'
              : 'bg-[#15803D] text-white shadow-sm hover:bg-[#166534]'
          }`}
        >
          <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{isFed ? 'Tekrar Besle' : 'Besledim'}</span>
        </button>

        <button
          type="button"
          onClick={() => onSelectPoint(point)}
          aria-label={`${point.title} detaylarını incele`}
          className="inline-flex min-h-[44px] items-center justify-center gap-1 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm font-semibold text-slate-700 transition-colors hover:border-slate-300 hover:bg-slate-50"
        >
          <span>Detay</span>
          <ChevronRight className="h-4 w-4 shrink-0" aria-hidden="true" />
        </button>

        {canDelete && onDeletePoint && (
          <button
            type="button"
            onClick={() => onDeletePoint(point)}
            aria-label={`${point.title} besleme noktasını sil`}
            title={isAdmin ? 'Yönetici: Noktayı sil' : 'Noktayı sil'}
            className="inline-flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-xl border border-red-200 bg-[#FEF2F2] text-[#DC2626] transition-colors hover:bg-red-100"
          >
            <Trash2 className="h-4 w-4" aria-hidden="true" />
          </button>
        )}
      </div>
    </article>
  );
}
