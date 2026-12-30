import { toArabicDigits, ltr, escapeHtml, formatMinutes } from '../format.js';
import { store } from '../store.js';
import { renderIllustration } from '../illustrations.js';

const CATEGORIES = [
  { id: 'all', label: 'الكل', coverKey: null },
  { id: 'arabic_fiction', label: 'روايات عربية 🌙', coverKey: 'cat-arabic-fiction' },
  { id: 'fiction', label: 'روايات عالمية ✨', coverKey: 'cat-fiction' },
  { id: 'espionage', label: 'مخابرات حقيقية 🕵️', coverKey: 'cat-espionage' },
  { id: 'stories', label: 'طرائف وواقع 😄', coverKey: 'cat-stories' },
  { id: 'psychology', label: 'علم نفس وتفاوض', coverKey: 'cat-psychology' },
  { id: 'life', label: 'تطوير ذات وحياة', coverKey: 'cat-life' },
];

const FILTERS = [
  { id: 'all', label: 'الكل' },
  { id: 'spoiler_free', label: '🛡️ بدون حرق' },
  { id: 'storytel', label: '🎧 يستاهل Storytel' },
  { id: 'short', label: 'حتى ٢٠ د' },
  { id: 'long', label: 'مطوّل (أكثر من ٢٠ د)' },
  { id: 'unread', label: 'لم أُنهِه' },
  { id: 'finished', label: 'مكتمل ✓' },
];

export function renderLibraryView(container, { index }) {
  let activeCategory = 'all';
  let activeFilter = 'all';
  let query = '';

  container.innerHTML = `
    <section class="page-stack">
      <div class="library-header-row">
        <div class="greeting-header">
          <p class="eyebrow">✦ مكتبة روايات وكتب عميقة في ٦ مجالات</p>
          <h1 class="page-title">المكتبة (${toArabicDigits(index.length)})</h1>
        </div>
        <a href="#/space" class="btn btn-soft btn-sm">✨ اطلب كتاب</a>
      </div>

      <!-- Search input -->
      <div class="search-wrap">
        <label for="library-search" class="sr-only">ابحث في الكتب</label>
        <input
          type="search"
          id="library-search"
          class="search-input"
          placeholder="ابحث بالعربي أو بالإنجليزي (اسم الكتاب أو المؤلف)…"
          autocomplete="off"
        />
      </div>

      <!-- Category pills -->
      <div class="chips-row" id="cat-pills" role="tablist" aria-label="التصنيفات">
        ${CATEGORIES.map(
          (c) => `
          <button type="button" class="chip ${c.id === 'all' ? 'active' : ''}" data-cat="${c.id}" role="tab" aria-selected="${c.id === 'all'}">
            ${escapeHtml(c.label)}
          </button>
        `
        ).join('')}
      </div>

      <!-- Filter chips -->
      <div class="chips-row subtle" id="filter-pills" aria-label="تصفية الكتب">
        ${FILTERS.map(
          (f) => `
          <button type="button" class="chip-sm ${f.id === 'all' ? 'active' : ''}" data-filter="${f.id}">
            ${escapeHtml(f.label)}
          </button>
        `
        ).join('')}
      </div>

      <!-- Optional category hero banner -->
      <div id="cat-banner"></div>

      <!-- Book grid -->
      <div id="library-grid" class="book-grid"></div>
    </section>
  `;

  const gridEl = container.querySelector('#library-grid');
  const bannerEl = container.querySelector('#cat-banner');
  const searchInput = container.querySelector('#library-search');

  function updateGrid() {
    const state = store.getState();
    const q = query.trim().toLowerCase();

    const activeCatObj = CATEGORIES.find((c) => c.id === activeCategory);
    if (activeCatObj && activeCatObj.coverKey) {
      bannerEl.innerHTML = `
        <div class="cat-feature-banner">
          ${renderIllustration(activeCatObj.coverKey, activeCatObj.label, 'cat-feature-illus')}
          <div class="cat-feature-copy">
            <strong>${escapeHtml(activeCatObj.label)}</strong>
            <span>قراءات عميقة وجواهر نادرة بعيدة عن التكرار</span>
          </div>
        </div>
      `;
    } else {
      bannerEl.innerHTML = '';
    }

    const filtered = index.filter((b) => {
      if (activeCategory !== 'all' && b.category !== activeCategory) return false;
      const isFinished = state.finishedBooks.includes(b.slug);
      if (activeFilter === 'short' && b.readingMinutes > 20) return false;
      if (activeFilter === 'long' && b.readingMinutes <= 20) return false;
      if (activeFilter === 'finished' && !isFinished) return false;
      if (activeFilter === 'unread' && isFinished) return false;
      if (activeFilter === 'storytel' && !b.worthFullStorytel) return false;
      if (activeFilter === 'spoiler_free' && !b.spoilerFree) return false;

      if (q) {
        const hay = `${b.titleAr} ${b.titleEn} ${b.author} ${b.categoryLabelAr} ${b.hookAr}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    if (!filtered.length) {
      gridEl.innerHTML = `
        <div class="empty-card">
          ${renderIllustration('empty-shelf', 'لا توجد نتائج', 'empty-illus')}
          <h3>مفيش كتاب مطابق للبحث ده</h3>
          <p>يمكنك توليد هذا الكتاب فوراً بالذكاء الاصطناعي أو إضافته لقائمة «كتب نفسي فيها» في مساحتي!</p>
          <a href="#/space" class="btn btn-primary">✨ اطلب الكتاب الآن</a>
        </div>
      `;
      return;
    }

    gridEl.innerHTML = filtered
      .map((b) => {
        const doneEps = (state.completedEpisodes[b.slug] || []).length;
        const isFinished = state.finishedBooks.includes(b.slug);
        return `
        <a href="#/book/${encodeURIComponent(b.slug)}" class="book-card" style="--book-accent: ${escapeHtml(b.accentColor)}">
          <div class="book-card-cover-bleed">
            ${renderIllustration(b.coverKey, b.titleAr, 'card-illus-bleed')}
            <div class="card-scrim"></div>
            <span class="card-rarity">💎 ${escapeHtml(b.rarityLabelAr)}</span>
            ${isFinished ? '<span class="card-done-badge">✓ مكتمل</span>' : (b.spoilerFree ? '<span class="card-spoiler-badge">🛡️ بدون حرق</span>' : '')}
            <span class="card-time-pill">⏱ ${formatMinutes(b.readingMinutes)}</span>
          </div>
          <div class="book-card-body">
            <div class="card-meta">
              <span>${escapeHtml(b.categoryLabelAr)}</span>
              <span>${toArabicDigits(b.year)}</span>
            </div>
            <h2 class="book-card-title">${escapeHtml(b.titleAr)}</h2>
            <p class="book-card-en">${ltr(b.titleEn)}</p>
            <p class="book-card-author">${ltr(b.author)}</p>
            <p class="book-card-hook">${escapeHtml(b.hookAr)}</p>
            <div class="card-footer">
              <span class="storytel-chip ${b.worthFullStorytel ? 'yes' : 'no'}">
                ${b.worthFullStorytel ? '🎧 يستاهل Storytel' : '✦ القراءة هنا كافية'}
              </span>
              ${doneEps > 0 ? `<span class="ep-prog">${toArabicDigits(doneEps)}/٥ فصول</span>` : ''}
            </div>
          </div>
        </a>
      `;
      })
      .join('');
  }

  searchInput.addEventListener('input', (e) => {
    query = e.target.value;
    updateGrid();
  });

  container.querySelector('#cat-pills').addEventListener('click', (e) => {
    const btn = e.target.closest('[data-cat]');
    if (!btn) return;
    activeCategory = btn.dataset.cat;
    container.querySelectorAll('#cat-pills .chip').forEach((el) => {
      const sel = el.dataset.cat === activeCategory;
      el.classList.toggle('active', sel);
      el.setAttribute('aria-selected', String(sel));
    });
    updateGrid();
  });

  container.querySelector('#filter-pills').addEventListener('click', (e) => {
    const btn = e.target.closest('[data-filter]');
    if (!btn) return;
    activeFilter = btn.dataset.filter;
    container.querySelectorAll('#filter-pills .chip-sm').forEach((el) => {
      el.classList.toggle('active', el.dataset.filter === activeFilter);
    });
    updateGrid();
  });

  updateGrid();
}
