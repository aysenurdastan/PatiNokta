import { useEffect, useId, useState } from 'react';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Droplets,
  Loader2,
  MapPin,
  Package,
  Soup,
  Utensils,
} from 'lucide-react';
import Modal from './Modal';
import { extractErrorMessage, feedPoint } from '../services/api';
import { stripHtmlTags } from '../utils/formatters';

const DEFAULT_VOLUNTEER_NAME = 'Anonim Gönüllü';
const MAX_VOLUNTEER_LENGTH = 100;
const MAX_NOTE_LENGTH = 400;

const FOOD_OPTIONS = [
  { value: 'Kuru Mama', label: 'Kuru Mama', icon: Package },
  { value: 'Su', label: 'Su', icon: Droplets },
  { value: 'Yaş Mama', label: 'Yaş Mama', icon: Soup },
  { value: 'Mama + Su', label: 'Mama + Su', icon: Utensils },
];

export default function FeedModal({
  isOpen,
  onClose,
  point,
  defaultVolunteerName = '',
  onSuccess,
}) {
  const formId = useId();

  const [volunteerName, setVolunteerName] = useState('');
  const [foodType, setFoodType] = useState('Kuru Mama');
  const [note, setNote] = useState('');
  const [errors, setErrors] = useState({});
  const [submitError, setSubmitError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setVolunteerName(defaultVolunteerName || '');
    setFoodType('Kuru Mama');
    setNote('');
    setErrors({});
    setSubmitError('');
    setIsSubmitting(false);
  }, [isOpen, point?.id, defaultVolunteerName]);

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (isSubmitting || !point) return;

    const nextErrors = {};
    const trimmedName = volunteerName.trim();
    const cleanName = stripHtmlTags(trimmedName);

    if (trimmedName) {
      if (cleanName.length < 2) {
        nextErrors.volunteer_name =
          'Gönüllü adı en az 2 karakter olmalıdır veya boş bırakabilirsiniz.';
      } else if (cleanName.length > MAX_VOLUNTEER_LENGTH) {
        nextErrors.volunteer_name = `Gönüllü adı en fazla ${MAX_VOLUNTEER_LENGTH} karakter olabilir.`;
      }
    }

    const trimmedNote = note.trim();
    if (trimmedNote && stripHtmlTags(trimmedNote).length > MAX_NOTE_LENGTH) {
      nextErrors.note = `Besleme notu en fazla ${MAX_NOTE_LENGTH} karakter olabilir.`;
    }

    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      setSubmitError('Lütfen alanları kontrol edip tekrar deneyin.');
      return;
    }

    setIsSubmitting(true);
    setSubmitError('');

    const payload = {
      volunteer_name: trimmedName || DEFAULT_VOLUNTEER_NAME,
      food_type: foodType,
    };
    if (trimmedNote) {
      payload.note = trimmedNote;
    }

    try {
      const response = await feedPoint(point.id, payload);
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
        disabled={isSubmitting || !point}
        className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-[#15803D] px-5 py-2 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-[#166534] disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto"
      >
        {isSubmitting ? (
          <>
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            <span>Bildiriliyor...</span>
          </>
        ) : (
          <>
            <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
            <span>Besleme Yapıldı</span>
          </>
        )}
      </button>
    </div>
  );

  return (
    <Modal
      isOpen={isOpen && Boolean(point)}
      onClose={onClose}
      title="Besleme Bildir"
      subtitle="Noktanın durumunu anlık olarak “Besleme Yapıldı” şeklinde güncelleyin."
      icon={CheckCircle2}
      size="lg"
      disableClose={isSubmitting}
      footer={footer}
    >
      {point && (
        <form id={formId} onSubmit={handleSubmit} noValidate className="space-y-5">
          {/* Hedef Nokta Özeti */}
          <div className="rounded-2xl border border-green-200/80 bg-[#F0FDF4]/70 px-4 py-3">
            <p className="text-sm font-bold text-slate-900">{point.title}</p>
            <p className="mt-1 flex items-center gap-1.5 text-xs font-medium text-slate-600">
              <MapPin className="h-3.5 w-3.5 shrink-0 text-[#15803D]" aria-hidden="true" />
              <span>
                {point.city} / {point.district} · {point.neighborhood}
              </span>
            </p>
          </div>

          {submitError && (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-xl border border-red-200 bg-[#FEF2F2] px-3.5 py-3 text-sm font-medium text-[#DC2626]"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{submitError}</span>
            </div>
          )}

          {/* Gönüllü Adı */}
          <div>
            <label
              htmlFor="feed-volunteer-name"
              className="mb-1.5 block text-sm font-semibold text-slate-800"
            >
              Gönüllü Adı{' '}
              <span className="text-xs font-normal text-slate-500">(İsteğe bağlı)</span>
            </label>
            <input
              id="feed-volunteer-name"
              data-autofocus="true"
              type="text"
              value={volunteerName}
              maxLength={MAX_VOLUNTEER_LENGTH}
              disabled={isSubmitting}
              aria-invalid={Boolean(errors.volunteer_name)}
              aria-describedby={
                errors.volunteer_name
                  ? 'feed-volunteer-name-err'
                  : 'feed-volunteer-name-help'
              }
              onChange={(event) => {
                setVolunteerName(event.target.value);
                if (errors.volunteer_name) {
                  setErrors((prev) => ({ ...prev, volunteer_name: '' }));
                }
                if (submitError) setSubmitError('');
              }}
              placeholder="Örn. Zeynep Kaya"
              className={`min-h-[44px] w-full rounded-xl border bg-white px-3.5 text-sm text-slate-900 placeholder:text-slate-400 transition-colors focus:outline-none disabled:bg-slate-100 ${
                errors.volunteer_name
                  ? 'border-[#DC2626] focus:border-[#DC2626]'
                  : 'border-slate-200 focus:border-[#15803D]'
              }`}
            />
            {errors.volunteer_name ? (
              <p
                id="feed-volunteer-name-err"
                className="mt-1 text-xs font-medium text-[#DC2626]"
              >
                {errors.volunteer_name}
              </p>
            ) : (
              <p id="feed-volunteer-name-help" className="mt-1 text-xs text-slate-500">
                Boş bırakırsanız <strong className="font-semibold text-slate-700">Anonim Gönüllü</strong> olarak kaydedilir.
              </p>
            )}
          </div>

          {/* Bırakılan İçerik */}
          <div>
            <span className="mb-2 block text-sm font-semibold text-slate-800">
              Bırakılan İçerik
            </span>
            <div
              role="radiogroup"
              aria-label="Bırakılan içerik"
              className="grid grid-cols-2 gap-2.5"
            >
              {FOOD_OPTIONS.map((option) => {
                const Icon = option.icon;
                const isSelected = foodType === option.value;
                return (
                  <button
                    key={option.value}
                    type="button"
                    role="radio"
                    aria-checked={isSelected}
                    disabled={isSubmitting}
                    onClick={() => setFoodType(option.value)}
                    className={`flex min-h-[48px] items-center justify-between gap-2 rounded-xl border px-3.5 py-2.5 text-sm font-semibold transition-all disabled:cursor-not-allowed disabled:opacity-60 ${
                      isSelected
                        ? 'border-[#15803D] bg-[#F0FDF4] text-[#15803D] ring-1 ring-inset ring-green-200'
                        : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50'
                    }`}
                  >
                    <span className="inline-flex items-center gap-2">
                      <Icon
                        className={`h-4 w-4 shrink-0 ${
                          isSelected ? 'text-[#15803D]' : 'text-slate-400'
                        }`}
                        aria-hidden="true"
                      />
                      <span>{option.label}</span>
                    </span>
                    {isSelected && (
                      <Check className="h-4 w-4 shrink-0" aria-hidden="true" />
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Kısa Not */}
          <div>
            <div className="mb-1.5 flex items-center justify-between gap-2">
              <label
                htmlFor="feed-note"
                className="block text-sm font-semibold text-slate-800"
              >
                Kısa Not{' '}
                <span className="text-xs font-normal text-slate-500">(İsteğe bağlı)</span>
              </label>
              <span className="text-xs font-medium text-slate-400">
                {note.length} / {MAX_NOTE_LENGTH}
              </span>
            </div>
            <textarea
              id="feed-note"
              rows={3}
              value={note}
              maxLength={MAX_NOTE_LENGTH}
              disabled={isSubmitting}
              aria-invalid={Boolean(errors.note)}
              aria-describedby={errors.note ? 'feed-note-err' : undefined}
              onChange={(event) => {
                setNote(event.target.value);
                if (errors.note) setErrors((prev) => ({ ...prev, note: '' }));
                if (submitError) setSubmitError('');
              }}
              placeholder="Örn. Su kapları yenilendi, 3 kedi mama yedi."
              className={`w-full resize-y rounded-xl border bg-white px-3.5 py-2.5 text-sm leading-relaxed text-slate-900 placeholder:text-slate-400 transition-colors focus:outline-none disabled:bg-slate-100 ${
                errors.note
                  ? 'border-[#DC2626] focus:border-[#DC2626]'
                  : 'border-slate-200 focus:border-[#15803D]'
              }`}
            />
            {errors.note && (
              <p id="feed-note-err" className="mt-1 text-xs font-medium text-[#DC2626]">
                {errors.note}
              </p>
            )}
          </div>
        </form>
      )}
    </Modal>
  );
}
