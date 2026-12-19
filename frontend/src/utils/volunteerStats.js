/**
 * Gönüllünün bu cihaz/oturumdaki besleme ve destek katkılarını
 * güvenli biçimde localStorage üzerinde saklayan yardımcı modül.
 */

const STORAGE_KEY = 'patinokta_volunteer_contributions_v1';

const DEFAULT_CONTRIBUTIONS = {
  feedings: 0,
  supports: 0,
  pointsAdded: 0,
  notesAdded: 0,
  lastActionAt: null,
};

function sanitizeCount(value) {
  const numeric = Number(value);
  if (!Number.isFinite(numeric) || numeric < 0) return 0;
  return Math.min(99999, Math.floor(numeric));
}

export function readVolunteerContributions() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...DEFAULT_CONTRIBUTIONS };
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') {
      return { ...DEFAULT_CONTRIBUTIONS };
    }
    return {
      feedings: sanitizeCount(parsed.feedings),
      supports: sanitizeCount(parsed.supports),
      pointsAdded: sanitizeCount(parsed.pointsAdded),
      notesAdded: sanitizeCount(parsed.notesAdded),
      lastActionAt:
        typeof parsed.lastActionAt === 'string' ? parsed.lastActionAt : null,
    };
  } catch {
    return { ...DEFAULT_CONTRIBUTIONS };
  }
}

function writeVolunteerContributions(next) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Tarayıcı depolama erişimi kısıtlıysa sessizce devam et
  }
}

export function recordVolunteerContribution(type) {
  const current = readVolunteerContributions();
  const next = {
    ...current,
    lastActionAt: new Date().toISOString(),
  };

  if (type === 'feeding') {
    next.feedings += 1;
  } else if (type === 'support') {
    next.supports += 1;
  } else if (type === 'point') {
    next.pointsAdded += 1;
    next.supports += 1;
  } else if (type === 'note') {
    next.notesAdded += 1;
    next.supports += 1;
  }

  writeVolunteerContributions(next);
  return next;
}

export function resetVolunteerContributions() {
  const cleared = { ...DEFAULT_CONTRIBUTIONS };
  writeVolunteerContributions(cleared);
  return cleared;
}

export function getVolunteerBadgeMeta(contributions) {
  const total = (contributions?.feedings || 0) + (contributions?.supports || 0);

  if (total >= 15) {
    return {
      level: 'Altın Pati Kahramanı',
      message: 'Olağanüstü dayanışmanızla bölgenizdeki can dostlara umut oluyorsunuz!',
      badgeClass: 'border-amber-300 bg-[#FFFBEB] text-[#B45309]',
    };
  }
  if (total >= 5) {
    return {
      level: 'Mahalle Koruyucusu',
      message: 'Düzenli katkılarınız sayesinde besleme ağı güçleniyor.',
      badgeClass: 'border-green-300 bg-[#F0FDF4] text-[#15803D]',
    };
  }
  if (total >= 1) {
    return {
      level: 'Aktif Gönüllü',
      message: 'Harika başlangıç! Her bir besleme ve destek bir cana nefes olur.',
      badgeClass: 'border-sky-200 bg-[#F0F9FF] text-[#0284C7]',
    };
  }
  return {
    level: 'Hoş Geldin Gönüllü',
    message:
      'İlk besleme kaydınızı veya tedavi desteğinizi ekleyerek bu cihazdaki katkı rozetinizi başlatın.',
    badgeClass: 'border-slate-200 bg-slate-100 text-slate-700',
  };
}
