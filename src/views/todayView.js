import { toArabicDigits, ltr, escapeHtml, formatMinutes, getTimeGreeting } from '../format.js';
import { store } from '../store.js';
import { renderIllustration } from '../illustrations.js';
import { navigateTo } from '../router.js';
import { audio } from '../audio.js';

export async function renderTodayView(container, { index, loadBook, showToast }) {
  const state = store.getState();
  const currentMeta = index.find((b) => b.slug === state.currentBookSlug) || index[0];
  const book = await loadBook(currentMeta.slug);

  const doneEps = state.completedEpisodes[book.slug] || [];
  const nextEp = book.episodes.find((e) => !doneEps.includes(e.number)) || book.episodes[0];
  const progress = store.getGentleProgress();
  const finishedCount = state.finishedBooks.length;

  // Suggest 2 other books to explore
  const otherBooks = index.filter((b) => b.slug !== book.slug).slice(0, 3);
  const challengeAnswered = Object.keys(state.bookwormChallenge || {}).length;

  container.innerHTML = `
    <section class="page-stack">
      <div class="greeting-header">
        <p class="eyebrow">${getTimeGreeting()}</p>
        <h1 class="page-title">حلقتك النهاردة جاهزة</h1>
      </div>

      <!-- Today's Daily Episode Hero Card (1-tap open or play) -->
      <article class="hero-card" style="--book-accent: ${escapeHtml(book.accentColor)}">
        <div class="hero-visual">
          ${renderIllustration(book.coverKey, book.titleAr, 'hero-illus')}
          <span class="rarity-pill">💎 ${escapeHtml(book.rarityLabelAr)}</span>
        </div>

        <div class="hero-body">
          <div class="hero-meta-row">
            <span class="cat-tag">${escapeHtml(book.categoryLabelAr)}</span>
            <span class="ep-counter">الحلقة ${toArabicDigits(nextEp.number)} من ${toArabicDigits(book.episodes.length)} · ${formatMinutes(nextEp.minutes)}</span>
          </div>

          <h2 class="hero-book-title">${escapeHtml(book.titleAr)}</h2>
          <p class="hero-book-en">${ltr(`${book.titleEn} — ${book.author}`)}</p>

          <div class="episode-preview">
            <p class="ep-preview-label">حلقة اليوم:</p>
            <h3 class="ep-preview-title">${escapeHtml(nextEp.title)}</h3>
            <p class="ep-preview-text">${escapeHtml(nextEp.body.slice(0, 130))}…</p>
          </div>

          <div class="hero-actions">
            <button type="button" id="today-open-ep" class="btn btn-primary btn-lg">
              اقرأ الحلقة الآن
            </button>
            <button type="button" id="today-listen-binge" class="btn btn-soft btn-lg">
              🎧 اسمع الكتاب كله
            </button>
          </div>
        </div>
      </article>

      <!-- Bookworm Colleague Challenge Banner -->
      <article class="challenge-banner" id="today-challenge-card" role="button" tabindex="0">
        <div class="challenge-banner-content">
          <span class="banner-kicker">💎 شاركها مع زميلتك دودة القراءة</span>
          <h3>تحدّي «هل قرأتِ ده؟»</h3>
          <p>
            ${challengeAnswered > 0
              ? `علّمت ${toArabicDigits(challengeAnswered)} من ${toArabicDigits(index.length)} كتب — كمّل التحدّي وشارك النتيجة على واتساب.`
              : `١٠ جواهر نادرة مش من الكتب المتكررة. اختبروا بعض وشوفوا كام كتاب جديد عليكم!`}
          </p>
        </div>
        <span class="banner-arrow" aria-hidden="true">←</span>
      </article>

      <!-- Gentle Forgiving Progress Card -->
      <article class="card progress-card">
        <div class="card-head">
          <h3>إيقاعك الهادئ</h3>
          <span class="soft-badge">بلا ضغط</span>
        </div>
        <p class="muted-note">${escapeHtml(progress.messageAr)}</p>
        <div class="stats-grid">
          <div class="stat-box">
            <span class="stat-val">${toArabicDigits(progress.streak)}</span>
            <span class="stat-lbl">سلسلة مرنة</span>
          </div>
          <div class="stat-box">
            <span class="stat-val">${toArabicDigits(finishedCount)} / ${toArabicDigits(index.length)}</span>
            <span class="stat-lbl">كتب منجزة</span>
          </div>
          <div class="stat-box">
            <span class="stat-val">${toArabicDigits(progress.totalDays)}</span>
            <span class="stat-lbl">أيام قراءة</span>
          </div>
        </div>
      </article>

      <!-- Curated Picks -->
      <section class="section-block">
        <div class="section-head">
          <h3>جواهر أخرى في المكتبة</h3>
          <a href="#/library" class="text-link">كل الكتب (${toArabicDigits(index.length)})</a>
        </div>
        <div class="mini-book-list">
          ${otherBooks
            .map(
              (b) => `
            <a href="#/book/${encodeURIComponent(b.slug)}" class="mini-book-card">
              <div class="mini-book-accent" style="background: ${escapeHtml(b.accentColor)}"></div>
              <div class="mini-book-info">
                <div class="mini-book-top">
                  <span class="mini-book-cat">${escapeHtml(b.categoryLabelAr)}</span>
                  <span class="mini-book-time">${formatMinutes(b.readingMinutes)}</span>
                </div>
                <h4>${escapeHtml(b.titleAr)}</h4>
                <p class="en-sub">${ltr(b.titleEn)}</p>
              </div>
            </a>
          `
            )
            .join('')}
        </div>
      </section>
    </section>
  `;

  container.querySelector('#today-open-ep')?.addEventListener('click', () => {
    navigateTo(`#/book/${encodeURIComponent(book.slug)}?tab=episodes&ep=${nextEp.number}`);
  });

  container.querySelector('#today-listen-binge')?.addEventListener('click', () => {
    const items = [
      { label: 'قعدة قهوة — بالمصري', text: book.egyptianCoffee.join('\n') },
      ...book.episodes.map((e) => ({
        label: `الحلقة ${toArabicDigits(e.number)}: ${e.title}`,
        text: `${e.title}. ${e.body}`,
      })),
    ];
    const ok = audio.playQueue({ bookSlug: book.slug, title: book.titleAr, items });
    if (!ok) {
      showToast('المتصفح لا يدعم القراءة الصوتية التلقائية حالياً.');
    } else {
      showToast('بدأ التشغيل المتواصل للكتاب — استمتع بالسماعات 🎧');
    }
  });

  const challengeCard = container.querySelector('#today-challenge-card');
  const openChallenge = () => navigateTo('#/challenge');
  challengeCard?.addEventListener('click', openChallenge);
  challengeCard?.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      openChallenge();
    }
  });
}
