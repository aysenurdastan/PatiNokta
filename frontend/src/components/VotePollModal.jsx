import { useEffect, useId, useState } from 'react';
import {
  AlertCircle,
  Banknote,
  Car,
  Check,
  HeartHandshake,
  Home,
  Info,
  Loader2,
  MapPin,
  Phone,
  Share2,
} from 'lucide-react';
import Modal from './Modal';
import { extractErrorMessage, votePoll } from '../services/api';
import { formatCurrency, stripHtmlTags } from '../utils/formatters';

const NICKNAME_STORAGE_KEY = 'patinokta_volunteer_nickname';
const MIN_NAME_LENGTH = 2;
const MAX_NAME_LENGTH = 100;
const MAX_NOTE_LENGTH = 400;
const MAX_CONTACT_INFO_LENGTH = 150;
const MAX_AMOUNT = 99999999.99;

const SUPPORT_OPTIONS = [
  {
    value: 'maddi_destek',
    label: 'Maddi Destek Taahhüdü',
    hint: 'Tedavi masrafına ₺ katkısı sözü ver',
    icon: Banknote,
    activeClass: 'border-[#D97706] bg-[#FFFBEB] text-[#B45309] ring-1 ring-[#D97706]/30',
  },
  {
    value: 'veteriner_ulasim',
    label: 'Veteriner Ulaşımı',
    hint: 'Kliniğe nakil / taşıma desteği',
    icon: Car,
    activeClass: 'border-[#0284C7] bg-[#F0F9FF] text-[#0369A1] ring-1 ring-[#0284C7]/30',
  },
  {
    value: 'gecici_yuva',
    label: 'Geçici Yuva',
    hint: 'İyileşme sürecinde güvenli ortam sağla',
    icon: Home,
    activeClass: 'border-[#15803D] bg-[#F0FDF4] text-[#15803D] ring-1 ring-[#15803D]/30',
  },
  {
    value: 'paylasim',
    label: 'Duyuru Paylaşımı',
    hint: 'Daha fazla gönüllüye ulaşsın',
    icon: Share2,
    activeClass: 'border-slate-700 bg-slate-100 text-slate-900 ring-1 ring-slate-700/20',
  },
];

const QUICK_AMOUNTS = [100, 250, 500, 1000];

function readStoredNickname() {
  try {
    return localStorage.getItem(NICKNAME_STORAGE_KEY) || '';
  } catch {
    return '';
  }
}

function writeStoredNickname(value) {
  try {
    if (value) {
      localStorage.setItem(NICKNAME_STORAGE_KEY, value);
    }
  } catch {
    // Depolama erişimi kısıtlıysa sessizce devam et
  }
}

function parseAmount(rawValue) {
  const normalized = String(rawValue ?? '').trim().replace(',', '.');
  if (!normalized) return 0;
  if (!/^\d+(\.\d{1,2})?$/.test(normalized)) return NaN;
  return Number(normalized);
}

export default function VotePollModal({
  isOpen,
  onClose,
  poll,
  defaultVolunteerName = '',
  onSuccess,
}) {
  const formId = useId();
  const [volunteerName, setVolunteerName] = useState('');
  const [supportType, setSupportType] = useState('maddi_destek');
  const [pledgeAmount, setPledgeAmount] = useState('');
  const [contactInfo, setContactInfo] = useState('');
  const [note, setNote] = useState('');
  const [errors, setErrors] = useState({});
  const [submitError, setSubmitError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setVolunteerName(defaultVolunteerName || readStoredNickname());
    setSupportType(poll && poll.estimated_cost > 0 ? 'maddi_destek' : 'veteriner_ulasim');
    setPledgeAmount('');
    setContactInfo('');
    setNote('');
    setErrors({});
    setSubmitError('');
    setIsSubmitting(false);
  }, [isOpen, poll?.id, defaultVolunteerName]); // eslint-disable-line react-hooks/exhaustive-deps

  const clearFieldError = (field) => {
    if (errors[field]) {
      setErrors((prev) => {
        const next = { ...prev };
        delete next[field];
        return next;
      });
    }
    if (submitError) setSubmitError('');
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (isSubmitting || !poll) return;

    const nextErrors = {};
    const cleanName = stripHtmlTags(volunteerName);
    const cleanNote = stripHtmlTags(note);
    const cleanContactInfo = stripHtmlTags(contactInfo);
    const rawAmount = String(pledgeAmount).trim();
    const parsedAmount = parseAmount(rawAmount);

    if (cleanName.length < MIN_NAME_LENGTH) {
      nextErrors.volunteer_name = `Gönüllü adı en az ${MIN_NAME_LENGTH} karakter olmalıdır.`;
    } else if (cleanName.length > MAX_NAME_LENGTH) {
      nextErrors.volunteer_name = `Gönüllü adı en fazla ${MAX_NAME_LENGTH} karakter olabilir.`;
    }

    if (rawAmount !== '') {
      if (Number.isNaN(parsedAmount) || parsedAmount < 0 || parsedAmount > MAX_AMOUNT) {
        nextErrors.pledge_amount =
          'Geçerli bir tutar giriniz (0 veya pozitif, en fazla 2 ondalık basamak).';
      }
    }

    if (supportType === 'maddi_destek') {
      if (!rawAmount || Number.isNaN(parsedAmount) || parsedAmount <= 0) {
        nextErrors.pledge_amount =
          'Maddi destek taahhüdü için 0’dan büyük bir tutar girmelisiniz.';
      }
    }

    if (cleanContactInfo && cleanContactInfo.length < 3) {
      nextErrors.contact_info = 'İletişim bilgisi en az 3 karakter olmalıdır.';
    } else if (cleanContactInfo.length > MAX_CONTACT_INFO_LENGTH) {
      nextErrors.contact_info = `İletişim bilgisi en fazla ${MAX_CONTACT_INFO_LENGTH} karakter olabilir.`;
    }

    if (cleanNote.length > MAX_NOTE_LENGTH) {
      nextErrors.note = `Destek notu en fazla ${MAX_NOTE_LENGTH} karakter olabilir.`;
    }

    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      setSubmitError('Lütfen alanları kontrol edip tekrar deneyin.');
      return;
    }

    setIsSubmitting(true);
    setSubmitError('');

    const payload = {
      volunteer_name: cleanName,
      support_type: supportType,
      pledge_amount: rawAmount ? parsedAmount : 0,
    };
    if (cleanNote) {
      payload.note = cleanNote;
    }
    if (cleanContactInfo) {
      payload.contact_info = cleanContactInfo;
    }

    try {
      const response = await votePoll(poll.id, payload);
      writeStoredNickname(cleanName);
      onSuccess?.(response);
      onClose?.();
    } catch (error) {
      const message = extractErrorMessage(error);
      const serverField = error.response?.data?.field;
      if (serverField) {
        setErrors((prev) => ({ ...prev, [serverField]: message }));
      }
      setSubmitError(message);
    } finally {
      setIsSubmitting(false);
    }
  };

  const progress = Math.min(100, Math.max(0, Number(poll?.progress_percent ?? 0)));
  const isFinancial = supportType === 'maddi_destek';

  const footer = (
    <div className="flex flex-col-reverse gap-2.5 sm:flex-row sm:items-center sm:justify-end">
      <button
        type="button"
        onClick={onClose}
        disabled={isSubmitting}
        className="inline-flex min-h-[44px] w-full items-center justify-center rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto"
      >
        Vazgeç
      </button>
      <button
        type="submit"
        form={formId}
        disabled={isSubmitting || !poll}
        className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-[#15803D] px-5 py-2 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-[#166534] disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto"
      >
        {isSubmitting ? (
          <>
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            <span>Kaydediliyor...</span>
          </>
        ) : (
          <>
            <Check className="h-4 w-4" aria-hidden="true" />
            <span>Desteğimi Kaydet</span>
          </>
        )}
      </button>
    </div>
  );

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Destek Ol / Ankete Katıl"
      subtitle="Seçtiğiniz destek türü şeffaf biçimde katılımcı listesine eklenir."
      icon={HeartHandshake}
      iconClassName="bg-[#FFFBEB] text-[#D97706] border-amber-200"
      size="lg"
      disableClose={isSubmitting}
      footer={footer}
    >
      {poll && (
        <div className="mb-5 rounded-xl border border-amber-200/80 bg-[#FFFBEB]/70 p-3.5">
          <div className="flex items-start justify-between gap-2">
            <h3 className="text-sm font-bold leading-snug text-slate-900">
              {poll.title}
            </h3>
            <span className="shrink-0 text-xs font-bold text-[#B45309]">
              %{progress}
            </span>
          </div>
          <p className="mt-1 inline-flex items-center gap-1 text-xs font-medium text-slate-600">
            <MapPin className="h-3.5 w-3.5 text-[#D97706]" aria-hidden="true" />
            {poll.city} / {poll.district}
          </p>
          {poll.estimated_cost > 0 && (
            <div className="mt-2.5">
              <div className="h-2 w-full overflow-hidden rounded-full bg-amber-200/60">
                <div
                  className="h-full rounded-full bg-[#D97706] transition-all duration-300"
                  style={{ width: `${progress}%` }}
                />
              </div>
              <div className="mt-1.5 flex items-center justify-between text-xs text-slate-600">
                <span>
                  Taahhüt:{' '}
                  <strong className="font-semibold text-slate-900">
                    {formatCurrency(poll.pledged_amount)}
                  </strong>
                </span>
                <span>
                  Hedef:{' '}
                  <strong className="font-semibold text-slate-900">
                    {formatCurrency(poll.estimated_cost)}
                  </strong>
                </span>
              </div>
            </div>
          )}
        </div>
      )}

      <form id={formId} onSubmit={handleSubmit} noValidate className="space-y-4">
        {submitError && (
          <div
            role="alert"
            className="flex items-start gap-2.5 rounded-xl border border-red-200 bg-[#FEF2F2] px-3.5 py-3 text-sm text-[#DC2626]"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{submitError}</span>
          </div>
        )}

        {/* Destek Türü */}
        <div>
          <span className="mb-2 block text-sm font-semibold text-slate-800">
            Destek Türü <span className="text-[#DC2626]">*</span>
          </span>
          <div
            className="grid grid-cols-1 gap-2.5 sm:grid-cols-2"
            role="radiogroup"
            aria-label="Destek türü seçin"
          >
            {SUPPORT_OPTIONS.map((option) => {
              const Icon = option.icon;
              const isSelected = supportType === option.value;
              return (
                <button
                  key={option.value}
                  type="button"
                  role="radio"
                  aria-checked={isSelected}
                  onClick={() => {
                    setSupportType(option.value);
                    clearFieldError('pledge_amount');
                  }}
                  className={`flex min-h-[56px] items-start gap-3 rounded-xl border p-3 text-left transition-all ${
                    isSelected
                      ? option.activeClass
                      : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50'
                  }`}
                >
                  <Icon className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
                  <span className="min-w-0">
                    <span className="block text-sm font-bold leading-tight">
                      {option.label}
                    </span>
                    <span className="mt-0.5 block text-xs opacity-80">
                      {option.hint}
                    </span>
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Gönüllü Adı */}
        <div>
          <div className="mb-1.5 flex items-center justify-between gap-2">
            <label
              htmlFor={`${formId}-name`}
              className="text-sm font-semibold text-slate-800"
            >
              Adınız / Takma Adınız <span className="text-[#DC2626]">*</span>
            </label>
            <span className="text-xs text-slate-400">
              {volunteerName.length}/{MAX_NAME_LENGTH}
            </span>
          </div>
          <input
            id={`${formId}-name`}
            type="text"
            data-autofocus="true"
            maxLength={MAX_NAME_LENGTH}
            value={volunteerName}
            onChange={(event) => {
              setVolunteerName(event.target.value);
              clearFieldError('volunteer_name');
            }}
            placeholder="Örn: Ayşe K. veya Pati Dostu"
            aria-invalid={Boolean(errors.volunteer_name)}
            aria-describedby={errors.volunteer_name ? `${formId}-name-err` : undefined}
            className={`min-h-[44px] w-full rounded-xl border px-3.5 text-sm text-slate-900 placeholder:text-slate-400 transition-colors focus:bg-white focus:outline-none ${
              errors.volunteer_name
                ? 'border-red-300 bg-[#FEF2F2]/40 focus:border-[#DC2626]'
                : 'border-slate-200 bg-slate-50/70 focus:border-[#15803D]'
            }`}
          />
          {errors.volunteer_name && (
            <p id={`${formId}-name-err`} className="mt-1 text-xs font-medium text-[#DC2626]">
              {errors.volunteer_name}
            </p>
          )}
        </div>

        {/* Taahhüt Tutarı */}
        <div>
          <label
            htmlFor={`${formId}-amount`}
            className="mb-1.5 block text-sm font-semibold text-slate-800"
          >
            Taahhüt Tutarı (₺){' '}
            {isFinancial ? (
              <span className="text-[#DC2626]">*</span>
            ) : (
              <span className="text-xs font-normal text-slate-500">(Opsiyonel)</span>
            )}
          </label>
          <div className="relative">
            <span
              className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-sm font-bold text-slate-500"
              aria-hidden="true"
            >
              ₺
            </span>
            <input
              id={`${formId}-amount`}
              type="text"
              inputMode="decimal"
              value={pledgeAmount}
              onChange={(event) => {
                setPledgeAmount(event.target.value);
                clearFieldError('pledge_amount');
              }}
              placeholder={isFinancial ? 'Örn: 250' : 'Maddi katkı eklemek isterseniz (opsiyonel)'}
              aria-invalid={Boolean(errors.pledge_amount)}
              aria-describedby={errors.pledge_amount ? `${formId}-amount-err` : undefined}
              className={`min-h-[44px] w-full rounded-xl border pl-8 pr-3.5 text-sm font-medium text-slate-900 placeholder:text-slate-400 transition-colors focus:bg-white focus:outline-none ${
                errors.pledge_amount
                  ? 'border-red-300 bg-[#FEF2F2]/40 focus:border-[#DC2626]'
                  : 'border-slate-200 bg-slate-50/70 focus:border-[#15803D]'
              }`}
            />
          </div>

          {isFinancial && (
            <div className="mt-2 flex flex-wrap gap-2">
              {QUICK_AMOUNTS.map((amount) => (
                <button
                  key={amount}
                  type="button"
                  onClick={() => {
                    setPledgeAmount(String(amount));
                    clearFieldError('pledge_amount');
                  }}
                  className={`inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border px-3 text-xs font-semibold transition-colors ${
                    String(pledgeAmount).trim() === String(amount)
                      ? 'border-[#D97706] bg-[#FFFBEB] text-[#B45309]'
                      : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  {formatCurrency(amount)}
                </button>
              ))}
            </div>
          )}

          {errors.pledge_amount && (
            <p id={`${formId}-amount-err`} className="mt-1 text-xs font-medium text-[#DC2626]">
              {errors.pledge_amount}
            </p>
          )}
        </div>

        {/* İletişim Bilgisi (Opsiyonel) */}
        <div>
          <div className="mb-1.5 flex items-center justify-between gap-2">
            <label
              htmlFor={`${formId}-contact-info`}
              className="text-sm font-semibold text-slate-800"
            >
              İletişim Bilgisi (Araç / Geçici Yuva / Teyit için){' '}
              <span className="text-xs font-normal text-slate-500">(Opsiyonel)</span>
            </label>
            <span className="text-xs text-slate-400">
              {contactInfo.length}/{MAX_CONTACT_INFO_LENGTH}
            </span>
          </div>
          <div className="relative">
            <Phone
              className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
            <input
              id={`${formId}-contact-info`}
              type="text"
              maxLength={MAX_CONTACT_INFO_LENGTH}
              value={contactInfo}
              onChange={(event) => {
                setContactInfo(event.target.value);
                clearFieldError('contact_info');
              }}
              placeholder="Örn: 0532 000 00 00 veya WhatsApp / @kullanici"
              aria-invalid={Boolean(errors.contact_info)}
              aria-describedby={errors.contact_info ? `${formId}-contact-info-err` : undefined}
              className={`min-h-[44px] w-full rounded-xl border pl-10 pr-3.5 text-sm text-slate-900 placeholder:text-slate-400 transition-colors focus:bg-white focus:outline-none ${
                errors.contact_info
                  ? 'border-red-300 bg-[#FEF2F2]/40 focus:border-[#DC2626]'
                  : 'border-slate-200 bg-slate-50/70 focus:border-[#15803D]'
              }`}
            />
          </div>
          {errors.contact_info && (
            <p id={`${formId}-contact-info-err`} className="mt-1 text-xs font-medium text-[#DC2626]">
              {errors.contact_info}
            </p>
          )}
        </div>

        {/* Gönüllü Notu */}
        <div>
          <div className="mb-1.5 flex items-center justify-between gap-2">
            <label
              htmlFor={`${formId}-note`}
              className="text-sm font-semibold text-slate-800"
            >
              Gönüllü Notu{' '}
              <span className="text-xs font-normal text-slate-500">(Opsiyonel)</span>
            </label>
            <span className="text-xs text-slate-400">
              {note.length}/{MAX_NOTE_LENGTH}
            </span>
          </div>
          <textarea
            id={`${formId}-note`}
            rows={3}
            maxLength={MAX_NOTE_LENGTH}
            value={note}
            onChange={(event) => {
              setNote(event.target.value);
              clearFieldError('note');
            }}
            placeholder="Örn: Akşam 18:00 sonrası araçla kliniğe götürebilirim veya klinik hesabına doğrudan ödeyebilirim."
            aria-invalid={Boolean(errors.note)}
            aria-describedby={errors.note ? `${formId}-note-err` : undefined}
            className={`w-full resize-y rounded-xl border px-3.5 py-2.5 text-sm leading-relaxed text-slate-900 placeholder:text-slate-400 transition-colors focus:bg-white focus:outline-none ${
              errors.note
                ? 'border-red-300 bg-[#FEF2F2]/40 focus:border-[#DC2626]'
                : 'border-slate-200 bg-slate-50/70 focus:border-[#15803D]'
            }`}
          />
          {errors.note && (
            <p id={`${formId}-note-err`} className="mt-1 text-xs font-medium text-[#DC2626]">
              {errors.note}
            </p>
          )}
        </div>

        <p className="flex items-start gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-xs leading-relaxed text-slate-600">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#0284C7]" aria-hidden="true" />
          <span>
            PatiNokta üzerinden ödeme tahsilatı yapılmaz. Girdiğiniz tutar,
            dayanışma sürecini şeffaf takip etmek için gönüllü taahhüdü olarak kaydedilir.
          </span>
        </p>
      </form>
    </Modal>
  );
}
