import { ArrowLeft, Sparkles } from 'lucide-react';

export default function TabPlaceholder({
  icon: Icon,
  badge,
  title,
  description,
  highlights = [],
  accentClass = 'bg-[#F0F9FF] text-[#0284C7] border-sky-200',
  onBackToPoints,
}) {
  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-card sm:p-10">
      <div className="mx-auto max-w-2xl text-center">
        <div
          className={`mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl border ${accentClass}`}
        >
          <Icon className="h-7 w-7" aria-hidden="true" />
        </div>

        {badge && (
          <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-semibold text-slate-600">
            <Sparkles className="h-3.5 w-3.5 text-[#15803D]" aria-hidden="true" />
            <span>{badge}</span>
          </span>
        )}

        <h2 className="mt-3 text-2xl font-extrabold tracking-tight text-slate-900">
          {title}
        </h2>
        <p className="mt-3 text-sm leading-relaxed text-slate-600 sm:text-base">
          {description}
        </p>

        {highlights.length > 0 && (
          <div className="mt-6 grid grid-cols-1 gap-3 text-left sm:grid-cols-3">
            {highlights.map((item) => (
              <div
                key={item}
                className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 text-xs font-medium leading-relaxed text-slate-700"
              >
                {item}
              </div>
            ))}
          </div>
        )}

        <div className="mt-7 flex justify-center">
          <button
            type="button"
            onClick={onBackToPoints}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#15803D] px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-[#166534]"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>Besleme Noktalarına Dön</span>
          </button>
        </div>
      </div>
    </section>
  );
}
