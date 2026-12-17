/**
 * Türkçe zaman, etiket ve durum yardımcıları.
 */

export function formatRelativeTime(isoString, emptyLabel = 'Henüz beslenmedi') {
  if (!isoString) {
    return emptyLabel;
  }

  const parsed = new Date(isoString);
  if (Number.isNaN(parsed.getTime())) {
    return 'Tarih bilinmiyor';
  }

  const diffSeconds = Math.floor((Date.now() - parsed.getTime()) / 1000);

  if (diffSeconds < 60) {
    return 'Az önce';
  }

  const diffMinutes = Math.floor(diffSeconds / 60);
  if (diffMinutes < 60) {
    return `${diffMinutes} dk önce`;
  }

  const diffHours = Math.floor(diffMinutes / 60);
  if (diffHours < 24) {
    return `${diffHours} saat önce`;
  }

  const diffDays = Math.floor(diffHours / 24);
  if (diffDays < 30) {
    return `${diffDays} gün önce`;
  }

  return parsed.toLocaleDateString('tr-TR', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

export function formatDateTime(isoString) {
  if (!isoString) {
    return '—';
  }
  const parsed = new Date(isoString);
  if (Number.isNaN(parsed.getTime())) {
    return '—';
  }
  return parsed.toLocaleString('tr-TR', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function stripHtmlTags(value) {
  if (typeof value !== 'string') {
    return '';
  }
  return value.replace(/<[^>]*>/g, '').trim();
}

export const ANIMAL_TYPE_META = {
  kedi: {
    label: 'Kedi',
    badgeClass: 'bg-sky-50 text-sky-800 border-sky-200',
  },
  kopek: {
    label: 'Köpek',
    badgeClass: 'bg-amber-50 text-amber-800 border-amber-200',
  },
  karma: {
    label: 'Kedi & Köpek',
    badgeClass: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  },
};

export const DENSITY_META = {
  dusuk: {
    label: 'Düşük Yoğunluk',
    shortLabel: 'Düşük',
    dotClass: 'bg-slate-400',
    badgeClass: 'bg-slate-100 text-slate-700 border-slate-200',
  },
  orta: {
    label: 'Orta Yoğunluk',
    shortLabel: 'Orta',
    dotClass: 'bg-amber-500',
    badgeClass: 'bg-amber-50 text-amber-800 border-amber-200',
  },
  yuksek: {
    label: 'Yüksek Yoğunluk',
    shortLabel: 'Yüksek',
    dotClass: 'bg-red-500',
    badgeClass: 'bg-red-50 text-red-700 border-red-200',
  },
};

export function getAnimalMeta(animalType) {
  return (
    ANIMAL_TYPE_META[animalType] || {
      label: animalType || 'Karma',
      badgeClass: 'bg-slate-100 text-slate-700 border-slate-200',
    }
  );
}

export function getDensityMeta(density) {
  return (
    DENSITY_META[density] || {
      label: density || 'Orta Yoğunluk',
      shortLabel: density || 'Orta',
      dotClass: 'bg-slate-400',
      badgeClass: 'bg-slate-100 text-slate-700 border-slate-200',
    }
  );
}
