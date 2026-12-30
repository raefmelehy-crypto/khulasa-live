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

  const galleryBooks = index.filter((b) => b.slug !== book.slug);
  const challengeAnswered = Object.keys(state.bookwormChallenge || {}).length;

  container.innerHTML = `
    <section class="page-stack">
      <div class="greeting-header">
        <p class="eyebrow">✦ ${getTimeGreeting()}</p>
        <h1 class="page-title">رحلتك العميقة النهاردة</h1>
      </div>

      <!-- Full-bleed Luxury 3D Hero Card -->
      <article class="hero-card" style="--book-accent: ${escapeHtml(book.accentColor)}">
        <div class="hero-visual-bleed">
          ${renderIllustration(book.coverKey, book.titleAr, 'hero-illus-bleed')}
          <div class="hero-scrim"></div>
          <span class="rarity-pill">💎 ${escapeHtml(book.rarityLabelAr)}</span>
          <span class="duration-pill">⏱ ${formatMinutes(book.readingMinutes)} عميقة</span>
        </div>

        <div class="hero-body">
          <div class="hero-meta-row">
            <span class="cat-tag">${escapeHtml(book.categoryLabelAr)}</span>
            <span class="ep-counter">الفصل ${toArabicDigits(nextEp.number)} من ${toArabicDigits(book.episodes.length)} · ${formatMinutes(nextEp.minutes)}</span>
          </div>

          <h2 class="hero-book-title">${escapeHtml(book.titleAr)}</h2>
          <p class="hero-book-en">${ltr(`${book.titleEn} — ${book.author}`)}</p>

          <div class="episode-preview">
            <p class="ep-preview-label">✦ من الفصل ${toArabicDigits(nextEp.number)}</p>
            <h3 class="ep-preview-title">${escapeHtml(nextEp.title)}</h3>
            <p class="ep-preview-text">${escapeHtml(nextEp.body.replace(/\n+/g, ' ').slice(0, 155))}…</p>
          </div>

          <div class="hero-actions">
            <button type="button" id="today-open-ep" class="btn btn-primary btn-lg">
              ابدأ القراءة العميقة
            </button>
            <button type="button" id="today-listen-binge" class="btn btn-soft btn-lg">
              🎧 اسمع الكتاب كله
            </button>
          </div>
        </div>
      </article>

      <!-- Horizontal 3D Visual Gallery Shelf -->
      <section class="section-block">
        <div class="section-head">
          <h3>✦ معرض الجواهر</h3>
          <a href="#/library" class="text-link">كل المكتبة (${toArabicDigits(index.length)})</a>
        </div>
        <div class="gallery-shelf" aria-label="معرض أغلفة الكتب ثلاثية الأبعاد">
          ${galleryBooks
            .map(
              (b) => `
            <a href="#/book/${encodeURIComponent(b.slug)}" class="shelf-card" style="--book-accent: ${escapeHtml(b.accentColor)}">
              <div class="shelf-art">
                ${renderIllustration(b.coverKey, b.titleAr, 'shelf-illus')}
                <div class="shelf-scrim"></div>
                <span class="shelf-time">${formatMinutes(b.readingMinutes)}</span>
              </div>
              <div class="shelf-meta">
                <h4>${escapeHtml(b.titleAr)}</h4>
                <p class="en-sub">${ltr(b.titleEn)}</p>
              </div>
            </a>
          `
            )
            .join('')}
        </div>
      </section>

      <!-- Bookworm Colleague Challenge Banner -->
      <article class="challenge-banner" id="today-challenge-card" role="button" tabindex="0">
        <div class="challenge-banner-content">
          <span class="banner-kicker">💎 شاركها مع زميلتك دودة القراءة</span>
          <h3>تحدّي «هل قرأتِ ده؟»</h3>
          <p>
            ${challengeAnswered > 0
              ? `علّمت ${toArabicDigits(challengeAnswered)} من ${toArabicDigits(index.length)} كتاب — كمّل التحدّي وشارك النتيجة على واتساب.`
              : `${toArabicDigits(index.length)} جوهرة نادرة مش من الكتب المتكررة. اختبروا بعض وشوفوا كام كتاب جديد عليكم!`}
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
    </section>
  `;

  container.querySelector('#today-open-ep')?.addEventListener('click', () => {
    navigateTo(`#/book/${encodeURIComponent(book.slug)}?tab=deep`);
  });

  container.querySelector('#today-listen-binge')?.addEventListener('click', () => {
    const items = [
      { label: 'قعدة قهوة — بالمصري', text: book.egyptianCoffee.join('\n') },
      ...book.episodes.map((e) => ({
        label: `الفصل ${toArabicDigits(e.number)}: ${e.title}`,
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
