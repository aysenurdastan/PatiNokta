import { useEffect, useId, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Eye,
  EyeOff,
  HeartHandshake,
  Loader2,
  Lock,
  LogIn,
  LogOut,
  Mail,
  MapPin,
  MessageCircle,
  ShieldCheck,
  Stethoscope,
} from 'lucide-react';
import Modal from './Modal';
import {
  adminLogin,
  extractErrorMessage,
  setAdminToken,
} from '../services/api';
import { stripHtmlTags } from '../utils/formatters';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function AdminLoginModal({
  isOpen,
  onClose,
  adminUser,
  onLoginSuccess,
  onLogoutSuccess,
}) {
  const emailId = useId();
  const passwordId = useId();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [fieldErrors, setFieldErrors] = useState({});
  const [submitError, setSubmitError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setFieldErrors({});
    setSubmitError('');
    setPassword('');
    setShowPassword(false);
    setIsSubmitting(false);
  }, [isOpen]);

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (isSubmitting) return;

    const cleanEmail = stripHtmlTags(email).toLowerCase();
    const nextErrors = {};

    if (!cleanEmail) {
      nextErrors.email = 'Yönetici e-posta adresi zorunludur.';
    } else if (!EMAIL_PATTERN.test(cleanEmail)) {
      nextErrors.email = 'Geçerli bir e-posta adresi girin.';
    } else if (cleanEmail.length > 120) {
      nextErrors.email = 'E-posta adresi en fazla 120 karakter olabilir.';
    }

    if (!password.trim()) {
      nextErrors.password = 'Şifre alanı zorunludur.';
    } else if (password.length > 128) {
      nextErrors.password = 'Şifre en fazla 128 karakter olabilir.';
    }

    if (Object.keys(nextErrors).length > 0) {
      setFieldErrors(nextErrors);
      return;
    }

    setIsSubmitting(true);
    setSubmitError('');

    try {
      const response = await adminLogin({
        email: cleanEmail,
        password,
      });
      setPassword('');
      onLoginSuccess?.(response);
      onClose?.();
    } catch (error) {
      setSubmitError(extractErrorMessage(error));
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleLogout = () => {
    setAdminToken('');
    onLogoutSuccess?.();
    onClose?.();
  };

  const isLoggedIn = Boolean(adminUser);

  const footer = isLoggedIn ? (
    <div className="flex flex-col-reverse gap-2.5 sm:flex-row sm:items-center sm:justify-between">
      <button
        type="button"
        onClick={onClose}
        className="inline-flex min-h-[44px] items-center justify-center rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-50"
      >
        Kapat
      </button>
      <button
        type="button"
        onClick={handleLogout}
        className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-[#DC2626] px-5 py-2 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-red-700"
      >
        <LogOut className="h-4 w-4" aria-hidden="true" />
        <span>Yönetici Çıkışı Yap</span>
      </button>
    </div>
  ) : (
    <div className="flex flex-col-reverse gap-2.5 sm:flex-row sm:justify-end">
      <button
        type="button"
        onClick={onClose}
        disabled={isSubmitting}
        className="inline-flex min-h-[44px] items-center justify-center rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
      >
        Vazgeç
      </button>
      <button
        type="submit"
        form="admin-login-form"
        disabled={isSubmitting}
        className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-[#15803D] px-5 py-2 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-[#166534] disabled:cursor-not-allowed disabled:opacity-60"
      >
        {isSubmitting ? (
          <>
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            <span>Giriş Yapılıyor...</span>
          </>
        ) : (
          <>
            <LogIn className="h-4 w-4" aria-hidden="true" />
            <span>Yönetici Girişi Yap</span>
          </>
        )}
      </button>
    </div>
  );

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={isLoggedIn ? 'Yönetici Oturumu Aktif' : 'Yönetici Girişi'}
      subtitle={
        isLoggedIn
          ? 'Tüm sekmelerde moderasyon ve kayıt yönetimi yetkileriniz açıktır.'
          : 'Besleme noktaları, sohbet mesajları ve tedavi anketlerini yönetmek için giriş yapın.'
      }
      icon={ShieldCheck}
      iconClassName={
        isLoggedIn
          ? 'bg-[#F0FDF4] text-[#15803D] border-green-200'
          : 'bg-[#FFFBEB] text-[#D97706] border-amber-200'
      }
      size="md"
      disableClose={isSubmitting}
      footer={footer}
    >
      {isLoggedIn ? (
        <div className="space-y-4">
          {/* Oturum Bilgisi */}
          <div className="rounded-2xl border border-green-200 bg-[#F0FDF4]/80 p-4">
            <div className="flex items-start gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#15803D] text-white">
                <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <p className="text-sm font-extrabold text-slate-900">
                  {adminUser.name || 'PatiNokta Yönetici'}
                </p>
                <p className="mt-0.5 truncate text-xs font-medium text-slate-600">
                  {adminUser.email}
                </p>
                <span className="mt-2 inline-flex items-center gap-1 rounded-full border border-green-200 bg-white px-2.5 py-0.5 text-[11px] font-bold text-[#15803D]">
                  <ShieldCheck className="h-3 w-3" aria-hidden="true" />
                  <span>Yetkili Yönetici Oturumu</span>
                </span>
              </div>
            </div>
          </div>

          {/* Aktif Moderasyon Yetkileri */}
          <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4">
            <h3 className="text-xs font-extrabold uppercase tracking-wide text-slate-500">
              Aktif Moderasyon Yetkileri
            </h3>
            <ul className="mt-3 space-y-2.5 text-xs font-medium text-slate-700">
              <li className="flex items-start gap-2.5">
                <MapPin
                  className="mt-0.5 h-4 w-4 shrink-0 text-[#15803D]"
                  aria-hidden="true"
                />
                <span>
                  <strong className="font-bold text-slate-900">
                    Besleme Noktaları:
                  </strong>{' '}
                  Hatalı/mükerrer besleme noktalarını ve uygunsuz gönüllü
                  notlarını onay penceresiyle silebilirsiniz.
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <MessageCircle
                  className="mt-0.5 h-4 w-4 shrink-0 text-[#0284C7]"
                  aria-hidden="true"
                />
                <span>
                  <strong className="font-bold text-slate-900">
                    Gönüllü Sohbet:
                  </strong>{' '}
                  Sohbet odalarındaki spam veya uygunsuz mesajları kalıcı olarak
                  kaldırabilirsiniz.
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <HeartHandshake
                  className="mt-0.5 h-4 w-4 shrink-0 text-[#D97706]"
                  aria-hidden="true"
                />
                <span>
                  <strong className="font-bold text-slate-900">
                    Tedavi Anketleri:
                  </strong>{' '}
                  Anketleri &ldquo;Tedavi Tamamlandı&rdquo; olarak kapatabilir,
                  yeniden açabilir veya silebilirsiniz.
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <Stethoscope
                  className="mt-0.5 h-4 w-4 shrink-0 text-[#0284C7]"
                  aria-hidden="true"
                />
                <span>
                  <strong className="font-bold text-slate-900">
                    Belediye Veterinerleri:
                  </strong>{' '}
                  Güncelliğini yitiren veya mükerrer veteriner kayıtlarını onay
                  penceresiyle kaldırabilirsiniz.
                </span>
              </li>
            </ul>
          </div>
        </div>
      ) : (
        <form
          id="admin-login-form"
          onSubmit={handleSubmit}
          noValidate
          className="space-y-4"
        >
          {submitError && (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-xl border border-red-200 bg-[#FEF2F2] px-3.5 py-3 text-xs font-semibold text-[#DC2626] sm:text-sm"
            >
              <AlertCircle
                className="mt-0.5 h-4 w-4 shrink-0"
                aria-hidden="true"
              />
              <span>{submitError}</span>
            </div>
          )}

          {/* E-posta */}
          <div>
            <label
              htmlFor={emailId}
              className="mb-1.5 block text-xs font-bold text-slate-700"
            >
              Yönetici E-posta Adresi{' '}
              <span className="text-[#DC2626]" aria-hidden="true">
                *
              </span>
            </label>
            <div className="relative">
              <Mail
                className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                aria-hidden="true"
              />
              <input
                id={emailId}
                type="email"
                required
                autoComplete="username"
                data-autofocus="true"
                value={email}
                maxLength={120}
                disabled={isSubmitting}
                aria-invalid={Boolean(fieldErrors.email)}
                aria-describedby={
                  fieldErrors.email ? `${emailId}-error` : undefined
                }
                onChange={(event) => {
                  setEmail(event.target.value);
                  if (fieldErrors.email) {
                    setFieldErrors((prev) => ({ ...prev, email: '' }));
                  }
                  if (submitError) setSubmitError('');
                }}
                placeholder="admin@patinokta.org"
                className={`min-h-[44px] w-full rounded-xl border bg-white pl-10 pr-3.5 text-sm text-slate-900 placeholder:text-slate-400 transition-colors focus:outline-none disabled:bg-slate-100 ${
                  fieldErrors.email
                    ? 'border-[#DC2626] focus:border-[#DC2626]'
                    : 'border-slate-200 focus:border-[#15803D]'
                }`}
              />
            </div>
            {fieldErrors.email && (
              <p
                id={`${emailId}-error`}
                className="mt-1 text-xs font-medium text-[#DC2626]"
              >
                {fieldErrors.email}
              </p>
            )}
          </div>

          {/* Şifre */}
          <div>
            <label
              htmlFor={passwordId}
              className="mb-1.5 block text-xs font-bold text-slate-700"
            >
              Şifre{' '}
              <span className="text-[#DC2626]" aria-hidden="true">
                *
              </span>
            </label>
            <div className="relative">
              <Lock
                className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                aria-hidden="true"
              />
              <input
                id={passwordId}
                type={showPassword ? 'text' : 'password'}
                required
                autoComplete="current-password"
                value={password}
                maxLength={128}
                disabled={isSubmitting}
                aria-invalid={Boolean(fieldErrors.password)}
                aria-describedby={
                  fieldErrors.password ? `${passwordId}-error` : undefined
                }
                onChange={(event) => {
                  setPassword(event.target.value);
                  if (fieldErrors.password) {
                    setFieldErrors((prev) => ({ ...prev, password: '' }));
                  }
                  if (submitError) setSubmitError('');
                }}
                placeholder="Yönetici şifrenizi girin"
                className={`min-h-[44px] w-full rounded-xl border bg-white pl-10 pr-12 text-sm text-slate-900 placeholder:text-slate-400 transition-colors focus:outline-none disabled:bg-slate-100 ${
                  fieldErrors.password
                    ? 'border-[#DC2626] focus:border-[#DC2626]'
                    : 'border-slate-200 focus:border-[#15803D]'
                }`}
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                disabled={isSubmitting}
                aria-label={showPassword ? 'Şifreyi gizle' : 'Şifreyi göster'}
                className="absolute right-0 top-1/2 flex min-h-[44px] min-w-[44px] -translate-y-1/2 items-center justify-center rounded-xl text-slate-400 transition-colors hover:text-slate-700 disabled:opacity-40"
              >
                {showPassword ? (
                  <EyeOff className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <Eye className="h-4 w-4" aria-hidden="true" />
                )}
              </button>
            </div>
            {fieldErrors.password && (
              <p
                id={`${passwordId}-error`}
                className="mt-1 text-xs font-medium text-[#DC2626]"
              >
                {fieldErrors.password}
              </p>
            )}
          </div>

          <p className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs leading-relaxed text-slate-600">
            Oturumunuz yalnızca bu tarayıcı sekmesi açık kaldığı sürece imzalı
            güvenlik anahtarı (Bearer token) ile korunur.
          </p>
        </form>
      )}
    </Modal>
  );
}
