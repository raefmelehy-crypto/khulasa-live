/**
 * Client-side instant book generator using the user's own free Gemini API key
 * stored ONLY locally on their device (never exported in backups or sent to any third party).
 * Uses the current Gemini Interactions REST API (POST /v1/interactions, model: gemini-helium).
 */

const GEMINI_KEY_STORAGE = 'khulasa_gemini_key_v1';

const CATEGORY_MAP = {
  arabic_fiction: { label: 'روايات عربية بتشدّك', coverKey: 'cat-arabic-fiction', accent: '#B8843B' },
  fiction: { label: 'روايات عالمية بتشدّك', coverKey: 'cat-fiction', accent: '#2C8A8E' },
  espionage: { label: 'مخابرات وجاسوسية حقيقية', coverKey: 'cat-espionage', accent: '#3E628F' },
  stories: { label: 'طرائف ومواقف واقعية', coverKey: 'cat-stories', accent: '#C47D3B' },
  psychology: { label: 'علم نفس وتفكير ذكي', coverKey: 'cat-psychology', accent: '#289176' },
  life: { label: 'تطوير ذات وفلسفة حياة', coverKey: 'cat-life', accent: '#C6903B' },
};

export function getSavedGeminiKey() {
  try {
    return typeof localStorage !== 'undefined' ? (localStorage.getItem(GEMINI_KEY_STORAGE) || '').trim() : '';
  } catch {
    return '';
  }
}

export function saveGeminiKey(key) {
  try {
    if (typeof localStorage === 'undefined') return;
    const cleaned = String(key || '').trim();
    if (!cleaned) localStorage.removeItem(GEMINI_KEY_STORAGE);
    else localStorage.setItem(GEMINI_KEY_STORAGE, cleaned);
  } catch {
    // ignore storage errors
  }
}

export function slugifyTitle(title) {
  const base = String(title || 'book')
    .toLowerCase()
    .replace(/[^a-z0-9\u0600-\u06FF]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 36);
  return `custom-${base || 'book'}-${Date.now().toString(36)}`;
}

const BOOK_JSON_SCHEMA = {
  type: 'object',
  required: [
    'titleEn', 'titleAr', 'author', 'year', 'readingMinutes',
    'rarityLabelAr', 'hookAr', 'bookwormNote', 'deepSummary',
    'egyptianCoffee', 'episodes', 'storytelVerdict', 'englishTerms', 'discussionQuestions',
  ],
  properties: {
    titleEn: { type: 'string' },
    titleAr: { type: 'string' },
    author: { type: 'string' },
    year: { type: 'integer' },
    readingMinutes: { type: 'integer' },
    rarityLabelAr: { type: 'string' },
    hookAr: { type: 'string' },
    bookwormNote: { type: 'string' },
    deepSummary: {
      type: 'object',
      required: ['intro', 'mainIdeas', 'storiesAndExamples', 'practicalSteps', 'shortQuote'],
      properties: {
        intro: { type: 'string' },
        mainIdeas: {
          type: 'array',
          items: {
            type: 'object',
            required: ['title', 'body'],
            properties: { title: { type: 'string' }, body: { type: 'string' } },
          },
        },
        storiesAndExamples: {
          type: 'array',
          items: {
            type: 'object',
            required: ['title', 'body'],
            properties: { title: { type: 'string' }, body: { type: 'string' } },
          },
        },
        practicalSteps: { type: 'array', items: { type: 'string' } },
        shortQuote: {
          type: 'object',
          required: ['textEn', 'textAr', 'source'],
          properties: { textEn: { type: 'string' }, textAr: { type: 'string' }, source: { type: 'string' } },
        },
      },
    },
    egyptianCoffee: { type: 'array', items: { type: 'string' } },
    episodes: {
      type: 'array',
      items: {
        type: 'object',
        required: ['number', 'title', 'minutes', 'body'],
        properties: {
          number: { type: 'integer' },
          title: { type: 'string' },
          minutes: { type: 'integer' },
          body: { type: 'string' },
        },
      },
    },
    storytelVerdict: {
      type: 'object',
      required: ['worthFull', 'reasonAr'],
      properties: { worthFull: { type: 'boolean' }, reasonAr: { type: 'string' } },
    },
    englishTerms: {
      type: 'array',
      items: {
        type: 'object',
        required: ['term', 'meaningAr'],
        properties: { term: { type: 'string' }, meaningAr: { type: 'string' } },
      },
    },
    discussionQuestions: { type: 'array', items: { type: 'string' } },
  },
};

export async function generateBookWithGemini({ apiKey, title, author = '', category = 'fiction', spoilerFree = true }) {
  const key = String(apiKey || getSavedGeminiKey()).trim();
  if (!key) {
    throw new Error('أضف مفتاح Gemini API المجاني أولاً لتوليد الكتاب فوراً.');
  }

  const catInfo = CATEGORY_MAP[category] || CATEGORY_MAP.fiction;
  const spoilerInstruction = spoilerFree
    ? 'مهم جداً: لا تحرق النهاية أو المفاجأة الكبرى في القصة! اغمر القارئ في العالم والأفكار والشخصيات بدون كشف النهاية.'
    : 'اكتب تغطية عميقة شاملة لكل محاور وأمثلة الكتاب.';

  const prompt = [
    `أنت محرر كتب عربي محترف لتطبيق «خلاصة». اكتب قراءة عميقة وغنية (مستوى ٢٠ دقيقة قراءة، غير مختصرة بشكل سطحي) للكتاب التالي:`,
    `اسم الكتاب: ${title}`,
    author ? `المؤلف: ${author}` : '',
    `التصنيف: ${catInfo.label}`,
    spoilerInstruction,
    '',
    'القواعد الصارمة:',
    '1. اكتب بأسلوبك الخاص تماماً دون نسخ حرفي. إذا لم تكن متأكداً من معلومة اذكر ذلك بوضوح ولا تخترع حقائق.',
    '2. deepSummary: مقدمة من فقرتين + 6 محاور رئيسية عميقة (كل محور فقرة طويلة غنية) + 4 قصص أو تجارب أو مشاهد حقيقية من الكتاب + 3-5 خطوات/تأملات عملية + اقتباس قصير واحد فقط بمصدره.',
    '3. egyptianCoffee: 6 فقرات طويلة دافئة بالعامية المصرية كأنك تحكي الكتاب لصديقك على قهوة.',
    '4. episodes: 5 فصول صوتية مرقمة 1 إلى 5، مدة كل فصل 4 دقائق (minutes: 4)، كل فصل فقرتان غنيتان للاستماع.',
    '5. storytelVerdict: هل يستاهل السماع الكامل على Storytel (worthFull) ولماذا في سطر واضح.',
    '6. englishTerms: 4 مصطلحات إنجليزية أو مفاهيم مفتاحية من الكتاب مع معناها بالعربي.',
    '7. discussionQuestions: 3 أسئلة ذكية وممتعة للنقاش على قهوة.',
    '8. bookwormNote: ملاحظة نقدية ذكية توضح لماذا سيبهر هذا الكتاب قارئاً نهماً.',
    '9. readingMinutes: رقم صحيح بين 18 و 25.',
  ]
    .filter(Boolean)
    .join('\n');

  const res = await fetch('https://generativelanguage.googleapis.com/v1/interactions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-goog-api-key': key,
    },
    body: JSON.stringify({
      model: 'gemini-helium',
      input: prompt,
      store: false,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: BOOK_JSON_SCHEMA,
      },
    }),
  });

  if (!res.ok) {
    let errText = '';
    try {
      const errJson = await res.json();
      errText = errJson?.error?.message || '';
    } catch {
      // ignore
    }
    if (res.status === 401 || res.status === 403) {
      throw new Error('مفتاح Gemini API غير صحيح أو منتهي — تأكد منه من Google AI Studio.');
    }
    throw new Error(errText ? `تعذّر التوليد: ${errText}` : `تعذّر الاتصال بـ Gemini (كود ${res.status}).`);
  }

  const data = await res.json();
  let rawText = data.output_text || '';
  if (!rawText && Array.isArray(data.steps)) {
    const modelSteps = data.steps.filter((s) => s.type === 'model_output');
    const last = modelSteps[modelSteps.length - 1];
    if (last && Array.isArray(last.content)) {
      rawText = last.content
        .filter((c) => c.type === 'text' && c.text)
        .map((c) => c.text)
        .join('');
    }
  }
  if (!rawText) {
    throw new Error('لم يصل نص من النموذج — حاول مرة أخرى.');
  }

  const parsed = JSON.parse(rawText);
  const slug = slugifyTitle(parsed.titleEn || title);

  return {
    ...parsed,
    slug,
    category,
    categoryLabelAr: catInfo.label,
    rarity: 'custom_ai',
    rarityLabelAr: parsed.rarityLabelAr || 'مُضاف فورياً ✨',
    spoilerFree: Boolean(spoilerFree),
    coverKey: catInfo.coverKey,
    accentColor: catInfo.accent,
    isCustom: true,
    createdAt: new Date().toISOString(),
  };
}
