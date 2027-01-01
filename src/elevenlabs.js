/**
 * ElevenLabs Studio Audio Engine for Khulasa (Client-Side, Device-Only Key).
 * - Stores user's ElevenLabs API key ONLY in localStorage (never in backups or git).
 * - Female-first live voice discovery from GET /v1/voices & GET /v1/shared-voices?gender=female&language=ar.
 * - Book-aware Multi-Voice Director ("حسب ظروف الكتاب نفسه") with up to 3 voices & emotional performance
 *   so narration feels alive, dramatic, warm, and NEVER monotone or sleep-inducing.
 * - Model-safe voice_settings (discrete stability + audio emotion tags on v3/v4, expressive low-stability +
 *   high-style on Multilingual v2, automatic fallback to Multilingual v2 if a model isn't enabled on the plan).
 * - Persistent IndexedDB MP3 cache so replaying or offline listening uses ZERO additional credits.
 */

const EL_KEY_STORAGE = 'khulasa_elevenlabs_key_v1';
const EL_CONFIG_STORAGE = 'khulasa_elevenlabs_cfg_v1';
const AUDIO_DB_NAME = 'khulasa_audio_cache_v1';
const AUDIO_STORE = 'clips';

export const ELEVENLABS_MODELS = [
  { id: 'eleven_v3', label: 'Eleven v3 (مشاعر وتمثيل درامي حي — مُوصى به ✨)' },
  { id: 'eleven_v4_turbo', label: 'Eleven v4 Turbo (أحدث جيل عاطفي + سريع + نصف الرصيد ⚡)' },
  { id: 'eleven_v4', label: 'Eleven v4 (أعلى عمق درامي ومشاعر 🎭)' },
  { id: 'eleven_multilingual_v2', label: 'Multilingual v2 (أقوى نطق عربي ومصري متقن 🇪🇬)' },
  { id: 'eleven_flash_v2_5', label: 'Flash v2.5 (سريع جداً — يوفّر ٥٠٪ من رصيدك)' },
];

export const EMOTION_MODES = [
  { id: 'auto', label: 'تلقائي حسب جوّ الكتاب 🎭 (مُوصى به)' },
  { id: 'dramatic', label: 'حماسي ومليء بالمشاعر 🔥' },
  { id: 'warm', label: 'حكواتي دافئ وحميمي ☕' },
  { id: 'lively', label: 'مرح وحيوي كالبودكاست ✨' },
];

const AUDIO_TAG_MODELS = new Set(['eleven_v3', 'eleven_v4', 'eleven_v4_turbo']);

export function modelSupportsAudioTags(modelId) {
  return AUDIO_TAG_MODELS.has(String(modelId || ''));
}

export function getElevenLabsKey() {
  try {
    return typeof localStorage !== 'undefined' ? (localStorage.getItem(EL_KEY_STORAGE) || '').trim() : '';
  } catch {
    return '';
  }
}

export function saveElevenLabsKey(key) {
  try {
    if (typeof localStorage === 'undefined') return;
    const cleaned = String(key || '').trim();
    if (!cleaned) localStorage.removeItem(EL_KEY_STORAGE);
    else localStorage.setItem(EL_KEY_STORAGE, cleaned);
  } catch {
    // ignore storage errors
  }
}

export function getElevenLabsConfig() {
  const defaults = {
    voiceId: '',
    voiceName: '',
    voice2Id: '',
    voice2Name: '',
    voice3Id: '',
    voice3Name: '',
    multiVoice: true,
    modelId: 'eleven_v3',
    emotionMode: 'auto',
    enabled: true,
  };
  try {
    if (typeof localStorage === 'undefined') return defaults;
    const raw = localStorage.getItem(EL_CONFIG_STORAGE);
    if (!raw) return defaults;
    return { ...defaults, ...JSON.parse(raw) };
  } catch {
    return defaults;
  }
}

export function saveElevenLabsConfig(partial) {
  const next = { ...getElevenLabsConfig(), ...partial };
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(EL_CONFIG_STORAGE, JSON.stringify(next));
    }
  } catch {
    // ignore
  }
  return next;
}

export function isElevenLabsReady() {
  const key = getElevenLabsKey();
  const cfg = getElevenLabsConfig();
  return Boolean(key && cfg.enabled);
}

/* ---------------- Book-Aware Emotion & Multi-Voice Director ---------------- */

/**
 * Return tailored vocal & casting profile for a book based on its category & nature.
 * Keeps narration expressive, alive, and emotionally matched to the book (never monotone).
 */
export function getBookAudioProfile(book) {
  const cat = String(book?.category || 'fiction');
  if (cat === 'espionage') {
    return {
      genre: 'espionage',
      badgeAr: '🕵️ إخراج تشويقي درامي (توتّر ومفاجآت)',
      castNoteAr: 'الراوية ١ للأحداث والتشويق · الصوت ٢ للمشاهد السرّية والملفات · الصوت ٣ للتحليل',
      stabilityV2: 0.28,
      styleV2: 0.68,
      stabilityV3: 0.0,
      defaultTag: 'dramatically',
      storyTag: 'tense',
      coffeeTag: 'intrigued',
      quoteTag: 'whispering',
    };
  }
  if (cat === 'stories') {
    return {
      genre: 'stories',
      badgeAr: '😄 إخراج حيوي مرح (حوار بودكاست وضحك)',
      castNoteAr: 'صوتان يتبادلان الحكايات والمواقف بخفة دم كأنكم على قهوة',
      stabilityV2: 0.26,
      styleV2: 0.72,
      stabilityV3: 0.0,
      defaultTag: 'cheerfully',
      storyTag: 'amused',
      coffeeTag: 'excited',
      quoteTag: 'warmly',
    };
  }
  if (cat === 'arabic_fiction' || cat === 'fiction') {
    return {
      genre: 'novel',
      badgeAr: '🎭 إخراج روائي دافئ (مشاعر وحكايات حيّة)',
      castNoteAr: 'الراوية ١ للحكاية والمشاعر · الصوت ٢ للمشاهد الفارقة · الصوت ٣ للاقتباس والنقد',
      stabilityV2: 0.30,
      styleV2: 0.64,
      stabilityV3: 0.0,
      defaultTag: 'warmly',
      storyTag: 'emotionally',
      coffeeTag: 'warmly',
      quoteTag: 'thoughtfully',
    };
  }
  return {
    genre: 'podcast',
    badgeAr: '✨ إخراج بودكاست تفاعلي (طاقة ووضوح بدون ملل)',
    castNoteAr: 'الراوية ١ للأفكار والخطوات · الصوت ٢ للقصص والتجارب الواقعية',
    stabilityV2: 0.34,
    styleV2: 0.56,
    stabilityV3: 0.0,
    defaultTag: 'warmly',
    storyTag: 'enthusiastically',
    coffeeTag: 'excited',
    quoteTag: 'thoughtfully',
  };
}

/**
 * Pick the most natural emotion tag for a specific Arabic chunk when using v3/v4 models.
 */
export function pickEmotionTag({ text, book, role = 'narrator', emotionMode = 'auto' }) {
  const profile = getBookAudioProfile(book);
  const str = String(text || '');

  if (emotionMode === 'dramatic') {
    if (str.includes('؟')) return 'intrigued';
    if (str.includes('!')) return 'excited';
    return role === 'quote' ? 'whispering' : 'dramatically';
  }
  if (emotionMode === 'warm') {
    if (str.includes('؟')) return 'curious';
    return role === 'story' ? 'emotionally' : 'warmly';
  }
  if (emotionMode === 'lively') {
    if (str.includes('!')) return 'excited';
    if (str.includes('؟')) return 'curious';
    return role === 'story' ? 'amused' : 'cheerfully';
  }

  // Auto mode: adapts to book genre + section role + punctuation cues
  if (role === 'quote' || role === 'critic') return profile.quoteTag;
  if (str.includes('!') && str.length < 700) {
    return profile.genre === 'stories' ? 'amused' : 'excited';
  }
  if (str.includes('؟') && !str.includes('!')) {
    return profile.genre === 'espionage' ? 'intrigued' : 'curious';
  }
  if (role === 'story') return profile.storyTag;
  if (role === 'coffee') return profile.coffeeTag;
  return profile.defaultTag;
}

/**
 * Build smart multi-voice queue items for a book section, tailored to the book's own genre & flow.
 */
export function buildBookSectionQueue(book, section = 'deep', activeEpNumber = 1) {
  const profile = getBookAudioProfile(book);
  const isDialogueHeavy = profile.genre === 'stories' || profile.genre === 'podcast';

  if (section === 'coffee') {
    return (book.egyptianCoffee || []).map((para, idx) => ({
      label: `قعدة قهوة (${idx + 1}/${book.egyptianCoffee.length})`,
      text: para,
      voiceSlot: idx % 2 === 0 ? 1 : 2,
      role: 'coffee',
      book,
    }));
  }

  if (section === 'episodes') {
    const ep = (book.episodes || []).find((e) => e.number === activeEpNumber) || book.episodes?.[0];
    if (!ep) return [];
    const paras = String(ep.body || '')
      .split(/\n+/)
      .map((p) => p.trim())
      .filter(Boolean);
    if (paras.length >= 2) {
      return paras.map((p, idx) => ({
        label: `الفصل ${ep.number}: ${ep.title}`,
        text: idx === 0 ? `${ep.title}. ${p}` : p,
        // Alternate voices naturally on dramatic turns or dialogue-heavy books
        voiceSlot: idx === 0 ? (ep.number % 2 === 1 ? 1 : 2) : (idx % 2 === 0 ? 1 : 2),
        role: idx === 0 ? 'narrator' : 'story',
        book,
      }));
    }
    return [
      {
        label: `الفصل ${ep.number}: ${ep.title}`,
        text: `${ep.title}. ${ep.body}`,
        voiceSlot: ep.number % 2 === 1 ? 1 : 2,
        role: 'story',
        book,
      },
    ];
  }

  if (section === 'full') {
    const items = [];
    // Warm Egyptian coffee opener alternating between Voice 1 & Voice 2
    (book.egyptianCoffee || []).forEach((para, idx) => {
      items.push({
        label: `قعدة قهوة (${idx + 1}/${book.egyptianCoffee.length})`,
        text: para,
        voiceSlot: idx % 2 === 0 ? 1 : 2,
        role: 'coffee',
        book,
      });
    });
    // Bookworm critic spotlight in Voice 3 (falls back to Voice 2 if Voice 3 not set)
    if (book.bookwormNote) {
      items.push({
        label: 'ملاحظة دودة القراءة',
        text: book.bookwormNote,
        voiceSlot: 3,
        role: 'critic',
        book,
      });
    }
    // 5 rich episodes alternating voices smoothly by chapter mood
    (book.episodes || []).forEach((ep) => {
      items.push({
        label: `الفصل ${ep.number}: ${ep.title}`,
        text: `${ep.title}. ${ep.body}`,
        voiceSlot: ep.number % 2 === 1 ? 1 : 2,
        role: profile.genre === 'espionage' || profile.genre === 'novel' ? 'story' : 'narrator',
        book,
      });
    });
    return items;
  }

  // Deep summary: casts narrator (1), stories/scenes (2), quote/critic (3 -> falls back to 2)
  const ds = book.deepSummary || {};
  const items = [];
  if (ds.intro) {
    items.push({ label: 'مقدمة الكتاب', text: ds.intro, voiceSlot: 1, role: 'narrator', book });
  }
  (ds.mainIdeas || []).forEach((m, idx) => {
    items.push({
      label: m.title,
      text: `${m.title}. ${m.body}`,
      voiceSlot: isDialogueHeavy && idx % 2 === 1 ? 2 : 1,
      role: 'narrator',
      book,
    });
  });
  (ds.storiesAndExamples || []).forEach((s) => {
    items.push({
      label: `قصة: ${s.title}`,
      text: `${s.title}. ${s.body}`,
      voiceSlot: 2,
      role: 'story',
      book,
    });
  });
  if (ds.practicalSteps?.length) {
    items.push({
      label: 'خطوات وتأملات عملية',
      text: `خطوات عملية يمكنك تجربتها. ${ds.practicalSteps.join('. ')}`,
      voiceSlot: 1,
      role: 'narrator',
      book,
    });
  }
  if (ds.shortQuote?.textAr) {
    items.push({
      label: 'اقتباس من الكتاب',
      text: ds.shortQuote.textAr,
      voiceSlot: 3,
      role: 'quote',
      book,
    });
  }
  return items;
}

/**
 * Split long Arabic text into lively ~1,100-character segments for fast first-audio start,
 * expressive pacing, and seamless prefetching.
 */
export function chunkForElevenLabs(text, maxChars = 1100) {
  const cleaned = String(text || '').replace(/\s+/g, ' ').trim();
  if (!cleaned) return [];
  if (cleaned.length <= maxChars) return [cleaned];
  const sentences = cleaned.split(/(?<=[.،؛؟!\n])\s+/);
  const chunks = [];
  let buf = '';
  for (const s of sentences) {
    if ((buf + ' ' + s).trim().length > maxChars && buf) {
      chunks.push(buf.trim());
      buf = s;
    } else {
      buf = buf ? `${buf} ${s}` : s;
    }
  }
  if (buf.trim()) chunks.push(buf.trim());
  return chunks;
}

function hashText(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0).toString(36);
}

/* ---------------- IndexedDB Persistent MP3 Cache ---------------- */

function openAudioDb() {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null);
  return new Promise((resolve) => {
    try {
      const req = indexedDB.open(AUDIO_DB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(AUDIO_STORE)) {
          db.createObjectStore(AUDIO_STORE);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function getCachedClip(cacheKey) {
  const db = await openAudioDb();
  if (!db) return null;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(AUDIO_STORE, 'readonly');
      const req = tx.objectStore(AUDIO_STORE).get(cacheKey);
      req.onsuccess = () => resolve(req.result || null);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function putCachedClip(cacheKey, blob) {
  const db = await openAudioDb();
  if (!db) return;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(AUDIO_STORE, 'readwrite');
      tx.objectStore(AUDIO_STORE).put(blob, cacheKey);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

export async function getAudioCacheCount() {
  const db = await openAudioDb();
  if (!db) return 0;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(AUDIO_STORE, 'readonly');
      const req = tx.objectStore(AUDIO_STORE).count();
      req.onsuccess = () => resolve(req.result || 0);
      req.onerror = () => resolve(0);
    } catch {
      resolve(0);
    }
  });
}

export async function clearAudioCache() {
  const db = await openAudioDb();
  if (!db) return;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(AUDIO_STORE, 'readwrite');
      tx.objectStore(AUDIO_STORE).clear();
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

/* ---------------- Voice Discovery (Female-First) ---------------- */

function scoreVoice(v) {
  let score = 0;
  const labels = v.labels || {};
  const gender = String(labels.gender || v.gender || '').toLowerCase();
  const accent = String(labels.accent || v.accent || '').toLowerCase();
  const lang = String(labels.language || v.language || '').toLowerCase();
  const name = String(v.name || '').toLowerCase();
  const desc = String(labels.description || v.description || '').toLowerCase();

  if (gender === 'female' || /female|woman|سلمى|سارة|نور|سهام|ليلى|غزلان|منى|فاطمة|ياسمين|مريم|هناء|دينا|رنا|ندى/.test(`${name} ${desc}`)) {
    score += 100;
  }
  if (/egypt|مصري|مصرية/.test(`${accent} ${name} ${desc}`)) {
    score += 60;
  }
  if (/arab|عربي|عربية|^ar/.test(`${lang} ${accent} ${name} ${desc}`)) {
    score += 40;
  }
  if (/expressive|narrative|story|warm|conversational|dramatic|engaging|audiobook/.test(`${desc} ${name}`)) {
    score += 15;
  }
  return score;
}

export async function fetchAccountVoices(apiKey = getElevenLabsKey()) {
  if (!apiKey) throw new Error('أدخل مفتاح ElevenLabs أولاً.');
  const res = await fetch('https://api.elevenlabs.io/v1/voices', {
    headers: { 'xi-api-key': apiKey },
  });
  if (res.status === 401) {
    throw new Error('مفتاح ElevenLabs غير صحيح أو منتهي الصلاحية. تأكد من نسخه كاملاً.');
  }
  if (!res.ok) {
    throw new Error(`تعذّر جلب الأصوات من ElevenLabs (كود ${res.status}).`);
  }
  const data = await res.json();
  const raw = Array.isArray(data.voices) ? data.voices : [];
  return raw
    .map((v) => ({
      voiceId: v.voice_id,
      name: v.name || 'صوت ElevenLabs',
      gender: String(v.labels?.gender || '').toLowerCase(),
      accent: v.labels?.accent || '',
      language: v.labels?.language || '',
      category: v.category || '',
      previewUrl: v.preview_url || '',
      score: scoreVoice(v),
    }))
    .sort((a, b) => b.score - a.score);
}

/**
 * Search ElevenLabs shared Voice Library for Arabic / Egyptian female voices.
 */
export async function fetchArabicFemaleLibraryVoices(apiKey = getElevenLabsKey()) {
  if (!apiKey) throw new Error('أدخل مفتاح ElevenLabs أولاً.');
  const url = 'https://api.elevenlabs.io/v1/shared-voices?gender=female&language=ar&page_size=24';
  const res = await fetch(url, {
    headers: { 'xi-api-key': apiKey },
  });
  if (!res.ok) {
    throw new Error(`تعذّر تصفّح مكتبة الأصوات العربية (كود ${res.status}).`);
  }
  const data = await res.json();
  const raw = Array.isArray(data.voices) ? data.voices : [];
  return raw
    .map((v) => ({
      voiceId: v.voice_id,
      publicOwnerId: v.public_owner_id || '',
      name: v.name || 'صوت نسائي عربي',
      gender: 'female',
      accent: v.accent || '',
      language: v.language || 'ar',
      description: v.description || '',
      previewUrl: v.preview_url || '',
      isShared: true,
      score: scoreVoice(v),
    }))
    .sort((a, b) => b.score - a.score);
}

/**
 * Add a shared library voice into the user's ElevenLabs account so TTS can use it cleanly.
 */
export async function addSharedVoiceToAccount({ apiKey = getElevenLabsKey(), publicOwnerId, voiceId, name }) {
  if (!publicOwnerId || !voiceId) return voiceId;
  const res = await fetch(
    `https://api.elevenlabs.io/v1/voices/add/${encodeURIComponent(publicOwnerId)}/${encodeURIComponent(voiceId)}`,
    {
      method: 'POST',
      headers: {
        'xi-api-key': apiKey,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ new_name: name || 'Khulasa Arabic Female' }),
    }
  );
  if (!res.ok) {
    return voiceId;
  }
  const data = await res.json();
  return data.voice_id || voiceId;
}

/**
 * Ensure we have valid female voice(s) selected; if none selected yet,
 * automatically fetch the user's voices and pick top Female voices for multi-voice playback.
 */
export async function ensureFemaleVoicesSelected(apiKey = getElevenLabsKey()) {
  const cfg = getElevenLabsConfig();
  if (cfg.voiceId) return cfg;
  const voices = await fetchAccountVoices(apiKey);
  if (!voices.length) {
    throw new Error('لم نجد أصواتاً في حساب ElevenLabs — أضف صوتاً نسائياً من «مساحتي» أولاً.');
  }
  const first = voices[0];
  const second = voices.find((v) => v.voiceId !== first.voiceId && v.gender === 'female') || voices[1] || first;
  const third = voices.find((v) => v.voiceId !== first.voiceId && v.voiceId !== second.voiceId && v.gender === 'female') || null;
  return saveElevenLabsConfig({
    voiceId: first.voiceId,
    voiceName: first.name,
    voice2Id: second.voiceId,
    voice2Name: second.name,
    voice3Id: third ? third.voiceId : '',
    voice3Name: third ? third.name : '',
  });
}

/**
 * Resolve which voiceId + voiceName to use for a given slot (1 = primary narrator, 2 = scenes/co-host, 3 = critic/quote).
 */
export function resolveVoiceForSlot(cfg, voiceSlot = 1) {
  if (cfg.multiVoice) {
    if (voiceSlot === 3 && cfg.voice3Id) {
      return { voiceId: cfg.voice3Id, voiceName: cfg.voice3Name || 'الصوت ٣' };
    }
    if ((voiceSlot === 2 || voiceSlot === 3) && cfg.voice2Id) {
      return { voiceId: cfg.voice2Id, voiceName: cfg.voice2Name || 'الراوية ٢' };
    }
  }
  return { voiceId: cfg.voiceId, voiceName: cfg.voiceName || 'الراوية ١' };
}

/**
 * Build model-safe request body for ElevenLabs TTS with expressive book-matched emotion settings.
 */
export function buildTtsRequestPayload({ text, modelId, book, role = 'narrator', emotionMode = 'auto' }) {
  const profile = getBookAudioProfile(book);
  const cleaned = String(text || '').trim();

  if (modelSupportsAudioTags(modelId)) {
    const tag = pickEmotionTag({ text: cleaned, book, role, emotionMode });
    // Prepend audio emotion tag for Eleven v3 / v4 / v4 Turbo (NEVER for v2/Flash!)
    const taggedText = tag ? `[${tag}] ${cleaned}` : cleaned;
    const stability = emotionMode === 'warm' ? 0.5 : profile.stabilityV3;
    return {
      text: taggedText,
      model_id: modelId,
      voice_settings: {
        stability, // Discrete 0.0 (Creative/Expressive) or 0.5 (Natural)
      },
    };
  }

  // Multilingual v2 & Flash v2.5: expressive low stability + high style (NOT flat/monotone!)
  let stability = profile.stabilityV2;
  let style = profile.styleV2;
  if (emotionMode === 'dramatic') {
    stability = 0.26;
    style = 0.72;
  } else if (emotionMode === 'lively') {
    stability = 0.28;
    style = 0.68;
  } else if (emotionMode === 'warm') {
    stability = 0.34;
    style = 0.55;
  }

  const voiceSettings =
    modelId === 'eleven_flash_v2_5'
      ? { stability, similarity_boost: 0.80 }
      : {
          stability,
          similarity_boost: 0.80,
          style,
          use_speaker_boost: true,
        };

  return {
    text: cleaned,
    model_id: modelId,
    voice_settings: voiceSettings,
  };
}

/**
 * Synthesize Arabic speech via ElevenLabs with expressive book-aware emotion settings,
 * automatic fallback to Multilingual v2 if a newer model isn't available on the user's plan,
 * and IndexedDB offline caching.
 */
export async function synthesizeElevenLabsClip({
  text,
  apiKey = getElevenLabsKey(),
  voiceSlot = 1,
  voiceId,
  modelId,
  book = null,
  role = 'narrator',
}) {
  if (!apiKey) throw new Error('مفتاح ElevenLabs غير موجود.');
  const cfg = voiceId ? getElevenLabsConfig() : await ensureFemaleVoicesSelected(apiKey);
  const resolved = voiceId
    ? { voiceId, voiceName: cfg.voiceName || 'ElevenLabs' }
    : resolveVoiceForSlot(cfg, voiceSlot);
  const chosenVoice = resolved.voiceId;
  const chosenModel = modelId || cfg.modelId || 'eleven_v3';
  const emotionMode = cfg.emotionMode || 'auto';
  const profile = getBookAudioProfile(book);

  const payload = buildTtsRequestPayload({
    text,
    modelId: chosenModel,
    book,
    role,
    emotionMode,
  });

  const cacheKey = `${chosenVoice}:${chosenModel}:${profile.genre}:${emotionMode}:${hashText(payload.text)}:${payload.text.length}`;
  const cached = await getCachedClip(cacheKey);
  if (cached instanceof Blob && cached.size > 0) {
    return { blob: cached, fromCache: true, voiceName: resolved.voiceName, modelId: chosenModel };
  }

  const callApi = async (reqPayload) => {
    const endpoint = `https://api.elevenlabs.io/v1/text-to-speech/${encodeURIComponent(chosenVoice)}?output_format=mp3_44100_128`;
    return fetch(endpoint, {
      method: 'POST',
      headers: {
        'xi-api-key': apiKey,
        'Content-Type': 'application/json',
        Accept: 'audio/mpeg',
      },
      body: JSON.stringify(reqPayload),
    });
  };

  let res = await callApi(payload);
  let activeModel = chosenModel;

  // Graceful automatic fallback to Multilingual v2 if v3/v4 isn't enabled on this subscription
  if ((res.status === 400 || res.status === 403 || res.status === 404 || res.status === 422) && chosenModel !== 'eleven_multilingual_v2') {
    const fallbackPayload = buildTtsRequestPayload({
      text,
      modelId: 'eleven_multilingual_v2',
      book,
      role,
      emotionMode,
    });
    const retryRes = await callApi(fallbackPayload);
    if (retryRes.ok) {
      res = retryRes;
      activeModel = 'eleven_multilingual_v2';
    }
  }

  if (res.status === 401) {
    throw new Error('مفتاح ElevenLabs غير صالح — راجعه في «مساحتي».');
  }
  if (res.status === 429 || res.status === 402) {
    throw new Error('رصيد ElevenLabs الشهري وصل للحد أو هناك ضغط لحظي — جرّب موديل Flash لتوفير ٥٠٪.');
  }
  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(`خطأ من ElevenLabs (${res.status}): ${errText.slice(0, 120)}`);
  }

  const blob = await res.blob();
  await putCachedClip(cacheKey, blob);
  return { blob, fromCache: false, voiceName: resolved.voiceName, modelId: activeModel };
}
