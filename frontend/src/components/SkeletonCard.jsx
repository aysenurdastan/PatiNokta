export default function SkeletonCard({
  count = 6,
  ariaLabel = 'Besleme noktaları yükleniyor',
}) {
  return (
    <div
      className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3"
      aria-busy="true"
      aria-label={ariaLabel}
    >
      {Array.from({ length: count }).map((_, index) => (
        <div
          key={index}
          className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-card"
        >
          <div className="animate-pulse space-y-4">
            {/* Üst rozet satırı */}
            <div className="flex items-center justify-between gap-2">
              <div className="h-7 w-36 rounded-full bg-slate-200" />
              <div className="h-6 w-20 rounded-full bg-slate-100" />
            </div>

            {/* Başlık ve konum */}
            <div className="space-y-2.5">
              <div className="h-5 w-4/5 rounded-lg bg-slate-200" />
              <div className="h-4 w-2/3 rounded-lg bg-slate-100" />
            </div>

            {/* Adres notu */}
            <div className="space-y-2 pt-1">
              <div className="h-3.5 w-full rounded bg-slate-100" />
              <div className="h-3.5 w-5/6 rounded bg-slate-100" />
            </div>

            {/* Etiketler */}
            <div className="flex gap-2 pt-1">
              <div className="h-6 w-24 rounded-lg bg-slate-100" />
              <div className="h-6 w-28 rounded-lg bg-slate-100" />
            </div>
          </div>

          {/* Alt buton satırı */}
          <div className="mt-5 flex animate-pulse items-center gap-2.5 border-t border-slate-100 pt-4">
            <div className="h-11 flex-1 rounded-xl bg-slate-200" />
            <div className="h-11 w-24 rounded-xl bg-slate-100" />
          </div>
        </div>
      ))}
    </div>
  );
}
