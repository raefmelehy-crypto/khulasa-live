import { store } from './store.js';
import {
  isElevenLabsReady,
  getElevenLabsConfig,
  chunkForElevenLabs,
  synthesizeElevenLabsClip,
} from './elevenlabs.js';

const SPEEDS = [0.85, 1.0, 1.15, 1.25, 1.5];

// Tiny valid 1-sample silent WAV data URI to unlock HTMLAudioElement synchronously on iOS Safari tap
const SILENT_WAV_DATA_URI =
  'data:audio/wav;base64,UklGRigAAABXQVZFZm10IBIAAAABAAEARKwAAIhYAQACABAAAABkYXRhAgAAAAEA';

/**
 * Split long Arabic text into natural sentence chunks (~180 chars) so mobile
 * Safari/Chrome Web Speech API never cuts off mid-paragraph.
 */
export function chunkArabicText(text) {
  const cleaned = String(text || '').replace(/\s+/g, ' ').trim();
  if (!cleaned) return [];
  const rawParts = cleaned.split(/(?<=[.،؛؟!\n])\s+/);
  const chunks = [];
  let buf = '';

  for (const part of rawParts) {
    if ((buf + ' ' + part).trim().length > 190 && buf) {
      chunks.push(buf.trim());
      buf = part;
    } else {
      buf = buf ? `${buf} ${part}` : part;
    }
  }
  if (buf.trim()) chunks.push(buf.trim());
  return chunks;
}

class AudioController {
  constructor() {
    this.speechSupported = typeof window !== 'undefined' && 'speechSynthesis' in window;
    this.audioSupported = typeof window !== 'undefined' && typeof Audio !== 'undefined';
    this.isSupported = this.speechSupported || this.audioSupported;

    this.engine = 'device'; // 'elevenlabs' | 'device'
    this.playing = false;
    this.paused = false;
    this.loading = false;
    this.title = '';
    this.subtitle = '';
    this.activeVoiceName = '';
    this.fromCache = false;
    this.lastError = '';
    this.bookSlug = null;

    // Web Speech queue state
    this.queue = [];
    this.itemIndex = 0;
    this.chunks = [];
    this.chunkIndex = 0;

    // ElevenLabs studio clip queue state
    this.elClips = []; // Array<{ label, text, voiceSlot, role, book }>
    this.elIndex = 0;
    this.playSessionId = 0;
    this.prefetchMap = new Map(); // index -> Promise<{ blob, fromCache, voiceName }>
    this.currentObjectUrl = null;
    this.htmlAudio = null;

    this.rate = store.getState().prefs.speechRate || 1.0;
    this.sleepTimerId = null;
    this.sleepMinutes = 0;
    this.listeners = new Set();
    this.voices = [];
    this.selectedVoiceUri = null;

    if (this.speechSupported) {
      const loadVoices = () => {
        this.voices = window.speechSynthesis.getVoices() || [];
        this.emit();
      };
      loadVoices();
      if ('onvoiceschanged' in window.speechSynthesis) {
        window.speechSynthesis.onvoiceschanged = loadVoices;
      }
    }
  }

  subscribe(fn) {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  emit() {
    const snapshot = this.getStatus();
    for (const fn of this.listeners) fn(snapshot);
  }

  getArabicVoices() {
    return this.voices.filter((v) => /^ar\b/i.test(v.lang));
  }

  /**
   * For device fallback (when ElevenLabs key is not set), prefer Enhanced/Premium Female Arabic voices
   * like iOS Laila/Mariam or Chrome/Edge Salma (Egypt) instead of flat robotic voices.
   */
  pickBestArabicVoice() {
    const ar = this.getArabicVoices();
    if (!ar.length) return null;
    if (this.selectedVoiceUri) {
      const found = ar.find((v) => v.voiceURI === this.selectedVoiceUri);
      if (found) return found;
    }
    const score = (v) => {
      const n = `${v.name} ${v.voiceURI}`.toLowerCase();
      let s = 0;
      if (/salma|laila|mariam|hoda|rana|amira|zariyah|fatima|female|سلمى|ليلى|مريم|هدى/.test(n)) s += 100;
      if (/enhanced|premium|natural|neural|siri|google/.test(n)) s += 50;
      if (/ar[-_]eg/i.test(v.lang)) s += 40;
      if (/ar[-_]sa/i.test(v.lang)) s += 20;
      return s;
    };
    return [...ar].sort((a, b) => score(b) - score(a))[0];
  }

  getStatus() {
    const elReady = isElevenLabsReady();
    const elCfg = getElevenLabsConfig();
    return {
      supported: this.isSupported,
      elevenLabsReady: elReady,
      elevenLabsMultiVoice: Boolean(elReady && elCfg.multiVoice && elCfg.voice2Id),
      engine: this.engine,
      active: this.playing || this.paused || this.loading,
      playing: this.playing,
      paused: this.paused,
      loading: this.loading,
      title: this.title,
      subtitle: this.subtitle,
      activeVoiceName: this.activeVoiceName,
      fromCache: this.fromCache,
      lastError: this.lastError,
      bookSlug: this.bookSlug,
      rate: this.rate,
      sleepMinutes: this.sleepMinutes,
      itemIndex: this.engine === 'elevenlabs' ? this.elIndex : this.itemIndex,
      itemTotal: this.engine === 'elevenlabs' ? this.elClips.length : this.queue.length,
      hasArabicVoice: elReady || this.getArabicVoices().length > 0,
      arabicVoices: this.getArabicVoices(),
      selectedVoiceUri: this.pickBestArabicVoice()?.voiceURI || null,
    };
  }

  setVoice(voiceURI) {
    this.selectedVoiceUri = voiceURI;
    this.emit();
  }

  setRate(rate) {
    this.rate = rate;
    store.updatePrefs({ speechRate: rate });
    if (this.engine === 'elevenlabs' && this.htmlAudio) {
      this.htmlAudio.playbackRate = rate;
    } else if (this.engine === 'device' && this.playing) {
      this.speakCurrentChunk();
    }
    this.emit();
  }

  cycleSpeed() {
    const idx = SPEEDS.findIndex((s) => Math.abs(s - this.rate) < 0.05);
    const next = SPEEDS[(idx + 1) % SPEEDS.length];
    this.setRate(next);
    return next;
  }

  setSleepTimer(minutes) {
    if (this.sleepTimerId) {
      clearTimeout(this.sleepTimerId);
      this.sleepTimerId = null;
    }
    this.sleepMinutes = Number(minutes) || 0;
    if (this.sleepMinutes > 0) {
      this.sleepTimerId = setTimeout(() => {
        this.stop();
      }, this.sleepMinutes * 60 * 1000);
    }
    this.emit();
  }

  /**
   * Synchronously unlock reusable HTMLAudioElement inside user tap gesture (required for iPhone Safari).
   */
  unlockHtmlAudio() {
    if (!this.audioSupported) return null;
    if (!this.htmlAudio) {
      this.htmlAudio = new Audio();
      this.htmlAudio.playsInline = true;
      this.htmlAudio.preload = 'auto';
    }
    try {
      this.htmlAudio.pause();
      this.htmlAudio.src = SILENT_WAV_DATA_URI;
      this.htmlAudio.muted = true;
      const p = this.htmlAudio.play();
      if (p && typeof p.then === 'function') {
        p.then(() => {
          if (this.htmlAudio) {
            this.htmlAudio.pause();
            this.htmlAudio.muted = false;
          }
        }).catch(() => {
          if (this.htmlAudio) this.htmlAudio.muted = false;
        });
      } else {
        this.htmlAudio.muted = false;
      }
    } catch {
      if (this.htmlAudio) this.htmlAudio.muted = false;
    }
    return this.htmlAudio;
  }

  updateMediaSession() {
    if (typeof navigator === 'undefined' || !('mediaSession' in navigator)) return;
    try {
      if (typeof MediaMetadata !== 'undefined') {
        navigator.mediaSession.metadata = new MediaMetadata({
          title: this.title || 'خلاصة',
          artist: this.activeVoiceName ? `${this.activeVoiceName} · خلاصة` : 'خلاصة',
          album: this.subtitle || 'استماع كتاب',
        });
      }
      navigator.mediaSession.playbackState = this.playing ? 'playing' : this.paused ? 'paused' : 'none';
      navigator.mediaSession.setActionHandler('play', () => {
        if (this.paused) this.togglePause();
      });
      navigator.mediaSession.setActionHandler('pause', () => {
        if (this.playing) this.togglePause();
      });
      navigator.mediaSession.setActionHandler('stop', () => this.stop());
      navigator.mediaSession.setActionHandler('nexttrack', () => this.skipNext());
      navigator.mediaSession.setActionHandler('previoustrack', () => this.skipPrev());
    } catch {
      // Ignore unsupported mediaSession actions
    }
  }

  playQueue({ bookSlug, title, items }) {
    const validItems = (items || []).filter((i) => i && i.text && i.text.trim());
    if (!validItems.length) return false;

    const useElevenLabs = isElevenLabsReady() && this.audioSupported;
    if (!useElevenLabs && !this.speechSupported) {
      this.emit();
      return false;
    }

    this.stop(false);
    this.playSessionId += 1;
    const sessionId = this.playSessionId;
    this.bookSlug = bookSlug;
    this.title = title;
    this.lastError = '';
    store.touchActivity();

    if (useElevenLabs) {
      this.engine = 'elevenlabs';
      this.unlockHtmlAudio(); // MUST happen synchronously inside tap event for iOS Safari!
      this.elClips = [];
      for (const item of validItems) {
        const segs = chunkForElevenLabs(item.text, 1100);
        segs.forEach((segText, idx) => {
          this.elClips.push({
            label: segs.length > 1 ? `${item.label || ''} (${idx + 1}/${segs.length})` : item.label || '',
            text: segText,
            voiceSlot: item.voiceSlot || 1,
            role: item.role || 'narrator',
            book: item.book || null,
          });
        });
      }
      if (!this.elClips.length) return false;
      this.elIndex = 0;
      this.playing = false;
      this.paused = false;
      this.loading = true;
      this.emit();
      this.playElevenLabsClipAt(0, sessionId);
      return true;
    }

    // Fallback: Device Web Speech API
    this.engine = 'device';
    this.queue = validItems;
    this.itemIndex = 0;
    this.playing = true;
    this.paused = false;
    this.loading = false;
    this.activeVoiceName = this.pickBestArabicVoice()?.name || 'صوت الجهاز';
    this.startCurrentItem();
    return true;
  }

  /* ---------------- ElevenLabs Studio Engine ---------------- */

  fetchOrPrefetchClip(index, sessionId) {
    if (index < 0 || index >= this.elClips.length) return null;
    if (this.prefetchMap.has(index)) return this.prefetchMap.get(index);
    const clip = this.elClips[index];
    const promise = synthesizeElevenLabsClip({
      text: clip.text,
      voiceSlot: clip.voiceSlot,
      book: clip.book,
      role: clip.role,
    }).catch((err) => {
      if (this.playSessionId === sessionId) {
        this.prefetchMap.delete(index);
      }
      throw err;
    });
    this.prefetchMap.set(index, promise);
    return promise;
  }

  async playElevenLabsClipAt(index, sessionId) {
    if (this.playSessionId !== sessionId) return;
    const clip = this.elClips[index];
    if (!clip) {
      this.stop();
      return;
    }

    this.elIndex = index;
    this.subtitle = clip.label || '';
    this.loading = true;
    this.playing = false;
    this.paused = false;
    this.lastError = '';
    this.emit();

    try {
      const result = await this.fetchOrPrefetchClip(index, sessionId);
      if (this.playSessionId !== sessionId) return;

      // Kick off background prefetch for the next clip so speaker transitions are instant
      if (index + 1 < this.elClips.length) {
        this.fetchOrPrefetchClip(index + 1, sessionId)?.catch(() => {});
      }

      this.revokeCurrentUrl();
      const objUrl = URL.createObjectURL(result.blob);
      this.currentObjectUrl = objUrl;

      if (!this.htmlAudio) {
        this.htmlAudio = new Audio();
        this.htmlAudio.playsInline = true;
      }

      const audioEl = this.htmlAudio;
      audioEl.muted = false;
      audioEl.src = objUrl;
      audioEl.playbackRate = this.rate;

      audioEl.onended = () => {
        if (this.playSessionId !== sessionId || this.paused) return;
        this.prefetchMap.delete(index);
        if (index + 1 < this.elClips.length) {
          this.playElevenLabsClipAt(index + 1, sessionId);
        } else {
          this.stop();
        }
      };

      audioEl.onerror = () => {
        if (this.playSessionId !== sessionId) return;
        this.loading = false;
        this.playing = false;
        this.paused = false;
        this.lastError = 'تعذّر تشغيل ملف الصوت من ElevenLabs.';
        this.emit();
      };

      this.activeVoiceName = result.voiceName || 'ElevenLabs';
      this.fromCache = Boolean(result.fromCache);
      this.loading = false;
      this.playing = true;
      this.paused = false;
      this.updateMediaSession();
      this.emit();

      await audioEl.play();
    } catch (err) {
      if (this.playSessionId !== sessionId) return;
      this.loading = false;
      this.playing = false;
      this.paused = false;
      this.lastError = err?.message || 'حدث خطأ أثناء الاتصال بـ ElevenLabs.';
      this.emit();
    }
  }

  skipNext() {
    if (this.engine === 'elevenlabs' && this.elClips.length > 0) {
      const next = this.elIndex + 1;
      if (next < this.elClips.length) {
        this.playElevenLabsClipAt(next, this.playSessionId);
      } else {
        this.stop();
      }
    } else if (this.engine === 'device' && this.queue.length > 0) {
      this.itemIndex += 1;
      if (this.itemIndex < this.queue.length) this.startCurrentItem();
      else this.stop();
    }
  }

  skipPrev() {
    if (this.engine === 'elevenlabs' && this.elClips.length > 0) {
      const prev = Math.max(0, this.elIndex - 1);
      this.playElevenLabsClipAt(prev, this.playSessionId);
    } else if (this.engine === 'device' && this.queue.length > 0) {
      this.itemIndex = Math.max(0, this.itemIndex - 1);
      this.startCurrentItem();
    }
  }

  revokeCurrentUrl() {
    if (this.currentObjectUrl) {
      try {
        URL.revokeObjectURL(this.currentObjectUrl);
      } catch {
        // ignore
      }
      this.currentObjectUrl = null;
    }
  }

  /* ---------------- Device Web Speech Fallback ---------------- */

  startCurrentItem() {
    const item = this.queue[this.itemIndex];
    if (!item) {
      this.stop();
      return;
    }
    this.subtitle = item.label || '';
    this.chunks = chunkArabicText(item.text);
    this.chunkIndex = 0;
    this.emit();
    this.speakCurrentChunk();
  }

  speakCurrentChunk() {
    if (!this.speechSupported || !this.playing) return;
    window.speechSynthesis.cancel();

    const chunk = this.chunks[this.chunkIndex];
    if (!chunk) {
      this.itemIndex += 1;
      if (this.itemIndex < this.queue.length) {
        this.startCurrentItem();
      } else {
        this.stop();
      }
      return;
    }

    const utter = new SpeechSynthesisUtterance(chunk);
    utter.lang = 'ar-EG';
    utter.rate = this.rate;
    const voice = this.pickBestArabicVoice();
    if (voice) {
      utter.voice = voice;
      utter.lang = voice.lang;
    }

    utter.onend = () => {
      if (!this.playing || this.paused) return;
      this.chunkIndex += 1;
      this.speakCurrentChunk();
    };
    utter.onerror = (ev) => {
      if (ev.error === 'interrupted' || ev.error === 'canceled') return;
      this.playing = false;
      this.paused = false;
      this.lastError = ev.error || 'audio-error';
      this.emit();
    };

    window.speechSynthesis.speak(utter);
  }

  togglePause() {
    if (this.engine === 'elevenlabs') {
      if (!this.htmlAudio || this.loading) return;
      if (this.playing && !this.paused) {
        this.htmlAudio.pause();
        this.paused = true;
        this.playing = false;
        this.updateMediaSession();
        this.emit();
      } else if (this.paused) {
        this.paused = false;
        this.playing = true;
        this.htmlAudio.playbackRate = this.rate;
        this.htmlAudio.play().catch(() => {});
        this.updateMediaSession();
        this.emit();
      }
      return;
    }

    if (!this.speechSupported || (!this.playing && !this.paused)) return;
    if (this.playing && !this.paused) {
      this.paused = true;
      this.playing = false;
      window.speechSynthesis.cancel();
      this.emit();
    } else if (this.paused) {
      this.paused = false;
      this.playing = true;
      this.emit();
      this.speakCurrentChunk();
    }
  }

  stop(notify = true) {
    this.playSessionId += 1;
    this.prefetchMap.clear();
    if (this.sleepTimerId) {
      clearTimeout(this.sleepTimerId);
      this.sleepTimerId = null;
    }
    this.sleepMinutes = 0;
    if (this.speechSupported) {
      window.speechSynthesis.cancel();
    }
    if (this.htmlAudio) {
      try {
        this.htmlAudio.onended = null;
        this.htmlAudio.onerror = null;
        this.htmlAudio.pause();
        this.htmlAudio.removeAttribute('src');
        this.htmlAudio.load();
      } catch {
        // ignore
      }
    }
    this.revokeCurrentUrl();
    this.playing = false;
    this.paused = false;
    this.loading = false;
    this.queue = [];
    this.chunks = [];
    this.elClips = [];
    this.itemIndex = 0;
    this.chunkIndex = 0;
    this.elIndex = 0;
    this.activeVoiceName = '';
    this.fromCache = false;
    this.updateMediaSession();
    if (notify) this.emit();
  }
}

export const audio = new AudioController();
export const AUDIO_SPEEDS = SPEEDS;
