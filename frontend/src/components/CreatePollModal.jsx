import { useEffect, useId, useRef, useState } from 'react';
import {
  AlertCircle,
  Bird,
  Building2,
  Camera,
  Cat,
  Dog,
  HeartHandshake,
  ImagePlus,
  Link2,
  Loader2,
  MapPin,
  Navigation,
  Phone,
  Plus,
  Sparkles,
  Trash2,
  Trees,
  Turtle,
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
const MAX_IMAGE_URL_LENGTH = 500;
const MAX_IMAGE_BYTES = 4 * 1024 * 1024;
const ALLOWED_EXTENSIONS = ['jpg', 'jpeg', 'png', 'webp'];
const MAX_COST = 99999999.99;
const PHONE_PATTERN = /^[0-9+\-() /]+$/;

const ANIMAL_TYPE_OPTIONS = [
  { value: 'kedi', label: 'Kedi', icon: Cat, wildlife: false },
  { value: 'kopek', label: 'Köpek', icon: Dog, wildlife: false },
  { value: 'kus_karga', label: 'Kuş & Karga', icon: Bird, wildlife: true },
  { value: 'kirpi', label: 'Kirpi', icon: Sparkles, wildlife: true },
  { value: 'kaplumbaga', label: 'Kaplumbağa', icon: Turtle, wildlife: true },
  { value: 'diger_yaban', label: 'Diğer Yaban', icon: Trees, wildlife: true },
];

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
    animal_type: 'kedi',
    image_url: '',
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
  const fileInputRef = useRef(null);
  const [form, setForm] = useState(() =>
    createInitialForm(
      defaultCity,
      defaultDistrict,
      defaultTitle,
      defaultContactName,
    ),
  );
  const [imageFile, setImageFile] = useState(null);
  const [filePreviewUrl, setFilePreviewUrl] = useState('');
  const [customDistrictMode, setCustomDistrictMode] = useState(false);
  const [districts, setDistricts] = useState([]);
  const [loadingDistricts, setLoadingDistricts] = useState(false);
  const [errors, setErrors] = useState({});
  const [submitError, setSubmitError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    return () => {
      if (filePreviewUrl) {
        URL.revokeObjectURL(filePreviewUrl);
      }
    };
  }, [filePreviewUrl]);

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
      setImageFile(null);
      setFilePreviewUrl((prev) => {
        if (prev) URL.revokeObjectURL(prev);
        return '';
      });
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

  const handleFileChange = (event) => {
    const selected = event.target.files?.[0];
    if (!selected) return;

    const ext = (selected.name.split('.').pop() || '').toLowerCase();
    if (!ALLOWED_EXTENSIONS.includes(ext)) {
      setErrors((prev) => ({
        ...prev,
        image: 'Yalnızca JPG, JPEG, PNG veya WEBP formatında fotoğraf yükleyebilirsiniz.',
      }));
      event.target.value = '';
      return;
    }

    if (selected.size > MAX_IMAGE_BYTES) {
      setErrors((prev) => ({
        ...prev,
        image: 'Fotoğraf boyutu en fazla 4 MB olabilir.',
      }));
      event.target.value = '';
      return;
    }

    setImageFile(selected);
    setFilePreviewUrl((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return URL.createObjectURL(selected);
    });
    setErrors((prev) => {
      const next = { ...prev };
      delete next.image;
      delete next.image_url;
      return next;
    });
    if (submitError) setSubmitError('');
  };

  const handleRemoveFile = () => {
    setImageFile(null);
    setFilePreviewUrl((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return '';
    });
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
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
    const cleanImageUrl = stripHtmlTags(form.image_url);
    const parsedCost = parseCostInput(form.estimated_cost);

    if (cleanTitle.length < MIN_TITLE_LENGTH) {
      nextErrors.title = `İlan başlığı en az ${MIN_TITLE_LENGTH} karakter olmalıdır.`;
    } else if (cleanTitle.length > MAX_TITLE_LENGTH) {
      nextErrors.title = `İlan başlığı en fazla ${MAX_TITLE_LENGTH} karakter olabilir.`;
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

    if (!imageFile && cleanImageUrl) {
      if (cleanImageUrl.length > MAX_IMAGE_URL_LENGTH) {
        nextErrors.image_url = `Fotoğraf bağlantısı en fazla ${MAX_IMAGE_URL_LENGTH} karakter olabilir.`;
      } else if (!/^https?:\/\/.+/i.test(cleanImageUrl)) {
        nextErrors.image_url = 'Fotoğraf bağlantısı http:// veya https:// ile başlamalıdır.';
      }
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

    const selectedTypeMeta = ANIMAL_TYPE_OPTIONS.find(
      (opt) => opt.value === form.animal_type,
    );
    const isWildlife = Boolean(selectedTypeMeta?.wildlife);

    try {
      let response;
      if (imageFile) {
        const formData = new FormData();
        formData.append('title', cleanTitle);
        formData.append('city', form.city);
        formData.append('district', cleanDistrict);
        formData.append('animal_type', form.animal_type);
        formData.append('is_wildlife', String(isWildlife));
        formData.append('clinic_verified', 'true');
        formData.append('animal_info', cleanAnimalInfo);
        formData.append('estimated_cost', String(parsedCost));
        formData.append('image', imageFile);
        if (cleanContactName) formData.append('contact_name', cleanContactName);
        if (cleanContactPhone) formData.append('contact_phone', cleanContactPhone);
        if (cleanClinicName) formData.append('clinic_name', cleanClinicName);
        if (cleanClinicPhone) formData.append('clinic_phone', cleanClinicPhone);
        if (cleanLocationDetail) formData.append('location_detail', cleanLocationDetail);
        response = await createPoll(formData);
      } else {
        const payload = {
          title: cleanTitle,
          city: form.city,
          district: cleanDistrict,
          animal_type: form.animal_type,
          is_wildlife: isWildlife,
          clinic_verified: true,
          animal_info: cleanAnimalInfo,
          estimated_cost: parsedCost,
        };
        if (cleanImageUrl) payload.image_url = cleanImageUrl;
        if (cleanContactName) payload.contact_name = cleanContactName;
        if (cleanContactPhone) payload.contact_phone = cleanContactPhone;
        if (cleanClinicName) payload.clinic_name = cleanClinicName;
        if (cleanClinicPhone) payload.clinic_phone = cleanClinicPhone;
        if (cleanLocationDetail) payload.location_detail = cleanLocationDetail;
        response = await createPoll(payload);
      }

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

  const selectedSpeciesMeta = ANIMAL_TYPE_OPTIONS.find(
    (opt) => opt.value === form.animal_type,
  );
  const activePreviewUrl = filePreviewUrl || (
    /^https?:\/\/.+/i.test(form.image_url.trim()) ? form.image_url.trim() : ''
  );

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
        className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-[#0B3954] px-5 py-2 text-sm font-bold text-[#FFB703] shadow-sm transition-colors hover:bg-[#082C41] disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto"
      >
        {isSubmitting ? (
          <>
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            <span>Yayınlanıyor...</span>
          </>
        ) : (
          <>
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>Fotoğraflı İlanı Yayınla</span>
          </>
        )}
      </button>
    </div>
  );

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Fotoğraflı Tedavi Destek İlanı Aç"
      subtitle="Yaralı sokak veya yaban hayvanı için fotoğraf, klinik teyidi ve konum bilgisiyle şeffaf destek ilanı başlatın."
      icon={HeartHandshake}
      iconClassName="bg-teal-50 text-[#087E8B] border-teal-200"
      size="xl"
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

        {/* Hayvan Türü Seçimi */}
        <div>
          <span className="mb-2 block text-sm font-bold text-slate-800">
            Hayvan Türü <span className="text-[#DC2626]">*</span>
          </span>
          <div
            role="radiogroup"
            aria-label="Hayvan türü seçin"
            className="grid grid-cols-2 gap-2 sm:grid-cols-3"
          >
            {ANIMAL_TYPE_OPTIONS.map((opt) => {
              const Icon = opt.icon;
              const isSelected = form.animal_type === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  role="radio"
                  aria-checked={isSelected}
                  onClick={() => updateField('animal_type', opt.value)}
                  className={`flex min-h-[46px] items-center gap-2 rounded-xl border px-3 py-2 text-left text-xs font-bold transition-all sm:text-sm ${
                    isSelected
                      ? 'border-[#0B3954] bg-[#0B3954] text-[#FFB703] shadow-sm'
                      : 'border-slate-200 bg-white text-slate-700 hover:border-[#087E8B] hover:bg-teal-50/40'
                  }`}
                >
                  <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span className="truncate">{opt.label}</span>
                </button>
              );
            })}
          </div>
          {selectedSpeciesMeta?.wildlife && (
            <p className="mt-2 rounded-xl border border-teal-200 bg-teal-50/70 px-3 py-2 text-xs font-medium text-[#0B3954]">
              <strong>Not:</strong> Yaralı kuş, karga, kirpi ve kaplumbağa vakalarında klinik müdahalesine ek olarak Belediye Veterinerleri sekmesindeki doğrudan <strong>DKMP / Kuş Acil</strong> numaralarından da destek alabilirsiniz.
            </p>
          )}
        </div>

        {/* Fotoğraf Yükleme veya Görsel URL */}
        <div className="rounded-2xl border border-teal-200/80 bg-teal-50/35 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="flex items-center gap-1.5 text-sm font-bold text-[#0B3954]">
              <Camera className="h-4 w-4 text-[#087E8B]" aria-hidden="true" />
              <span>Canlı Durum Fotoğrafı (JPG, PNG, WEBP · Maks. 4 MB)</span>
            </span>
            {imageFile && (
              <button
                type="button"
                onClick={handleRemoveFile}
                className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-red-200 bg-white px-2.5 py-1 text-xs font-bold text-[#DC2626] hover:bg-red-50"
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Fotoğrafı Kaldır</span>
              </button>
            )}
          </div>

          <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <input
                ref={fileInputRef}
                id={`${formId}-image-file`}
                type="file"
                accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
                onChange={handleFileChange}
                className="sr-only"
              />
              <label
                htmlFor={`${formId}-image-file`}
                className="flex min-h-[48px] cursor-pointer items-center justify-center gap-2 rounded-xl border-2 border-dashed border-[#087E8B]/50 bg-white px-3.5 py-2.5 text-xs font-bold text-[#0B3954] transition-colors hover:border-[#087E8B] hover:bg-teal-50/50 sm:text-sm"
              >
                <ImagePlus className="h-4 w-4 shrink-0 text-[#087E8B]" aria-hidden="true" />
                <span className="truncate">
                  {imageFile ? imageFile.name : 'Cihazdan Fotoğraf Seç / Yükle'}
                </span>
              </label>
              {errors.image && (
                <p className="mt-1 text-xs font-medium text-[#DC2626]">
                  {errors.image}
                </p>
              )}
            </div>

            <div>
              <label htmlFor={`${formId}-image-url`} className="sr-only">
                Veya fotoğraf bağlantısı (URL) yapıştırın
              </label>
              <div className="relative">
                <Link2
                  className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                  aria-hidden="true"
                />
                <input
                  id={`${formId}-image-url`}
                  type="url"
                  maxLength={MAX_IMAGE_URL_LENGTH}
                  disabled={Boolean(imageFile)}
                  value={form.image_url}
                  onChange={(event) => updateField('image_url', event.target.value)}
                  placeholder="Veya görsel URL (https://...)"
                  className="min-h-[48px] w-full rounded-xl border border-slate-200 bg-white pl-9 pr-3 text-xs text-slate-900 placeholder:text-slate-400 focus:border-[#087E8B] focus:outline-none disabled:bg-slate-100 disabled:text-slate-400 sm:text-sm"
                />
              </div>
              {errors.image_url && (
                <p className="mt-1 text-xs font-medium text-[#DC2626]">
                  {errors.image_url}
                </p>
              )}
            </div>
          </div>

          {activePreviewUrl && (
            <div className="mt-3 overflow-hidden rounded-xl border border-slate-200 bg-white">
              <img
                src={activePreviewUrl}
                alt="Seçilen ilan fotoğrafı önizlemesi"
                className="h-40 w-full object-cover"
              />
            </div>
          )}
        </div>

        {/* İlan Başlığı */}
        <div>
          <div className="mb-1.5 flex items-center justify-between gap-2">
            <label
              htmlFor={`${formId}-title`}
              className="text-sm font-semibold text-slate-800"
            >
              İlan Başlığı <span className="text-[#DC2626]">*</span>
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
            placeholder="Örn: Kanadı incinen yavru karga için acil röntgen ve klinik bakımı"
            aria-invalid={Boolean(errors.title)}
            aria-describedby={errors.title ? `${formId}-title-err` : undefined}
            className={`min-h-[44px] w-full rounded-xl border px-3.5 text-sm text-slate-900 placeholder:text-slate-400 transition-colors focus:bg-white focus:outline-none ${
              errors.title
                ? 'border-red-300 bg-[#FEF2F2]/40 focus:border-[#DC2626]'
                : 'border-slate-200 bg-white focus:border-[#087E8B]'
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
                className={`min-h-[44px] w-full rounded-xl border pl-9 pr-3 text-sm font-medium text-slate-900 transition-colors focus:bg-white focus:outline-none disabled:cursor-wait disabled:opacity-60 ${
                  errors.city
                    ? 'border-red-300 bg-[#FEF2F2]/40 focus:border-[#DC2626]'
                    : 'border-slate-200 bg-white focus:border-[#087E8B]'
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
                  className="text-xs font-semibold text-[#087E8B] hover:underline"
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
                    : 'border-slate-200 bg-white focus:border-[#087E8B]'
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
                className={`min-h-[44px] w-full rounded-xl border px-3 text-sm font-medium text-slate-900 transition-colors focus:bg-white focus:outline-none disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-500 ${
                  errors.district
                    ? 'border-red-300 bg-[#FEF2F2]/40 focus:border-[#DC2626]'
                    : 'border-slate-200 bg-white focus:border-[#087E8B]'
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
              placeholder="Örn: 2500"
              aria-invalid={Boolean(errors.estimated_cost)}
              aria-describedby={errors.estimated_cost ? `${formId}-cost-err` : `${formId}-cost-hint`}
              className={`min-h-[44px] w-full rounded-xl border pl-8 pr-3.5 text-sm font-medium text-slate-900 placeholder:text-slate-400 transition-colors focus:bg-white focus:outline-none ${
                errors.estimated_cost
                  ? 'border-red-300 bg-[#FEF2F2]/40 focus:border-[#DC2626]'
                  : 'border-slate-200 bg-white focus:border-[#087E8B]'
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
            rows={3}
            maxLength={MAX_ANIMAL_INFO_LENGTH}
            value={form.animal_info}
            onChange={(event) => updateField('animal_info', event.target.value)}
            placeholder="Hayvanın durumu, klinik teşhisi, ihtiyaç duyulan tedavi veya ulaşım/geçici yuva detayı..."
            aria-invalid={Boolean(errors.animal_info)}
            aria-describedby={errors.animal_info ? `${formId}-info-err` : undefined}
            className={`w-full resize-y rounded-xl border px-3.5 py-2.5 text-sm leading-relaxed text-slate-900 placeholder:text-slate-400 transition-colors focus:bg-white focus:outline-none ${
              errors.animal_info
                ? 'border-red-300 bg-[#FEF2F2]/40 focus:border-[#DC2626]'
                : 'border-slate-200 bg-white focus:border-[#087E8B]'
            }`}
          />
          {errors.animal_info && (
            <p id={`${formId}-info-err`} className="mt-1 text-xs font-medium text-[#DC2626]">
              {errors.animal_info}
            </p>
          )}
        </div>

        {/* Klinik, Gönüllü İletişim ve Konum Bilgileri */}
        <div className="space-y-4 rounded-2xl border border-slate-200 bg-slate-50/80 p-4">
          <div>
            <h3 className="text-xs font-extrabold uppercase tracking-wide text-[#0B3954]">
              Klinik Teyidi, Gönüllü İletişim ve Konum Tarifi
            </h3>
            <p className="mt-0.5 text-xs text-slate-500">
              Destekçilerin kliniği doğrudan arayıp teyit edebilmesi için klinik adını ve telefonunu ekleyin.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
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
                  className={`min-h-[44px] w-full rounded-xl border bg-white pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 transition-colors focus:outline-none ${
                    errors.clinic_name
                      ? 'border-red-300 focus:border-[#DC2626]'
                      : 'border-slate-200 focus:border-[#087E8B]'
                  }`}
                />
              </div>
              {errors.clinic_name && (
                <p className="mt-1 text-xs font-medium text-[#DC2626]">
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
                  placeholder="Örn: 0378 227 45 60"
                  aria-invalid={Boolean(errors.clinic_phone)}
                  className={`min-h-[44px] w-full rounded-xl border bg-white pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 transition-colors focus:outline-none ${
                    errors.clinic_phone
                      ? 'border-red-300 focus:border-[#DC2626]'
                      : 'border-slate-200 focus:border-[#087E8B]'
                  }`}
                />
              </div>
              {errors.clinic_phone && (
                <p className="mt-1 text-xs font-medium text-[#DC2626]">
                  {errors.clinic_phone}
                </p>
              )}
            </div>

            {/* Gönüllü Adı */}
            <div>
              <label
                htmlFor={`${formId}-contact-name`}
                className="mb-1.5 block text-xs font-semibold text-slate-700"
              >
                Gönüllü / İlan Sahibi Adı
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
                  className={`min-h-[44px] w-full rounded-xl border bg-white pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 transition-colors focus:outline-none ${
                    errors.contact_name
                      ? 'border-red-300 focus:border-[#DC2626]'
                      : 'border-slate-200 focus:border-[#087E8B]'
                  }`}
                />
              </div>
              {errors.contact_name && (
                <p className="mt-1 text-xs font-medium text-[#DC2626]">
                  {errors.contact_name}
                </p>
              )}
            </div>

            {/* Gönüllü İletişim Telefonu */}
            <div>
              <label
                htmlFor={`${formId}-contact-phone`}
                className="mb-1.5 block text-xs font-semibold text-slate-700"
              >
                Gönüllü İletişim Telefonu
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
                  className={`min-h-[44px] w-full rounded-xl border bg-white pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 transition-colors focus:outline-none ${
                    errors.contact_phone
                      ? 'border-red-300 focus:border-[#DC2626]'
                      : 'border-slate-200 focus:border-[#087E8B]'
                  }`}
                />
              </div>
              {errors.contact_phone && (
                <p className="mt-1 text-xs font-medium text-[#DC2626]">
                  {errors.contact_phone}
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
                className={`min-h-[44px] w-full rounded-xl border bg-white pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 transition-colors focus:outline-none ${
                  errors.location_detail
                    ? 'border-red-300 focus:border-[#DC2626]'
                    : 'border-slate-200 focus:border-[#087E8B]'
                }`}
              />
            </div>
            {errors.location_detail && (
              <p className="mt-1 text-xs font-medium text-[#DC2626]">
                {errors.location_detail}
              </p>
            )}
          </div>
        </div>
      </form>
    </Modal>
  );
}
