import { useState } from 'react';
import {
  BookOpen,
  Snowflake,
  Sun,
  X,
} from 'lucide-react';

const DISMISS_STORAGE_KEY = 'patinokta_seasonal_alert_dismissed_v1';

const SEASONAL_CONTENT = {
  winter: {
    id: 'winter',
    badge: 'Kış Acil Hatırlatması',
    headline: 'Aracınızı çalıştırmadan önce kaputa vurun, barınakları kontrol edin',
    description:
      'Soğuk havalarda kedi ve yavrular ısınmak için araç motorlarına ve tekerlek üstlerine sığınabilir. Donan su kaplarını ılık suyla yenilemeyi ve rüzgâr almayan kuru barınakları kontrol etmeyi unutmayın.',
    icon: Snowflake,
    containerClass: 'border-sky-200 bg-[#F0F9FF]',
    iconWrapClass: 'bg-[#0284C7] text-white',
    badgeClass: 'border-sky-200 bg-white text-[#0284C7]',
    titleClass: 'text-slate-900',
    switchLabel: 'Yaz uyarısını gör',
    nextSeason: 'summer',
  },
  summer: {
    id: 'summer',
    badge: 'Yaz Sıcakları Hatırlatması',
    headline: 'Gölge alanlara temiz su kabı bırakmayı unutmayın',
    description:
      'Aşırı sıcaklarda sokak hayvanları hızla sıvı kaybı ve sıcak çarpması yaşayabilir. Gölgelik noktalara devrilmeyecek kaplarla serin içme suyu bırakın, yaş mamaları güneşte bozulmaması için kısa sürede kontrol edin.',
    icon: Sun,
    containerClass: 'border-amber-200 bg-[#FFFBEB]',
    iconWrapClass: 'bg-[#D97706] text-white',
    badgeClass: 'border-amber-200 bg-white text-[#B45309]',
    titleClass: 'text-slate-900',
    switchLabel: 'Kış uyarısını gör',
    nextSeason: 'winter',
  },
};

function detectCurrentSeason() {
  const month = new Date().getMonth(); // 0 (Ocak) - 11 (Aralık)
  // Nisan (3) – Eylül (8): Yaz / sıcak dönem; Ekim (9) – Mart (2): Kış / soğuk dönem
  return month >= 3 && month <= 8 ? 'summer' : 'winter';
}

function readDismissedState() {
  try {
    return sessionStorage.getItem(DISMISS_STORAGE_KEY) === '1';
  } catch {
    return false;
  }
}

export default function SeasonalAlertBanner({ onOpenGuides }) {
  const [isDismissed, setIsDismissed] = useState(() => readDismissedState());
  const [season, setSeason] = useState(() => detectCurrentSeason());

  if (isDismissed) return null;

  const content = SEASONAL_CONTENT[season] || SEASONAL_CONTENT.winter;
  const Icon = content.icon;

  const handleDismiss = () => {
    setIsDismissed(true);
    try {
      sessionStorage.setItem(DISMISS_STORAGE_KEY, '1');
    } catch {
      // Depolama erişimi kısıtlıysa yalnızca state üzerinden kapat
    }
  };

  return (
    <aside
      aria-label="Mevsimsel acil hatırlatma"
      className={`relative overflow-hidden rounded-2xl border p-4 shadow-card sm:px-5 sm:py-4 ${content.containerClass}`}
    >
      <div className="flex flex-col gap-3.5 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex min-w-0 items-start gap-3.5 pr-10 sm:pr-0">
          <span
            className={`mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl shadow-sm ${content.iconWrapClass}`}
            aria-hidden="true"
          >
            <Icon className="h-5 w-5" />
          </span>

          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${content.badgeClass}`}
              >
                <Icon className="h-3 w-3 shrink-0" aria-hidden="true" />
                <span>{content.badge}</span>
              </span>
            </div>

            <p
              className={`mt-1.5 text-sm font-extrabold leading-snug sm:text-base ${content.titleClass}`}
            >
              {content.headline}
            </p>
            <p className="mt-1 text-xs leading-relaxed text-slate-700 sm:text-sm">
              {content.description}
            </p>
          </div>
        </div>

        {/* Sağ Aksiyonlar & Kapat */}
        <div className="flex flex-wrap items-center gap-2 sm:shrink-0 sm:flex-nowrap">
          <button
            type="button"
            onClick={() => setSeason(content.nextSeason)}
            className="inline-flex min-h-[44px] items-center justify-center rounded-xl border border-slate-200/90 bg-white/90 px-3 py-2 text-xs font-bold text-slate-700 transition-colors hover:bg-white"
          >
            {content.switchLabel}
          </button>

          {onOpenGuides && (
            <button
              type="button"
              onClick={onOpenGuides}
              className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl bg-[#15803D] px-3.5 py-2 text-xs font-bold text-white shadow-sm transition-colors hover:bg-[#166534]"
            >
              <BookOpen className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>Bakım Rehberi</span>
            </button>
          )}

          <button
            type="button"
            onClick={handleDismiss}
            aria-label="Mevsimsel hatırlatma şeridini kapat"
            title="Hatırlatmayı kapat"
            className="absolute right-2.5 top-2.5 inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl text-slate-500 transition-colors hover:bg-white/80 hover:text-slate-900 sm:static"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </div>
    </aside>
  );
}
