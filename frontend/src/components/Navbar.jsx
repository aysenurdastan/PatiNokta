import { useEffect, useState } from 'react';
import {
  BookOpen,
  HeartHandshake,
  MapPin,
  Menu,
  MessageCircle,
  PawPrint,
  Plus,
  ShieldCheck,
  Stethoscope,
  X,
} from 'lucide-react';

export const NAV_TABS = [
  {
    id: 'points',
    label: 'Besleme Noktaları',
    shortLabel: 'Noktalar',
    icon: MapPin,
  },
  {
    id: 'chat',
    label: 'Gönüllü Sohbet',
    shortLabel: 'Sohbet',
    icon: MessageCircle,
  },
  {
    id: 'polls',
    label: 'Tedavi Anketleri',
    shortLabel: 'Anketler',
    icon: HeartHandshake,
  },
  {
    id: 'vets',
    label: 'Belediye Veterinerleri',
    shortLabel: 'Veterinerler',
    icon: Stethoscope,
  },
  {
    id: 'guides',
    label: 'Bakım & Beslenme Rehberi',
    shortLabel: 'Rehber',
    icon: BookOpen,
  },
];

export default function Navbar({
  activeTab,
  onSelectTab,
  onNewPointClick,
  onAdminClick,
  adminUser = null,
  openPollsCount = 0,
}) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const isAdmin = Boolean(adminUser);

  useEffect(() => {
    if (!mobileMenuOpen) return undefined;

    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        setMobileMenuOpen(false);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [mobileMenuOpen]);

  const handleTabClick = (tabId) => {
    onSelectTab(tabId);
    setMobileMenuOpen(false);
  };

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/95 backdrop-blur-md">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="flex h-16 items-center justify-between gap-3">
          {/* Marka Logosu */}
          <button
            type="button"
            onClick={() => handleTabClick('points')}
            className="group flex min-h-[44px] items-center gap-2.5 rounded-xl px-1.5 text-left transition-colors hover:bg-slate-50"
            aria-label="PatiNokta ana sayfasına dön"
          >
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#15803D] text-white shadow-sm transition-transform group-hover:scale-105">
              <PawPrint className="h-5 w-5" aria-hidden="true" />
            </span>
            <div className="leading-tight">
              <span className="block text-lg font-extrabold tracking-tight text-slate-900">
                Pati<span className="text-[#15803D]">Nokta</span>
              </span>
              <span className="hidden text-[11px] font-medium text-slate-500 sm:block">
                Besleme ve Dayanışma Ağı
              </span>
            </div>
          </button>

          {/* Masaüstü Sekme Navigasyonu */}
          <nav
            aria-label="Ana gezinme"
            className="hidden items-center gap-1 xl:flex"
          >
            {NAV_TABS.map((tab) => {
              const Icon = tab.icon;
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => handleTabClick(tab.id)}
                  aria-current={isActive ? 'page' : undefined}
                  className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-xl px-3 py-2 text-sm font-semibold transition-all ${
                    isActive
                      ? 'bg-[#F0FDF4] text-[#15803D] ring-1 ring-inset ring-green-200'
                      : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                  }`}
                >
                  <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{tab.label}</span>
                  {tab.id === 'polls' && openPollsCount > 0 && (
                    <span className="ml-0.5 inline-flex h-5 min-w-[20px] items-center justify-center rounded-full bg-[#FFFBEB] px-1.5 text-xs font-bold text-[#D97706] ring-1 ring-inset ring-amber-200">
                      {openPollsCount}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          {/* Sağ Aksiyon Butonları */}
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onNewPointClick}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-[#15803D] px-3.5 py-2 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-[#166534] active:scale-[0.99]"
            >
              <Plus className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span className="hidden sm:inline">Yeni Nokta</span>
              <span className="sm:hidden">Ekle</span>
            </button>

            <button
              type="button"
              onClick={onAdminClick}
              className={`hidden min-h-[44px] items-center gap-1.5 rounded-xl border px-3.5 py-2 text-sm font-semibold transition-colors sm:inline-flex ${
                isAdmin
                  ? 'border-amber-300 bg-[#FFFBEB] text-[#B45309] hover:bg-amber-100/80'
                  : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50 hover:text-slate-900'
              }`}
              aria-label={isAdmin ? 'Aktif yönetici oturumu ve çıkış' : 'Yönetici girişi'}
            >
              <ShieldCheck
                className={`h-4 w-4 shrink-0 ${isAdmin ? 'text-[#D97706]' : 'text-slate-500'}`}
                aria-hidden="true"
              />
              <span>{isAdmin ? 'Yönetici Aktif' : 'Yönetici'}</span>
            </button>

            {/* Mobil / Tablet Menü Butonu */}
            <button
              type="button"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              aria-expanded={mobileMenuOpen}
              aria-controls="mobile-nav-menu"
              aria-label={mobileMenuOpen ? 'Menüyü kapat' : 'Menüyü aç'}
              className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-700 transition-colors hover:bg-slate-50 xl:hidden"
            >
              {mobileMenuOpen ? (
                <X className="h-5 w-5" aria-hidden="true" />
              ) : (
                <Menu className="h-5 w-5" aria-hidden="true" />
              )}
            </button>
          </div>
        </div>

        {/* Tablet/Orta ekranlar için yatay kaydırılabilir hızlı sekme çubuğu (md - lg) */}
        <nav
          aria-label="Hızlı sekme gezinmesi"
          className="hidden items-center gap-1.5 overflow-x-auto border-t border-slate-100 py-2 md:flex xl:hidden"
        >
          {NAV_TABS.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => handleTabClick(tab.id)}
                aria-current={isActive ? 'page' : undefined}
                className={`inline-flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-xl px-3.5 py-2 text-sm font-semibold transition-all ${
                  isActive
                    ? 'bg-[#F0FDF4] text-[#15803D] ring-1 ring-inset ring-green-200'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{tab.label}</span>
                {tab.id === 'polls' && openPollsCount > 0 && (
                  <span className="inline-flex h-5 min-w-[20px] items-center justify-center rounded-full bg-[#FFFBEB] px-1.5 text-xs font-bold text-[#D97706] ring-1 ring-inset ring-amber-200">
                    {openPollsCount}
                  </span>
                )}
              </button>
            );
          })}
        </nav>
      </div>

      {/* Mobil Açılır Menü */}
      {mobileMenuOpen && (
        <div
          id="mobile-nav-menu"
          className="border-t border-slate-200 bg-white px-4 pb-4 pt-3 shadow-lg xl:hidden"
        >
          <nav aria-label="Mobil gezinme" className="flex flex-col gap-1.5">
            {NAV_TABS.map((tab) => {
              const Icon = tab.icon;
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => handleTabClick(tab.id)}
                  aria-current={isActive ? 'page' : undefined}
                  className={`flex min-h-[46px] w-full items-center justify-between rounded-xl px-3.5 py-2.5 text-left text-sm font-semibold transition-colors ${
                    isActive
                      ? 'bg-[#F0FDF4] text-[#15803D] ring-1 ring-inset ring-green-200'
                      : 'text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  <span className="flex items-center gap-2.5">
                    <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>{tab.label}</span>
                  </span>
                  {tab.id === 'polls' && openPollsCount > 0 && (
                    <span className="inline-flex h-5 min-w-[22px] items-center justify-center rounded-full bg-[#FFFBEB] px-2 text-xs font-bold text-[#D97706] ring-1 ring-inset ring-amber-200">
                      {openPollsCount}
                    </span>
                  )}
                </button>
              );
            })}

            <div className="mt-2 grid grid-cols-1 gap-2 border-t border-slate-100 pt-3 sm:hidden">
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  onAdminClick();
                }}
                className={`flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl border px-4 py-2.5 text-sm font-semibold transition-colors ${
                  isAdmin
                    ? 'border-amber-300 bg-[#FFFBEB] text-[#B45309] hover:bg-amber-100/80'
                    : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                }`}
              >
                <ShieldCheck
                  className={`h-4 w-4 ${isAdmin ? 'text-[#D97706]' : 'text-slate-500'}`}
                  aria-hidden="true"
                />
                <span>{isAdmin ? 'Yönetici Oturumu Aktif' : 'Yönetici Girişi'}</span>
              </button>
            </div>
          </nav>
        </div>
      )}
    </header>
  );
}
