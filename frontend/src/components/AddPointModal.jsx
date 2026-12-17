import { useEffect, useId, useState } from 'react';
import {
  AlertCircle,
  Check,
  ChevronDown,
  Info,
  Loader2,
  MapPinPlus,
  PawPrint,
  Plus,
} from 'lucide-react';
import Modal from './Modal';
import {
  createPoint,
  extractErrorMessage,
  fetchDistricts,
  fetchNeighborhoods,
} from '../services/api';
import { stripHtmlTags } from '../utils/formatters';

const CUSTOM_OPTION_VALUE = '__custom__';

const ANIMAL_OPTIONS = [
  { value: 'kedi', label: 'Kedi' },
  { value: 'kopek', label: 'Köpek' },
  { value: 'karma', label: 'Karışık' },
];

const DENSITY_OPTIONS = [
  { value: 'dusuk', label: 'Az', hint: '1–3 can', dotClass: 'bg-slate-400' },
  { value: 'orta', label: 'Orta', hint: '4–10 can', dotClass: 'bg-amber-500' },
  { value: 'yuksek', label: 'Çok', hint: '10+ can', dotClass: 'bg-red-500' },
];

const MAX_TITLE_LENGTH = 150;
const MAX_DISTRICT_LENGTH = 80;
const MAX_NEIGHBORHOOD_LENGTH = 120;
const MAX_ADDRESS_LENGTH = 500;

function createInitialForm(defaultCity = '', defaultDistrict = '') {
  return {
    city: defaultCity || '',
    district: defaultDistrict || '',
    neighborhood: '',
    title: '',
    address_note: '',
    animal_type: 'karma',
    density: 'orta',
  };
}

export default function AddPointModal({
  isOpen,
  onClose,
  cities = [],
  loadingCities = false,
  defaultCity = '',
  defaultDistrict = '',
  onSuccess,
}) {
  const formId = useId();

  const [form, setForm] = useState(() =>
    createInitialForm(defaultCity, defaultDistrict),
  );
  const [customDistrictMode, setCustomDistrictMode] = useState(false);
  const [customNeighborhoodMode, setCustomNeighborhoodMode] = useState(false);

  const [districts, setDistricts] = useState([]);
  const [loadingDistricts, setLoadingDistricts] = useState(false);
  const [neighborhoods, setNeighborhoods] = useState([]);
  const [loadingNeighborhoods, setLoadingNeighborhoods] = useState(false);

  const [errors, setErrors] = useState({});
  const [submitError, setSubmitError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Modal kapalıyken formu varsayılan filtreyle senkron tut (açılışta fazladan istek atılmaz)
  useEffect(() => {
    if (isOpen) return;
    setForm(createInitialForm(defaultCity, defaultDistrict));
    setCustomDistrictMode(false);
    setCustomNeighborhoodMode(false);
    setErrors({});
    setSubmitError('');
    setIsSubmitting(false);
  }, [isOpen, defaultCity, defaultDistrict]);

  // Seçilen ile göre ilçeleri getir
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
        if (list.length === 0) {
          setCustomDistrictMode(true);
          setCustomNeighborhoodMode(true);
        }
      })
      .catch((error) => {
        if (controller.signal.aborted || error.code === 'ERR_CANCELED') return;
        setDistricts([]);
        setSubmitError(extractErrorMessage(error));
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setLoadingDistricts(false);
        }
      });

    return () => controller.abort();
  }, [isOpen, form.city]);

  // Seçilen kayıtlı ilçeye göre mahalleleri getir
  useEffect(() => {
    if (!isOpen || !form.city || !form.district || customDistrictMode) {
      setNeighborhoods([]);
      setLoadingNeighborhoods(false);
      return undefined;
    }

    const controller = new AbortController();
    setLoadingNeighborhoods(true);

    fetchNeighborhoods(form.city, form.district, controller.signal)
      .then((list) => {
        if (controller.signal.aborted) return;
        setNeighborhoods(list);
        if (list.length === 0) {
          setCustomNeighborhoodMode(true);
        }
      })
      .catch((error) => {
        if (controller.signal.aborted || error.code === 'ERR_CANCELED') return;
        setNeighborhoods([]);
        setSubmitError(extractErrorMessage(error));
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setLoadingNeighborhoods(false);
        }
      });

    return () => controller.abort();
  }, [isOpen, form.city, form.district, customDistrictMode]);

  const clearFieldError = (field) => {
    setErrors((prev) => {
      if (!prev[field]) return prev;
      const next = { ...prev };
      delete next[field];
      return next;
    });
    if (submitError) setSubmitError('');
  };

  const handleCityChange = (nextCity) => {
    setForm((prev) => ({
      ...prev,
      city: nextCity,
      district: '',
      neighborhood: '',
    }));
    setCustomDistrictMode(false);
    setCustomNeighborhoodMode(false);
    setDistricts([]);
    setNeighborhoods([]);
    setErrors((prev) => {
      const next = { ...prev };
      delete next.city;
      delete next.district;
      delete next.neighborhood;
      return next;
    });
    if (submitError) setSubmitError('');
  };

  const handleDistrictSelectChange = (value) => {
    clearFieldError('district');
    clearFieldError('neighborhood');
    if (value === CUSTOM_OPTION_VALUE) {
      setCustomDistrictMode(true);
      setCustomNeighborhoodMode(true);
      setForm((prev) => ({ ...prev, district: '', neighborhood: '' }));
      setNeighborhoods([]);
      return;
    }
    setCustomDistrictMode(false);
    setCustomNeighborhoodMode(false);
    setForm((prev) => ({ ...prev, district: value, neighborhood: '' }));
  };

  const handleSwitchBackToDistrictList = () => {
    setCustomDistrictMode(false);
    setCustomNeighborhoodMode(false);
    setForm((prev) => ({ ...prev, district: '', neighborhood: '' }));
    clearFieldError('district');
    clearFieldError('neighborhood');
  };

  const handleNeighborhoodSelectChange = (value) => {
    clearFieldError('neighborhood');
    if (value === CUSTOM_OPTION_VALUE) {
      setCustomNeighborhoodMode(true);
      setForm((prev) => ({ ...prev, neighborhood: '' }));
      return;
    }
    setCustomNeighborhoodMode(false);
    setForm((prev) => ({ ...prev, neighborhood: value }));
  };

  const handleSwitchBackToNeighborhoodList = () => {
    setCustomNeighborhoodMode(false);
    setForm((prev) => ({ ...prev, neighborhood: '' }));
    clearFieldError('neighborhood');
  };

  const handleTextChange = (field, value) => {
    setForm((prev) => ({ ...prev, [field]: value }));
    clearFieldError(field);
  };

  const validateForm = () => {
    const nextErrors = {};
    const cleanCity = stripHtmlTags(form.city);
    const cleanDistrict = stripHtmlTags(form.district);
    const cleanNeighborhood = stripHtmlTags(form.neighborhood);
    const cleanTitle = stripHtmlTags(form.title);
    const cleanAddress = stripHtmlTags(form.address_note);

    if (!cleanCity) {
      nextErrors.city = 'Lütfen bir il seçiniz.';
    }

    if (!cleanDistrict) {
      nextErrors.district = customDistrictMode
        ? 'Lütfen ilçe adını yazınız.'
        : 'Lütfen bir ilçe seçiniz veya yeni ekleyiniz.';
    } else if (cleanDistrict.length < 2) {
      nextErrors.district = 'İlçe adı en az 2 karakter olmalıdır.';
    } else if (cleanDistrict.length > MAX_DISTRICT_LENGTH) {
      nextErrors.district = `İlçe adı en fazla ${MAX_DISTRICT_LENGTH} karakter olabilir.`;
    }

    if (!cleanNeighborhood) {
      nextErrors.neighborhood = customNeighborhoodMode
        ? 'Lütfen mahalle veya bölge adını yazınız.'
        : 'Lütfen bir mahalle seçiniz veya yeni ekleyiniz.';
    } else if (cleanNeighborhood.length < 2) {
      nextErrors.neighborhood = 'Mahalle adı en az 2 karakter olmalıdır.';
    } else if (cleanNeighborhood.length > MAX_NEIGHBORHOOD_LENGTH) {
      nextErrors.neighborhood = `Mahalle adı en fazla ${MAX_NEIGHBORHOOD_LENGTH} karakter olabilir.`;
    }

    if (!cleanTitle) {
      nextErrors.title = 'Nokta başlığı zorunludur.';
    } else if (cleanTitle.length < 3) {
      nextErrors.title = 'Nokta başlığı en az 3 karakter olmalıdır.';
    } else if (cleanTitle.length > MAX_TITLE_LENGTH) {
      nextErrors.title = `Nokta başlığı en fazla ${MAX_TITLE_LENGTH} karakter olabilir.`;
    }

    if (form.address_note.trim() && cleanAddress.length > MAX_ADDRESS_LENGTH) {
      nextErrors.address_note = `Adres tarifi en fazla ${MAX_ADDRESS_LENGTH} karakter olabilir.`;
    }

    if (!ANIMAL_OPTIONS.some((opt) => opt.value === form.animal_type)) {
      nextErrors.animal_type = 'Geçerli bir hayvan türü seçiniz.';
    }

    if (!DENSITY_OPTIONS.some((opt) => opt.value === form.density)) {
      nextErrors.density = 'Geçerli bir yoğunluk seviyesi seçiniz.';
    }

    return nextErrors;
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (isSubmitting) return;

    const validationErrors = validateForm();
    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      setSubmitError('Lütfen işaretli alanları kontrol edip tekrar deneyin.');
      return;
    }

    setIsSubmitting(true);
    setSubmitError('');

    const payload = {
      title: form.title.trim(),
      city: form.city.trim(),
      district: form.district.trim(),
      neighborhood: form.neighborhood.trim(),
      animal_type: form.animal_type,
      density: form.density,
    };
    const trimmedAddress = form.address_note.trim();
    if (trimmedAddress) {
      payload.address_note = trimmedAddress;
    }

    try {
      const response = await createPoint(payload);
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

  const isAddingCustomLocation =
    Boolean(form.city) && (customDistrictMode || customNeighborhoodMode);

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
        className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-[#15803D] px-5 py-2 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-[#166534] disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto"
      >
        {isSubmitting ? (
          <>
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            <span>Kaydediliyor...</span>
          </>
        ) : (
          <>
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>Noktayı Kaydet</span>
          </>
        )}
      </button>
    </div>
  );

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Yeni Besleme Noktası Ekle"
      subtitle="Konumu seçin, sokaktaki dostlarımız için gönüllülerin kolayca bulabileceği bir nokta oluşturun."
      icon={MapPinPlus}
      size="xl"
      disableClose={isSubmitting}
      footer={footer}
    >
      <form id={formId} onSubmit={handleSubmit} noValidate className="space-y-5">
        {submitError && (
          <div
            role="alert"
            className="flex items-start gap-2.5 rounded-xl border border-red-200 bg-[#FEF2F2] px-3.5 py-3 text-sm font-medium text-[#DC2626]"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{submitError}</span>
          </div>
        )}

        {/* Kademeli Konum Seçimi */}
        <fieldset className="space-y-3.5 rounded-2xl border border-slate-200 bg-slate-50/70 p-4">
          <legend className="px-1.5 text-xs font-bold uppercase tracking-wider text-slate-600">
            Konum Bilgileri (İl → İlçe → Mahalle)
          </legend>

          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
            {/* İl */}
            <div className="sm:col-span-2">
              <label
                htmlFor="add-point-city"
                className="mb-1.5 block text-sm font-semibold text-slate-800"
              >
                İl <span className="text-[#DC2626]" aria-hidden="true">*</span>
              </label>
              <div className="relative">
                <select
                  id="add-point-city"
                  data-autofocus="true"
                  required
                  aria-required="true"
                  value={form.city}
                  disabled={loadingCities || isSubmitting}
                  aria-invalid={Boolean(errors.city)}
                  aria-describedby={errors.city ? 'add-point-city-err' : undefined}
                  onChange={(event) => handleCityChange(event.target.value)}
                  className={`min-h-[44px] w-full appearance-none rounded-xl border bg-white px-3.5 pr-10 text-sm font-medium text-slate-900 transition-colors focus:outline-none disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-400 ${
                    errors.city
                      ? 'border-[#DC2626] focus:border-[#DC2626]'
                      : 'border-slate-200 focus:border-[#15803D]'
                  }`}
                >
                  <option value="">
                    {loadingCities ? 'İller yükleniyor...' : 'İl seçiniz...'}
                  </option>
                  {cities.map((city) => (
                    <option key={city} value={city}>
                      {city}
                    </option>
                  ))}
                </select>
                <ChevronDown
                  className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                  aria-hidden="true"
                />
              </div>
              {errors.city && (
                <p id="add-point-city-err" className="mt-1 text-xs font-medium text-[#DC2626]">
                  {errors.city}
                </p>
              )}
            </div>

            {/* İlçe */}
            <div>
              <div className="mb-1.5 flex items-center justify-between gap-2">
                <label
                  htmlFor="add-point-district"
                  className="block text-sm font-semibold text-slate-800"
                >
                  İlçe <span className="text-[#DC2626]" aria-hidden="true">*</span>
                </label>
                {form.city && customDistrictMode && districts.length > 0 && (
                  <button
                    type="button"
                    disabled={isSubmitting}
                    onClick={handleSwitchBackToDistrictList}
                    className="text-xs font-semibold text-[#0284C7] underline-offset-2 hover:underline disabled:opacity-50"
                  >
                    Listeden seç
                  </button>
                )}
              </div>

              {customDistrictMode ? (
                <input
                  id="add-point-district"
                  type="text"
                  required
                  aria-required="true"
                  value={form.district}
                  maxLength={MAX_DISTRICT_LENGTH}
                  disabled={!form.city || isSubmitting}
                  aria-invalid={Boolean(errors.district)}
                  aria-describedby={
                    errors.district ? 'add-point-district-err' : undefined
                  }
                  onChange={(event) =>
                    handleTextChange('district', event.target.value)
                  }
                  placeholder="Yeni ilçe adını yazın..."
                  className={`min-h-[44px] w-full rounded-xl border bg-white px-3.5 text-sm text-slate-900 placeholder:text-slate-400 transition-colors focus:outline-none disabled:bg-slate-100 ${
                    errors.district
                      ? 'border-[#DC2626] focus:border-[#DC2626]'
                      : 'border-slate-200 focus:border-[#15803D]'
                  }`}
                />
              ) : (
                <div className="relative">
                  <select
                    id="add-point-district"
                    required
                    aria-required="true"
                    value={form.district}
                    disabled={!form.city || loadingDistricts || isSubmitting}
                    aria-invalid={Boolean(errors.district)}
                    aria-describedby={
                      errors.district ? 'add-point-district-err' : undefined
                    }
                    onChange={(event) =>
                      handleDistrictSelectChange(event.target.value)
                    }
                    className={`min-h-[44px] w-full appearance-none rounded-xl border bg-white px-3.5 pr-10 text-sm font-medium text-slate-900 transition-colors focus:outline-none disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-400 ${
                      errors.district
                        ? 'border-[#DC2626] focus:border-[#DC2626]'
                        : 'border-slate-200 focus:border-[#15803D]'
                    }`}
                  >
                    <option value="">
                      {!form.city
                        ? 'Önce il seçin'
                        : loadingDistricts
                          ? 'İlçeler yükleniyor...'
                          : 'İlçe seçiniz...'}
                    </option>
                    {districts.map((district) => (
                      <option key={district} value={district}>
                        {district}
                      </option>
                    ))}
                    {form.city && !loadingDistricts && (
                      <option value={CUSTOM_OPTION_VALUE}>
                        + Yeni ilçe ekle...
                      </option>
                    )}
                  </select>
                  <ChevronDown
                    className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                    aria-hidden="true"
                  />
                </div>
              )}

              {errors.district && (
                <p
                  id="add-point-district-err"
                  className="mt-1 text-xs font-medium text-[#DC2626]"
                >
                  {errors.district}
                </p>
              )}
            </div>

            {/* Mahalle */}
            <div>
              <div className="mb-1.5 flex items-center justify-between gap-2">
                <label
                  htmlFor="add-point-neighborhood"
                  className="block text-sm font-semibold text-slate-800"
                >
                  Mahalle / Bölge{' '}
                  <span className="text-[#DC2626]" aria-hidden="true">*</span>
                </label>
                {form.district &&
                  !customDistrictMode &&
                  customNeighborhoodMode &&
                  neighborhoods.length > 0 && (
                    <button
                      type="button"
                      disabled={isSubmitting}
                      onClick={handleSwitchBackToNeighborhoodList}
                      className="text-xs font-semibold text-[#0284C7] underline-offset-2 hover:underline disabled:opacity-50"
                    >
                      Listeden seç
                    </button>
                  )}
              </div>

              {customNeighborhoodMode || customDistrictMode ? (
                <input
                  id="add-point-neighborhood"
                  type="text"
                  required
                  aria-required="true"
                  value={form.neighborhood}
                  maxLength={MAX_NEIGHBORHOOD_LENGTH}
                  disabled={!form.city || isSubmitting}
                  aria-invalid={Boolean(errors.neighborhood)}
                  aria-describedby={
                    errors.neighborhood ? 'add-point-neighborhood-err' : undefined
                  }
                  onChange={(event) =>
                    handleTextChange('neighborhood', event.target.value)
                  }
                  placeholder="Mahalle veya bölge adını yazın..."
                  className={`min-h-[44px] w-full rounded-xl border bg-white px-3.5 text-sm text-slate-900 placeholder:text-slate-400 transition-colors focus:outline-none disabled:bg-slate-100 ${
                    errors.neighborhood
                      ? 'border-[#DC2626] focus:border-[#DC2626]'
                      : 'border-slate-200 focus:border-[#15803D]'
                  }`}
                />
              ) : (
                <div className="relative">
                  <select
                    id="add-point-neighborhood"
                    required
                    aria-required="true"
                    value={form.neighborhood}
                    disabled={!form.district || loadingNeighborhoods || isSubmitting}
                    aria-invalid={Boolean(errors.neighborhood)}
                    aria-describedby={
                      errors.neighborhood ? 'add-point-neighborhood-err' : undefined
                    }
                    onChange={(event) =>
                      handleNeighborhoodSelectChange(event.target.value)
                    }
                    className={`min-h-[44px] w-full appearance-none rounded-xl border bg-white px-3.5 pr-10 text-sm font-medium text-slate-900 transition-colors focus:outline-none disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-400 ${
                      errors.neighborhood
                        ? 'border-[#DC2626] focus:border-[#DC2626]'
                        : 'border-slate-200 focus:border-[#15803D]'
                    }`}
                  >
                    <option value="">
                      {!form.district
                        ? 'Önce ilçe seçin'
                        : loadingNeighborhoods
                          ? 'Mahalleler yükleniyor...'
                          : 'Mahalle seçiniz...'}
                    </option>
                    {neighborhoods.map((neighborhood) => (
                      <option key={neighborhood} value={neighborhood}>
                        {neighborhood}
                      </option>
                    ))}
                    {form.district && !loadingNeighborhoods && (
                      <option value={CUSTOM_OPTION_VALUE}>
                        + Yeni mahalle ekle...
                      </option>
                    )}
                  </select>
                  <ChevronDown
                    className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                    aria-hidden="true"
                  />
                </div>
              )}

              {errors.neighborhood && (
                <p
                  id="add-point-neighborhood-err"
                  className="mt-1 text-xs font-medium text-[#DC2626]"
                >
                  {errors.neighborhood}
                </p>
              )}
            </div>
          </div>

          {isAddingCustomLocation && (
            <p className="flex items-start gap-2 rounded-xl border border-sky-200 bg-[#F0F9FF] px-3 py-2 text-xs font-medium text-[#0284C7]">
              <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>
                Yeni yazdığınız ilçe/mahalle bilgisi nokta kaydedildiğinde konum
                listesine otomatik olarak eklenecektir.
              </span>
            </p>
          )}
        </fieldset>

        {/* Nokta Başlığı */}
        <div>
          <div className="mb-1.5 flex items-center justify-between gap-2">
            <label
              htmlFor="add-point-title"
              className="block text-sm font-semibold text-slate-800"
            >
              Nokta Başlığı <span className="text-[#DC2626]" aria-hidden="true">*</span>
            </label>
            <span className="text-xs font-medium text-slate-400">
              {form.title.length} / {MAX_TITLE_LENGTH}
            </span>
          </div>
          <input
            id="add-point-title"
            type="text"
            required
            aria-required="true"
            value={form.title}
            maxLength={MAX_TITLE_LENGTH}
            disabled={isSubmitting}
            aria-invalid={Boolean(errors.title)}
            aria-describedby={errors.title ? 'add-point-title-err' : undefined}
            onChange={(event) => handleTextChange('title', event.target.value)}
            placeholder="Örn. Atatürk Parkı Doğu Kapısı"
            className={`min-h-[44px] w-full rounded-xl border bg-white px-3.5 text-sm text-slate-900 placeholder:text-slate-400 transition-colors focus:outline-none disabled:bg-slate-100 ${
              errors.title
                ? 'border-[#DC2626] focus:border-[#DC2626]'
                : 'border-slate-200 focus:border-[#15803D]'
            }`}
          />
          {errors.title && (
            <p id="add-point-title-err" className="mt-1 text-xs font-medium text-[#DC2626]">
              {errors.title}
            </p>
          )}
        </div>

        {/* Kısa Adres Tarifi */}
        <div>
          <div className="mb-1.5 flex items-center justify-between gap-2">
            <label
              htmlFor="add-point-address"
              className="block text-sm font-semibold text-slate-800"
            >
              Kısa Adres Tarifi{' '}
              <span className="text-xs font-normal text-slate-500">(İsteğe bağlı)</span>
            </label>
            <span className="text-xs font-medium text-slate-400">
              {form.address_note.length} / {MAX_ADDRESS_LENGTH}
            </span>
          </div>
          <textarea
            id="add-point-address"
            rows={3}
            value={form.address_note}
            maxLength={MAX_ADDRESS_LENGTH}
            disabled={isSubmitting}
            aria-invalid={Boolean(errors.address_note)}
            aria-describedby={
              errors.address_note ? 'add-point-address-err' : undefined
            }
            onChange={(event) =>
              handleTextChange('address_note', event.target.value)
            }
            placeholder="Örn. Basketbol sahasının yanındaki büyük çınar ağacının altı, su kapları kulübenin solunda."
            className={`w-full resize-y rounded-xl border bg-white px-3.5 py-2.5 text-sm leading-relaxed text-slate-900 placeholder:text-slate-400 transition-colors focus:outline-none disabled:bg-slate-100 ${
              errors.address_note
                ? 'border-[#DC2626] focus:border-[#DC2626]'
                : 'border-slate-200 focus:border-[#15803D]'
            }`}
          />
          {errors.address_note && (
            <p id="add-point-address-err" className="mt-1 text-xs font-medium text-[#DC2626]">
              {errors.address_note}
            </p>
          )}
        </div>

        {/* Hayvan Türü */}
        <div>
          <span className="mb-2 block text-sm font-semibold text-slate-800">
            Hayvan Türü
          </span>
          <div
            role="radiogroup"
            aria-label="Hayvan türü"
            className="grid grid-cols-3 gap-2.5"
          >
            {ANIMAL_OPTIONS.map((option) => {
              const isSelected = form.animal_type === option.value;
              return (
                <button
                  key={option.value}
                  type="button"
                  role="radio"
                  aria-checked={isSelected}
                  disabled={isSubmitting}
                  onClick={() => handleTextChange('animal_type', option.value)}
                  className={`inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border px-3 py-2 text-sm font-semibold transition-all disabled:cursor-not-allowed disabled:opacity-60 ${
                    isSelected
                      ? 'border-[#15803D] bg-[#F0FDF4] text-[#15803D] ring-1 ring-inset ring-green-200'
                      : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50'
                  }`}
                >
                  {isSelected ? (
                    <Check className="h-4 w-4 shrink-0" aria-hidden="true" />
                  ) : (
                    <PawPrint className="h-3.5 w-3.5 shrink-0 text-slate-400" aria-hidden="true" />
                  )}
                  <span>{option.label}</span>
                </button>
              );
            })}
          </div>
          {errors.animal_type && (
            <p className="mt-1 text-xs font-medium text-[#DC2626]">
              {errors.animal_type}
            </p>
          )}
        </div>

        {/* Yoğunluk */}
        <div>
          <span className="mb-2 block text-sm font-semibold text-slate-800">
            Hayvan Yoğunluğu
          </span>
          <div
            role="radiogroup"
            aria-label="Hayvan yoğunluğu"
            className="grid grid-cols-3 gap-2.5"
          >
            {DENSITY_OPTIONS.map((option) => {
              const isSelected = form.density === option.value;
              return (
                <button
                  key={option.value}
                  type="button"
                  role="radio"
                  aria-checked={isSelected}
                  disabled={isSubmitting}
                  onClick={() => handleTextChange('density', option.value)}
                  className={`flex min-h-[52px] flex-col items-center justify-center rounded-xl border px-3 py-2 text-center transition-all disabled:cursor-not-allowed disabled:opacity-60 ${
                    isSelected
                      ? 'border-[#15803D] bg-[#F0FDF4] text-[#15803D] ring-1 ring-inset ring-green-200'
                      : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50'
                  }`}
                >
                  <span className="inline-flex items-center gap-1.5 text-sm font-semibold">
                    <span
                      className={`h-2 w-2 rounded-full ${option.dotClass}`}
                      aria-hidden="true"
                    />
                    <span>{option.label}</span>
                  </span>
                  <span
                    className={`mt-0.5 text-[11px] font-medium ${
                      isSelected ? 'text-green-700/80' : 'text-slate-500'
                    }`}
                  >
                    {option.hint}
                  </span>
                </button>
              );
            })}
          </div>
          {errors.density && (
            <p className="mt-1 text-xs font-medium text-[#DC2626]">
              {errors.density}
            </p>
          )}
        </div>
      </form>
    </Modal>
  );
}
