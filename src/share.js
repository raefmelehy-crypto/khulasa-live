import { toArabicDigits } from './format.js';

export function buildBookShareUrl(slug) {
  const base = `${window.location.origin}${window.location.pathname}`;
  return `${base}#/book/${encodeURIComponent(slug)}`;
}

export function buildChallengeShareUrl({ to = '', mode = '', focus = '', note = '' } = {}) {
  const origin = typeof window !== 'undefined' ? window.location.origin : 'https://raefmelehy-crypto.github.io';
  const pathname = typeof window !== 'undefined' ? window.location.pathname : '/khulasa-live/';
  const base = `${origin}${pathname}#/challenge`;
  const qs = new URLSearchParams();
  if (to && to.trim()) qs.set('to', to.trim().slice(0, 60));
  if (mode === 'warm' || mode === 'bookworm') qs.set('mode', mode);
  if (focus === 'arabic_novels' || focus === 'novels' || focus === 'all') qs.set('focus', focus);
  if (note && note.trim()) qs.set('note', note.trim().slice(0, 160));
  const queryStr = qs.toString();
  return queryStr ? `${base}?${queryStr}` : base;
}

export function buildPersonalChallengeInviteText({ name, mode = 'bookworm', focus = 'novels', note = '' }) {
  const cleanName = String(name || '').trim();
  const url = buildChallengeShareUrl({ to: cleanName, mode, focus, note });
  if (mode === 'warm' || focus === 'arabic_novels') {
    const defaultMsg =
      focus === 'arabic_novels'
        ? 'جهّزت لك تحدّي أشهر الروايات العربية الشهيرة بدون حرق — قولي لي قريتي كام رواية منهم وإيه اللي نفسك تسمعيه!'
        : 'جهّزت لك تحدّي روايات وحكايات حلوة بدون حرق — اختاري منهم اللي عجبك أو نفسك تسمعيه بالسماعات، وابعتي لي اختياراتك!';
    return [
      `🌷 *تحدّي الروايات — مخصّص لـ ${cleanName}*`,
      note ? note.trim() : defaultMsg,
      '',
      url,
    ].join('\n');
  }
  const defaultMsg =
    focus === 'novels'
      ? 'تحدّي أشهر الروايات العالمية والعربية (بدون حرق النهاية!). ورّينا يا دودة القراءة هتجيبى كام رواية منهم!'
      : 'تحدّي أشهر الروايات والكتب النادرة في «خلاصة». ورّينا هتجيبى كام من القائمة!';
  return [
    `💎 *تحدّي دودة القراءة — مخصّص لـ ${cleanName}*`,
    note ? note.trim() : defaultMsg,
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

export function buildWhatsAppDirectUrl(text) {
  return `https://wa.me/?text=${encodeURIComponent(text)}`;
}

export function buildChallengeResultText({
  readCount,
  newCount,
  total,
  readItems = [],
  newTitles = [],
  extraRecs = [],
  recipientName = '',
  mode = 'bookworm',
  focus = '',
}) {
  const url = buildChallengeShareUrl({ to: recipientName, mode, focus });
  const noun = focus === 'arabic_novels' ? 'رواية عربية' : focus === 'novels' ? 'رواية' : 'كتاب';

  const recommended = readItems
    .filter((it) => typeof it.rating === 'number' && it.rating >= 7.0)
    .sort((a, b) => b.rating - a.rating);
  const otherRead = readItems.filter((it) => !(typeof it.rating === 'number' && it.rating >= 7.0));

  const formatScore = (num) => toArabicDigits(Number(num).toFixed(1));

  const recLines = recommended.map((it) => `⭐ ${it.titleAr} — ${formatScore(it.rating)} / ١٠`).join('\n');
  const otherLines = otherRead
    .map((it) => (typeof it.rating === 'number' ? `• ${it.titleAr} — ${formatScore(it.rating)} / ١٠` : `• ${it.titleAr}`))
    .join('\n');
  const extraLines = [...extraRecs]
    .sort((a, b) => b.rating - a.rating)
    .map((it) => `${it.rating >= 7.0 ? '🔥' : '•'} ${it.title} — ${formatScore(it.rating)} / ١٠`)
    .join('\n');
  const newLines = newTitles.slice(0, 8).map((t) => `💎 ${t}`).join('\n');

  const header = recipientName
    ? `💎 *نتيجة ${recipientName} في تحدّي دودة الكتب («خلاصة»)*`
    : `💎 *نتيجتي في تحدّي دودة الكتب («خلاصة»)*`;

  return [
    header,
    `قريت ${toArabicDigits(readCount)} من ${toArabicDigits(total)} ${noun} — وجديد عليّ ${toArabicDigits(newCount)}!`,
    recLines ? `\n🏆 *ترشيحات قوية من القائمة (≥ ٧ / ١٠):*\n${recLines}` : '',
    extraLines ? `\n📚 *روايات جديدة مقترحة لإضافتها للبرنامج:*\n${extraLines}` : '',
    otherLines ? `\n✅ *قريتها أيضاً:*\n${otherLines}` : '',
    newLines ? `\n✨ *جديدة عليّ:*\n${newLines}` : '',
    '',
    `رابط التحدّي 👇`,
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
