import { useEffect, useId, useState } from 'react';
import {
  AlertCircle,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  LogIn,
  Mail,
} from 'lucide-react';
import Modal from './Modal';
import { extractErrorMessage, loginUser } from '../services/api';
import { stripHtmlTags } from '../utils/formatters';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function LoginModal({
  isOpen,
  onClose,
  onSuccess,
  onSwitchToRegister,
}) {
  const formId = useId();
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
      nextErrors.email = 'E-posta adresi zorunludur.';
    } else if (!EMAIL_PATTERN.test(cleanEmail)) {
      nextErrors.email = 'Geçerli bir e-posta adresi giriniz.';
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
      const response = await loginUser({
        email: cleanEmail,
        password,
      });
      setPassword('');
      onSuccess?.(response);
      onClose?.();
    } catch (error) {
      const message = extractErrorMessage(error);
      const serverField = error.response?.data?.field;
      if (serverField) {
        setFieldErrors((prev) => ({ ...prev, [serverField]: message }));
      }
      setSubmitError(message);
    } finally {
      setIsSubmitting(false);
    }
  };

  const footer = (
    <div className="flex flex-col-reverse gap-2.5 sm:flex-row sm:items-center sm:justify-between">
      <button
        type="button"
        onClick={() => {
          if (isSubmitting) return;
          onSwitchToRegister?.();
        }}
        disabled={isSubmitting}
        className="inline-flex min-h-[44px] items-center justify-center rounded-xl border border-green-200 bg-[#F0FDF4] px-3.5 py-2 text-xs font-bold text-[#15803D] transition-colors hover:bg-green-100 disabled:opacity-50 sm:text-sm"
      >
        Hesabınız yok mu? Kayıt Ol
      </button>

      <div className="flex flex-col-reverse gap-2 sm:flex-row">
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
          form={formId}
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
              <span>Giriş Yap</span>
            </>
          )}
        </button>
      </div>
    </div>
  );

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Giriş Yap"
      subtitle="Gönüllü veya yönetici hesabınızla PatiNokta oturumunuzu açın."
      icon={LogIn}
      iconClassName="bg-[#F0FDF4] text-[#15803D] border-green-200"
      size="md"
      disableClose={isSubmitting}
      footer={footer}
    >
      <form
        id={formId}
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
            className="mb-1.5 block text-xs font-bold text-slate-700 sm:text-sm"
          >
            E-posta Adresi{' '}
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
              autoComplete="email"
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
              placeholder="ornek@eposta.com"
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
            className="mb-1.5 block text-xs font-bold text-slate-700 sm:text-sm"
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
              placeholder="Şifrenizi girin"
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

        <div className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-3 text-xs leading-relaxed text-slate-600">
          <p className="font-bold text-slate-800">
            Giriş için istenen bilgiler:
          </p>
          <ul className="mt-1 list-disc space-y-0.5 pl-4">
            <li>Kayıtlı e-posta adresiniz ve hesap şifreniz.</li>
            <li>
              Şifre kuralı: Yeni kayıtlarda en az 8 karakter, 1 büyük harf, 1
              küçük harf ve 1 rakam zorunludur.
            </li>
          </ul>
          <p className="mt-1.5 text-slate-500">
            Oturumunuz 7 gün boyunca korunur; besleme, not, sohbet ve ilanlarda
            adınız otomatik olarak hesabınızdan alınır.
          </p>
        </div>
      </form>
    </Modal>
  );
}
