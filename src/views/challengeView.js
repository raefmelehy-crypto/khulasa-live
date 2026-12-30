import { toArabicDigits, ltr, escapeHtml } from '../format.js';
import { store } from '../store.js';
import { renderIllustration } from '../illustrations.js';
import { buildChallengeResultText, buildChallengeShareUrl, shareOrCopy } from '../share.js';

export function renderChallengeView(container, { index, showToast }) {
  function draw() {
    const marks = store.getState().bookwormChallenge || {};
    const total = index.length;
    const readCount = index.filter((b) => marks[b.slug] === 'read').length;
    const newCount = index.filter((b) => marks[b.slug] === 'new').length;
    const answered = readCount + newCount;

    let verdictHeadline = 'جاهزين نختبر «دودة القراءة»؟';
    let verdictBody = `عدّي على الـ ${toArabicDigits(total)} جوهرة دول وعلّم كل كتاب: «قريته قبل كده» ولا «جديد عليّ!».`;

    const highNewThreshold = Math.max(5, Math.ceil(total * 0.55));
    const midNewThreshold = Math.max(3, Math.ceil(total * 0.25));
    const proReadThreshold = Math.max(5, Math.ceil(total * 0.65));

    if (answered > 0) {
      if (newCount >= highNewThreshold) {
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
          <p class="eyebrow">💎 تحدّي الكتب النادرة</p>
          <h1 class="page-title">هل قرأتِ ده؟</h1>
        </div>

        <!-- Score Summary Card -->
        <article class="card challenge-score-card">
          <h2>${escapeHtml(verdictHeadline)}</h2>
          <p class="muted-note">${escapeHtml(verdictBody)}</p>

          <div class="challenge-meter" aria-label="نتيجة التحدي">
            <div class="meter-seg read" style="width: ${(readCount / total) * 100}%"></div>
            <div class="meter-seg new" style="width: ${(newCount / total) * 100}%"></div>
          </div>

          <div class="challenge-counts">
            <span>قريته: <strong>${toArabicDigits(readCount)}</strong></span>
            <span>جديد عليّ 💎: <strong>${toArabicDigits(newCount)}</strong></span>
            <span>المتبقي: <strong>${toArabicDigits(total - answered)}</strong></span>
          </div>

          <div class="challenge-share-row">
            <button type="button" id="share-challenge-btn" class="btn btn-primary">
              شارك النتيجة على واتساب
            </button>
            ${answered > 0
              ? '<button type="button" id="reset-challenge-btn" class="btn btn-soft">إعادة</button>'
              : ''}
          </div>
        </article>

        <!-- Interactive 10-book checklist -->
        <div class="challenge-list">
          ${index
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
                    ✓ قريته قبل كده
                  </button>
                  <button
                    type="button"
                    class="ch-choice ${mark === 'new' ? 'selected-new' : ''}"
                    data-slug="${escapeHtml(b.slug)}"
                    data-mark="new"
                  >
                    💎 جديد عليّ!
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
      const rCount = index.filter((b) => latest[b.slug] === 'read').length;
      const newBooks = index.filter((b) => latest[b.slug] === 'new');
      const text = buildChallengeResultText({
        readCount: rCount,
        newCount: newBooks.length,
        total: index.length,
        newTitles: newBooks.map((b) => `${b.titleAr} (${b.titleEn})`),
      });
      const res = await shareOrCopy({
        title: 'تحدّي دودة القراءة — خلاصة',
        text,
        url: buildChallengeShareUrl(),
      });
      if (res === 'copied') showToast('تم نسخ رسالة التحدّي لواتساب! 💎');
      else if (res === 'shared') showToast('تمت المشاركة بنجاح ✓');
    });

    container.querySelector('#reset-challenge-btn')?.addEventListener('click', () => {
      store.resetChallenge();
      showToast('تم تصفير التحدّي.');
      draw();
    });
  }

  draw();
}
