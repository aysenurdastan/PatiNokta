import { Award, HeartHandshake, RotateCcw, Utensils } from 'lucide-react';
import { formatRelativeTime } from '../utils/formatters';
import { getVolunteerBadgeMeta } from '../utils/volunteerStats';

export default function VolunteerContributionBadge({
  contributions,
  onReset,
}) {
  const feedings = contributions?.feedings ?? 0;
  const supports = contributions?.supports ?? 0;
  const total = feedings + supports;
  const badgeMeta = getVolunteerBadgeMeta(contributions);

  return (
    <section
      aria-label="Gönüllü katkı özeti"
      className="rounded-2xl border border-slate-200 bg-white p-4 shadow-card sm:px-5 sm:py-4"
    >
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        {/* Sol: Rozet & Motive Edici Mesaj */}
        <div className="flex min-w-0 items-start gap-3.5">
          <span
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-green-200 bg-[#F0FDF4] text-[#15803D]"
            aria-hidden="true"
          >
            <Award className="h-5 w-5" />
          </span>

          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-sm font-extrabold text-slate-900">
                Gönüllü Katkı Özetiniz
              </h2>
              <span
                className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${badgeMeta.badgeClass}`}
              >
                {badgeMeta.level}
              </span>
              {contributions?.lastActionAt && total > 0 && (
                <span className="text-[11px] font-medium text-slate-400">
                  Son katkı: {formatRelativeTime(contributions.lastActionAt, 'Az önce')}
                </span>
              )}
            </div>
            <p className="mt-1 text-xs leading-relaxed text-slate-600">
              {badgeMeta.message}
            </p>
          </div>
        </div>

        {/* Sağ: Besleme ve Destek Sayaçları */}
        <div className="flex flex-wrap items-center gap-2.5 sm:flex-nowrap">
          <div className="flex min-h-[44px] flex-1 items-center gap-2 rounded-xl border border-green-200 bg-[#F0FDF4]/80 px-3.5 py-2 sm:flex-initial">
            <Utensils
              className="h-4 w-4 shrink-0 text-[#15803D]"
              aria-hidden="true"
            />
            <div className="leading-tight">
              <span className="block text-sm font-extrabold tabular-nums text-[#15803D]">
                {feedings}
              </span>
              <span className="block text-[11px] font-semibold text-green-900/80">
                Besleme
              </span>
            </div>
          </div>

          <div className="flex min-h-[44px] flex-1 items-center gap-2 rounded-xl border border-amber-200 bg-[#FFFBEB]/80 px-3.5 py-2 sm:flex-initial">
            <HeartHandshake
              className="h-4 w-4 shrink-0 text-[#D97706]"
              aria-hidden="true"
            />
            <div className="leading-tight">
              <span className="block text-sm font-extrabold tabular-nums text-[#B45309]">
                {supports}
              </span>
              <span className="block text-[11px] font-semibold text-amber-900/80">
                Destek
              </span>
            </div>
          </div>

          {total > 0 && onReset && (
            <button
              type="button"
              onClick={onReset}
              aria-label="Bu cihazdaki katkı sayacını sıfırla"
              title="Sayacı sıfırla"
              className="inline-flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-800"
            >
              <RotateCcw className="h-4 w-4" aria-hidden="true" />
            </button>
          )}
        </div>
      </div>
    </section>
  );
}
