import { getLocalDayKey } from './format.js';

export const STORAGE_KEY = 'khulasa_state_v1';

export function createDefaultState() {
  return {
    version: 1,
    currentBookSlug: 'the-expectation-effect',
    completedEpisodes: {},     // { [slug]: number[] }
    finishedBooks: [],         // string[]
    notes: {},                 // { [slug]: { text: string, updatedAt: string } }
    wishlist: [],              // { id: string, title: string, author: string, addedAt: string }[]
    bookwormChallenge: {},     // { [slug]: 'read' | 'new' }
    rhythm: {
      activeDays: [],          // YYYY-MM-DD[]
      totalSessions: 0,
      lastActiveDay: null,
    },
    prefs: {
      theme: 'dark',           // 'dark' (rich obsidian gold) | 'light' (royal warm ivory)
      fontSize: 'md',          // 'md' | 'lg' | 'xl'
      showEnglishTerms: true,
      speechRate: 1.0,
    },
  };
}

function mergeState(raw) {
  const base = createDefaultState();
  if (!raw || typeof raw !== 'object') return base;
  return {
    ...base,
    ...raw,
    completedEpisodes: raw.completedEpisodes && typeof raw.completedEpisodes === 'object' ? raw.completedEpisodes : {},
    finishedBooks: Array.isArray(raw.finishedBooks) ? raw.finishedBooks : [],
    notes: raw.notes && typeof raw.notes === 'object' ? raw.notes : {},
    wishlist: Array.isArray(raw.wishlist) ? raw.wishlist : [],
    bookwormChallenge: raw.bookwormChallenge && typeof raw.bookwormChallenge === 'object' ? raw.bookwormChallenge : {},
    rhythm: {
      ...base.rhythm,
      ...(raw.rhythm && typeof raw.rhythm === 'object' ? raw.rhythm : {}),
      activeDays: Array.isArray(raw.rhythm?.activeDays) ? raw.rhythm.activeDays : [],
    },
    prefs: {
      ...base.prefs,
      ...(raw.prefs && typeof raw.prefs === 'object' ? raw.prefs : {}),
    },
  };
}

class Store {
  constructor() {
    this.state = this.load();
    this.listeners = new Set();
  }

  load() {
    try {
      if (typeof localStorage === 'undefined') return createDefaultState();
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return createDefaultState();
      return mergeState(JSON.parse(raw));
    } catch {
      return createDefaultState();
    }
  }

  save() {
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(this.state));
      }
    } catch {
      // Ignore quota errors gracefully
    }
    for (const fn of this.listeners) fn(this.state);
  }

  subscribe(fn) {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  getState() {
    return this.state;
  }

  touchActivity(date = new Date()) {
    const today = getLocalDayKey(date);
    if (!this.state.rhythm.activeDays.includes(today)) {
      this.state.rhythm.activeDays.push(today);
      this.state.rhythm.activeDays.sort();
    }
    this.state.rhythm.lastActiveDay = today;
    this.state.rhythm.totalSessions = (this.state.rhythm.totalSessions || 0) + 1;
    this.save();
  }

  setCurrentBook(slug) {
    this.state.currentBookSlug = slug;
    this.save();
  }

  toggleEpisodeDone(slug, epNum) {
    const list = new Set(this.state.completedEpisodes[slug] || []);
    if (list.has(epNum)) {
      list.delete(epNum);
    } else {
      list.add(epNum);
      this.touchActivity();
    }
    this.state.completedEpisodes[slug] = [...list].sort((a, b) => a - b);
    this.state.currentBookSlug = slug;
    // Automatically mark book finished if all 5 episodes are done
    if (this.state.completedEpisodes[slug].length >= 5 && !this.state.finishedBooks.includes(slug)) {
      this.state.finishedBooks.push(slug);
    }
    this.save();
    return list.has(epNum);
  }

  toggleBookFinished(slug) {
    const idx = this.state.finishedBooks.indexOf(slug);
    let finished;
    if (idx >= 0) {
      this.state.finishedBooks.splice(idx, 1);
      finished = false;
    } else {
      this.state.finishedBooks.push(slug);
      finished = true;
      this.touchActivity();
    }
    this.save();
    return finished;
  }

  setNote(slug, text) {
    const cleaned = String(text ?? '');
    if (!cleaned.trim()) {
      delete this.state.notes[slug];
    } else {
      this.state.notes[slug] = {
        text: cleaned,
        updatedAt: new Date().toISOString(),
      };
    }
    this.save();
  }

  getNote(slug) {
    return this.state.notes[slug]?.text || '';
  }

  addWishlistItem(title, author = '') {
    const trimmed = String(title || '').trim();
    if (!trimmed) return null;
    const item = {
      id: `w_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      title: trimmed,
      author: String(author || '').trim(),
      addedAt: new Date().toISOString(),
    };
    this.state.wishlist.unshift(item);
    this.save();
    return item;
  }

  removeWishlistItem(id) {
    this.state.wishlist = this.state.wishlist.filter((item) => item.id !== id);
    this.save();
  }

  setChallengeMark(slug, mark) {
    if (!mark) {
      delete this.state.bookwormChallenge[slug];
    } else {
      this.state.bookwormChallenge[slug] = mark;
    }
    this.save();
  }

  resetChallenge() {
    this.state.bookwormChallenge = {};
    this.save();
  }

  updatePrefs(partial) {
    this.state.prefs = { ...this.state.prefs, ...partial };
    this.save();
  }

  /**
   * Gentle forgiving streak calculation:
   * Allows up to 1 missed day between active days (2-day gap) without breaking the streak,
   * and returns total active days + welcoming message even after a long break.
   */
  getGentleProgress(todayDate = new Date()) {
    const days = [...new Set(this.state.rhythm.activeDays || [])].sort();
    const totalDays = days.length;
    if (totalDays === 0) {
      return {
        streak: 0,
        forgaveMiss: false,
        totalDays: 0,
        daysSinceLast: null,
        messageAr: 'ابدأ بأول حلقة وقت ما تحب — بدون أي ضغط.',
      };
    }

    const toUtcDay = (iso) => {
      const [y, m, d] = iso.split('-').map(Number);
      return Date.UTC(y, m - 1, d) / 86400000;
    };

    const todayNum = toUtcDay(getLocalDayKey(todayDate));
    const lastNum = toUtcDay(days[days.length - 1]);
    const daysSinceLast = Math.max(0, Math.round(todayNum - lastNum));

    let streak = 0;
    let forgaveMiss = false;

    // Forgives up to 1 missed day (daysSinceLast <= 2 keeps streak alive)
    if (daysSinceLast <= 2) {
      streak = 1;
      if (daysSinceLast === 2) forgaveMiss = true;
      for (let i = days.length - 2; i >= 0; i--) {
        const diff = Math.round(toUtcDay(days[i + 1]) - toUtcDay(days[i]));
        if (diff <= 2) {
          streak += 1;
          if (diff === 2) forgaveMiss = true;
        } else {
          break;
        }
      }
    }

    let messageAr = 'إيقاعك هادي وجميل — كمّل على مزاجك.';
    if (daysSinceLast >= 3) {
      messageAr = 'وحشتنا! ولا يهمك الغياب، كمّل من مكان ما وقفت بهدوء.';
    } else if (forgaveMiss) {
      messageAr = 'فوّتّ يوم وما حصلش حاجة — سلسلتك لسه مستمرة!';
    } else if (streak >= 3) {
      messageAr = 'خطوات هادية ومستمرة — استمتع بوقتك!';
    }

    return { streak, forgaveMiss, totalDays, daysSinceLast, messageAr };
  }

  exportBackupJson() {
    return JSON.stringify(
      {
        app: 'khulasa',
        exportedAt: new Date().toISOString(),
        data: this.state,
      },
      null,
      2
    );
  }

  importBackupJson(rawText) {
    const parsed = JSON.parse(rawText);
    const payload = parsed?.app === 'khulasa' && parsed?.data ? parsed.data : parsed;
    if (!payload || typeof payload !== 'object' || !('prefs' in payload || 'notes' in payload || 'wishlist' in payload)) {
      throw new Error('ملف النسخة الاحتياطية غير صالح.');
    }
    this.state = mergeState(payload);
    this.save();
    return this.state;
  }
}

export const store = new Store();
