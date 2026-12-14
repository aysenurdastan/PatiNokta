import {
  AlertCircle,
  CheckCircle2,
  Filter,
  MapPin,
  RotateCcw,
  Search,
  X,
} from 'lucide-react';

const STATUS_OPTIONS = [
  { value: '', label: 'Tümü', icon: null },
  { value: 'needs_food', label: 'Besleme Bekliyor', icon: AlertCircle },
  { value: 'fed', label: 'Besleme Yapıldı', icon: CheckCircle2 },
];

const ANIMAL_TYPE_OPTIONS = [
  { value: '', label: 'Tüm Türler' },
  { value: 'kedi', label: 'Kedi' },
  { value: 'kopek', label: 'Köpek' },
  { value: 'karma', label: 'Kedi & Köpek' },
];

export default function FilterBar({
  cities,
  districts,
  loadingCities,
  loadingDistricts,
  filters,
  onChangeFilter,
  onResetFilters,
  totalResults,
  isFetching,
}) {
  const activeFilterCount = [
    filters.city,
    filters.district,
    filters.q.trim(),
    filters.status,
    filters.animal_type,
  ].filter(Boolean).length;

  return (
    <section
      aria-label="Besleme noktası filtreleri"
      className="rounded-2xl border border-slate-200 bg-white p-4 shadow-card sm:p-5"
    >
      {/* Üst Satır: Arama + İl + İlçe */}
      <div className="grid grid-cols-1 gap-3 md:grid-cols-12">
        {/* Arama Kutusu */}
        <div className="relative md:col-span-5">
          <label htmlFor="point-search-input" className="sr-only">
            Besleme noktası, mahalle veya adres ara
          </label>
          <Search
            className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
            aria-hidden="true"
          />
          <input
            id="point-search-input"
            type="search"
            value={filters.q}
            maxLength={100}
            onChange={(event) => onChangeFilter('q', event.target.value)}
            placeholder="Nokta adı, mahalle veya adres ara..."
            className="min-h-[44px] w-full rounded-xl border border-slate-200 bg-slate-50/70 pl-10 pr-10 text-sm text-slate-900 placeholder:text-slate-400 transition-colors focus:border-[#15803D] focus:bg-white focus:outline-none"
          />
          {filters.q && (
            <button
              type="button"
              onClick={() => onChangeFilter('q', '')}
              aria-label="Aramayı temizle"
              className="absolute right-1 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-slate-200/70 hover:text-slate-700"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          )}
        </div>

        {/* İl Seçici */}
        <div className="relative md:col-span-4">
          <label htmlFor="city-filter-select" className="sr-only">
            İl seçin
          </label>
          <MapPin
            className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
            aria-hidden="true"
          />
          <select
            id="city-filter-select"
            value={filters.city}
            disabled={loadingCities}
            onChange={(event) => onChangeFilter('city', event.target.value)}
            className="min-h-[44px] w-full appearance-none rounded-xl border border-slate-200 bg-slate-50/70 pl-10 pr-8 text-sm font-medium text-slate-800 transition-colors focus:border-[#15803D] focus:bg-white focus:outline-none disabled:cursor-wait disabled:opacity-60"
          >
            <option value="">
              {loadingCities ? 'İller yükleniyor...' : 'Tüm İller (81 İl)'}
            </option>
            {cities.map((city) => (
              <option key={city} value={city}>
                {city}
              </option>
            ))}
          </select>
        </div>

        {/* İlçe Seçici */}
        <div className="relative md:col-span-3">
          <label htmlFor="district-filter-select" className="sr-only">
            İlçe seçin
          </label>
          <select
            id="district-filter-select"
            value={filters.district}
            disabled={!filters.city || loadingDistricts}
            onChange={(event) => onChangeFilter('district', event.target.value)}
            className="min-h-[44px] w-full appearance-none rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 pr-8 text-sm font-medium text-slate-800 transition-colors focus:border-[#15803D] focus:bg-white focus:outline-none disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-400"
          >
            <option value="">
              {!filters.city
                ? 'Önce il seçin'
                : loadingDistricts
                  ? 'İlçeler yükleniyor...'
                  : 'Tüm İlçeler'}
            </option>
            {districts.map((district) => (
              <option key={district} value={district}>
                {district}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Alt Satır: Hızlı Durum Filtreleri + Tür Filtresi + Sıfırla */}
      <div className="mt-4 flex flex-col gap-3 border-t border-slate-100 pt-4 lg:flex-row lg:items-center lg:justify-between">
        {/* Durum Filtreleri */}
        <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Besleme durumu filtresi">
          {STATUS_OPTIONS.map((option) => {
            const Icon = option.icon;
            const isSelected = filters.status === option.value;

            let activeStyle =
              'bg-slate-900 text-white border-slate-900 shadow-sm';
            if (isSelected && option.value === 'needs_food') {
              activeStyle =
                'bg-[#DC2626] text-white border-[#DC2626] shadow-sm';
            } else if (isSelected && option.value === 'fed') {
              activeStyle =
                'bg-[#15803D] text-white border-[#15803D] shadow-sm';
            }

            return (
              <button
                key={option.value || 'all-status'}
                type="button"
                aria-pressed={isSelected}
                onClick={() => onChangeFilter('status', option.value)}
                className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border px-3.5 py-2 text-sm font-semibold transition-all ${
                  isSelected
                    ? activeStyle
                    : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50'
                }`}
              >
                {Icon && <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />}
                <span>{option.label}</span>
              </button>
            );
          })}
        </div>

        {/* Tür Filtresi & Sıfırlama */}
        <div className="flex flex-wrap items-center gap-2">
          <div
            className="flex flex-wrap items-center gap-1.5"
            role="group"
            aria-label="Hayvan türü filtresi"
          >
            {ANIMAL_TYPE_OPTIONS.map((option) => {
              const isSelected = filters.animal_type === option.value;
              return (
                <button
                  key={option.value || 'all-types'}
                  type="button"
                  aria-pressed={isSelected}
                  onClick={() => onChangeFilter('animal_type', option.value)}
                  className={`inline-flex min-h-[44px] items-center rounded-xl border px-3 py-2 text-xs font-semibold transition-colors sm:text-sm ${
                    isSelected
                      ? 'border-[#0284C7] bg-[#F0F9FF] text-[#0284C7]'
                      : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                  }`}
                >
                  {option.label}
                </button>
              );
            })}
          </div>

          {activeFilterCount > 0 && (
            <button
              type="button"
              onClick={onResetFilters}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-100"
            >
              <RotateCcw className="h-4 w-4" aria-hidden="true" />
              <span>Temizle ({activeFilterCount})</span>
            </button>
          )}
        </div>
      </div>

      {/* Sonuç özeti */}
      <div className="mt-3 flex items-center justify-between text-xs font-medium text-slate-500">
        <span className="inline-flex items-center gap-1.5">
          <Filter className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
          {isFetching
            ? 'Noktalar güncelleniyor...'
            : `${totalResults} besleme noktası listeleniyor`}
        </span>
        {filters.city && (
          <span className="text-slate-600">
            Bölge:{' '}
            <strong className="font-semibold text-slate-800">
              {filters.city}
              {filters.district ? ` / ${filters.district}` : ''}
            </strong>
          </span>
        )}
      </div>
    </section>
  );
}
