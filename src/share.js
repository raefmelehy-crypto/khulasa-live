import { toArabicDigits } from './format.js';

export function buildBookShareUrl(slug) {
  const base = `${window.location.origin}${window.location.pathname}`;
  return `${base}#/book/${encodeURIComponent(slug)}`;
}

export function buildChallengeShareUrl() {
  const base = `${window.location.origin}${window.location.pathname}`;
  return `${base}#/challenge`;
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

export function buildChallengeResultText({ readCount, newCount, total, newTitles }) {
  const url = buildChallengeShareUrl();
  const sample = newTitles.slice(0, 3).map((t) => `• ${t}`).join('\n');
  return [
    `💎 *تحدّي دودة القراءة في «خلاصة»*`,
    `قريت ${toArabicDigits(readCount)} من ${toArabicDigits(total)} — واكتشفت ${toArabicDigits(newCount)} جواهر جديدة!`,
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
