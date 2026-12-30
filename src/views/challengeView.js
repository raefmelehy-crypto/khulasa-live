import { toArabicDigits, ltr, escapeHtml } from '../format.js';
import { store } from '../store.js';
import { renderIllustration } from '../illustrations.js';
import { navigateTo } from '../router.js';
import {
  buildChallengeResultText,
  buildChallengeShareUrl,
  buildPersonalChallengeInviteText,
  buildWhatsAppDirectUrl,
  shareOrCopy,
} from '../share.js';

const WARM_PRIORITY_CATS = { arabic_fiction: 1, fiction: 2, stories: 3, life: 4, psychology: 5, espionage: 6 };
const BOOKWORM_PRIORITY_CATS = { fiction: 1, arabic_fiction: 2, espionage: 3, psychology: 4, stories: 5, life: 6 };
const QUICK_RATINGS = [5.5, 6.5, 7.0, 7.5, 8.0, 8.5, 9.0, 9.5];

function getBooksForScope(index, mode, focus) {
  let list = [...index];
  if (focus === 'arabic_novels') {
    list = list.filter((b) => b.category === 'arabic_fiction');
  } else if (focus === 'novels') {
    list = list.filter((b) => b.category === 'arabic_fiction' || b.category === 'fiction');
  }
  if (focus === 'all') {
    const weights = mode === 'warm' ? WARM_PRIORITY_CATS : BOOKWORM_PRIORITY_CATS;
    list.sort((a, b) => (weights[a.category] || 9) - (weights[b.category] || 9));
  }
  return list;
}

function fmtRating(val) {
  return toArabicDigits(Number(val).toFixed(1));
}

export function renderChallengeView(container, { index, showToast, params = {} }) {
  const recipientName = String(params.to || '').trim().slice(0, 60);
  const mode = params.mode === 'warm' ? 'warm' : 'bookworm';
  const customNote = String(params.note || '').trim().slice(0, 160);
  let activeFocus =
    params.focus === 'arabic_novels' || params.focus === 'novels' || params.focus === 'all'
      ? params.focus
      : 'all';
  const isWarm = mode === 'warm';

  const arabicCount = index.filter((b) => b.category === 'arabic_fiction').length;
  const allNovelsCount = index.filter((b) => b.category === 'arabic_fiction' || b.category === 'fiction').length;

  function draw() {
    const orderedBooks = getBooksForScope(index, mode, activeFocus);
    const state = store.getState();
    const marks = state.bookwormChallenge || {};
    const ratings = state.challengeRatings || {};
    const total = orderedBooks.length;

    const readBooks = orderedBooks.filter((b) => marks[b.slug] === 'read');
    const newBooks = orderedBooks.filter((b) => marks[b.slug] === 'new');
    const extraRecs = state.challengeExtraRecs || [];
    const readCount = readBooks.length;
    const newCount = newBooks.length;
    const answered = readCount + newCount;
    const recCount = readBooks.filter((b) => typeof ratings[b.slug] === 'number' && ratings[b.slug] >= 7.0).length;

    const scopeLabel =
      activeFocus === 'arabic_novels'
        ? 'أشهر الروايات العربية'
        : activeFocus === 'novels'
          ? 'أشهر الروايات (عربي وعالمي)'
          : 'مكتبة خلاصة الكاملة';

    const eyebrowText = recipientName
      ? `💎 تحدّي دودة الكتب — مخصّص لـ ${recipientName}`
      : `💎 تحدّي ${scopeLabel}`;

    const pageTitle = recipientName
      ? `يا دودة الكتب يا ${recipientName}… هل قرأتِ ده؟`
      : 'هل قرأتِ ده؟';

    const readBtnLabel = '✓ قريتها قبل كده';
    const newBtnLabel = '💎 جديدة عليّ!';

    let verdictHeadline = recipientName
      ? `جاهزة يا ${recipientName} لتحدّي ${scopeLabel}؟`
      : 'جاهزين نختبر «دودة الكتب»؟';

    let verdictBody = `علّمي كل رواية: «قريتها» (ويمكنك تقييمها من ١٠ بكسر زي ٧.٥ أو ٨.٤ — واللي فوق ٧/١٠ هتترشّح للبرنامج ⭐) أو «جديدة عليّ!»، ولما تخلّصي دوسي زر واتساب تبعتي النتيجة!`;

    const highNewThreshold = Math.max(3, Math.ceil(total * 0.55));
    const midNewThreshold = Math.max(2, Math.ceil(total * 0.25));
    const proReadThreshold = Math.max(3, Math.ceil(total * 0.65));

    if (answered > 0) {
      if (newCount >= highNewThreshold) {
        verdictHeadline = `خلاصة كسبت التحدّي! 💎 (${toArabicDigits(newCount)} جديدة عليكِ)`;
        verdictBody = `قريتي ${toArabicDigits(readCount)} من ${toArabicDigits(total)} · ترشيحاتك القوية (≥ ٧/١٠): ${toArabicDigits(recCount)}. ابعتي النتيجة على واتساب!`;
      } else if (newCount >= midNewThreshold) {
        verdictHeadline = `مفاجأة حلوة! اكتشفتِ ${toArabicDigits(newCount)} جديدة`;
        verdictBody = `قريتي ${toArabicDigits(readCount)} من ${toArabicDigits(total)} · ترشيحاتك للبرنامج (≥ ٧/١٠): ${toArabicDigits(recCount)}.`;
      } else if (answered === total && readCount >= proReadThreshold) {
        verdictHeadline = `أنتِ دودة كتب أصلي فعلاً! 🏆 (${toArabicDigits(readCount)} من ${toArabicDigits(total)})`;
        verdictBody = `ترشيحاتك القوية للبرنامج (≥ ٧/١٠): ${toArabicDigits(recCount)} — ابعتي النتيجة على واتساب دلوقتي!`;
      } else {
        verdictHeadline = `تقدّم التحدّي: ${toArabicDigits(answered)} من ${toArabicDigits(total)}`;
        verdictBody = `قريتي ${toArabicDigits(readCount)} · ترشيحات للبرنامج (≥ ٧/١٠): ${toArabicDigits(recCount)} · جديدة عليكِ ${toArabicDigits(newCount)}.`;
      }
    }

    const resultText = buildChallengeResultText({
      readCount,
      newCount,
      total,
      readItems: readBooks.map((b) => ({ titleAr: b.titleAr, rating: ratings[b.slug] })),
      newTitles: newBooks.map((b) => b.titleAr),
      extraRecs,
      recipientName,
      mode,
      focus: activeFocus,
    });
    const waDirectHref = buildWhatsAppDirectUrl(resultText);

    container.innerHTML = `
      <section class="page-stack">
        <div class="greeting-header">
          <p class="eyebrow">${escapeHtml(eyebrowText)}</p>
          <h1 class="page-title">${escapeHtml(pageTitle)}</h1>
        </div>

        ${customNote ? `<div class="challenge-personal-note">💌 ${escapeHtml(customNote)}</div>` : ''}

        <!-- Scope Switcher: Arabic Novels / All Novels / Full Library -->
        <div class="chips-row" id="challenge-scope-pills" role="tablist" aria-label="نطاق التحدّي">
          <button type="button" class="chip ${activeFocus === 'arabic_novels' ? 'active' : ''}" data-scope="arabic_novels" role="tab" aria-selected="${activeFocus === 'arabic_novels'}">
            🌙 روايات عربية (${toArabicDigits(arabicCount)})
          </button>
          <button type="button" class="chip ${activeFocus === 'novels' ? 'active' : ''}" data-scope="novels" role="tab" aria-selected="${activeFocus === 'novels'}">
            ✨ كل الروايات عربي وعالمي (${toArabicDigits(allNovelsCount)})
          </button>
          <button type="button" class="chip ${activeFocus === 'all' ? 'active' : ''}" data-scope="all" role="tab" aria-selected="${activeFocus === 'all'}">
            📚 كل المكتبة (${toArabicDigits(index.length)})
          </button>
        </div>

        <!-- Score Summary Card -->
        <article class="card challenge-score-card ${isWarm ? 'warm-mode' : ''}">
          <h2>${escapeHtml(verdictHeadline)}</h2>
          <p class="muted-note">${escapeHtml(verdictBody)}</p>

          <div class="challenge-meter" aria-label="نتيجة التحدي">
            <div class="meter-seg read" style="width: ${total ? (readCount / total) * 100 : 0}%"></div>
            <div class="meter-seg new" style="width: ${total ? (newCount / total) * 100 : 0}%"></div>
          </div>

          <div class="challenge-counts">
            <span>قريتها: <strong>${toArabicDigits(readCount)}</strong></span>
            <span>⭐ ترشيح (≥ ٧): <strong>${toArabicDigits(recCount)}</strong></span>
            <span>جديدة 💎: <strong>${toArabicDigits(newCount)}</strong></span>
          </div>

          <div class="challenge-share-row">
            <a id="wa-direct-challenge-btn" href="${escapeHtml(waDirectHref)}" target="_blank" rel="noopener" class="btn btn-primary">
              📲 ابعت النتيجة على واتساب
            </a>
            <button type="button" id="share-challenge-btn" class="btn btn-soft">
              📋 نسخ
            </button>
            ${answered > 0
              ? '<button type="button" id="reset-challenge-btn" class="btn btn-soft">إعادة</button>'
              : ''}
          </div>
        </article>

        <!-- Custom Personalized Challenge Link Maker -->
        <details class="card invite-maker-details">
          <summary class="key-summary">🎁 اصنع رابط تحدّي مخصّص باسم شخص معيّن (للواتساب)</summary>
          <form id="invite-maker-form" class="instant-form">
            <label for="invite-name" class="sr-only">اسم الشخص</label>
            <input
              type="text"
              id="invite-name"
              class="text-input"
              placeholder="اكتب الاسم (مثلاً: ندى أو رباب)…"
              value="${escapeHtml(recipientName)}"
              required
            />
            <div class="two-col-row">
              <select id="invite-focus" class="text-input" aria-label="نوع الكتب في التحدّي">
                <option value="arabic_novels" ${activeFocus === 'arabic_novels' ? 'selected' : ''}>🌙 أشهر الروايات العربية (${toArabicDigits(arabicCount)})</option>
                <option value="novels" ${activeFocus === 'novels' ? 'selected' : ''}>✨ الروايات عربي وعالمي (${toArabicDigits(allNovelsCount)})</option>
                <option value="all" ${activeFocus === 'all' ? 'selected' : ''}>📚 المكتبة كلها (${toArabicDigits(index.length)})</option>
              </select>
              <select id="invite-mode" class="text-input" aria-label="أسلوب التحدّي">
                <option value="bookworm" ${mode === 'bookworm' ? 'selected' : ''}>💎 دودة الكتب</option>
                <option value="warm" ${mode === 'warm' ? 'selected' : ''}>🌷 القعدة الحلوة</option>
              </select>
            </div>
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

        <!-- Interactive checklist with decimal rating (1.0 - 10.0) for read books -->
        <div class="challenge-list">
          ${orderedBooks
            .map((b, i) => {
              const mark = marks[b.slug];
              const rating = ratings[b.slug];
              const hasRating = typeof rating === 'number';
              const displayScore = hasRating ? rating : 7.5;
              const isRec = hasRating && rating >= 7.0;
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

                ${
                  mark === 'read'
                    ? `
                  <div class="rating-panel" data-rating-panel="${escapeHtml(b.slug)}">
                    <div class="rating-panel-head">
                      <span class="rating-label">تقييمك من ١٠ (لو ≥ ٧ تترشّح للبرنامج):</span>
                      <span class="rating-badge ${isRec ? 'recommended' : ''}" data-rating-val="${escapeHtml(b.slug)}">
                        ${hasRating ? `${fmtRating(rating)} / ١٠ ${isRec ? '⭐ ترشيح!' : ''}` : 'حرّك للتقييم'}
                      </span>
                    </div>
                    <div class="rating-slider-row">
                      <button type="button" class="rating-step-btn" data-step-slug="${escapeHtml(b.slug)}" data-delta="-0.1" aria-label="إنقاص التقييم 0.1">−٠.١</button>
                      <input
                        type="range"
                        class="rating-range"
                        min="1"
                        max="10"
                        step="0.1"
                        value="${displayScore.toFixed(1)}"
                        data-range-slug="${escapeHtml(b.slug)}"
                        aria-label="تقييم ${escapeHtml(b.titleAr)} من ١٠"
                      />
                      <button type="button" class="rating-step-btn" data-step-slug="${escapeHtml(b.slug)}" data-delta="0.1" aria-label="زيادة التقييم 0.1">+٠.١</button>
                    </div>
                    <div class="rating-presets">
                      ${QUICK_RATINGS.map(
                        (q) => `
                        <button
                          type="button"
                          class="rating-preset-btn ${hasRating && Math.abs(rating - q) < 0.05 ? 'active' : ''}"
                          data-preset-slug="${escapeHtml(b.slug)}"
                          data-preset-val="${q.toFixed(1)}"
                        >
                          ${fmtRating(q)}
                        </button>
                      `
                      ).join('')}
                    </div>
                  </div>
                `
                    : ''
                }
              </div>
            `;
            })
            .join('')}
        </div>

        <!-- Extra Novel Recommendations (for great books NOT yet in the app!) -->
        <article class="card">
          <div class="card-head">
            <h3>➕ عندك رواية حلوة مش في القائمة؟</h3>
            <span class="soft-badge">تتضاف للبرنامج</span>
          </div>
          <p class="muted-xs">اكتبي اسم أي رواية قريتيها وعجبتك (خصوصاً لو فوق ٧/١٠) وهتتبعت أوتوماتيك مع نتيجتك على واتساب!</p>
          <form id="extra-rec-form" class="wishlist-form-stack">
            <div class="two-col-row">
              <label for="extra-rec-title" class="sr-only">اسم الرواية المقترحة</label>
              <input type="text" id="extra-rec-title" class="text-input" placeholder="اسم الرواية أو الكتاب…" required />
              <label for="extra-rec-rating" class="sr-only">التقييم من ١٠</label>
              <input type="number" id="extra-rec-rating" class="text-input" min="1" max="10" step="0.1" value="8.5" placeholder="التقييم من ١٠" required />
            </div>
            <button type="submit" class="btn btn-soft full-w">+ إضافة للترشيحات</button>
          </form>
          ${
            extraRecs.length
              ? `
            <div class="wishlist-items" style="margin-top: 10px;">
              ${extraRecs
                .map(
                  (r) => `
                <div class="wishlist-row">
                  <div>
                    <strong>${escapeHtml(r.title)}</strong>
                    <span class="muted-xs">${r.rating >= 7.0 ? '🔥' : '•'} ${fmtRating(r.rating)} / ١٠</span>
                  </div>
                  <button type="button" class="icon-del-btn" data-del-rec="${escapeHtml(r.id)}" aria-label="حذف الترشيح">✕</button>
                </div>
              `
                )
                .join('')}
            </div>
          `
              : ''
          }
        </article>

        <!-- Bottom Return-to-WhatsApp CTA so recipient never misses sending back her score -->
        <article class="card challenge-bottom-cta">
          <h3>خلّصتِ التعليم والتقييم؟ 🎯</h3>
          <p class="muted-xs">اضغطي الزر ده عشان ترجع لي النتيجة وتقييماتك وترشيحاتك مباشرة على واتساب!</p>
          <a href="${escapeHtml(waDirectHref)}" target="_blank" rel="noopener" class="btn btn-primary btn-lg full-w">
            📲 ابعت النتيجة والتقييمات على واتساب
          </a>
        </article>
      </section>
    `;

    container.querySelector('#extra-rec-form')?.addEventListener('submit', (e) => {
      e.preventDefault();
      const titleEl = container.querySelector('#extra-rec-title');
      const ratingEl = container.querySelector('#extra-rec-rating');
      if (!titleEl?.value.trim()) return;
      store.addChallengeExtraRec(titleEl.value.trim(), parseFloat(ratingEl?.value || '8.5'));
      showToast('تمت إضافة ترشيحك — هيظهر في رسالة واتساب! ⭐');
      draw();
    });

    container.querySelectorAll('[data-del-rec]').forEach((btn) => {
      btn.addEventListener('click', () => {
        store.removeChallengeExtraRec(btn.dataset.delRec);
        draw();
      });
    });

    container.querySelectorAll('#challenge-scope-pills [data-scope]').forEach((btn) => {
      btn.addEventListener('click', () => {
        activeFocus = btn.dataset.scope;
        draw();
      });
    });

    container.querySelectorAll('.ch-choice').forEach((btn) => {
      btn.addEventListener('click', () => {
        const { slug, mark } = btn.dataset;
        const current = store.getState().bookwormChallenge[slug];
        store.setChallengeMark(slug, current === mark ? null : mark);
        draw();
      });
    });

    // Live slider preview while dragging, persist on release/change
    container.querySelectorAll('.rating-range').forEach((inp) => {
      const slug = inp.dataset.rangeSlug;
      inp.addEventListener('input', () => {
        const val = parseFloat(inp.value);
        const badge = container.querySelector(`[data-rating-val="${CSS.escape(slug)}"]`);
        if (badge && !Number.isNaN(val)) {
          const rec = val >= 7.0;
          badge.textContent = `${fmtRating(val)} / ١٠ ${rec ? '⭐ ترشيح!' : ''}`;
          badge.classList.toggle('recommended', rec);
        }
      });
      inp.addEventListener('change', () => {
        const val = parseFloat(inp.value);
        if (!Number.isNaN(val)) {
          store.setChallengeRating(slug, val);
          draw();
        }
      });
    });

    // Fine-tune +/- 0.1 stepper buttons
    container.querySelectorAll('.rating-step-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const slug = btn.dataset.stepSlug;
        const delta = parseFloat(btn.dataset.delta);
        const cur = typeof store.getState().challengeRatings[slug] === 'number'
          ? store.getState().challengeRatings[slug]
          : 7.5;
        store.setChallengeRating(slug, cur + delta);
        draw();
      });
    });

    // Quick preset chips (5.5 .. 9.5)
    container.querySelectorAll('.rating-preset-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const slug = btn.dataset.presetSlug;
        const val = parseFloat(btn.dataset.presetVal);
        store.setChallengeRating(slug, val);
        draw();
      });
    });

    container.querySelector('#share-challenge-btn')?.addEventListener('click', async () => {
      const res = await shareOrCopy({
        title: recipientName ? `تحدّي ${recipientName} — خلاصة` : 'تحدّي دودة الكتب — خلاصة',
        text: resultText,
        url: buildChallengeShareUrl({ to: recipientName, mode, focus: activeFocus }),
      });
      if (res === 'copied') showToast('تم نسخ النتيجة والتقييمات — الصقيها في واتساب! 💎');
      else if (res === 'shared') showToast('تمت المشاركة بنجاح ✓');
    });

    container.querySelector('#reset-challenge-btn')?.addEventListener('click', () => {
      store.resetChallenge();
      showToast('تم تصفير التحدّي والتقييمات.');
      draw();
    });

    container.querySelector('#invite-maker-form')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const nameVal = container.querySelector('#invite-name').value.trim();
      const modeVal = container.querySelector('#invite-mode').value;
      const focusVal = container.querySelector('#invite-focus').value;
      const noteVal = container.querySelector('#invite-note').value.trim();
      if (!nameVal) return;
      const text = buildPersonalChallengeInviteText({ name: nameVal, mode: modeVal, focus: focusVal, note: noteVal });
      const url = buildChallengeShareUrl({ to: nameVal, mode: modeVal, focus: focusVal, note: noteVal });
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
      const focusVal = container.querySelector('#invite-focus').value;
      const noteVal = container.querySelector('#invite-note').value.trim();
      const qs = new URLSearchParams();
      if (nameVal) qs.set('to', nameVal);
      if (modeVal) qs.set('mode', modeVal);
      if (focusVal) qs.set('focus', focusVal);
      if (noteVal) qs.set('note', noteVal);
      navigateTo(`#/challenge?${qs.toString()}`);
    });
  }

  draw();
}
