import { useEffect, useId, useState } from 'react';
import {
  AlertCircle,
  HeartHandshake,
  Loader2,
  MapPin,
  Plus,
} from 'lucide-react';
import Modal from './Modal';
import {
  createPoll,
  extractErrorMessage,
  fetchDistricts,
} from '../services/api';
import { stripHtmlTags } from '../utils/formatters';

const CUSTOM_DISTRICT_VALUE = '__custom__';
const MAX_TITLE_LENGTH = 180;
const MIN_TITLE_LENGTH = 3;
const MAX_DISTRICT_LENGTH = 80;
const MIN_DISTRICT_LENGTH = 2;
const MAX_ANIMAL_INFO_LENGTH = 1000;
const MIN_ANIMAL_INFO_LENGTH = 5;
const MAX_COST = 99999999.99;

function createInitialForm(defaultCity = '', defaultDistrict = '', defaultTitle = '') {
  return {
    title: defaultTitle || '',
    city: defaultCity || '',
    district: defaultDistrict || '',
    animal_info: '',
    estimated_cost: '',
  };
}

function parseCostInput(rawValue) {
  if (rawValue === null || rawValue === undefined) return NaN;
  const normalized = String(rawValue).trim().replace(',', '.');
  if (!normalized) return NaN;
  if (!/^\d+(\.\d{1,2})?$/.test(normalized)) return NaN;
  return Number(normalized);
}

export default function CreatePollModal({
  isOpen,
  onClose,
  cities = [],
  loadingCities = false,
  defaultCity = '',
  defaultDistrict = '',
  defaultTitle = '',
  onSuccess,
}) {
  const formId = useId();
  const [form, setForm] = useState(() =>
    createInitialForm(defaultCity, defaultDistrict, defaultTitle),
  );
  const [customDistrictMode, setCustomDistrictMode] = useState(false);
  const [districts, setDistricts] = useState([]);
  const [loadingDistricts, setLoadingDistricts] = useState(false);
  const [errors, setErrors] = useState({});
  const [submitError, setSubmitError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (isOpen) return;
    setForm(createInitialForm(defaultCity, defaultDistrict, defaultTitle));
    setCustomDistrictMode(false);
    setErrors({});
    setSubmitError('');
    setIsSubmitting(false);
  }, [isOpen, defaultCity, defaultDistrict, defaultTitle]);

  useEffect(() => {
    if (!isOpen || !form.city) {
      setDistricts([]);
      setLoadingDistricts(false);
      return undefined;
    }

    const controller = new AbortController();
    setLoadingDistricts(true);

    fetchDistricts(form.city, controller.signal)
      .then((list) => {
        if (controller.signal.aborted) return;
        setDistricts(list);
        if (
          form.district &&
          list.length > 0 &&
          !list.some(
            (item) =>
              item.toLocaleLowerCase('tr-TR') ===
              form.district.toLocaleLowerCase('tr-TR'),
          )
        ) {
          setCustomDistrictMode(true);
        }
      })
      .catch(() => {
        if (!controller.signal.aborted) {
          setDistricts([]);
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setLoadingDistricts(false);
        }
      });

    return () => controller.abort();
  }, [isOpen, form.city]); // eslint-disable-line react-hooks/exhaustive-deps

  const updateField = (field, value) => {
    setForm((prev) => ({ ...prev, [field]: value }));
    if (errors[field]) {
      setErrors((prev) => {
        const next = { ...prev };
        delete next[field];
        return next;
      });
    }
    if (submitError) setSubmitError('');
  };

  const handleCityChange = (nextCity) => {
    setForm((prev) => ({ ...prev, city: nextCity, district: '' }));
    setCustomDistrictMode(false);
    setErrors((prev) => {
      const next = { ...prev };
      delete next.city;
      delete next.district;
      return next;
    });
    if (submitError) setSubmitError('');
  };

  const handleDistrictSelectChange = (value) => {
    if (value === CUSTOM_DISTRICT_VALUE) {
      setCustomDistrictMode(true);
      updateField('district', '');
      return;
    }
    setCustomDistrictMode(false);
    updateField('district', value);
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (isSubmitting) return;

    const nextErrors = {};
    const cleanTitle = stripHtmlTags(form.title);
    const cleanDistrict = stripHtmlTags(form.district);
    const cleanAnimalInfo = stripHtmlTags(form.animal_info);
    const parsedCost = parseCostInput(form.estimated_cost);

    if (cleanTitle.length < MIN_TITLE_LENGTH) {
      nextErrors.title = `Anket başlığı en az ${MIN_TITLE_LENGTH} karakter olmalıdır.`;
    } else if (cleanTitle.length > MAX_TITLE_LENGTH) {
      nextErrors.title = `Anket başlığı en fazla ${MAX_TITLE_LENGTH} karakter olabilir.`;
    }

    if (!form.city) {
      nextErrors.city = 'Lütfen bir il seçiniz.';
    }

    if (cleanDistrict.length < MIN_DISTRICT_LENGTH) {
      nextErrors.district = `İlçe adı en az ${MIN_DISTRICT_LENGTH} karakter olmalıdır.`;
    } else if (cleanDistrict.length > MAX_DISTRICT_LENGTH) {
      nextErrors.district = `İlçe adı en fazla ${MAX_DISTRICT_LENGTH} karakter olabilir.`;
    }

    if (cleanAnimalInfo.length < MIN_ANIMAL_INFO_LENGTH) {
      nextErrors.animal_info = `Hayvan ve durum bilgisi en az ${MIN_ANIMAL_INFO_LENGTH} karakter olmalıdır.`;
    } else if (cleanAnimalInfo.length > MAX_ANIMAL_INFO_LENGTH) {
      nextErrors.animal_info = `Hayvan ve durum bilgisi en fazla ${MAX_ANIMAL_INFO_LENGTH} karakter olabilir.`;
    }

    if (String(form.estimated_cost).trim() === '') {
      nextErrors.estimated_cost =
        'Tahmini tedavi ücreti zorunludur (henüz net değilse 0 girebilirsiniz).';
    } else if (Number.isNaN(parsedCost) || parsedCost < 0 || parsedCost > MAX_COST) {
      nextErrors.estimated_cost =
        'Geçerli bir tutar giriniz (0 veya pozitif, en fazla 2 ondalık basamak).';
    }

    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      setSubmitError('Lütfen eksik veya hatalı alanları kontrol edip tekrar deneyin.');
      return;
    }

    setIsSubmitting(true);
    setSubmitError('');

    try {
      const response = await createPoll({
        title: cleanTitle,
        city: form.city,
        district: cleanDistrict,
        animal_info: cleanAnimalInfo,
        estimated_cost: parsedCost,
      });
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
        disabled={isSubmitting}
        className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-[#D97706] px-5 py-2 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-[#B45309] disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto"
      >
        {isSubmitting ? (
          <>
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            <span>Oluşturuluyor...</span>
          </>
        ) : (
          <>
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>Anketi Yayınla</span>
          </>
        )}
      </button>
    </div>
  );

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Yeni Tedavi Destek Anketi Aç"
      subtitle="Yaralı bir can dostumuz için bölge, durum ve tahmini masraf paylaşımı başlatın."
      icon={HeartHandshake}
      iconClassName="bg-[#FFFBEB] text-[#D97706] border-amber-200"
      size="lg"
      disableClose={isSubmitting}
      footer={footer}
    >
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

        {/* Anket Başlığı */}
        <div>
          <div className="mb-1.5 flex items-center justify-between gap-2">
            <label
              htmlFor={`${formId}-title`}
              className="text-sm font-semibold text-slate-800"
            >
              Anket Başlığı <span className="text-[#DC2626]">*</span>
            </label>
            <span className="text-xs text-slate-400">
              {form.title.length}/{MAX_TITLE_LENGTH}
            </span>
          </div>
          <input
            id={`${formId}-title`}
            type="text"
            data-autofocus="true"
            maxLength={MAX_TITLE_LENGTH}
            value={form.title}
            onChange={(event) => updateField('title', event.target.value)}
            placeholder="Örn: Pati kırığı olan tekir kedi için acil ameliyat"
            aria-invalid={Boolean(errors.title)}
            aria-describedby={errors.title ? `${formId}-title-err` : undefined}
            className={`min-h-[44px] w-full rounded-xl border px-3.5 text-sm text-slate-900 placeholder:text-slate-400 transition-colors focus:bg-white focus:outline-none ${
              errors.title
                ? 'border-red-300 bg-[#FEF2F2]/40 focus:border-[#DC2626]'
                : 'border-slate-200 bg-slate-50/70 focus:border-[#D97706]'
            }`}
          />
          {errors.title && (
            <p id={`${formId}-title-err`} className="mt-1 text-xs font-medium text-[#DC2626]">
              {errors.title}
            </p>
          )}
        </div>

        {/* İl ve İlçe */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label
              htmlFor={`${formId}-city`}
              className="mb-1.5 block text-sm font-semibold text-slate-800"
            >
              İl <span className="text-[#DC2626]">*</span>
            </label>
            <div className="relative">
              <MapPin
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                aria-hidden="true"
              />
              <select
                id={`${formId}-city`}
                value={form.city}
                disabled={loadingCities}
                onChange={(event) => handleCityChange(event.target.value)}
                aria-invalid={Boolean(errors.city)}
                aria-describedby={errors.city ? `${formId}-city-err` : undefined}
                className={`min-h-[44px] w-full rounded-xl border pl-9 pr-3 text-sm font-medium text-slate-800 transition-colors focus:bg-white focus:outline-none disabled:cursor-wait disabled:opacity-60 ${
                  errors.city
                    ? 'border-red-300 bg-[#FEF2F2]/40 focus:border-[#DC2626]'
                    : 'border-slate-200 bg-slate-50/70 focus:border-[#D97706]'
                }`}
              >
                <option value="">
                  {loadingCities ? 'İller yükleniyor...' : 'İl seçiniz'}
                </option>
                {cities.map((city) => (
                  <option key={city} value={city}>
                    {city}
                  </option>
                ))}
              </select>
            </div>
            {errors.city && (
              <p id={`${formId}-city-err`} className="mt-1 text-xs font-medium text-[#DC2626]">
                {errors.city}
              </p>
            )}
          </div>

          <div>
            <div className="mb-1.5 flex items-center justify-between gap-2">
              <label
                htmlFor={`${formId}-district`}
                className="text-sm font-semibold text-slate-800"
              >
                İlçe <span className="text-[#DC2626]">*</span>
              </label>
              {customDistrictMode && districts.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setCustomDistrictMode(false);
                    updateField('district', '');
                  }}
                  className="text-xs font-semibold text-[#D97706] hover:underline"
                >
                  Listeden seç
                </button>
              )}
            </div>

            {customDistrictMode || (form.city && !loadingDistricts && districts.length === 0) ? (
              <input
                id={`${formId}-district`}
                type="text"
                maxLength={MAX_DISTRICT_LENGTH}
                value={form.district}
                disabled={!form.city}
                onChange={(event) => updateField('district', event.target.value)}
                placeholder="İlçe adını yazınız"
                aria-invalid={Boolean(errors.district)}
                aria-describedby={errors.district ? `${formId}-district-err` : undefined}
                className={`min-h-[44px] w-full rounded-xl border px-3.5 text-sm text-slate-900 placeholder:text-slate-400 transition-colors focus:bg-white focus:outline-none disabled:cursor-not-allowed disabled:bg-slate-100 ${
                  errors.district
                    ? 'border-red-300 bg-[#FEF2F2]/40 focus:border-[#DC2626]'
                    : 'border-slate-200 bg-slate-50/70 focus:border-[#D97706]'
                }`}
              />
            ) : (
              <select
                id={`${formId}-district`}
                value={form.district}
                disabled={!form.city || loadingDistricts}
                onChange={(event) => handleDistrictSelectChange(event.target.value)}
                aria-invalid={Boolean(errors.district)}
                aria-describedby={errors.district ? `${formId}-district-err` : undefined}
                className={`min-h-[44px] w-full rounded-xl border px-3 text-sm font-medium text-slate-800 transition-colors focus:bg-white focus:outline-none disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-400 ${
                  errors.district
                    ? 'border-red-300 bg-[#FEF2F2]/40 focus:border-[#DC2626]'
                    : 'border-slate-200 bg-slate-50/70 focus:border-[#D97706]'
                }`}
              >
                <option value="">
                  {!form.city
                    ? 'Önce il seçiniz'
                    : loadingDistricts
                      ? 'İlçeler yükleniyor...'
                      : 'İlçe seçiniz'}
                </option>
                {districts.map((district) => (
                  <option key={district} value={district}>
                    {district}
                  </option>
                ))}
                {form.city && !loadingDistricts && (
                  <option value={CUSTOM_DISTRICT_VALUE}>+ Listede yok, elle yaz</option>
                )}
              </select>
            )}
            {errors.district && (
              <p id={`${formId}-district-err`} className="mt-1 text-xs font-medium text-[#DC2626]">
                {errors.district}
              </p>
            )}
          </div>
        </div>

        {/* Tahmini Tedavi Ücreti */}
        <div>
          <label
            htmlFor={`${formId}-cost`}
            className="mb-1.5 block text-sm font-semibold text-slate-800"
          >
            Tahmini Tedavi Ücreti (₺) <span className="text-[#DC2626]">*</span>
          </label>
          <div className="relative">
            <span
              className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-sm font-bold text-slate-500"
              aria-hidden="true"
            >
              ₺
            </span>
            <input
              id={`${formId}-cost`}
              type="text"
              inputMode="decimal"
              value={form.estimated_cost}
              onChange={(event) => updateField('estimated_cost', event.target.value)}
              placeholder="Örn: 4500"
              aria-invalid={Boolean(errors.estimated_cost)}
              aria-describedby={errors.estimated_cost ? `${formId}-cost-err` : `${formId}-cost-hint`}
              className={`min-h-[44px] w-full rounded-xl border pl-8 pr-3.5 text-sm font-medium text-slate-900 placeholder:text-slate-400 transition-colors focus:bg-white focus:outline-none ${
                errors.estimated_cost
                  ? 'border-red-300 bg-[#FEF2F2]/40 focus:border-[#DC2626]'
                  : 'border-slate-200 bg-slate-50/70 focus:border-[#D97706]'
              }`}
            />
          </div>
          {errors.estimated_cost ? (
            <p id={`${formId}-cost-err`} className="mt-1 text-xs font-medium text-[#DC2626]">
              {errors.estimated_cost}
            </p>
          ) : (
            <p id={`${formId}-cost-hint`} className="mt-1 text-xs text-slate-500">
              Yalnızca ulaşım veya geçici yuva arıyorsanız <strong>0</strong> girebilirsiniz.
            </p>
          )}
        </div>

        {/* Hayvan ve Durum Bilgisi */}
        <div>
          <div className="mb-1.5 flex items-center justify-between gap-2">
            <label
              htmlFor={`${formId}-info`}
              className="text-sm font-semibold text-slate-800"
            >
              Hayvan ve Sağlık Durumu <span className="text-[#DC2626]">*</span>
            </label>
            <span className="text-xs text-slate-400">
              {form.animal_info.length}/{MAX_ANIMAL_INFO_LENGTH}
            </span>
          </div>
          <textarea
            id={`${formId}-info`}
            rows={4}
            maxLength={MAX_ANIMAL_INFO_LENGTH}
            value={form.animal_info}
            onChange={(event) => updateField('animal_info', event.target.value)}
            placeholder="Hayvanın türü, yaşı, yaralanma/hastalık durumu, götürüldüğü veya götürüleceği veteriner kliniği ve iletişim notları..."
            aria-invalid={Boolean(errors.animal_info)}
            aria-describedby={errors.animal_info ? `${formId}-info-err` : undefined}
            className={`w-full resize-y rounded-xl border px-3.5 py-2.5 text-sm leading-relaxed text-slate-900 placeholder:text-slate-400 transition-colors focus:bg-white focus:outline-none ${
              errors.animal_info
                ? 'border-red-300 bg-[#FEF2F2]/40 focus:border-[#DC2626]'
                : 'border-slate-200 bg-slate-50/70 focus:border-[#D97706]'
            }`}
          />
          {errors.animal_info && (
            <p id={`${formId}-info-err`} className="mt-1 text-xs font-medium text-[#DC2626]">
              {errors.animal_info}
            </p>
          )}
        </div>
      </form>
    </Modal>
  );
}
