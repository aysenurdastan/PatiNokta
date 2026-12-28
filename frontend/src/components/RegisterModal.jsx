import { useEffect, useId, useMemo, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Circle,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  Mail,
  ShieldCheck,
  User,
  UserPlus,
} from 'lucide-react';
import Modal from './Modal';
import { extractErrorMessage, registerUser } from '../services/api';
import { stripHtmlTags } from '../utils/formatters';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MIN_NAME_LENGTH = 2;
const MAX_NAME_LENGTH = 80;
const MIN_PASSWORD_LENGTH = 8;
const MAX_PASSWORD_LENGTH = 128;

function evaluatePassword(password) {
  const rules = {
    length:
      password.length >= MIN_PASSWORD_LENGTH &&
      password.length <= MAX_PASSWORD_LENGTH,
    upper: /\p{Lu}/u.test(password),
    lower: /\p{Ll}/u.test(password),
    digit: /\d/.test(password),
  };

  const passedCount = Object.values(rules).filter(Boolean).length;
  let strengthLabel = 'Zayıf';
  let strengthColorClass = 'text-[#DC2626]';
  let barColorClass = 'bg-[#DC2626]';

  if (passedCount === 4 && password.length >= 10) {
    strengthLabel = 'Güçlü';
    strengthColorClass = 'text-[#15803D]';
    barColorClass = 'bg-[#15803D]';
  } else if (passedCount === 4) {
    strengthLabel = 'Uygun';
    strengthColorClass = 'text-[#15803D]';
    barColorClass = 'bg-[#15803D]';
  } else if (passedCount >= 2) {
    strengthLabel = 'Orta';
    strengthColorClass = 'text-[#D97706]';
    barColorClass = 'bg-[#D97706]';
  }

  return {
    rules,
    passedCount,
    isAllValid: passedCount === 4,
    strengthLabel,
    strengthColorClass,
    barColorClass,
  };
}

export default function RegisterModal({
  isOpen,
  onClose,
  onSuccess,
  onSwitchToLogin,
}) {
  const formId = useId();
  const nameId = useId();
  const emailId = useId();
  const passwordId = useId();
  const confirmId = useId();

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [passwordConfirm, setPasswordConfirm] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [fieldErrors, setFieldErrors] = useState({});
  const [submitError, setSubmitError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setName('');
    setEmail('');
    setPassword('');
    setPasswordConfirm('');
    setShowPassword(false);
    setShowConfirm(false);
    setFieldErrors({});
    setSubmitError('');
    setIsSubmitting(false);
  }, [isOpen]);

  const passwordEval = useMemo(() => evaluatePassword(password), [password]);
  const passwordsMatch =
    passwordConfirm.length > 0 && password === passwordConfirm;

  const clearFieldError = (field) => {
    if (fieldErrors[field]) {
      setFieldErrors((prev) => ({ ...prev, [field]: '' }));
    }
    if (submitError) setSubmitError('');
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (isSubmitting) return;

    const cleanName = stripHtmlTags(name);
    const cleanEmail = stripHtmlTags(email).toLowerCase();
    const nextErrors = {};

    if (!cleanName) {
      nextErrors.name = 'Ad Soyad alanı zorunludur.';
    } else if (cleanName.length < MIN_NAME_LENGTH) {
      nextErrors.name = `Ad Soyad en az ${MIN_NAME_LENGTH} karakter olmalıdır.`;
    } else if (cleanName.length > MAX_NAME_LENGTH) {
      nextErrors.name = `Ad Soyad en fazla ${MAX_NAME_LENGTH} karakter olabilir.`;
    }

    if (!cleanEmail) {
      nextErrors.email = 'E-posta adresi zorunludur.';
    } else if (!EMAIL_PATTERN.test(cleanEmail)) {
      nextErrors.email = 'Geçerli bir e-posta adresi giriniz.';
    } else if (cleanEmail.length > 120) {
      nextErrors.email = 'E-posta adresi en fazla 120 karakter olabilir.';
    }

    if (!password) {
      nextErrors.password = 'Şifre alanı zorunludur.';
    } else if (password.length < MIN_PASSWORD_LENGTH) {
      nextErrors.password = `Şifre en az ${MIN_PASSWORD_LENGTH} karakter olmalıdır.`;
    } else if (password.length > MAX_PASSWORD_LENGTH) {
      nextErrors.password = `Şifre en fazla ${MAX_PASSWORD_LENGTH} karakter olabilir.`;
    } else if (!passwordEval.rules.upper) {
      nextErrors.password = 'Şifre en az 1 büyük harf içermelidir.';
    } else if (!passwordEval.rules.lower) {
      nextErrors.password = 'Şifre en az 1 küçük harf içermelidir.';
    } else if (!passwordEval.rules.digit) {
      nextErrors.password = 'Şifre en az 1 rakam içermelidir.';
    }

    if (!passwordConfirm) {
      nextErrors.password_confirm = 'Şifre tekrarı alanı zorunludur.';
    } else if (password !== passwordConfirm) {
      nextErrors.password_confirm = 'Şifreler birbiriyle eşleşmiyor.';
    }

    if (Object.keys(nextErrors).length > 0) {
      setFieldErrors(nextErrors);
      setSubmitError('Lütfen form alanlarını kontrol edip tekrar deneyin.');
      return;
    }

    setIsSubmitting(true);
    setSubmitError('');

    try {
      const response = await registerUser({
        name: cleanName,
        email: cleanEmail,
        password,
        password_confirm: passwordConfirm,
      });
      setPassword('');
      setPasswordConfirm('');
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
          onSwitchToLogin?.();
        }}
        disabled={isSubmitting}
        className="inline-flex min-h-[44px] items-center justify-center rounded-xl border border-green-200 bg-[#F0FDF4] px-3.5 py-2 text-xs font-bold text-[#15803D] transition-colors hover:bg-green-100 disabled:opacity-50 sm:text-sm"
      >
        Zaten kayıtlıyım · Giriş Yap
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
              <span>Kaydediliyor...</span>
            </>
          ) : (
            <>
              <UserPlus className="h-4 w-4" aria-hidden="true" />
              <span>Kayıt Ol</span>
            </>
          )}
        </button>
      </div>
    </div>
  );

  const ruleItems = [
    { key: 'length', label: 'En az 8 karakter (en fazla 128)' },
    { key: 'upper', label: 'En az 1 büyük harf (A-Z)' },
    { key: 'lower', label: 'En az 1 küçük harf (a-z)' },
    { key: 'digit', label: 'En az 1 rakam (0-9)' },
  ];

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Gönüllü Kayıt Ol"
      subtitle="PatiNokta gönüllü topluluğuna katılın, besleme ve tedavi dayanışmasını kolaylaştırın."
      icon={UserPlus}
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
        <div className="rounded-xl border border-green-200 bg-[#F0FDF4]/80 px-3.5 py-2.5 text-xs leading-relaxed text-slate-700">
          <strong className="font-bold text-[#15803D]">İstenen Bilgiler:</strong>{' '}
          Ad Soyad (2–80 karakter), geçerli e-posta adresi ve en az 8 karakterli
          güçlü şifre (en az 1 büyük harf, 1 küçük harf ve 1 rakam).
        </div>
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

        {/* Ad Soyad */}
        <div>
          <div className="mb-1.5 flex items-center justify-between gap-2">
            <label
              htmlFor={nameId}
              className="text-xs font-bold text-slate-700 sm:text-sm"
            >
              Ad Soyad{' '}
              <span className="text-[#DC2626]" aria-hidden="true">
                *
              </span>
            </label>
            <span className="text-xs text-slate-400">
              {name.length}/{MAX_NAME_LENGTH}
            </span>
          </div>
          <div className="relative">
            <User
              className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
            <input
              id={nameId}
              type="text"
              required
              autoComplete="name"
              data-autofocus="true"
              value={name}
              maxLength={MAX_NAME_LENGTH}
              disabled={isSubmitting}
              aria-invalid={Boolean(fieldErrors.name)}
              aria-describedby={fieldErrors.name ? `${nameId}-error` : undefined}
              onChange={(event) => {
                setName(event.target.value);
                clearFieldError('name');
              }}
              placeholder="Örn: Elif Yılmaz"
              className={`min-h-[44px] w-full rounded-xl border bg-white pl-10 pr-3.5 text-sm text-slate-900 placeholder:text-slate-400 transition-colors focus:outline-none disabled:bg-slate-100 ${
                fieldErrors.name
                  ? 'border-[#DC2626] focus:border-[#DC2626]'
                  : 'border-slate-200 focus:border-[#15803D]'
              }`}
            />
          </div>
          {fieldErrors.name && (
            <p
              id={`${nameId}-error`}
              className="mt-1 text-xs font-medium text-[#DC2626]"
            >
              {fieldErrors.name}
            </p>
          )}
        </div>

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
              value={email}
              maxLength={120}
              disabled={isSubmitting}
              aria-invalid={Boolean(fieldErrors.email)}
              aria-describedby={
                fieldErrors.email ? `${emailId}-error` : undefined
              }
              onChange={(event) => {
                setEmail(event.target.value);
                clearFieldError('email');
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

        {/* Şifre + Canlı Güç Göstergesi */}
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
              autoComplete="new-password"
              value={password}
              maxLength={MAX_PASSWORD_LENGTH}
              disabled={isSubmitting}
              aria-invalid={Boolean(fieldErrors.password)}
              aria-describedby={`${passwordId}-rules ${fieldErrors.password ? `${passwordId}-error` : ''}`.trim()}
              onChange={(event) => {
                setPassword(event.target.value);
                clearFieldError('password');
                if (fieldErrors.password_confirm) {
                  clearFieldError('password_confirm');
                }
              }}
              placeholder="Güçlü bir şifre belirleyin"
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

          {/* Canlı Şifre Gücü ve Kural Göstergesi */}
          <div
            id={`${passwordId}-rules`}
            className="mt-2.5 rounded-xl border border-slate-200 bg-slate-50/90 p-3"
          >
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="inline-flex items-center gap-1.5 font-semibold text-slate-700">
                <ShieldCheck
                  className="h-3.5 w-3.5 text-slate-500"
                  aria-hidden="true"
                />
                <span>Şifre Gücü</span>
              </span>
              <span
                className={`font-bold ${
                  password.length === 0
                    ? 'text-slate-400'
                    : passwordEval.strengthColorClass
                }`}
              >
                {password.length === 0 ? 'Girilmedi' : passwordEval.strengthLabel}
              </span>
            </div>

            <div className="mt-2 grid grid-cols-4 gap-1.5" aria-hidden="true">
              {[1, 2, 3, 4].map((step) => (
                <span
                  key={step}
                  className={`h-1.5 rounded-full transition-colors ${
                    password.length > 0 && passwordEval.passedCount >= step
                      ? passwordEval.barColorClass
                      : 'bg-slate-200'
                  }`}
                />
              ))}
            </div>

            <ul className="mt-2.5 grid grid-cols-1 gap-1 text-xs sm:grid-cols-2">
              {ruleItems.map((rule) => {
                const met = passwordEval.rules[rule.key];
                return (
                  <li
                    key={rule.key}
                    className={`flex items-center gap-1.5 font-medium ${
                      met ? 'text-[#15803D]' : 'text-slate-500'
                    }`}
                  >
                    {met ? (
                      <CheckCircle2
                        className="h-3.5 w-3.5 shrink-0 text-[#15803D]"
                        aria-hidden="true"
                      />
                    ) : (
                      <Circle
                        className="h-3.5 w-3.5 shrink-0 text-slate-300"
                        aria-hidden="true"
                      />
                    )}
                    <span>{rule.label}</span>
                  </li>
                );
              })}
            </ul>
          </div>
        </div>

        {/* Şifre Tekrar */}
        <div>
          <label
            htmlFor={confirmId}
            className="mb-1.5 block text-xs font-bold text-slate-700 sm:text-sm"
          >
            Şifre Tekrar{' '}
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
              id={confirmId}
              type={showConfirm ? 'text' : 'password'}
              required
              autoComplete="new-password"
              value={passwordConfirm}
              maxLength={MAX_PASSWORD_LENGTH}
              disabled={isSubmitting}
              aria-invalid={Boolean(fieldErrors.password_confirm)}
              aria-describedby={
                fieldErrors.password_confirm ? `${confirmId}-error` : undefined
              }
              onChange={(event) => {
                setPasswordConfirm(event.target.value);
                clearFieldError('password_confirm');
              }}
              placeholder="Şifrenizi tekrar girin"
              className={`min-h-[44px] w-full rounded-xl border bg-white pl-10 pr-12 text-sm text-slate-900 placeholder:text-slate-400 transition-colors focus:outline-none disabled:bg-slate-100 ${
                fieldErrors.password_confirm
                  ? 'border-[#DC2626] focus:border-[#DC2626]'
                  : passwordsMatch
                    ? 'border-[#15803D] focus:border-[#15803D]'
                    : 'border-slate-200 focus:border-[#15803D]'
              }`}
            />
            <button
              type="button"
              onClick={() => setShowConfirm((prev) => !prev)}
              disabled={isSubmitting}
              aria-label={
                showConfirm
                  ? 'Şifre tekrarını gizle'
                  : 'Şifre tekrarını göster'
              }
              className="absolute right-0 top-1/2 flex min-h-[44px] min-w-[44px] -translate-y-1/2 items-center justify-center rounded-xl text-slate-400 transition-colors hover:text-slate-700 disabled:opacity-40"
            >
              {showConfirm ? (
                <EyeOff className="h-4 w-4" aria-hidden="true" />
              ) : (
                <Eye className="h-4 w-4" aria-hidden="true" />
              )}
            </button>
          </div>
          {fieldErrors.password_confirm ? (
            <p
              id={`${confirmId}-error`}
              className="mt-1 text-xs font-medium text-[#DC2626]"
            >
              {fieldErrors.password_confirm}
            </p>
          ) : passwordsMatch ? (
            <p className="mt-1 inline-flex items-center gap-1 text-xs font-medium text-[#15803D]">
              <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Şifreler eşleşiyor</span>
            </p>
          ) : null}
        </div>
      </form>
    </Modal>
  );
}
