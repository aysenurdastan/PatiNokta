import { useEffect, useId, useState } from 'react';
import {
  AlertCircle,
  Building2,
  HeartHandshake,
  Loader2,
  MapPin,
  Navigation,
  Phone,
  Plus,
  User,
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
const MAX_CONTACT_NAME_LENGTH = 100;
const MAX_CLINIC_NAME_LENGTH = 150;
const MAX_PHONE_LENGTH = 30;
const MAX_LOCATION_DETAIL_LENGTH = 300;
const MAX_COST = 99999999.99;
const PHONE_PATTERN = /^[0-9+\-() /]+$/;

function createInitialForm(
  defaultCity = '',
  defaultDistrict = '',
  defaultTitle = '',
  defaultContactName = '',
) {
  return {
    title: defaultTitle || '',
    city: defaultCity || '',
    district: defaultDistrict || '',
    animal_info: '',
    estimated_cost: '',
    contact_name: defaultContactName || '',
    contact_phone: '',
    clinic_name: '',
    clinic_phone: '',
    location_detail: '',
  };
}

function validateOptionalPhone(value, label) {
  if (!value) return '';
  if (value.length > MAX_PHONE_LENGTH) {
    return `${label} en fazla ${MAX_PHONE_LENGTH} karakter olabilir.`;
  }
  if (!PHONE_PATTERN.test(value)) {
    return `${label} yalnızca rakam ve geçerli telefon karakterleri (+, -, (), boşluk) içermelidir.`;
  }
  const digits = value.replace(/\D/g, '').length;
  if (digits < 3 || digits > 15) {
    return `${label} en az 3, en fazla 15 rakam içermelidir.`;
  }
  return '';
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
  defaultContactName = '',
  onSuccess,
}) {
  const formId = useId();
  const [form, setForm] = useState(() =>
    createInitialForm(
      defaultCity,
      defaultDistrict,
      defaultTitle,
      defaultContactName,
    ),
  );
  const [customDistrictMode, setCustomDistrictMode] = useState(false);
  const [districts, setDistricts] = useState([]);
  const [loadingDistricts, setLoadingDistricts] = useState(false);
  const [errors, setErrors] = useState({});
  const [submitError, setSubmitError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setForm(
        createInitialForm(
          defaultCity,
          defaultDistrict,
          defaultTitle,
          defaultContactName,
        ),
      );
      setCustomDistrictMode(false);
      setErrors({});
      setSubmitError('');
      setIsSubmitting(false);
    }
  }, [isOpen, defaultCity, defaultDistrict, defaultTitle, defaultContactName]);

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
    const cleanContactName = stripHtmlTags(form.contact_name);
    const cleanContactPhone = stripHtmlTags(form.contact_phone);
    const cleanClinicName = stripHtmlTags(form.clinic_name);
    const cleanClinicPhone = stripHtmlTags(form.clinic_phone);
    const cleanLocationDetail = stripHtmlTags(form.location_detail);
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

    if (cleanContactName && cleanContactName.length < 2) {
      nextErrors.contact_name = 'İlan sahibi adı en az 2 karakter olmalıdır.';
    } else if (cleanContactName.length > MAX_CONTACT_NAME_LENGTH) {
      nextErrors.contact_name = `İlan sahibi adı en fazla ${MAX_CONTACT_NAME_LENGTH} karakter olabilir.`;
    }

    const contactPhoneErr = validateOptionalPhone(cleanContactPhone, 'İletişim telefonu');
    if (contactPhoneErr) {
      nextErrors.contact_phone = contactPhoneErr;
    }

    if (cleanClinicName && cleanClinicName.length < 2) {
      nextErrors.clinic_name = 'Veteriner kliniği adı en az 2 karakter olmalıdır.';
    } else if (cleanClinicName.length > MAX_CLINIC_NAME_LENGTH) {
      nextErrors.clinic_name = `Veteriner kliniği adı en fazla ${MAX_CLINIC_NAME_LENGTH} karakter olabilir.`;
    }

    const clinicPhoneErr = validateOptionalPhone(cleanClinicPhone, 'Klinik telefonu');
    if (clinicPhoneErr) {
      nextErrors.clinic_phone = clinicPhoneErr;
    }

    if (cleanLocationDetail && cleanLocationDetail.length < 2) {
      nextErrors.location_detail = 'Konum tarifi en az 2 karakter olmalıdır.';
    } else if (cleanLocationDetail.length > MAX_LOCATION_DETAIL_LENGTH) {
      nextErrors.location_detail = `Konum tarifi en fazla ${MAX_LOCATION_DETAIL_LENGTH} karakter olabilir.`;
    }

    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      setSubmitError('Lütfen eksik veya hatalı alanları kontrol edip tekrar deneyin.');
      return;
    }

    setIsSubmitting(true);
    setSubmitError('');

    const payload = {
      title: cleanTitle,
      city: form.city,
      district: cleanDistrict,
      animal_info: cleanAnimalInfo,
      estimated_cost: parsedCost,
    };
    if (cleanContactName) payload.contact_name = cleanContactName;
    if (cleanContactPhone) payload.contact_phone = cleanContactPhone;
    if (cleanClinicName) payload.clinic_name = cleanClinicName;
    if (cleanClinicPhone) payload.clinic_phone = cleanClinicPhone;
    if (cleanLocationDetail) payload.location_detail = cleanLocationDetail;

    try {
      const response = await createPoll(payload);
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

        {/* İletişim, Klinik ve Konum Bilgileri (Opsiyonel) */}
        <div className="space-y-4 rounded-2xl border border-slate-200 bg-slate-50/70 p-4">
          <div>
            <h3 className="text-xs font-extrabold uppercase tracking-wide text-slate-600">
              İletişim, Klinik ve Konum Bilgileri (Opsiyonel)
            </h3>
            <p className="mt-0.5 text-xs text-slate-500">
              Klinik teyidi, ulaşım ve hızlı koordinasyon için iletişim bilgilerini ekleyebilirsiniz.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
            {/* İlan Sahibi Adı */}
            <div>
              <label
                htmlFor={`${formId}-contact-name`}
                className="mb-1.5 block text-xs font-semibold text-slate-700"
              >
                İlan Sahibi Adı
              </label>
              <div className="relative">
                <User
                  className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                  aria-hidden="true"
                />
                <input
                  id={`${formId}-contact-name`}
                  type="text"
                  maxLength={MAX_CONTACT_NAME_LENGTH}
                  value={form.contact_name}
                  onChange={(event) => updateField('contact_name', event.target.value)}
                  placeholder="Örn: Elif Yılmaz"
                  aria-invalid={Boolean(errors.contact_name)}
                  aria-describedby={errors.contact_name ? `${formId}-contact-name-err` : undefined}
                  className={`min-h-[44px] w-full rounded-xl border bg-white pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 transition-colors focus:outline-none ${
                    errors.contact_name
                      ? 'border-red-300 focus:border-[#DC2626]'
                      : 'border-slate-200 focus:border-[#D97706]'
                  }`}
                />
              </div>
              {errors.contact_name && (
                <p id={`${formId}-contact-name-err`} className="mt-1 text-xs font-medium text-[#DC2626]">
                  {errors.contact_name}
                </p>
              )}
            </div>

            {/* İletişim Telefonu */}
            <div>
              <label
                htmlFor={`${formId}-contact-phone`}
                className="mb-1.5 block text-xs font-semibold text-slate-700"
              >
                İletişim Telefonu{' '}
                <span className="font-normal text-slate-400">(Opsiyonel)</span>
              </label>
              <div className="relative">
                <Phone
                  className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                  aria-hidden="true"
                />
                <input
                  id={`${formId}-contact-phone`}
                  type="tel"
                  maxLength={MAX_PHONE_LENGTH}
                  value={form.contact_phone}
                  onChange={(event) => updateField('contact_phone', event.target.value)}
                  placeholder="Örn: 0532 000 00 00"
                  aria-invalid={Boolean(errors.contact_phone)}
                  aria-describedby={errors.contact_phone ? `${formId}-contact-phone-err` : undefined}
                  className={`min-h-[44px] w-full rounded-xl border bg-white pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 transition-colors focus:outline-none ${
                    errors.contact_phone
                      ? 'border-red-300 focus:border-[#DC2626]'
                      : 'border-slate-200 focus:border-[#D97706]'
                  }`}
                />
              </div>
              {errors.contact_phone && (
                <p id={`${formId}-contact-phone-err`} className="mt-1 text-xs font-medium text-[#DC2626]">
                  {errors.contact_phone}
                </p>
              )}
            </div>

            {/* Veteriner Kliniği Adı */}
            <div>
              <label
                htmlFor={`${formId}-clinic-name`}
                className="mb-1.5 block text-xs font-semibold text-slate-700"
              >
                Veteriner Kliniği Adı
              </label>
              <div className="relative">
                <Building2
                  className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                  aria-hidden="true"
                />
                <input
                  id={`${formId}-clinic-name`}
                  type="text"
                  maxLength={MAX_CLINIC_NAME_LENGTH}
                  value={form.clinic_name}
                  onChange={(event) => updateField('clinic_name', event.target.value)}
                  placeholder="Örn: Pati Dostu Veteriner Kliniği"
                  aria-invalid={Boolean(errors.clinic_name)}
                  aria-describedby={errors.clinic_name ? `${formId}-clinic-name-err` : undefined}
                  className={`min-h-[44px] w-full rounded-xl border bg-white pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 transition-colors focus:outline-none ${
                    errors.clinic_name
                      ? 'border-red-300 focus:border-[#DC2626]'
                      : 'border-slate-200 focus:border-[#D97706]'
                  }`}
                />
              </div>
              {errors.clinic_name && (
                <p id={`${formId}-clinic-name-err`} className="mt-1 text-xs font-medium text-[#DC2626]">
                  {errors.clinic_name}
                </p>
              )}
            </div>

            {/* Klinik Telefonu */}
            <div>
              <label
                htmlFor={`${formId}-clinic-phone`}
                className="mb-1.5 block text-xs font-semibold text-slate-700"
              >
                Klinik Telefonu
              </label>
              <div className="relative">
                <Phone
                  className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                  aria-hidden="true"
                />
                <input
                  id={`${formId}-clinic-phone`}
                  type="tel"
                  maxLength={MAX_PHONE_LENGTH}
                  value={form.clinic_phone}
                  onChange={(event) => updateField('clinic_phone', event.target.value)}
                  placeholder="Örn: 0378 227 00 00"
                  aria-invalid={Boolean(errors.clinic_phone)}
                  aria-describedby={errors.clinic_phone ? `${formId}-clinic-phone-err` : undefined}
                  className={`min-h-[44px] w-full rounded-xl border bg-white pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 transition-colors focus:outline-none ${
                    errors.clinic_phone
                      ? 'border-red-300 focus:border-[#DC2626]'
                      : 'border-slate-200 focus:border-[#D97706]'
                  }`}
                />
              </div>
              {errors.clinic_phone && (
                <p id={`${formId}-clinic-phone-err`} className="mt-1 text-xs font-medium text-[#DC2626]">
                  {errors.clinic_phone}
                </p>
              )}
            </div>
          </div>

          {/* Bulunma / Teslim Konumu Tarifi */}
          <div>
            <div className="mb-1.5 flex items-center justify-between gap-2">
              <label
                htmlFor={`${formId}-location-detail`}
                className="text-xs font-semibold text-slate-700"
              >
                Bulunma / Teslim Konumu Tarifi
              </label>
              <span className="text-[11px] text-slate-400">
                {form.location_detail.length}/{MAX_LOCATION_DETAIL_LENGTH}
              </span>
            </div>
            <div className="relative">
              <Navigation
                className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-slate-400"
                aria-hidden="true"
              />
              <input
                id={`${formId}-location-detail`}
                type="text"
                maxLength={MAX_LOCATION_DETAIL_LENGTH}
                value={form.location_detail}
                onChange={(event) => updateField('location_detail', event.target.value)}
                placeholder="Örn: Kemerköprü Parkı girişi, çay bahçesi yanı"
                aria-invalid={Boolean(errors.location_detail)}
                aria-describedby={errors.location_detail ? `${formId}-location-detail-err` : undefined}
                className={`min-h-[44px] w-full rounded-xl border bg-white pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 transition-colors focus:outline-none ${
                  errors.location_detail
                    ? 'border-red-300 focus:border-[#DC2626]'
                    : 'border-slate-200 focus:border-[#D97706]'
                }`}
              />
            </div>
            {errors.location_detail && (
              <p id={`${formId}-location-detail-err`} className="mt-1 text-xs font-medium text-[#DC2626]">
                {errors.location_detail}
              </p>
            )}
          </div>
        </div>
      </form>
    </Modal>
  );
}
