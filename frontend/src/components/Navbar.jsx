import { useEffect, useState } from 'react';
import {
  BookOpen,
  HeartHandshake,
  LogIn,
  LogOut,
  MapPin,
  Menu,
  MessageCircle,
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
    shortLabel: 'Besleme Noktaları',
    icon: MapPin,
  },
  {
    id: 'chat',
    label: 'Gönüllü Sohbet',
    shortLabel: 'Gönüllü Sohbet',
    icon: MessageCircle,
  },
  {
    id: 'polls',
    label: 'Tedavi Destek',
    shortLabel: 'Tedavi Destek',
    icon: HeartHandshake,
  },
  {
    id: 'vets',
    label: 'Belediye Veterinerleri',
    shortLabel: 'Belediye Veterinerleri',
    icon: Stethoscope,
  },
  {
    id: 'guides',
    label: 'Bakım Rehberi',
    shortLabel: 'Bakım Rehberi',
    icon: BookOpen,
  },
];

function BrandPawIcon() {
  return (
    <svg
      viewBox="0 0 32 32"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className="h-7 w-7 shrink-0 transition-transform duration-200 group-hover:scale-105"
      aria-hidden="true"
    >
      <defs>
        <linearGradient
          id="patinokta-paw-grad"
          x1="4"
          y1="4"
          x2="28"
          y2="28"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" stopColor="#2DD4BF" />
          <stop offset="55%" stopColor="#38BDF8" />
          <stop offset="100%" stopColor="#FFB703" />
        </linearGradient>
      </defs>
      {/* Parmak yastıkları */}
      <ellipse cx="9.2" cy="12.2" rx="2.7" ry="3.4" transform="rotate(-18 9.2 12.2)" fill="#2DD4BF" />
      <ellipse cx="14.1" cy="8.5" rx="2.6" ry="3.5" transform="rotate(-6 14.1 8.5)" fill="#38BDF8" />
      <ellipse cx="19.6" cy="8.7" rx="2.6" ry="3.5" transform="rotate(8 19.6 8.7)" fill="#FBBF24" />
      <ellipse cx="24.0" cy="12.8" rx="2.7" ry="3.4" transform="rotate(20 24.0 12.8)" fill="#FFB703" />
      {/* Ana pati tabanı */}
      <path
        d="M16.4 14.6C12.7 14.6 9.4 17.7 9.4 21.1C9.4 23.5 11.2 25.2 13.5 25.2C14.8 25.2 15.6 24.6 16.5 24.6C17.4 24.6 18.2 25.2 19.5 25.2C21.8 25.2 23.6 23.5 23.6 21.1C23.6 17.7 20.1 14.6 16.4 14.6Z"
        fill="url(#patinokta-paw-grad)"
      />
    </svg>
  );
}

export default function Navbar({
  activeTab,
  onSelectTab,
  onNewPointClick,
  onLoginClick,
  onRegisterClick,
  onLogoutClick,
  onAccountClick,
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
    <header className="sticky top-0 z-40 border-b border-white/15 bg-[#0B3954]/95 text-white shadow-lg backdrop-blur-md">
      <div className="mx-auto max-w-7xl px-2.5 sm:px-6 lg:px-8">
        <div className="flex h-16 items-center justify-between gap-1.5 sm:gap-3">
          {/* Kutusuz Sade Turkuaz-Amber Pati İkonu + Tek Renk Beyaz PatiNokta */}
          <button
            type="button"
            onClick={() => handleTabClick('points')}
            className="group flex min-h-[44px] shrink-0 items-center gap-2 rounded-xl px-1.5 text-left transition-colors hover:bg-white/10"
            aria-label="PatiNokta ana sayfasına dön"
          >
            <BrandPawIcon />
            <span className="text-base font-extrabold tracking-tight text-white sm:text-xl">
              PatiNokta
            </span>
          </button>

          {/* Masaüstü 5 Orijinal Sekme Navigasyonu */}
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
                  className={`inline-flex min-h-[44px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl px-3 py-2 text-xs font-bold transition-all 2xl:px-3.5 2xl:text-sm ${
                    isActive
                      ? 'bg-[#FFB703] text-[#0B3954] shadow-sm ring-1 ring-amber-300'
                      : 'text-slate-100 hover:bg-white/10 hover:text-white'
                  }`}
                >
                  <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{tab.label}</span>
                  {tab.id === 'polls' && openPollsCount > 0 && (
                    <span
                      className={`ml-0.5 inline-flex h-5 min-w-[20px] items-center justify-center rounded-full px-1.5 text-[11px] font-extrabold ${
                        isActive
                          ? 'bg-[#0B3954] text-[#FFB703]'
                          : 'bg-[#E63946] text-white'
                      }`}
                    >
                      {openPollsCount}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          {/* Sağ Aksiyon Butonları (375px taşmasız) */}
          <div className="flex min-w-0 shrink-0 items-center gap-1.5 sm:gap-2">
            {isLoggedIn ? (
              <>
                <button
                  type="button"
                  onClick={onAccountClick}
                  aria-label={`${currentUser.name} — Hesabım panelini aç`}
                  title="Hesabım"
                  className={`inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded-xl border px-2 py-1.5 text-left transition-colors sm:gap-2 sm:px-3 ${
                    isAdmin
                      ? 'border-[#FFB703]/70 bg-[#FFB703]/15 text-[#FFB703] hover:bg-[#FFB703]/25'
                      : 'border-teal-300/40 bg-white/10 text-white hover:bg-white/20'
                  }`}
                >
                  {isAdmin ? (
                    <ShieldCheck
                      className="h-4 w-4 shrink-0 text-[#FFB703]"
                      aria-hidden="true"
                    />
                  ) : (
                    <User
                      className="h-4 w-4 shrink-0 text-teal-200"
                      aria-hidden="true"
                    />
                  )}
                  <span className="max-w-[74px] truncate text-xs font-bold text-white sm:max-w-[115px]">
                    {currentUser.name}
                  </span>
                  <span
                    className={`hidden rounded-full px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wide sm:inline-block ${
                      isAdmin
                        ? 'bg-[#FFB703] text-[#0B3954]'
                        : 'bg-[#087E8B] text-white'
                    }`}
                  >
                    {isAdmin ? 'Yönetici' : 'Hesabım'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={onLogoutClick}
                  aria-label="Çıkış Yap"
                  title="Çıkış Yap"
                  className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border border-white/25 bg-white/10 px-2.5 py-2 text-xs font-bold text-white transition-colors hover:border-red-300 hover:bg-[#E63946] sm:px-3"
                >
                  <LogOut className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span className="hidden md:inline">Çıkış Yap</span>
                </button>
              </>
            ) : (
              <>
                <button
                  type="button"
                  onClick={onLoginClick}
                  className="inline-flex min-h-[44px] items-center justify-center gap-1 whitespace-nowrap rounded-xl border border-white/30 bg-white/10 px-2.5 py-2 text-xs font-bold text-white transition-colors hover:bg-white/20 sm:gap-1.5 sm:px-3.5 sm:text-sm"
                >
                  <LogIn className="h-4 w-4 shrink-0 text-[#FFB703]" aria-hidden="true" />
                  <span className="hidden sm:inline">Giriş Yap</span>
                  <span className="sm:hidden">Giriş</span>
                </button>

                <button
                  type="button"
                  onClick={onRegisterClick}
                  className="inline-flex min-h-[44px] items-center justify-center gap-1 whitespace-nowrap rounded-xl bg-[#FFB703] px-2.5 py-2 text-xs font-extrabold text-[#0B3954] shadow-sm transition-colors hover:bg-amber-300 sm:gap-1.5 sm:px-3.5 sm:text-sm"
                >
                  <UserPlus className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>Kayıt Ol</span>
                </button>
              </>
            )}

            <button
              type="button"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              aria-expanded={mobileMenuOpen}
              aria-controls="mobile-nav-menu"
              aria-label={mobileMenuOpen ? 'Menüyü kapat' : 'Menüyü aç'}
              className="inline-flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-xl border border-white/25 bg-white/10 text-white transition-colors hover:bg-white/20 xl:hidden"
            >
              {mobileMenuOpen ? (
                <X className="h-5 w-5" aria-hidden="true" />
              ) : (
                <Menu className="h-5 w-5" aria-hidden="true" />
              )}
            </button>
          </div>
        </div>

        {/* Tablet ve Orta Ekranlar İçin Yatay Kaydırılabilir 5 Sekme Çubuğu */}
        <nav
          aria-label="Hızlı sekme gezinmesi"
          className="hidden items-center gap-1.5 overflow-x-auto border-t border-white/10 py-2 md:flex xl:hidden"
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
                className={`inline-flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold transition-all sm:text-sm ${
                  isActive
                    ? 'bg-[#FFB703] text-[#0B3954] shadow-sm'
                    : 'text-slate-100 hover:bg-white/10 hover:text-white'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{tab.label}</span>
                {tab.id === 'polls' && openPollsCount > 0 && (
                  <span
                    className={`inline-flex h-5 min-w-[20px] items-center justify-center rounded-full px-1.5 text-[11px] font-extrabold ${
                      isActive
                        ? 'bg-[#0B3954] text-[#FFB703]'
                        : 'bg-[#E63946] text-white'
                    }`}
                  >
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
          className="border-t border-white/15 bg-[#082C41] px-4 pb-4 pt-3 text-white shadow-xl xl:hidden"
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
                  className={`flex min-h-[46px] w-full items-center justify-between rounded-xl px-3.5 py-2.5 text-left text-sm font-bold transition-colors ${
                    isActive
                      ? 'bg-[#FFB703] text-[#0B3954]'
                      : 'text-slate-100 hover:bg-white/10'
                  }`}
                >
                  <span className="flex items-center gap-2.5">
                    <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>{tab.label}</span>
                  </span>
                  {tab.id === 'polls' && openPollsCount > 0 && (
                    <span
                      className={`inline-flex h-5 min-w-[22px] items-center justify-center rounded-full px-2 text-xs font-extrabold ${
                        isActive
                          ? 'bg-[#0B3954] text-[#FFB703]'
                          : 'bg-[#E63946] text-white'
                      }`}
                    >
                      {openPollsCount}
                    </span>
                  )}
                </button>
              );
            })}

            {onNewPointClick && (
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  onNewPointClick();
                }}
                className="mt-1 flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-teal-300/40 bg-[#087E8B] px-4 py-2 text-sm font-bold text-white transition-colors hover:bg-[#0a93a2]"
              >
                <Plus className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Yeni Besleme Noktası Ekle</span>
              </button>
            )}

            <div className="mt-2 border-t border-white/15 pt-3">
              {isLoggedIn ? (
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between gap-2 rounded-xl border border-white/15 bg-white/10 px-3.5 py-2.5">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-bold text-white">
                        {currentUser.name}
                      </p>
                      <p className="truncate text-xs text-teal-100/80">
                        {currentUser.email}
                      </p>
                    </div>
                    <span
                      className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-extrabold ${
                        isAdmin
                          ? 'bg-[#FFB703] text-[#0B3954]'
                          : 'bg-[#087E8B] text-white'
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

                  <button
                    type="button"
                    onClick={() => {
                      setMobileMenuOpen(false);
                      onAccountClick?.();
                    }}
                    className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-teal-300/40 bg-white/10 px-4 py-2 text-sm font-bold text-white transition-colors hover:bg-white/20"
                  >
                    <User className="h-4 w-4" aria-hidden="true" />
                    <span>Hesabım &amp; İlanlarım</span>
                  </button>

                  {isAdmin && (
                    <button
                      type="button"
                      onClick={() => {
                        setMobileMenuOpen(false);
                        onAdminClick?.();
                      }}
                      className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-[#FFB703]/60 bg-[#FFB703]/15 px-4 py-2 text-sm font-bold text-[#FFB703] transition-colors hover:bg-[#FFB703]/25"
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
                    className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-[#E63946] px-4 py-2 text-sm font-bold text-white transition-colors hover:bg-red-600"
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
                    className="flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-xl border border-white/25 bg-white/10 px-3 py-2 text-sm font-bold text-white transition-colors hover:bg-white/20"
                  >
                    <LogIn className="h-4 w-4 shrink-0 text-[#FFB703]" aria-hidden="true" />
                    <span>Giriş Yap</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setMobileMenuOpen(false);
                      onRegisterClick?.();
                    }}
                    className="flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-xl bg-[#FFB703] px-3 py-2 text-sm font-extrabold text-[#0B3954] transition-colors hover:bg-amber-300"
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
