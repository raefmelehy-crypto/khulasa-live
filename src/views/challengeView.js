import { toArabicDigits, ltr, escapeHtml } from '../format.js';
import { store } from '../store.js';
import { renderIllustration } from '../illustrations.js';
import { navigateTo } from '../router.js';
import {
  buildChallengeResultText,
  buildChallengeShareUrl,
  buildPersonalChallengeInviteText,
  shareOrCopy,
} from '../share.js';

const WARM_PRIORITY_CATS = { stories: 1, fiction: 2, life: 3, psychology: 4, espionage: 5 };
const BOOKWORM_PRIORITY_CATS = { fiction: 1, espionage: 2, psychology: 3, stories: 4, life: 5 };

function orderBooksForMode(index, mode) {
  const weights = mode === 'warm' ? WARM_PRIORITY_CATS : BOOKWORM_PRIORITY_CATS;
  return [...index].sort((a, b) => (weights[a.category] || 9) - (weights[b.category] || 9));
}

export function renderChallengeView(container, { index, showToast, params = {} }) {
  const recipientName = String(params.to || '').trim().slice(0, 60);
  const mode = params.mode === 'warm' ? 'warm' : 'bookworm';
  const customNote = String(params.note || '').trim().slice(0, 160);
  const orderedBooks = orderBooksForMode(index, mode);
  const isWarm = mode === 'warm';

  function draw() {
    const marks = store.getState().bookwormChallenge || {};
    const total = orderedBooks.length;
    const readCount = orderedBooks.filter((b) => marks[b.slug] === 'read').length;
    const newCount = orderedBooks.filter((b) => marks[b.slug] === 'new').length;
    const answered = readCount + newCount;

    const eyebrowText = recipientName
      ? isWarm
        ? `🌷 تحدّي القعدة الحلوة — مخصّص لـ ${recipientName}`
        : `💎 تحدّي دودة القراءة — مخصّص لـ ${recipientName}`
      : isWarm
        ? '🌷 تحدّي القعدة الحلوة'
        : '💎 تحدّي الكتب النادرة';

    const pageTitle = recipientName
      ? isWarm
        ? `أهلاً يا ${recipientName}`
        : `أهلاً يا ${recipientName}… هل قرأتِ ده؟`
      : isWarm
        ? 'اختاري كتبك المفضّلة!'
        : 'هل قرأتِ ده؟';

    const readBtnLabel = isWarm ? '✓ أعرفه / قريته' : '✓ قريته قبل كده';
    const newBtnLabel = isWarm ? '✨ نفسي أسمعه!' : '💎 جديد عليّ!';
    const countReadLabel = isWarm ? 'أعرفه/قريته' : 'قريته';
    const countNewLabel = isWarm ? 'نفسي أسمعه ✨' : 'جديد عليّ 💎';

    let verdictHeadline = isWarm
      ? recipientName
        ? `قعدة كتب رايقة مخصوص عشانك يا ${recipientName} 🌷`
        : 'اختاري الكتب اللي تشدّك على رواقة 🌷'
      : recipientName
        ? `جاهزة يا ${recipientName} نختبر «دودة القراءة»؟`
        : 'جاهزين نختبر «دودة القراءة»؟';

    let verdictBody = isWarm
      ? `عدّي على الـ ${toArabicDigits(total)} كتاب دول (كل الروايات بدون حرق!) وعلّمي اللي تعرفيه واللي نفسك تسمعيه بالسماعات.`
      : `عدّي على الـ ${toArabicDigits(total)} جوهرة دول وعلّم كل كتاب: «قريته قبل كده» ولا «جديد عليّ!».`;

    const highNewThreshold = Math.max(5, Math.ceil(total * 0.55));
    const midNewThreshold = Math.max(3, Math.ceil(total * 0.25));
    const proReadThreshold = Math.max(5, Math.ceil(total * 0.65));

    if (answered > 0) {
      if (isWarm) {
        verdictHeadline =
          newCount > 0
            ? `قائمة سماع تحفة! اخترتِ ${toArabicDigits(newCount)} كتاب جديد ✨`
            : `علّمتِ ${toArabicDigits(answered)} من ${toArabicDigits(total)} كتاب 🌷`;
        verdictBody = `أعرف/قريت ${toArabicDigits(readCount)} · نفسي أسمعه ${toArabicDigits(newCount)}. ابعتي اختياراتك على واتساب عشان نسمعهم سوا!`;
      } else if (newCount >= highNewThreshold) {
        verdictHeadline = `خلاصة كسبت التحدّي! 💎 (${toArabicDigits(newCount)} جوهرة جديدة)`;
        verdictBody = `قريت ${toArabicDigits(readCount)} بس من أصل ${toArabicDigits(total)} — يعني عندك كنز جديد تماماً تستكشفه!`;
      } else if (newCount >= midNewThreshold) {
        verdictHeadline = `مفاجأة حلوة! اكتشفت ${toArabicDigits(newCount)} كتب جديدة`;
        verdictBody = `رغم إنك قارئ تقيل (${toArabicDigits(readCount)} من ${toArabicDigits(total)})، لسه في جواهر تستاهل القراءة.`;
      } else if (answered === total && readCount >= proReadThreshold) {
        verdictHeadline = `أنت دودة قراءة أصلي فعلاً! 🏆 (${toArabicDigits(readCount)} من ${toArabicDigits(total)})`;
        verdictBody = 'قريت أغلب الجواهر النادرة دي؟ خلاص اكتب لنا في «مساحتي» أو ولّد أي كتاب فوراً!';
      } else {
        verdictHeadline = `تقدّم التحدّي: ${toArabicDigits(answered)} من ${toArabicDigits(total)}`;
        verdictBody = `قريت ${toArabicDigits(readCount)} · جديد عليك ${toArabicDigits(newCount)}. كمّل الباقي وشارك النتيجة!`;
      }
    }

    container.innerHTML = `
      <section class="page-stack">
        <div class="greeting-header">
          <p class="eyebrow">${escapeHtml(eyebrowText)}</p>
          <h1 class="page-title">${escapeHtml(pageTitle)}</h1>
        </div>

        ${customNote ? `<div class="challenge-personal-note">💌 ${escapeHtml(customNote)}</div>` : ''}

        <!-- Score Summary Card -->
        <article class="card challenge-score-card ${isWarm ? 'warm-mode' : ''}">
          <h2>${escapeHtml(verdictHeadline)}</h2>
          <p class="muted-note">${escapeHtml(verdictBody)}</p>

          <div class="challenge-meter" aria-label="نتيجة التحدي">
            <div class="meter-seg read" style="width: ${(readCount / total) * 100}%"></div>
            <div class="meter-seg new" style="width: ${(newCount / total) * 100}%"></div>
          </div>

          <div class="challenge-counts">
            <span>${countReadLabel}: <strong>${toArabicDigits(readCount)}</strong></span>
            <span>${countNewLabel}: <strong>${toArabicDigits(newCount)}</strong></span>
            <span>المتبقي: <strong>${toArabicDigits(total - answered)}</strong></span>
          </div>

          <div class="challenge-share-row">
            <button type="button" id="share-challenge-btn" class="btn btn-primary">
              ${isWarm ? 'ابعتي اختياراتك على واتساب 🌷' : 'شارك النتيجة على واتساب'}
            </button>
            ${answered > 0
              ? '<button type="button" id="reset-challenge-btn" class="btn btn-soft">إعادة</button>'
              : ''}
          </div>
        </article>

        <!-- Custom Personalized Challenge Link Maker -->
        <details class="card invite-maker-details" ${!recipientName ? '' : ''}>
          <summary class="key-summary">🎁 اصنع رابط تحدّي مخصّص باسم شخص معيّن (للواتساب)</summary>
          <form id="invite-maker-form" class="instant-form">
            <label for="invite-name" class="sr-only">اسم الشخص</label>
            <input
              type="text"
              id="invite-name"
              class="text-input"
              placeholder="اكتب الاسم (مثلاً: ندى غانم أو رباب مجاهد)…"
              value="${escapeHtml(recipientName)}"
              required
            />
            <label for="invite-mode" class="sr-only">نوع التحدّي</label>
            <select id="invite-mode" class="text-input">
              <option value="bookworm" ${mode === 'bookworm' ? 'selected' : ''}>💎 تحدّي دودة القراءة (للزملاء والقرّاء — النوادر أولاً)</option>
              <option value="warm" ${mode === 'warm' ? 'selected' : ''}>🌷 تحدّي القعدة الحلوة (جو دافي وخفيف للعيلة والأحباب)</option>
            </select>
            <label for="invite-note" class="sr-only">رسالة قصيرة اختيارية</label>
            <input
              type="text"
              id="invite-note"
              class="text-input"
              placeholder="كلمة حلوة اختيارية تظهر في أول الصفحة…"
              value="${escapeHtml(customNote)}"
            />
            <div class="invite-maker-actions">
              <button type="submit" class="btn btn-primary">📋 انسخ رسالة واتساب بالرابط</button>
              <button type="button" id="invite-preview-btn" class="btn btn-soft">👁 معاينة التحدّي</button>
            </div>
          </form>
        </details>

        <!-- Interactive checklist -->
        <div class="challenge-list">
          ${orderedBooks
            .map((b, i) => {
              const mark = marks[b.slug];
              return `
              <div class="challenge-item ${mark ? `marked-${mark}` : ''}">
                <div class="challenge-item-head">
                  <div class="challenge-thumb-wrap">
                    ${renderIllustration(b.coverKey, b.titleAr, 'challenge-thumb')}
                    <span class="challenge-num">${toArabicDigits(i + 1)}</span>
                  </div>
                  <a href="#/book/${encodeURIComponent(b.slug)}" class="challenge-book-link">
                    <span class="challenge-book-title">${escapeHtml(b.titleAr)}</span>
                    <span class="en-sub">${ltr(b.titleEn)} · ${ltr(b.author)}</span>
                  </a>
                </div>
                <p class="challenge-hook">${escapeHtml(b.hookAr)}</p>
                <div class="challenge-btn-pair">
                  <button
                    type="button"
                    class="ch-choice ${mark === 'read' ? 'selected-read' : ''}"
                    data-slug="${escapeHtml(b.slug)}"
                    data-mark="read"
                  >
                    ${readBtnLabel}
                  </button>
                  <button
                    type="button"
                    class="ch-choice ${mark === 'new' ? 'selected-new' : ''}"
                    data-slug="${escapeHtml(b.slug)}"
                    data-mark="new"
                  >
                    ${newBtnLabel}
                  </button>
                </div>
              </div>
            `;
            })
            .join('')}
        </div>
      </section>
    `;

    container.querySelectorAll('.ch-choice').forEach((btn) => {
      btn.addEventListener('click', () => {
        const { slug, mark } = btn.dataset;
        const current = store.getState().bookwormChallenge[slug];
        store.setChallengeMark(slug, current === mark ? null : mark);
        draw();
      });
    });

    container.querySelector('#share-challenge-btn')?.addEventListener('click', async () => {
      const latest = store.getState().bookwormChallenge || {};
      const rCount = orderedBooks.filter((b) => latest[b.slug] === 'read').length;
      const newBooks = orderedBooks.filter((b) => latest[b.slug] === 'new');
      const text = buildChallengeResultText({
        readCount: rCount,
        newCount: newBooks.length,
        total: orderedBooks.length,
        newTitles: newBooks.map((b) => `${b.titleAr} (${b.titleEn})`),
        recipientName,
        mode,
      });
      const res = await shareOrCopy({
        title: recipientName ? `تحدّي ${recipientName} — خلاصة` : 'تحدّي دودة القراءة — خلاصة',
        text,
        url: buildChallengeShareUrl({ to: recipientName, mode }),
      });
      if (res === 'copied') showToast('تم نسخ رسالة التحدّي لواتساب! 💎');
      else if (res === 'shared') showToast('تمت المشاركة بنجاح ✓');
    });

    container.querySelector('#reset-challenge-btn')?.addEventListener('click', () => {
      store.resetChallenge();
      showToast('تم تصفير التحدّي.');
      draw();
    });

    container.querySelector('#invite-maker-form')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const nameVal = container.querySelector('#invite-name').value.trim();
      const modeVal = container.querySelector('#invite-mode').value;
      const noteVal = container.querySelector('#invite-note').value.trim();
      if (!nameVal) return;
      const text = buildPersonalChallengeInviteText({ name: nameVal, mode: modeVal, note: noteVal });
      const url = buildChallengeShareUrl({ to: nameVal, mode: modeVal, note: noteVal });
      const res = await shareOrCopy({
        title: `تحدّي خاص لـ ${nameVal} — خلاصة`,
        text,
        url,
      });
      if (res === 'copied') showToast(`تم نسخ دعوة «${nameVal}» — الصقها في واتساب فوراً! 🎁`);
      else if (res === 'shared') showToast(`تمت مشاركة تحدّي «${nameVal}» ✓`);
    });

    container.querySelector('#invite-preview-btn')?.addEventListener('click', () => {
      const nameVal = container.querySelector('#invite-name').value.trim();
      const modeVal = container.querySelector('#invite-mode').value;
      const noteVal = container.querySelector('#invite-note').value.trim();
      const qs = new URLSearchParams();
      if (nameVal) qs.set('to', nameVal);
      if (modeVal) qs.set('mode', modeVal);
      if (noteVal) qs.set('note', noteVal);
      navigateTo(`#/challenge?${qs.toString()}`);
    });
  }

  draw();
}
