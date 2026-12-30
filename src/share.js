import { toArabicDigits } from './format.js';

export function buildBookShareUrl(slug) {
  const base = `${window.location.origin}${window.location.pathname}`;
  return `${base}#/book/${encodeURIComponent(slug)}`;
}

export function buildChallengeShareUrl({ to = '', mode = '', note = '' } = {}) {
  const origin = typeof window !== 'undefined' ? window.location.origin : 'https://raefmelehy-crypto.github.io';
  const pathname = typeof window !== 'undefined' ? window.location.pathname : '/khulasa-live/';
  const base = `${origin}${pathname}#/challenge`;
  const qs = new URLSearchParams();
  if (to && to.trim()) qs.set('to', to.trim().slice(0, 60));
  if (mode === 'warm' || mode === 'bookworm') qs.set('mode', mode);
  if (note && note.trim()) qs.set('note', note.trim().slice(0, 160));
  const queryStr = qs.toString();
  return queryStr ? `${base}?${queryStr}` : base;
}

export function buildPersonalChallengeInviteText({ name, mode = 'bookworm', note = '' }) {
  const cleanName = String(name || '').trim();
  const url = buildChallengeShareUrl({ to: cleanName, mode, note });
  if (mode === 'warm') {
    return [
      `🌷 *تحدّي القعدة الحلوة لـ ${cleanName}*`,
      note ? note.trim() : 'جهّزت لك ٢٥ كتاب وحكاية حلوة بدون حرق — اختاري منهم اللي عجبك أو نفسك تسمعيه بالسماعات، وابعتي لي النتيجة!',
      '',
      url,
    ].join('\n');
  }
  return [
    `💎 *تحدّي دودة القراءة — مخصّص لـ ${cleanName}*`,
    note ? note.trim() : '٢٥ جوهرة نادرة مش من الكتب المتكررة (مخابرات حقيقية، روايات بدون حرق، وطرائف). ورّينا هتجيبى كام من ٢٥!',
    '',
    url,
  ].join('\n');
}

export function buildBookWhatsAppText(book) {
  const url = buildBookShareUrl(book.slug);
  const verdict = book.storytelVerdict?.worthFull
    ? '🎧 يستاهل تسمعه كامل على Storytel'
    : '⚡ الخلاصة كافية وتوفّر عليك وقتك';

  return [
    `💎 *خلاصة كتاب:* ${book.titleAr} (${book.titleEn})`,
    `✍️ المؤلف: ${book.author} (${toArabicDigits(book.year)})`,
    '',
    book.hookAr,
    '',
    verdict,
    '',
    `اقرأ الخلاصة أو اسمعها بالعربي من هنا 👇`,
    url,
  ].join('\n');
}

export function buildDiscussionShareText(book) {
  const url = buildBookShareUrl(book.slug);
  const qs = (book.discussionQuestions || [])
    .map((q, i) => `${toArabicDigits(i + 1)}. ${q}`)
    .join('\n');
  return [
    `☕ *أسئلة للنقاش عن كتاب:* ${book.titleAr} (${book.titleEn})`,
    '',
    qs,
    '',
    `الخلاصة الكاملة هنا: ${url}`,
  ].join('\n');
}

export function buildChallengeResultText({ readCount, newCount, total, newTitles, recipientName = '', mode = 'bookworm' }) {
  const url = buildChallengeShareUrl({ to: recipientName, mode });
  const sample = newTitles.slice(0, 3).map((t) => `• ${t}`).join('\n');
  if (mode === 'warm') {
    const header = recipientName
      ? `🌷 *اختيارات ${recipientName} في تحدّي «خلاصة»*`
      : `🌷 *اختياراتي في تحدّي «خلاصة»*`;
    return [
      header,
      `أعرف/قريت ${toArabicDigits(readCount)} من ${toArabicDigits(total)} — ونفسي أسمع ${toArabicDigits(newCount)} كتب جديدة!`,
      sample ? `\nأول كتب شدّتني:\n${sample}` : '',
      '',
      `الرابط 👇`,
      url,
    ]
      .filter(Boolean)
      .join('\n');
  }
  const header = recipientName
    ? `💎 *نتيجة ${recipientName} في تحدّي دودة القراءة («خلاصة»)*`
    : `💎 *تحدّي دودة القراءة في «خلاصة»*`;
  return [
    header,
    `قريت ${toArabicDigits(readCount)} من ${toArabicDigits(total)} — واكتشفت ${toArabicDigits(newCount)} جوهرة جديدة!`,
    sample ? `\nأول جواهر شدّتني:\n${sample}` : '',
    '',
    `جرّب التحدّي وشوف كام كتاب من الـ ${toArabicDigits(total)} قريتهم قبل كده 👇`,
    url,
  ]
    .filter(Boolean)
    .join('\n');
}

export function buildWishlistPromptText(items) {
  const list = items
    .map((item, i) => `${i + 1}. ${item.title}${item.author ? ` — ${item.author}` : ''}`)
    .join('\n');
  return [
    'أضف لي الكتب التالية إلى تطبيق «خلاصة» بنفس صيغة JSON المعتمدة (الخلاصة العميقة + قعدة قهوة بالمصري + ٥ حلقات + حكم Storytel + مصطلحات إنجليزي + ٣ أسئلة نقاش):',
    '',
    list,
  ].join('\n');
}

export async function shareOrCopy({ title, text, url }) {
  if (typeof navigator !== 'undefined' && navigator.share) {
    try {
      await navigator.share({ title, text, url });
      return 'shared';
    } catch (err) {
      if (err && err.name === 'AbortError') return 'cancelled';
    }
  }
  if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
    await navigator.clipboard.writeText(text);
    return 'copied';
  }
  // Fallback textarea copy
  const ta = document.createElement('textarea');
  ta.value = text;
  ta.setAttribute('readonly', '');
  ta.style.position = 'fixed';
  ta.style.opacity = '0';
  document.body.appendChild(ta);
  ta.select();
  document.execCommand('copy');
  document.body.removeChild(ta);
  return 'copied';
}
