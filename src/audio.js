import { store } from './store.js';

const SPEEDS = [0.85, 1.0, 1.25, 1.5, 1.75];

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
    this.isSupported = typeof window !== 'undefined' && 'speechSynthesis' in window;
    this.playing = false;
    this.paused = false;
    this.title = '';
    this.subtitle = '';
    this.bookSlug = null;
    this.queue = [];        // Array<{ label: string, text: string }>
    this.itemIndex = 0;
    this.chunks = [];
    this.chunkIndex = 0;
    this.rate = store.getState().prefs.speechRate || 1.0;
    this.sleepTimerId = null;
    this.sleepMinutes = 0;
    this.listeners = new Set();
    this.voices = [];
    this.selectedVoiceUri = null;
    this.htmlAudio = null; // Optional MP3 playback if ./audio/<slug>.mp3 exists

    if (this.isSupported) {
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

  pickBestArabicVoice() {
    const ar = this.getArabicVoices();
    if (!ar.length) return null;
    if (this.selectedVoiceUri) {
      const found = ar.find((v) => v.voiceURI === this.selectedVoiceUri);
      if (found) return found;
    }
    // Prefer Egyptian Arabic if present on device, otherwise any Arabic voice
    return (
      ar.find((v) => /ar[-_]EG/i.test(v.lang)) ||
      ar.find((v) => /ar[-_]SA/i.test(v.lang)) ||
      ar[0]
    );
  }

  getStatus() {
    return {
      supported: this.isSupported,
      active: this.playing || this.paused,
      playing: this.playing,
      paused: this.paused,
      title: this.title,
      subtitle: this.subtitle,
      bookSlug: this.bookSlug,
      rate: this.rate,
      sleepMinutes: this.sleepMinutes,
      itemIndex: this.itemIndex,
      itemTotal: this.queue.length,
      hasArabicVoice: this.getArabicVoices().length > 0,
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
    if (this.htmlAudio) {
      this.htmlAudio.playbackRate = rate;
    } else if (this.playing) {
      // Restart current chunk smoothly at new speed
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

  playQueue({ bookSlug, title, items }) {
    if (!this.isSupported) {
      this.emit();
      return false;
    }
    this.stop(false);
    this.bookSlug = bookSlug;
    this.title = title;
    this.queue = (items || []).filter((i) => i && i.text && i.text.trim());
    if (!this.queue.length) return false;

    this.itemIndex = 0;
    this.playing = true;
    this.paused = false;
    store.touchActivity();
    this.startCurrentItem();
    return true;
  }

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
    if (!this.isSupported || !this.playing) return;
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
    if (!this.isSupported || (!this.playing && !this.paused)) return;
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
    if (this.sleepTimerId) {
      clearTimeout(this.sleepTimerId);
      this.sleepTimerId = null;
    }
    this.sleepMinutes = 0;
    if (this.isSupported) {
      window.speechSynthesis.cancel();
    }
    if (this.htmlAudio) {
      this.htmlAudio.pause();
      this.htmlAudio = null;
    }
    this.playing = false;
    this.paused = false;
    this.queue = [];
    this.chunks = [];
    this.itemIndex = 0;
    this.chunkIndex = 0;
    if (notify) this.emit();
  }
}

export const audio = new AudioController();
export const AUDIO_SPEEDS = SPEEDS;
