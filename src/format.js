const ARABIC_DIGITS = ['٠', '١', '٢', '٣', '٤', '٥', '٦', '٧', '٨', '٩'];

/**
 * Convert ASCII digits inside Arabic UI text into Arabic-Indic digits.
 */
export function toArabicDigits(value) {
  return String(value ?? '').replace(/\d/g, (d) => ARABIC_DIGITS[Number(d)]);
}

/**
 * Escape HTML special characters safely.
 */
export function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * Wrap English book titles, author names, and terms in isolated LTR <bdi>.
 */
export function ltr(text) {
  return `<bdi dir="ltr" class="bidi-ltr">${escapeHtml(text)}</bdi>`;
}

/**
 * Format minutes in friendly Arabic with Arabic-Indic digits.
 */
export function formatMinutes(mins) {
  const n = Number(mins) || 0;
  if (n === 1) return 'دقيقة واحدة';
  if (n === 2) return 'دقيقتان';
  if (n >= 3 && n <= 10) return `${toArabicDigits(n)} دقائق`;
  return `${toArabicDigits(n)} دقيقة`;
}

/**
 * Format speed multiplier in Arabic-Indic digits (e.g., ١.٢٥×).
 */
export function formatSpeed(rate) {
  const str = Number(rate).toFixed(2).replace(/\.?0+$/, '');
  return `${toArabicDigits(str)}×`;
}

/**
 * Return local YYYY-MM-DD key for gentle streak tracking.
 */
export function getLocalDayKey(date = new Date()) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/**
 * Friendly greeting based on local hour in Egyptian Arabic.
 */
export function getTimeGreeting(date = new Date()) {
  const h = date.getHours();
  if (h >= 5 && h < 12) return 'صباح الخير';
  if (h >= 12 && h < 17) return 'مساء النشاط';
  if (h >= 17 && h < 22) return 'مساء الخير';
  return 'سهرة هادئة';
}
