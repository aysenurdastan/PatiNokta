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

export function formatClockTime(isoString) {
  if (!isoString) {
    return '';
  }
  const parsed = new Date(isoString);
  if (Number.isNaN(parsed.getTime())) {
    return '';
  }
  return parsed.toLocaleTimeString('tr-TR', {
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function formatDateSeparator(isoString) {
  if (!isoString) {
    return '';
  }
  const parsed = new Date(isoString);
  if (Number.isNaN(parsed.getTime())) {
    return '';
  }

  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const startOfTarget = new Date(
    parsed.getFullYear(),
    parsed.getMonth(),
    parsed.getDate(),
  );
  const diffDays = Math.round(
    (startOfToday.getTime() - startOfTarget.getTime()) / (1000 * 60 * 60 * 24),
  );

  if (diffDays === 0) return 'Bugün';
  if (diffDays === 1) return 'Dün';

  return parsed.toLocaleDateString('tr-TR', {
    day: 'numeric',
    month: 'long',
    year: parsed.getFullYear() === now.getFullYear() ? undefined : 'numeric',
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

export function formatCurrency(amount) {
  const numeric = Number(amount);
  const safeValue = Number.isFinite(numeric) ? numeric : 0;
  return new Intl.NumberFormat('tr-TR', {
    style: 'currency',
    currency: 'TRY',
    minimumFractionDigits: safeValue % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(safeValue);
}

export function toTelHref(phone) {
  if (typeof phone !== 'string') return '';
  const trimmed = phone.trim();
  if (!trimmed || !/^[0-9+\-() /]+$/.test(trimmed)) return '';
  const hasLeadingPlus = trimmed.startsWith('+');
  const digits = trimmed.replace(/\D/g, '');
  if (!digits) return '';
  return `tel:${hasLeadingPlus ? '+' : ''}${digits}`;
}

export function normalizeWhatsAppNumber(phone) {
  if (typeof phone !== 'string') return '';
  const trimmed = phone.trim();
  if (!trimmed || !/^[0-9+\-() /]+$/.test(trimmed)) return '';
  let digits = trimmed.replace(/\D/g, '');
  if (!digits) return '';

  if (digits.startsWith('00')) {
    digits = digits.slice(2);
  } else if (digits.length === 11 && digits.startsWith('0')) {
    digits = `90${digits.slice(1)}`;
  } else if (digits.length === 10 && digits.startsWith('5')) {
    digits = `90${digits}`;
  }

  if (digits.length < 10 || digits.length > 15) {
    return '';
  }
  return digits;
}

export function toWhatsAppHref(phone, message = '') {
  const normalized = normalizeWhatsAppNumber(phone);
  if (!normalized) return '';
  const query = message ? `?text=${encodeURIComponent(message)}` : '';
  return `https://wa.me/${normalized}${query}`;
}

export function buildPollAnnouncementText(poll, pageUrl = '') {
  if (!poll) return '';
  const lines = [
    `🐾 PatiNokta Tedavi Destek Duyurusu`,
    `📌 ${poll.title}`,
    `📍 Bölge: ${poll.city} / ${poll.district}`,
  ];

  if (poll.location_detail) {
    lines.push(`🗺️ Konum: ${poll.location_detail}`);
  }
  if (poll.animal_info) {
    lines.push(`🩺 Durum: ${poll.animal_info}`);
  }
  if (poll.clinic_name || poll.clinic_phone) {
    const clinicParts = [poll.clinic_name, poll.clinic_phone].filter(Boolean);
    lines.push(`🏥 Veteriner Kliniği: ${clinicParts.join(' · ')}`);
  }
  if (poll.contact_name || poll.contact_phone) {
    const contactParts = [poll.contact_name, poll.contact_phone].filter(Boolean);
    lines.push(`👤 İletişim: ${contactParts.join(' · ')}`);
  }

  const estimated = Number(poll.estimated_cost ?? 0);
  const remaining = Number(poll.remaining_amount ?? 0);
  if (estimated > 0) {
    lines.push(
      `💛 Tahmini Masraf: ${formatCurrency(estimated)} (Kalan: ${formatCurrency(remaining)})`,
    );
  } else {
    lines.push(`💛 Destek İhtiyacı: Veteriner ulaşımı, geçici yuva ve duyuru paylaşımı`);
  }

  lines.push(
    `⚠️ Not: PatiNokta üzerinden ödeme alınmaz; maddi destek öncesi ilgili veteriner kliniğini arayarak teyit ediniz.`,
  );

  if (pageUrl) {
    lines.push(`🔗 Detay ve Katılım: ${pageUrl}`);
  }

  return lines.join('\n');
}

export const SUPPORT_TYPE_META = {
  maddi_destek: {
    label: 'Maddi Destek Taahhüdü',
    shortLabel: 'Maddi Destek',
    badgeClass: 'bg-[#FFFBEB] text-[#B45309] border-amber-200',
  },
  veteriner_ulasim: {
    label: 'Veteriner Ulaşımı',
    shortLabel: 'Ulaşım',
    badgeClass: 'bg-[#F0F9FF] text-[#0369A1] border-sky-200',
  },
  gecici_yuva: {
    label: 'Geçici Yuva',
    shortLabel: 'Geçici Yuva',
    badgeClass: 'bg-[#F0FDF4] text-[#15803D] border-green-200',
  },
  paylasim: {
    label: 'Duyuru Paylaşımı',
    shortLabel: 'Paylaşım',
    badgeClass: 'bg-slate-100 text-slate-700 border-slate-200',
  },
};

export function getSupportTypeMeta(supportType) {
  return (
    SUPPORT_TYPE_META[supportType] || {
      label: supportType || 'Destek',
      shortLabel: supportType || 'Destek',
      badgeClass: 'bg-slate-100 text-slate-700 border-slate-200',
    }
  );
}
