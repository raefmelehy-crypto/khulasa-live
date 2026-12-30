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

const WARM_PRIORITY_CATS = { arabic_fiction: 1, fiction: 2, stories: 3, life: 4, psychology: 5, espionage: 6 };
const BOOKWORM_PRIORITY_CATS = { fiction: 1, arabic_fiction: 2, espionage: 3, psychology: 4, stories: 5, life: 6 };

function getBooksForScope(index, mode, focus) {
  let list = [...index];
  if (focus === 'arabic_novels') {
    list = list.filter((b) => b.category === 'arabic_fiction');
  } else if (focus === 'novels') {
    list = list.filter((b) => b.category === 'arabic_fiction' || b.category === 'fiction');
  }
  // Keep iconic/famous order as indexed when already curated, otherwise group by priority
  if (focus === 'all') {
    const weights = mode === 'warm' ? WARM_PRIORITY_CATS : BOOKWORM_PRIORITY_CATS;
    list.sort((a, b) => (weights[a.category] || 9) - (weights[b.category] || 9));
  }
  return list;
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
    const marks = store.getState().bookwormChallenge || {};
    const total = orderedBooks.length;
    const readCount = orderedBooks.filter((b) => marks[b.slug] === 'read').length;
    const newCount = orderedBooks.filter((b) => marks[b.slug] === 'new').length;
    const answered = readCount + newCount;

    const scopeLabel =
      activeFocus === 'arabic_novels'
        ? 'أشهر الروايات العربية'
        : activeFocus === 'novels'
          ? 'أشهر الروايات (عربي وعالمي)'
          : 'مكتبة خلاصة الكاملة';

    const eyebrowText = recipientName
      ? isWarm
        ? `🌷 تحدّي ${scopeLabel} — مخصّص لـ ${recipientName}`
        : `💎 تحدّي دودة الروايات — مخصّص لـ ${recipientName}`
      : isWarm
        ? `🌷 تحدّي ${scopeLabel}`
        : `💎 تحدّي ${scopeLabel}`;

    const pageTitle = recipientName
      ? isWarm
        ? `أهلاً يا ${recipientName}`
        : `أهلاً يا ${recipientName}… هل قرأتِ ده؟`
      : 'هل قرأتِ ده؟';

    const readBtnLabel = isWarm ? '✓ قريتها قبل كده' : '✓ قريتها قبل كده';
    const newBtnLabel = isWarm ? '✨ نفسي أقرأها / أسمعها!' : '💎 جديدة عليّ!';
    const countReadLabel = 'قريتها';
    const countNewLabel = isWarm ? 'نفسي أقرأها ✨' : 'جديدة عليّ 💎';

    let verdictHeadline = isWarm
      ? recipientName
        ? `تحدّي ${scopeLabel} مخصوص عشانك يا ${recipientName} 🌷`
        : `اختاري رواياتك المفضّلة على رواقة 🌷`
      : recipientName
        ? `جاهزة يا ${recipientName} لتحدّي «دودة الروايات»؟`
        : 'جاهزين نختبر «دودة القراءة»؟';

    let verdictBody =
      activeFocus === 'arabic_novels'
        ? `أشهر ${toArabicDigits(total)} روايات عربية حائزة على الجوائز (كلها بدون حرق النهاية!) — علّمي اللي قريتيها واللي نفسك تسمعيها.`
        : activeFocus === 'novels'
          ? `أشهر ${toArabicDigits(total)} رواية عربية وعالمية (كلها بدون حرق النهاية!) — ورّينا هتجيبى كام من ${toArabicDigits(total)}!`
          : `عدّي على الـ ${toArabicDigits(total)} كتاب ورواية دول وعلّم كل واحد: «قريته» ولا «جديد عليّ!».`;

    const highNewThreshold = Math.max(3, Math.ceil(total * 0.55));
    const midNewThreshold = Math.max(2, Math.ceil(total * 0.25));
    const proReadThreshold = Math.max(3, Math.ceil(total * 0.65));

    if (answered > 0) {
      if (isWarm) {
        verdictHeadline =
          answered === total && readCount >= proReadThreshold
            ? `أنتِ ملكة الروايات بجد! 👑 (${toArabicDigits(readCount)} من ${toArabicDigits(total)})`
            : newCount > 0
              ? `قائمة روايات تحفة! اخترتِ ${toArabicDigits(newCount)} جديدة ✨`
              : `علّمتِ ${toArabicDigits(answered)} من ${toArabicDigits(total)} 🌷`;
        verdictBody = `قريتي ${toArabicDigits(readCount)} · نفسك تقرئي/تسمعي ${toArabicDigits(newCount)}. ابعتي النتيجة على واتساب!`;
      } else if (newCount >= highNewThreshold) {
        verdictHeadline = `خلاصة كسبت التحدّي! 💎 (${toArabicDigits(newCount)} جديدة عليكِ)`;
        verdictBody = `قريتي ${toArabicDigits(readCount)} من أصل ${toArabicDigits(total)} — يعني لسه فيه كنز روايات جديد تستكشفيه!`;
      } else if (newCount >= midNewThreshold) {
        verdictHeadline = `مفاجأة حلوة! اكتشفتِ ${toArabicDigits(newCount)} جديدة`;
        verdictBody = `رغم إنك قارئة تقيلة (${toArabicDigits(readCount)} من ${toArabicDigits(total)})، لسه في روايات تستاهل القراءة.`;
      } else if (answered === total && readCount >= proReadThreshold) {
        verdictHeadline = `أنتِ دودة روايات أصلي فعلاً! 🏆 (${toArabicDigits(readCount)} من ${toArabicDigits(total)})`;
        verdictBody = 'قريتي أغلب القائمة؟ ادخلي «مساحتي» واطلبي أي رواية تانية تحبّيها فوراً!';
      } else {
        verdictHeadline = `تقدّم التحدّي: ${toArabicDigits(answered)} من ${toArabicDigits(total)}`;
        verdictBody = `قريت ${toArabicDigits(readCount)} · جديد عليّ ${toArabicDigits(newCount)}. كمّل الباقي وشارك النتيجة!`;
      }
    }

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
            <span>${countReadLabel}: <strong>${toArabicDigits(readCount)}</strong></span>
            <span>${countNewLabel}: <strong>${toArabicDigits(newCount)}</strong></span>
            <span>المتبقي: <strong>${toArabicDigits(total - answered)}</strong></span>
          </div>

          <div class="challenge-share-row">
            <button type="button" id="share-challenge-btn" class="btn btn-primary">
              ${isWarm ? 'ابعتي النتيجة على واتساب 🌷' : 'شارك النتيجة على واتساب'}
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
              placeholder="اكتب الاسم (مثلاً اسم صديق أو زميل)…"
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
                <option value="bookworm" ${mode === 'bookworm' ? 'selected' : ''}>💎 أسلوب دودة القراءة</option>
                <option value="warm" ${mode === 'warm' ? 'selected' : ''}>🌷 أسلوب القعدة الحلوة</option>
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
        focus: activeFocus,
      });
      const res = await shareOrCopy({
        title: recipientName ? `تحدّي ${recipientName} — خلاصة` : 'تحدّي الروايات — خلاصة',
        text,
        url: buildChallengeShareUrl({ to: recipientName, mode, focus: activeFocus }),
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
