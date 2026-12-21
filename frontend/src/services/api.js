import axios from 'axios';

const RAW_API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || '').trim();

if (import.meta.env.PROD && !RAW_API_BASE_URL) {
  console.error(
    'PatiNokta yapılandırma hatası: Üretim ortamında VITE_API_BASE_URL ortam değişkeni tanımlanmalıdır.',
  );
}

const API_BASE_URL = (
  RAW_API_BASE_URL || (import.meta.env.DEV ? 'http://127.0.0.1:5000/api' : '/api')
).replace(/\/+$/, '');

const ADMIN_TOKEN_STORAGE_KEY = 'patinokta_admin_token';

const STATUS_ERROR_MESSAGES = {
  400: 'Gönderilen bilgiler geçersiz. Lütfen alanları kontrol edin.',
  401: 'Bu işlem için yönetici girişi gereklidir.',
  403: 'Bu işlem için yetkiniz bulunmuyor.',
  404: 'Aradığınız kayıt bulunamadı.',
  409: 'Bu kayıt zaten mevcut.',
  422: 'Gönderilen veriler işlenemedi. Lütfen tekrar kontrol edin.',
  429: 'Çok fazla istek gönderdiniz. Lütfen kısa bir süre bekleyip tekrar deneyin.',
  500: 'Sunucu tarafında bir hata oluştu. Lütfen daha sonra tekrar deneyin.',
  502: 'Sunucuya şu an ulaşılamıyor. Lütfen biraz sonra tekrar deneyin.',
  503: 'Hizmet geçici olarak kullanılamıyor. Lütfen kısa süre sonra tekrar deneyin.',
};

export function getAdminToken() {
  try {
    return sessionStorage.getItem(ADMIN_TOKEN_STORAGE_KEY) || '';
  } catch {
    return '';
  }
}

export const ADMIN_TOKEN_EVENT = 'patinokta:admin-token-changed';

export function setAdminToken(token) {
  try {
    if (token) {
      sessionStorage.setItem(ADMIN_TOKEN_STORAGE_KEY, token);
    } else {
      sessionStorage.removeItem(ADMIN_TOKEN_STORAGE_KEY);
    }
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new Event(ADMIN_TOKEN_EVENT));
    }
  } catch {
    // Tarayıcı depolama erişimi kısıtlıysa sessizce devam et
  }
}

export function extractErrorMessage(error) {
  if (!error) {
    return 'Beklenmeyen bir hata oluştu.';
  }

  if (axios.isCancel(error) || error.code === 'ERR_CANCELED') {
    return 'İstek iptal edildi.';
  }

  if (error.userMessage) {
    return error.userMessage;
  }

  const serverMessage = error.response?.data?.error || error.response?.data?.message;
  if (typeof serverMessage === 'string' && serverMessage.trim()) {
    return serverMessage.trim();
  }

  const status = error.response?.status;
  if (status && STATUS_ERROR_MESSAGES[status]) {
    return STATUS_ERROR_MESSAGES[status];
  }

  if (error.code === 'ECONNABORTED') {
    return 'İstek zaman aşımına uğradı. İnternet bağlantınızı kontrol edip tekrar deneyin.';
  }

  if (!error.response) {
    return 'Sunucuya bağlanılamadı. Backend servisinin çalıştığından emin olun.';
  }

  return 'İşlem sırasında beklenmeyen bir hata oluştu. Lütfen tekrar deneyin.';
}

const api = axios.create({
  baseURL: API_BASE_URL,
  timeout: 12000,
  headers: {
    'Content-Type': 'application/json',
    Accept: 'application/json',
  },
});

api.interceptors.request.use(
  (config) => {
    const token = getAdminToken();
    if (token && !config.headers.Authorization) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error),
);

api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      setAdminToken('');
    }
    const friendlyMessage = extractErrorMessage(error);
    error.userMessage = friendlyMessage;
    return Promise.reject(error);
  },
);

/**
 * Sorgu parametrelerindeki boş değerleri temizler.
 */
function cleanParams(params = {}) {
  const cleaned = {};
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null && String(value).trim() !== '') {
      cleaned[key] = typeof value === 'string' ? value.trim() : value;
    }
  });
  return cleaned;
}

// --- Sistem & İstatistik ---
export async function fetchHealth(signal) {
  const { data } = await api.get('/health', { signal });
  return data;
}

export async function fetchStats(signal) {
  const { data } = await api.get('/stats', { signal });
  return data;
}

// --- Konumlar (İl / İlçe / Mahalle) ---
export async function fetchCities(signal) {
  const { data } = await api.get('/locations/cities', { signal });
  return data.cities || [];
}

export async function fetchDistricts(city, signal) {
  const { data } = await api.get('/locations/districts', {
    params: cleanParams({ city }),
    signal,
  });
  return data.districts || [];
}

export async function fetchNeighborhoods(city, district, signal) {
  const { data } = await api.get('/locations/neighborhoods', {
    params: cleanParams({ city, district }),
    signal,
  });
  return data.neighborhoods || [];
}

export async function createLocation(payload) {
  const { data } = await api.post('/locations', payload);
  return data;
}

// --- Besleme Noktaları ---
export async function fetchPoints(params = {}, signal) {
  const { data } = await api.get('/points', {
    params: cleanParams(params),
    signal,
  });
  return data;
}

export async function fetchPointDetail(pointId, signal) {
  const { data } = await api.get(`/points/${pointId}`, { signal });
  return data;
}

export async function createPoint(payload) {
  const { data } = await api.post('/points', payload);
  return data;
}

export async function feedPoint(pointId, payload = {}) {
  const { data } = await api.post(`/points/${pointId}/feed`, payload);
  return data;
}

export async function deletePoint(pointId) {
  const { data } = await api.delete(`/points/${pointId}`);
  return data;
}

// --- Nokta Notları ---
export async function fetchPointNotes(pointId, params = {}, signal) {
  const { data } = await api.get(`/points/${pointId}/notes`, {
    params: cleanParams(params),
    signal,
  });
  return data;
}

export async function createPointNote(pointId, payload) {
  const { data } = await api.post(`/points/${pointId}/notes`, payload);
  return data;
}

export async function deletePointNote(noteId) {
  const { data } = await api.delete(`/notes/${noteId}`);
  return data;
}

// --- Gönüllü Sohbet ---
export async function fetchChatMessages(params = {}, signal) {
  const { data } = await api.get('/chat/messages', {
    params: cleanParams(params),
    signal,
  });
  return data;
}

export async function sendChatMessage(payload) {
  const { data } = await api.post('/chat/messages', payload);
  return data;
}

export async function deleteChatMessage(messageId) {
  const { data } = await api.delete(`/chat/messages/${messageId}`);
  return data;
}

// --- Tedavi Destek Anketleri ---
export async function fetchPolls(params = {}, signal) {
  const { data } = await api.get('/polls', {
    params: cleanParams(params),
    signal,
  });
  return data;
}

export async function fetchPollDetail(pollId, signal) {
  const { data } = await api.get(`/polls/${pollId}`, { signal });
  return data;
}

export async function createPoll(payload) {
  const { data } = await api.post('/polls', payload);
  return data;
}

export async function votePoll(pollId, payload) {
  const { data } = await api.post(`/polls/${pollId}/vote`, payload);
  return data;
}

export async function updatePollStatus(pollId, status = 'tamamlandi') {
  const { data } = await api.patch(`/polls/${pollId}/status`, { status });
  return data;
}

export async function deletePoll(pollId) {
  const { data } = await api.delete(`/polls/${pollId}`);
  return data;
}

// --- Belediye Veteriner Rehberi ---
export async function fetchVets(params = {}, signal) {
  const { data } = await api.get('/vets', {
    params: cleanParams(params),
    signal,
  });
  return data;
}

export async function createVet(payload) {
  const { data } = await api.post('/vets', payload);
  return data;
}

export async function deleteVet(vetId) {
  const { data } = await api.delete(`/vets/${vetId}`);
  return data;
}

// --- Yönetici Kimlik Doğrulama ---
export async function adminLogin(payload) {
  const { data } = await api.post('/auth/login', payload);
  if (data?.token) {
    setAdminToken(data.token);
  }
  return data;
}

export async function fetchAdminMe(signal) {
  const { data } = await api.get('/auth/me', { signal });
  return data;
}

export default api;
