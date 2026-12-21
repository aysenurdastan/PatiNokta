import { useEffect, useState } from 'react';
import {
  BookOpen,
  HeartHandshake,
  LogIn,
  LogOut,
  MapPin,
  Menu,
  MessageCircle,
  PawPrint,
  Plus,
  ShieldCheck,
  Stethoscope,
  User,
  UserPlus,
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
  onLoginClick,
  onRegisterClick,
  onLogoutClick,
  onAdminClick,
  currentUser = null,
  openPollsCount = 0,
}) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const isLoggedIn = Boolean(currentUser);
  const isAdmin = currentUser?.role === 'admin';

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
      <div className="mx-auto max-w-7xl px-3 sm:px-6 lg:px-8">
        <div className="flex h-16 items-center justify-between gap-2">
          {/* Marka Logosu */}
          <button
            type="button"
            onClick={() => handleTabClick('points')}
            className="group flex min-h-[44px] shrink-0 items-center gap-2 rounded-xl px-1 text-left transition-colors hover:bg-slate-50"
            aria-label="PatiNokta ana sayfasına dön"
          >
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#15803D] text-white shadow-sm transition-transform group-hover:scale-105 sm:h-10 sm:w-10">
              <PawPrint className="h-5 w-5" aria-hidden="true" />
            </span>
            <div className="leading-tight">
              <span className="block text-base font-extrabold tracking-tight text-slate-900 sm:text-lg">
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
                  title={tab.label}
                  className={`inline-flex min-h-[44px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl px-2.5 py-2 text-sm font-semibold transition-all ${
                    isActive
                      ? 'bg-[#F0FDF4] text-[#15803D] ring-1 ring-inset ring-green-200'
                      : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                  }`}
                >
                  <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span className="2xl:hidden">{tab.shortLabel}</span>
                  <span className="hidden 2xl:inline">{tab.label}</span>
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
          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            <button
              type="button"
              onClick={onNewPointClick}
              className="inline-flex min-h-[44px] items-center gap-1.5 whitespace-nowrap rounded-xl bg-[#15803D] px-3 py-2 text-xs font-semibold text-white shadow-sm transition-colors hover:bg-[#166534] active:scale-[0.99] sm:px-3.5 sm:text-sm"
            >
              <Plus className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span className="hidden sm:inline">Yeni Nokta</span>
              <span className="sm:hidden">Ekle</span>
            </button>

            {isLoggedIn ? (
              <>
                {/* Masaüstü / Tablet Kullanıcı Rozeti */}
                <button
                  type="button"
                  onClick={isAdmin ? onAdminClick : undefined}
                  disabled={!isAdmin}
                  aria-label={
                    isAdmin
                      ? `${currentUser.name} — Yönetici oturumu detayları`
                      : `${currentUser.name} — Gönüllü hesabı`
                  }
                  className={`hidden min-h-[44px] items-center gap-2 rounded-xl border px-3 py-1.5 text-left transition-colors md:inline-flex ${
                    isAdmin
                      ? 'cursor-pointer border-amber-300 bg-[#FFFBEB] text-[#B45309] hover:bg-amber-100/80'
                      : 'cursor-default border-green-200 bg-[#F0FDF4] text-[#15803D]'
                  }`}
                >
                  {isAdmin ? (
                    <ShieldCheck
                      className="h-4 w-4 shrink-0 text-[#D97706]"
                      aria-hidden="true"
                    />
                  ) : (
                    <User
                      className="h-4 w-4 shrink-0 text-[#15803D]"
                      aria-hidden="true"
                    />
                  )}
                  <span className="max-w-[110px] truncate text-xs font-bold text-slate-900">
                    {currentUser.name}
                  </span>
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wide ${
                      isAdmin
                        ? 'bg-amber-200/80 text-[#92400E]'
                        : 'bg-green-200/70 text-[#166534]'
                    }`}
                  >
                    {isAdmin ? 'Yönetici' : 'Gönüllü'}
                  </span>
                </button>

                {/* Masaüstü / Tablet Çıkış Yap */}
                <button
                  type="button"
                  onClick={onLogoutClick}
                  aria-label="Çıkış Yap"
                  className="hidden min-h-[44px] items-center gap-1.5 whitespace-nowrap rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 transition-colors hover:border-red-200 hover:bg-[#FEF2F2] hover:text-[#DC2626] md:inline-flex sm:text-sm"
                >
                  <LogOut className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>Çıkış Yap</span>
                </button>
              </>
            ) : (
              <>
                {/* Mobil (375px taşmasız) ve Masaüstü Giriş Yap */}
                <button
                  type="button"
                  onClick={onLoginClick}
                  className="inline-flex min-h-[44px] items-center gap-1.5 whitespace-nowrap rounded-xl border border-slate-200 bg-white px-2.5 py-2 text-xs font-semibold text-slate-700 transition-colors hover:border-slate-300 hover:bg-slate-50 hover:text-slate-900 sm:px-3.5 sm:text-sm"
                >
                  <LogIn className="h-4 w-4 shrink-0 text-slate-500" aria-hidden="true" />
                  <span className="hidden sm:inline">Giriş Yap</span>
                  <span className="sm:hidden">Giriş</span>
                </button>

                {/* Tablet / Masaüstü Kayıt Ol */}
                <button
                  type="button"
                  onClick={onRegisterClick}
                  className="hidden min-h-[44px] items-center gap-1.5 whitespace-nowrap rounded-xl border border-green-300 bg-[#F0FDF4] px-3.5 py-2 text-sm font-semibold text-[#15803D] transition-colors hover:bg-green-100/80 sm:inline-flex"
                >
                  <UserPlus className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>Kayıt Ol</span>
                </button>
              </>
            )}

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

            {/* Mobil Hesap / Kimlik Doğrulama Alanı */}
            <div className="mt-2 border-t border-slate-100 pt-3 md:hidden">
              {isLoggedIn ? (
                <div className="space-y-2.5">
                  <div
                    className={`flex items-center justify-between gap-2 rounded-xl border px-3.5 py-2.5 ${
                      isAdmin
                        ? 'border-amber-200 bg-[#FFFBEB]'
                        : 'border-green-200 bg-[#F0FDF4]'
                    }`}
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-bold text-slate-900">
                        {currentUser.name}
                      </p>
                      <p className="truncate text-xs text-slate-600">
                        {currentUser.email}
                      </p>
                    </div>
                    <span
                      className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-extrabold ${
                        isAdmin
                          ? 'bg-amber-200/80 text-[#92400E]'
                          : 'bg-green-200/70 text-[#166534]'
                      }`}
                    >
                      {isAdmin ? (
                        <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                      ) : (
                        <User className="h-3.5 w-3.5" aria-hidden="true" />
                      )}
                      <span>{isAdmin ? 'Yönetici' : 'Gönüllü'}</span>
                    </span>
                  </div>

                  {isAdmin && (
                    <button
                      type="button"
                      onClick={() => {
                        setMobileMenuOpen(false);
                        onAdminClick?.();
                      }}
                      className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-amber-300 bg-white px-4 py-2 text-sm font-semibold text-[#B45309] transition-colors hover:bg-[#FFFBEB]"
                    >
                      <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                      <span>Yönetici Paneli Bilgisi</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => {
                      setMobileMenuOpen(false);
                      onLogoutClick?.();
                    }}
                    className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-red-200 bg-[#FEF2F2] px-4 py-2 text-sm font-semibold text-[#DC2626] transition-colors hover:bg-red-100"
                  >
                    <LogOut className="h-4 w-4" aria-hidden="true" />
                    <span>Çıkış Yap</span>
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setMobileMenuOpen(false);
                      onLoginClick?.();
                    }}
                    className="flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-50"
                  >
                    <LogIn className="h-4 w-4 shrink-0 text-slate-500" aria-hidden="true" />
                    <span>Giriş Yap</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setMobileMenuOpen(false);
                      onRegisterClick?.();
                    }}
                    className="flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-xl border border-green-300 bg-[#F0FDF4] px-3 py-2 text-sm font-semibold text-[#15803D] transition-colors hover:bg-green-100"
                  >
                    <UserPlus className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>Kayıt Ol</span>
                  </button>
                </div>
              )}
            </div>
          </nav>
        </div>
      )}
    </header>
  );
}
