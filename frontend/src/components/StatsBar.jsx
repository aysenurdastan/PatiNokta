import {
  AlertCircle,
  CheckCircle2,
  HeartHandshake,
  MapPin,
} from 'lucide-react';

export default function StatsBar({
  stats,
  isLoading,
  activeStatusFilter,
  urgentNotesInView = 0,
  onSelectStatusFilter,
  onOpenPollsTab,
}) {
  if (isLoading && !stats) {
    return (
      <section
        aria-label="Platform istatistikleri yükleniyor"
        className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4"
      >
        {Array.from({ length: 4 }).map((_, index) => (
          <div
            key={index}
            className="animate-pulse rounded-2xl border border-slate-200 bg-white p-5 shadow-card"
          >
            <div className="flex items-center justify-between">
              <div className="h-4 w-28 rounded bg-slate-200" />
              <div className="h-10 w-10 rounded-xl bg-slate-100" />
            </div>
            <div className="mt-3 h-8 w-16 rounded-lg bg-slate-200" />
            <div className="mt-2 h-3.5 w-36 rounded bg-slate-100" />
          </div>
        ))}
      </section>
    );
  }

  const totalPoints = stats?.total_points ?? 0;
  const needsFoodPoints = stats?.needs_food_points ?? 0;
  const fedPoints = stats?.fed_points ?? 0;
  const activeCities = stats?.active_cities ?? 0;
  const recent24h = stats?.recent_24h_feedings ?? 0;
  const openPolls = stats?.open_polls ?? 0;
  const resetHours = stats?.feeding_reset_hours ?? 12;

  const cards = [
    {
      id: 'total',
      label: 'Toplam Nokta',
      value: totalPoints,
      subtext:
        activeCities > 0
          ? `${activeCities} farklı ilde aktif`
          : 'Türkiye geneli besleme ağı',
      icon: MapPin,
      iconBg: 'bg-[#F0F9FF] text-[#0284C7]',
      valueColor: 'text-slate-900',
      ringActive: activeStatusFilter === '',
      activeBorder: 'border-slate-300',
      onClick: () => onSelectStatusFilter(''),
      ariaLabel: `Toplam ${totalPoints} besleme noktasını göster`,
    },
    {
      id: 'needs_food',
      label: 'Besleme Bekliyor',
      value: needsFoodPoints,
      subtext:
        needsFoodPoints > 0
          ? 'Öncelikli mama / su desteği gerekli'
          : 'Şu an bekleyen nokta yok',
      icon: AlertCircle,
      iconBg: 'bg-[#FEF2F2] text-[#DC2626]',
      valueColor: 'text-[#DC2626]',
      ringActive: activeStatusFilter === 'needs_food',
      activeBorder: 'border-red-300 ring-2 ring-red-100',
      onClick: () =>
        onSelectStatusFilter(
          activeStatusFilter === 'needs_food' ? '' : 'needs_food',
        ),
      ariaLabel: `Besleme bekleyen ${needsFoodPoints} noktayı filtrele`,
    },
    {
      id: 'fed',
      label: 'Bugün Beslenen',
      value: fedPoints,
      subtext: `Son 24s: ${recent24h} besleme · ${resetHours}s sıfırlama`,
      icon: CheckCircle2,
      iconBg: 'bg-[#F0FDF4] text-[#15803D]',
      valueColor: 'text-[#15803D]',
      ringActive: activeStatusFilter === 'fed',
      activeBorder: 'border-green-300 ring-2 ring-green-100',
      onClick: () =>
        onSelectStatusFilter(activeStatusFilter === 'fed' ? '' : 'fed'),
      ariaLabel: `Besleme yapılmış ${fedPoints} noktayı filtrele`,
    },
    {
      id: 'polls',
      label: 'Aktif Tedavi Anketi',
      value: openPolls,
      subtext:
        urgentNotesInView > 0
          ? `Bu listede ${urgentNotesInView} acil gönüllü notu var`
          : 'Yaralı dostlar için dayanışma açık',
      icon: HeartHandshake,
      iconBg: 'bg-[#FFFBEB] text-[#D97706]',
      valueColor: 'text-[#D97706]',
      ringActive: false,
      activeBorder: 'border-amber-200',
      onClick: onOpenPollsTab,
      ariaLabel: `Aktif ${openPolls} tedavi destek anketini incele`,
    },
  ];

  return (
    <section
      aria-label="Özet istatistikler"
      className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4"
    >
      {cards.map((card) => {
        const Icon = card.icon;
        return (
          <button
            key={card.id}
            type="button"
            onClick={card.onClick}
            aria-label={card.ariaLabel}
            className={`group flex min-h-[116px] flex-col justify-between rounded-2xl border bg-white p-5 text-left shadow-card transition-all hover:-translate-y-0.5 hover:shadow-card-hover ${
              card.ringActive ? card.activeBorder : 'border-slate-200'
            }`}
          >
            <div className="flex w-full items-start justify-between gap-3">
              <span className="text-sm font-semibold text-slate-600">
                {card.label}
              </span>
              <span
                className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl transition-transform group-hover:scale-105 ${card.iconBg}`}
              >
                <Icon className="h-5 w-5" aria-hidden="true" />
              </span>
            </div>

            <div className="mt-2">
              <p className={`text-3xl font-extrabold tracking-tight ${card.valueColor}`}>
                {card.value}
              </p>
              <p className="mt-1 text-xs font-medium text-slate-500">
                {card.subtext}
              </p>
            </div>
          </button>
        );
      })}
    </section>
  );
}
