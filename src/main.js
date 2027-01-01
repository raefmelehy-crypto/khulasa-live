import { parseRoute } from './router.js';
import { store } from './store.js';
import { audio } from './audio.js';
import { formatSpeed } from './format.js';
import { renderIllustration } from './illustrations.js';
import { renderTodayView } from './views/todayView.js';
import { renderLibraryView } from './views/libraryView.js';
import { renderBookView } from './views/bookView.js';
import { renderChallengeView } from './views/challengeView.js';
import { renderSpaceView } from './views/spaceView.js';

const mainView = document.getElementById('main-view');
const toastEl = document.getElementById('toast');
const offlineBanner = document.getElementById('offline-banner');
const themeToggleBtn = document.getElementById('theme-toggle-btn');
const themeIcon = document.getElementById('theme-icon');
const fontCycleBtn = document.getElementById('font-cycle-btn');
const brandMarkSlot = document.getElementById('brand-mark-slot');

const miniPlayer = document.getElementById('mini-player');
const miniPlayBtn = document.getElementById('mini-play-btn');
const miniTitle = document.getElementById('mini-title');
const miniSubtitle = document.getElementById('mini-subtitle');
const miniSpeedBtn = document.getElementById('mini-speed-btn');
const miniStopBtn = document.getElementById('mini-stop-btn');

let catalogIndex = [];
const bookCache = new Map();
let toastTimer = null;
let deferredInstallPrompt = null;

function showToast(msg) {
  if (!toastEl) return;
  toastEl.textContent = msg;
  toastEl.hidden = false;
  toastEl.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    toastEl.classList.remove('show');
    setTimeout(() => {
      toastEl.hidden = true;
    }, 220);
  }, 2800);
}

function applyPrefs() {
  const { theme, fontSize } = store.getState().prefs;
  document.documentElement.dataset.theme = theme || 'light';
  document.documentElement.dataset.font = fontSize || 'md';
  if (themeIcon) {
    themeIcon.textContent = theme === 'dark' ? '☀' : '☾';
  }
  const metaTheme = document.querySelector('meta[name="theme-color"]');
  if (metaTheme) {
    metaTheme.setAttribute('content', theme === 'dark' ? '#141311' : '#F6F2EA');
  }
}

async function loadIndex() {
  if (!catalogIndex.length) {
    const res = await fetch('./data/books/index.json');
    if (!res.ok) throw new Error('تعذّر تحميل فهرس الكتب');
    catalogIndex = await res.json();
  }
  const customMetas = (store.getState().customBooks || []).map((b) => ({
    slug: b.slug,
    titleEn: b.titleEn,
    titleAr: b.titleAr,
    author: b.author,
    year: b.year,
    category: b.category,
    categoryLabelAr: b.categoryLabelAr,
    readingMinutes: b.readingMinutes,
    rarity: b.rarity || 'custom_ai',
    rarityLabelAr: b.rarityLabelAr || 'مُضاف فورياً ✨',
    spoilerFree: Boolean(b.spoilerFree),
    coverKey: b.coverKey,
    accentColor: b.accentColor,
    hookAr: b.hookAr,
    worthFullStorytel: Boolean(b.storytelVerdict?.worthFull),
    isCustom: true,
  }));
  return [...customMetas, ...catalogIndex];
}

async function loadBook(slug) {
  const custom = store.getCustomBook(slug);
  if (custom) return custom;
  if (bookCache.has(slug)) return bookCache.get(slug);
  const res = await fetch(`./data/books/${encodeURIComponent(slug)}.json`);
  if (!res.ok) return null;
  const data = await res.json();
  bookCache.set(slug, data);
  return data;
}

function updateActiveNav(routeName) {
  const activeTab = routeName === 'book' ? 'library' : routeName;
  document.querySelectorAll('.bottom-nav .nav-item').forEach((el) => {
    const isActive = el.dataset.tab === activeTab;
    el.classList.toggle('active', isActive);
    if (isActive) el.setAttribute('aria-current', 'page');
    else el.removeAttribute('aria-current');
  });
}

const readProgressTrack = document.getElementById('read-progress-track');
const readProgressFill = document.getElementById('read-progress-fill');

function updateReadProgress() {
  if (!readProgressTrack || readProgressTrack.hidden || !readProgressFill) return;
  const scrollTop = window.scrollY || document.documentElement.scrollTop;
  const docHeight = document.documentElement.scrollHeight - window.innerHeight;
  const pct = docHeight > 0 ? Math.min(100, Math.max(0, (scrollTop / docHeight) * 100)) : 0;
  readProgressFill.style.width = `${pct}%`;
}
window.addEventListener('scroll', updateReadProgress, { passive: true });

async function renderCurrentRoute() {
  try {
    const index = await loadIndex();
    const route = parseRoute(window.location.hash);
    updateActiveNav(route.name);
    if (readProgressTrack) {
      readProgressTrack.hidden = route.name !== 'book';
      if (readProgressFill) readProgressFill.style.width = '0%';
    }

    const ctx = {
      index,
      loadBook,
      showToast,
      applyPrefs,
      getDeferredInstall: () => deferredInstallPrompt,
    };

    if (route.name === 'today') {
      await renderTodayView(mainView, ctx);
    } else if (route.name === 'library') {
      renderLibraryView(mainView, ctx);
    } else if (route.name === 'book') {
      await renderBookView(mainView, { ...ctx, slug: route.slug, params: route.params });
    } else if (route.name === 'challenge') {
      renderChallengeView(mainView, { ...ctx, params: route.params });
    } else if (route.name === 'space') {
      renderSpaceView(mainView, ctx);
    }

    window.scrollTo({ top: 0, behavior: 'instant' });
    updateReadProgress();
  } catch (err) {
    mainView.innerHTML = `
      <div class="empty-card">
        <h3>حدث خطأ بسيط</h3>
        <p>${err?.message || 'حاول إعادة تحميل الصفحة.'}</p>
        <button type="button" class="btn btn-primary" onclick="location.reload()">إعادة التحميل</button>
      </div>
    `;
  }
}

// Mini Audio Player sync
let lastShownAudioError = '';
function syncMiniPlayer(status) {
  if (status.lastError && status.lastError !== lastShownAudioError) {
    lastShownAudioError = status.lastError;
    showToast(status.lastError);
  } else if (!status.lastError) {
    lastShownAudioError = '';
  }

  if (!miniPlayer) return;
  miniPlayer.hidden = !status.active;
  document.body.classList.toggle('has-mini-player', status.active);
  if (!status.active) return;

  miniTitle.textContent = status.title;
  if (status.loading) {
    miniSubtitle.textContent = `⏳ جاري تجهيز الصوت الحي… ${status.subtitle || ''}`.trim();
    miniPlayBtn.textContent = '…';
  } else {
    const speakerTag =
      status.engine === 'elevenlabs' && status.activeVoiceName
        ? `🎙️ ${status.activeVoiceName}${status.fromCache ? ' ⚡' : ''} · `
        : '';
    miniSubtitle.textContent = `${speakerTag}${status.subtitle || 'استماع'}`;
    miniPlayBtn.textContent = status.playing ? '❚❚' : '▶';
  }
  miniSpeedBtn.textContent = formatSpeed(status.rate);
}

miniPlayBtn?.addEventListener('click', () => audio.togglePause());
miniSpeedBtn?.addEventListener('click', () => {
  const next = audio.cycleSpeed();
  showToast(`سرعة الصوت: ${formatSpeed(next)}`);
});
miniStopBtn?.addEventListener('click', () => audio.stop());
audio.subscribe(syncMiniPlayer);

// Top bar actions
themeToggleBtn?.addEventListener('click', () => {
  const current = store.getState().prefs.theme;
  const next = current === 'dark' ? 'light' : 'dark';
  store.updatePrefs({ theme: next });
  applyPrefs();
  showToast(next === 'dark' ? 'الوضع الليلي المريح ☾' : 'الوضع النهاري الدافئ ☀');
});

fontCycleBtn?.addEventListener('click', () => {
  const sizes = ['md', 'lg', 'xl'];
  const labels = { md: 'خط مريح', lg: 'خط كبير', xl: 'خط كبير جداً' };
  const cur = store.getState().prefs.fontSize || 'md';
  const next = sizes[(sizes.indexOf(cur) + 1) % sizes.length];
  store.updatePrefs({ fontSize: next });
  applyPrefs();
  showToast(labels[next]);
});

// Offline status detection
function updateOnlineStatus() {
  if (!offlineBanner) return;
  offlineBanner.hidden = navigator.onLine;
}
window.addEventListener('online', updateOnlineStatus);
window.addEventListener('offline', updateOnlineStatus);

// Capture PWA install prompt
window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  deferredInstallPrompt = e;
});

// Register Service Worker
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(() => {
      // Silently ignore if blocked in non-HTTPS test context
    });
  });
}

// Init
if (brandMarkSlot) {
  brandMarkSlot.innerHTML = renderIllustration('logo-3d', 'شعار خلاصة', 'brand-logo-illus');
}
applyPrefs();
updateOnlineStatus();
window.addEventListener('hashchange', renderCurrentRoute);
renderCurrentRoute();
