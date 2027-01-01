import { toArabicDigits, escapeHtml, ltr } from '../format.js';
import { store } from '../store.js';
import { renderIllustration } from '../illustrations.js';
import { buildWishlistPromptText, shareOrCopy } from '../share.js';
import { generateBookWithGemini, getSavedGeminiKey, saveGeminiKey } from '../aiGenerator.js';
import {
  ELEVENLABS_MODELS,
  EMOTION_MODES,
  getElevenLabsKey,
  saveElevenLabsKey,
  getElevenLabsConfig,
  saveElevenLabsConfig,
  fetchAccountVoices,
  fetchArabicFemaleLibraryVoices,
  addSharedVoiceToAccount,
  synthesizeElevenLabsClip,
  getAudioCacheCount,
  clearAudioCache,
} from '../elevenlabs.js';
import { navigateTo } from '../router.js';

export function renderSpaceView(container, { index, showToast, applyPrefs, getDeferredInstall }) {
  let isGenerating = false;
  let elVoices = [];
  let elSharedVoices = [];
  let elBusy = false;
  let elCacheCount = 0;
  let previewAudio = null;

  function stopPreviewAudio() {
    if (previewAudio) {
      try {
        previewAudio.pause();
        previewAudio.src = '';
      } catch {
        // ignore
      }
      previewAudio = null;
    }
  }

  getAudioCacheCount().then((cnt) => {
    elCacheCount = cnt;
    const badge = container.querySelector('#el-cache-count');
    if (badge) badge.textContent = toArabicDigits(cnt);
  });

  function draw() {
    const state = store.getState();
    const wishlist = state.wishlist || [];
    const customBooks = state.customBooks || [];
    const hasKey = Boolean(getSavedGeminiKey());
    const hasElKey = Boolean(getElevenLabsKey());
    const elCfg = getElevenLabsConfig();

    const noteEntries = Object.entries(state.notes || {})
      .map(([slug, obj]) => ({
        slug,
        text: obj.text,
        book: index.find((b) => b.slug === slug),
      }))
      .filter((e) => e.book && e.text.trim());

    const installPrompt = getDeferredInstall ? getDeferredInstall() : null;

    // Build voice dropdown options combining fetched account voices + currently saved voice IDs
    const voiceMap = new Map();
    for (const v of elVoices) {
      voiceMap.set(v.voiceId, v);
    }
    if (elCfg.voiceId && !voiceMap.has(elCfg.voiceId)) {
      voiceMap.set(elCfg.voiceId, { voiceId: elCfg.voiceId, name: elCfg.voiceName || 'الراوية ١', gender: 'female', accent: '' });
    }
    if (elCfg.voice2Id && !voiceMap.has(elCfg.voice2Id)) {
      voiceMap.set(elCfg.voice2Id, { voiceId: elCfg.voice2Id, name: elCfg.voice2Name || 'الراوية ٢', gender: 'female', accent: '' });
    }
    if (elCfg.voice3Id && !voiceMap.has(elCfg.voice3Id)) {
      voiceMap.set(elCfg.voice3Id, { voiceId: elCfg.voice3Id, name: elCfg.voice3Name || 'الصوت ٣', gender: 'female', accent: '' });
    }
    const voiceOptions = [...voiceMap.values()];

    const renderVoiceOpts = (selectedId, allowEmptyLabel = '') => {
      const opts = [];
      if (allowEmptyLabel) {
        opts.push(`<option value="" ${!selectedId ? 'selected' : ''}>${escapeHtml(allowEmptyLabel)}</option>`);
      } else if (!voiceOptions.length) {
        opts.push('<option value="">اضغط «جلب أصواتي» أولاً…</option>');
      }
      for (const v of voiceOptions) {
        const tag = v.gender === 'female' ? '👩🏻 ' : '';
        const acc = v.accent ? ` (${v.accent})` : '';
        opts.push(
          `<option value="${escapeHtml(v.voiceId)}" ${v.voiceId === selectedId ? 'selected' : ''}>${escapeHtml(`${tag}${v.name}${acc}`)}</option>`
        );
      }
      return opts.join('');
    };

    container.innerHTML = `
      <section class="page-stack">
        <div class="greeting-header">
          <p class="eyebrow">✦ تحكّم كامل في الصوت والكتب</p>
          <h1 class="page-title">مساحتي</h1>
        </div>

        <!-- ELEVENLABS STUDIO: Female Multi-Voice & Emotional Book-Aware Narration -->
        <section class="card eleven-studio-card" id="elevenlabs-studio-card">
          <div class="card-head">
            <h3>🎙️ استوديو صوت ElevenLabs</h3>
            <span class="soft-badge">${hasElKey && elCfg.enabled ? 'مفعّل ✓' : 'باشتراكك'}</span>
          </div>
          <p class="muted-xs">
            صوت ست طبيعي حي بمشاعر وتمثيل درامي — ومع إمكانية <strong>صوتين أو ٣ أصوات للكتاب الواحد</strong> تتوزّع تلقائياً حسب جوّ الكتاب (تشويق للمخابرات، دفء ومشاعر للروايات، حيوية ومرح للقصص) ومش مسترسل ينيّم أبداً!
          </p>

          <details class="key-details" ${hasElKey ? '' : 'open'}>
            <summary class="key-summary">🔑 ربط مفتاح ElevenLabs (يُحفظ على موبايلك فقط)</summary>
            <div class="key-box">
              <p class="muted-xs">
                افتح <bdi dir="ltr">elevenlabs.io/app/settings/api-keys</bdi> وانسخ مفتاح API والصقه هنا مرة واحدة فقط. المفتاح يبقى على جهازك حصرياً ولا يُنسخ في النسخ الاحتياطي.
              </p>
              <div class="two-col-row">
                <input
                  type="password"
                  id="el-key-input"
                  class="text-input"
                  placeholder="${hasElKey ? '•••••••••••• (مفتاحك محفوظ على جهازك)' : 'الصق مفتاح ElevenLabs API هنا…'}"
                  autocomplete="off"
                />
                <button type="button" id="el-save-btn" class="btn btn-primary" ${elBusy ? 'disabled' : ''}>
                  ${elBusy ? '⏳ جاري الربط…' : 'حفظ وجلب أصواتي'}
                </button>
              </div>
              ${hasElKey ? '<button type="button" id="el-clear-btn" class="text-danger-btn">حذف مفتاح ElevenLabs من الجهاز</button>' : ''}
            </div>
          </details>

          <div class="eleven-controls-stack">
            <label class="check-row">
              <input type="checkbox" id="el-enabled-toggle" ${elCfg.enabled ? 'checked' : ''} />
              <span>🎧 تشغيل صوت ElevenLabs الاستوديو بدل صوت الموبايل</span>
            </label>

            <label class="check-row">
              <input type="checkbox" id="el-multivoice-toggle" ${elCfg.multiVoice ? 'checked' : ''} />
              <span>🎭 أكثر من صوت للكتاب الواحد (الراوية ١ + صوت ٢ للمشاهد والحكايات + صوت ٣ للتعليق)</span>
            </label>

            <div class="studio-field">
              <label for="el-emotion-select" class="sub-lbl">إحساس الأداء والمشاعر:</label>
              <select id="el-emotion-select" class="sleep-select full-w">
                ${EMOTION_MODES.map(
                  (m) => `<option value="${escapeHtml(m.id)}" ${elCfg.emotionMode === m.id ? 'selected' : ''}>${escapeHtml(m.label)}</option>`
                ).join('')}
              </select>
            </div>

            <div class="studio-field">
              <label for="el-model-select" class="sub-lbl">محرّك الصوت:</label>
              <select id="el-model-select" class="sleep-select full-w">
                ${ELEVENLABS_MODELS.map(
                  (m) => `<option value="${escapeHtml(m.id)}" ${elCfg.modelId === m.id ? 'selected' : ''}>${escapeHtml(m.label)}</option>`
                ).join('')}
              </select>
            </div>

            <div class="voice-picker-block">
              <label for="el-voice1-select" class="sub-lbl">👩🏻 الراوية ١ (الأساسية — السرد والحكاية):</label>
              <div class="voice-picker-row">
                <select id="el-voice1-select" class="sleep-select full-w" ${!hasElKey ? 'disabled' : ''}>
                  ${renderVoiceOpts(elCfg.voiceId)}
                </select>
                <button type="button" id="el-preview1-btn" class="btn btn-soft voice-preview-btn" ${!hasElKey || elBusy ? 'disabled' : ''}>▶ جرّب</button>
              </div>
            </div>

            ${elCfg.multiVoice
              ? `
              <div class="voice-picker-block">
                <label for="el-voice2-select" class="sub-lbl">🎭 الصوت ٢ (المشاهد، الحكايات، وحوار القهوة):</label>
                <div class="voice-picker-row">
                  <select id="el-voice2-select" class="sleep-select full-w" ${!hasElKey ? 'disabled' : ''}>
                    ${renderVoiceOpts(elCfg.voice2Id)}
                  </select>
                  <button type="button" id="el-preview2-btn" class="btn btn-soft voice-preview-btn" ${!hasElKey || elBusy ? 'disabled' : ''}>▶ جرّب</button>
                </div>
              </div>

              <div class="voice-picker-block">
                <label for="el-voice3-select" class="sub-lbl">💎 الصوت ٣ (اختياري — الاقتباس وملاحظة دودة القراءة):</label>
                <div class="voice-picker-row">
                  <select id="el-voice3-select" class="sleep-select full-w" ${!hasElKey ? 'disabled' : ''}>
                    ${renderVoiceOpts(elCfg.voice3Id, 'تلقائي (يستخدم الصوت ٢)')}
                  </select>
                  <button type="button" id="el-preview3-btn" class="btn btn-soft voice-preview-btn" ${!hasElKey || !elCfg.voice3Id || elBusy ? 'disabled' : ''}>▶ جرّب</button>
                </div>
              </div>
            `
              : ''}

            <div class="studio-action-row">
              <button type="button" id="el-refresh-voices-btn" class="btn btn-soft" ${!hasElKey || elBusy ? 'disabled' : ''}>
                🔄 تحديث أصوات حسابي
              </button>
              <button type="button" id="el-load-library-btn" class="btn btn-primary" ${!hasElKey || elBusy ? 'disabled' : ''}>
                🇪🇬 جلب أصوات ستات مصري وعربي
              </button>
            </div>

            ${elSharedVoices.length > 0
              ? `
              <div class="shared-voices-wrap">
                <p class="sub-lbl">أصوات ستات عربي ومصري جاهزة من مكتبة ElevenLabs (${toArabicDigits(elSharedVoices.length)}):</p>
                <div class="shared-voices-list">
                  ${elSharedVoices
                    .map(
                      (sv, i) => `
                    <div class="shared-voice-item">
                      <div class="shared-voice-meta">
                        <strong>👩🏻 ${escapeHtml(sv.name)}</strong>
                        <small>${escapeHtml([sv.accent, sv.description].filter(Boolean).join(' · ').slice(0, 90) || 'صوت نسائي عربي')}</small>
                      </div>
                      <div class="shared-voice-actions">
                        ${sv.previewUrl ? `<button type="button" class="pill-btn" data-sv-preview="${i}">▶ عينة</button>` : ''}
                        <button type="button" class="pill-btn" data-sv-pick1="${i}">صوت ١</button>
                        <button type="button" class="pill-btn" data-sv-pick2="${i}">صوت ٢</button>
                        <button type="button" class="pill-btn" data-sv-pick3="${i}">صوت ٣</button>
                      </div>
                    </div>
                  `
                    )
                    .join('')}
                </div>
              </div>
            `
              : ''}

            <div class="studio-cache-row">
              <span class="muted-xs">💾 مقاطع محفوظة أوفلاين (بصفر رصيد): <strong id="el-cache-count">${toArabicDigits(elCacheCount)}</strong></span>
              <button type="button" id="el-clear-cache-btn" class="pill-btn">مسح الذاكرة</button>
            </div>
          </div>
        </section>

        <!-- METHOD 1: Instant In-App AI Book Generator -->
        <section class="card instant-ai-card">
          <div class="card-head">
            <h3>✨ الطريقة الأولى: اطلب أي كتاب فوراً هنا</h3>
            <span class="soft-badge">${hasKey ? 'مفتاحك محفوظ ✓' : 'مجاني بمفتاحك'}</span>
          </div>
          <p class="muted-xs">
            سمعت عن كتاب عربي أو إنجليزي وعايزه حالاً؟ اكتب اسمه هنا وهيجهز لك قراءة عميقة (~٢٠ دقيقة) + قعدة قهوة بالمصري + ٥ فصول صوتية ويتحفظ في مكتبتك فوراً!
          </p>

          <form id="instant-gen-form" class="wishlist-form-stack">
            <label for="ai-book-title" class="sr-only">اسم الكتاب</label>
            <input type="text" id="ai-book-title" class="text-input" placeholder="اكتب اسم الكتاب (إنجليزي أو عربي)…" required ${isGenerating ? 'disabled' : ''} />

            <div class="two-col-row">
              <input type="text" id="ai-book-author" class="text-input" placeholder="المؤلف (اختياري)…" ${isGenerating ? 'disabled' : ''} />
              <select id="ai-book-cat" class="sleep-select full-w" aria-label="التصنيف" ${isGenerating ? 'disabled' : ''}>
                <option value="arabic_fiction">روايات عربية 🌙</option>
                <option value="fiction">روايات عالمية ✨</option>
                <option value="espionage">مخابرات حقيقية 🕵️</option>
                <option value="stories">طرائف وواقع 😄</option>
                <option value="psychology">علم نفس وتفاوض</option>
                <option value="life">تطوير ذات وحياة</option>
              </select>
            </div>

            <label class="check-row">
              <input type="checkbox" id="ai-spoiler-free" checked ${isGenerating ? 'disabled' : ''} />
              <span>🛡️ بدون حرق النهاية (مثالي للروايات وقصص المخابرات)</span>
            </label>

            <details class="key-details" ${hasKey ? '' : 'open'}>
              <summary class="key-summary">🔑 إعداد مفتاح Gemini المجاني (يُحفظ على موبايلك فقط)</summary>
              <div class="key-box">
                <p class="muted-xs">
                  احصل على مفتاح مجاني من <bdi dir="ltr">aistudio.google.com/apikey</bdi> والصقه هنا مرة واحدة فقط. المفتاح لا يغادر جهازك ولا يُنسخ في النسخ الاحتياطي.
                </p>
                <div class="two-col-row">
                  <input type="password" id="gemini-key-input" class="text-input" placeholder="${hasKey ? '•••••••••••• (محفوظ على جهازك)' : 'الصق مفتاح Gemini API هنا…'}" autocomplete="off" />
                  <button type="button" id="save-key-btn" class="btn btn-soft">حفظ المفتاح</button>
                </div>
                ${hasKey ? '<button type="button" id="clear-key-btn" class="text-danger-btn">حذف المفتاح من الجهاز</button>' : ''}
              </div>
            </details>

            <button type="submit" id="instant-gen-btn" class="btn btn-primary btn-lg" ${isGenerating ? 'disabled' : ''}>
              ${isGenerating ? '⏳ جاري كتابة القراءة العميقة (~٢٠ ثانية)…' : '✨ جهّز الكتاب فوراً في مكتبتي'}
            </button>
          </form>

          ${customBooks.length > 0
            ? `
            <div class="custom-books-wrap">
              <p class="sub-lbl">كتب أضفتها فورياً (${toArabicDigits(customBooks.length)}):</p>
              <ul class="wishlist-items">
                ${customBooks
                  .map(
                    (cb) => `
                  <li class="wishlist-row">
                    <a href="#/book/${encodeURIComponent(cb.slug)}" class="custom-book-link">
                      <strong>${escapeHtml(cb.titleAr)}</strong>
                      <small>${ltr(cb.titleEn || '')}</small>
                    </a>
                    <button type="button" class="icon-btn-sm" data-del-custom="${escapeHtml(cb.slug)}" aria-label="حذف الكتاب المضاف">✕</button>
                  </li>
                `
                  )
                  .join('')}
              </ul>
            </div>
          `
            : ''}
        </section>

        <!-- METHOD 2: Wishlist to send to Antigravity for handcrafted 3D editions -->
        <section class="card">
          <div class="card-head">
            <h3>📚 الطريقة الثانية: قائمة «كتب نفسي فيها» (${toArabicDigits(wishlist.length)})</h3>
            ${wishlist.length > 0
              ? '<button type="button" id="copy-wishlist-btn" class="pill-btn">انسخ القائمة للـ AI</button>'
              : ''}
          </div>
          <p class="muted-xs">
            جمّع هنا أي كتب تسمع عنها أو ترشحها زميلتك، وانسخ القائمة بضغطة واحدة تبعتهالي في الشات أعملهملك بعمق كامل وأغلفة 3D مخصصة وأنشرهم لكل الأجهزة!
          </p>

          <form id="wishlist-form" class="wishlist-form">
            <label for="wish-title" class="sr-only">اسم الكتاب</label>
            <input type="text" id="wish-title" class="text-input" placeholder="اسم الكتاب (إنجليزي أو عربي)…" required />
            <label for="wish-author" class="sr-only">المؤلف (اختياري)</label>
            <input type="text" id="wish-author" class="text-input" placeholder="اسم المؤلف (اختياري)…" />
            <button type="submit" class="btn btn-soft">أضف للقائمة</button>
          </form>

          ${wishlist.length === 0
            ? `
            <div class="empty-mini">
              ${renderIllustration('empty-shelf', 'قائمة فارغة', 'empty-mini-illus')}
              <p>قائمة رغباتك فاضية حالياً — سجّل أي كتاب يخطر على بالك!</p>
            </div>
          `
            : `
            <ul class="wishlist-items">
              ${wishlist
                .map(
                  (item) => `
                <li class="wishlist-row">
                  <div>
                    <strong>${escapeHtml(item.title)}</strong>
                    ${item.author ? `<small>${escapeHtml(item.author)}</small>` : ''}
                  </div>
                  <button type="button" class="icon-btn-sm" data-del-wish="${escapeHtml(item.id)}" aria-label="حذف الكتاب">✕</button>
                </li>
              `
                )
                .join('')}
            </ul>
          `}
        </section>

        <!-- My Saved Notes -->
        <section class="card">
          <div class="card-head">
            <h3>✍️ ملاحظاتي (${toArabicDigits(noteEntries.length)})</h3>
          </div>
          ${noteEntries.length === 0
            ? '<p class="muted-xs">لسه ما كتبتش ملاحظات على أي كتاب — افتح أي كتاب واكتب أفكارك في آخر الصفحة.</p>'
            : `
            <div class="notes-overview-list">
              ${noteEntries
                .map(
                  (entry) => `
                <a href="#/book/${encodeURIComponent(entry.slug)}" class="note-overview-item">
                  <div class="note-ov-head">
                    <strong>${escapeHtml(entry.book.titleAr)}</strong>
                    <span class="en-sub">${ltr(entry.book.titleEn)}</span>
                  </div>
                  <p>${escapeHtml(entry.text.slice(0, 140))}${entry.text.length > 140 ? '…' : ''}</p>
                </a>
              `
                )
                .join('')}
            </div>
          `}
        </section>

        <!-- Backup & Restore -->
        <section class="card">
          <div class="card-head">
            <h3>💾 نسخ احتياطي واستعادة</h3>
          </div>
          <p class="muted-xs">بياناتك وملاحظاتك وكتبك المضافة محفوظة محلياً على جهازك فقط. احفظ نسخة كملف أو استعدها على جهاز تاني في أي وقت.</p>
          <div class="backup-actions">
            <button type="button" id="export-backup-btn" class="btn btn-soft">تنزيل نسخة احتياطية (JSON)</button>
            <label class="btn btn-soft file-btn">
              استعادة من ملف
              <input type="file" id="import-backup-input" accept=".json,application/json" hidden />
            </label>
          </div>
        </section>

        <!-- Reading Preferences & Install PWA -->
        <section class="card">
          <div class="card-head">
            <h3>⚙️ تفضيلات القراءة والتثبيت</h3>
          </div>

          <div class="pref-row">
            <span>المظهر</span>
            <div class="pref-pills">
              <button type="button" class="pill-btn ${state.prefs.theme === 'dark' ? 'active' : ''}" data-set-theme="dark">فخم ليلي</button>
              <button type="button" class="pill-btn ${state.prefs.theme === 'light' ? 'active' : ''}" data-set-theme="light">عاجي نهاري</button>
            </div>
          </div>

          <div class="pref-row">
            <span>حجم الخط</span>
            <div class="pref-pills">
              <button type="button" class="pill-btn ${state.prefs.fontSize === 'md' ? 'active' : ''}" data-set-font="md">مريح</button>
              <button type="button" class="pill-btn ${state.prefs.fontSize === 'lg' ? 'active' : ''}" data-set-font="lg">كبير</button>
              <button type="button" class="pill-btn ${state.prefs.fontSize === 'xl' ? 'active' : ''}" data-set-font="xl">كبير جداً</button>
            </div>
          </div>

          <div class="pref-row">
            <span>تثبيت التطبيق على الموبايل</span>
            ${installPrompt
              ? '<button type="button" id="install-pwa-btn" class="btn btn-primary btn-sm">تثبيت خلاصة</button>'
              : '<span class="muted-xs">على iPhone: زر المشاركة ← إضافة إلى الشاشة الرئيسية · على Android: القائمة ← تثبيت التطبيق</span>'}
          </div>
        </section>
      </section>
    `;

    /* ---------------- ElevenLabs Studio Handlers ---------------- */

    async function loadUserVoices(apiKeyOverride = '') {
      elBusy = true;
      draw();
      try {
        const list = await fetchAccountVoices(apiKeyOverride || getElevenLabsKey());
        elVoices = list;
        const cur = getElevenLabsConfig();
        if (!cur.voiceId && list.length) {
          const first = list[0];
          const second = list.find((v) => v.voiceId !== first.voiceId && v.gender === 'female') || list[1] || first;
          const third = list.find((v) => v.voiceId !== first.voiceId && v.voiceId !== second.voiceId && v.gender === 'female') || null;
          saveElevenLabsConfig({
            voiceId: first.voiceId,
            voiceName: first.name,
            voice2Id: second.voiceId,
            voice2Name: second.name,
            voice3Id: third ? third.voiceId : '',
            voice3Name: third ? third.name : '',
          });
        }
        showToast(`تم الربط بنجاح! جلبنا ${toArabicDigits(list.length)} صوت (الأولوية للستات 👩🏻) ✓`);
      } catch (err) {
        showToast(err?.message || 'تعذّر الاتصال بـ ElevenLabs.');
      } finally {
        elBusy = false;
        draw();
      }
    }

    container.querySelector('#el-save-btn')?.addEventListener('click', async () => {
      const val = (container.querySelector('#el-key-input')?.value || '').trim();
      const effectiveKey = val || getElevenLabsKey();
      if (!effectiveKey) {
        showToast('الصق مفتاح ElevenLabs API أولاً 🔑');
        return;
      }
      if (val) saveElevenLabsKey(val);
      await loadUserVoices(effectiveKey);
    });

    container.querySelector('#el-clear-btn')?.addEventListener('click', () => {
      stopPreviewAudio();
      saveElevenLabsKey('');
      elVoices = [];
      elSharedVoices = [];
      showToast('تم حذف مفتاح ElevenLabs من جهازك.');
      draw();
    });

    container.querySelector('#el-refresh-voices-btn')?.addEventListener('click', async () => {
      await loadUserVoices();
    });

    container.querySelector('#el-enabled-toggle')?.addEventListener('change', (e) => {
      saveElevenLabsConfig({ enabled: Boolean(e.target.checked) });
      showToast(e.target.checked ? 'تم تفعيل صوت ElevenLabs 🎙️' : 'تم التحويل مؤقتاً لصوت الموبايل.');
      draw();
    });

    container.querySelector('#el-multivoice-toggle')?.addEventListener('change', (e) => {
      saveElevenLabsConfig({ multiVoice: Boolean(e.target.checked) });
      showToast(e.target.checked ? 'تم تفعيل تعدّد الأصوات حسب جوّ الكتاب 🎭' : 'تم اختيار صوت واحد للكتاب.');
      draw();
    });

    container.querySelector('#el-emotion-select')?.addEventListener('change', (e) => {
      saveElevenLabsConfig({ emotionMode: e.target.value });
      showToast('تم تحديث إحساس الأداء والمشاعر 🎭');
    });

    container.querySelector('#el-model-select')?.addEventListener('change', (e) => {
      saveElevenLabsConfig({ modelId: e.target.value });
      showToast('تم تحديث محرّك الصوت ✓');
    });

    const bindVoiceSelect = (selId, idField, nameField) => {
      container.querySelector(selId)?.addEventListener('change', (e) => {
        const chosenId = e.target.value;
        const found = voiceOptions.find((v) => v.voiceId === chosenId);
        saveElevenLabsConfig({
          [idField]: chosenId,
          [nameField]: found ? found.name : '',
        });
        showToast(chosenId ? `تم اختيار الصوت: ${found?.name || ''}` : 'تم ضبط الصوت تلقائياً.');
        draw();
      });
    };
    bindVoiceSelect('#el-voice1-select', 'voiceId', 'voiceName');
    bindVoiceSelect('#el-voice2-select', 'voice2Id', 'voice2Name');
    bindVoiceSelect('#el-voice3-select', 'voice3Id', 'voice3Name');

    async function previewArabicVoice(voiceId, sampleText) {
      if (!voiceId) {
        showToast('اختر صوتاً أولاً.');
        return;
      }
      stopPreviewAudio();
      const player = new Audio();
      player.playsInline = true;
      previewAudio = player;
      showToast('⏳ جاري تجهيز عيّنة عربية بالمشاعر…');
      try {
        const res = await synthesizeElevenLabsClip({
          text: sampleText,
          voiceId,
          role: 'coffee',
        });
        const url = URL.createObjectURL(res.blob);
        player.src = url;
        player.onended = () => URL.revokeObjectURL(url);
        await player.play();
        elCacheCount = await getAudioCacheCount();
        const badge = container.querySelector('#el-cache-count');
        if (badge) badge.textContent = toArabicDigits(elCacheCount);
      } catch (err) {
        showToast(err?.message || 'تعذّر تشغيل العيّنة.');
      }
    }

    container.querySelector('#el-preview1-btn')?.addEventListener('click', () => {
      const cfg = getElevenLabsConfig();
      previewArabicVoice(
        cfg.voiceId,
        'أهلاً بك في خلاصة! جهّز قهوتك، لأن حكاية النهاردة مليانة تفاصيل ومشاعر مش هتقدر تسيبها!'
      );
    });

    container.querySelector('#el-preview2-btn')?.addEventListener('click', () => {
      const cfg = getElevenLabsConfig();
      previewArabicVoice(
        cfg.voice2Id,
        'واستنى بقى المفاجأة اللي قلبت القصة كلها رأساً على عقب… تخيّل اللي حصل في المشهد ده!'
      );
    });

    container.querySelector('#el-preview3-btn')?.addEventListener('click', () => {
      const cfg = getElevenLabsConfig();
      previewArabicVoice(
        cfg.voice3Id,
        'الجميل فعلاً في الرواية دي إنك بعد ما تخلصها، بتفضل تفكّر في أبطالها لأيام طويلة.'
      );
    });

    container.querySelector('#el-load-library-btn')?.addEventListener('click', async () => {
      elBusy = true;
      draw();
      try {
        elSharedVoices = await fetchArabicFemaleLibraryVoices();
        if (!elSharedVoices.length) {
          showToast('لم نجد أصواتاً في المكتبة المشتركة حالياً.');
        } else {
          showToast(`جلبنا ${toArabicDigits(elSharedVoices.length)} صوت نسائي عربي ومصري! اسمع العيّنة واختار 🇪🇬`);
        }
      } catch (err) {
        showToast(err?.message || 'تعذّر تصفّح مكتبة الأصوات العربية.');
      } finally {
        elBusy = false;
        draw();
      }
    });

    container.querySelectorAll('[data-sv-preview]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const sv = elSharedVoices[Number(btn.dataset.svPreview)];
        if (!sv?.previewUrl) return;
        stopPreviewAudio();
        previewAudio = new Audio(sv.previewUrl);
        previewAudio.playsInline = true;
        previewAudio.play().catch(() => showToast('اضغط مرة أخرى لسماع العيّنة.'));
        showToast(`🎧 عيّنة مجانية: ${sv.name}`);
      });
    });

    const bindSharedPick = (attr, idField, nameField, slotLabel) => {
      container.querySelectorAll(`[${attr}]`).forEach((btn) => {
        btn.addEventListener('click', async () => {
          const sv = elSharedVoices[Number(btn.getAttribute(attr))];
          if (!sv) return;
          elBusy = true;
          draw();
          try {
            const addedId = await addSharedVoiceToAccount({
              publicOwnerId: sv.publicOwnerId,
              voiceId: sv.voiceId,
              name: sv.name,
            });
            saveElevenLabsConfig({
              [idField]: addedId,
              [nameField]: sv.name,
              ...(slotLabel !== '١' ? { multiVoice: true } : {}),
            });
            if (!elVoices.some((v) => v.voiceId === addedId)) {
              elVoices = [{ voiceId: addedId, name: sv.name, gender: 'female', accent: sv.accent || 'Arabic' }, ...elVoices];
            }
            showToast(`تم تعيين «${sv.name}» كصوت ${slotLabel} ✓`);
          } catch (err) {
            showToast(err?.message || 'تعذّر إضافة الصوت لحسابك.');
          } finally {
            elBusy = false;
            draw();
          }
        });
      });
    };
    bindSharedPick('data-sv-pick1', 'voiceId', 'voiceName', '١');
    bindSharedPick('data-sv-pick2', 'voice2Id', 'voice2Name', '٢');
    bindSharedPick('data-sv-pick3', 'voice3Id', 'voice3Name', '٣');

    container.querySelector('#el-clear-cache-btn')?.addEventListener('click', async () => {
      await clearAudioCache();
      elCacheCount = 0;
      showToast('تم مسح المقاطع الصوتية المؤقتة ✓');
      draw();
    });

    /* ---------------- Gemini Book Generator & Space Handlers ---------------- */

    // Save / Clear Gemini key
    container.querySelector('#save-key-btn')?.addEventListener('click', () => {
      const inp = container.querySelector('#gemini-key-input');
      const val = (inp?.value || '').trim();
      if (!val) {
        showToast('الصق مفتاح Gemini API أولاً.');
        return;
      }
      saveGeminiKey(val);
      showToast('تم حفظ المفتاح على جهازك فقط ✓');
      draw();
    });

    container.querySelector('#clear-key-btn')?.addEventListener('click', () => {
      saveGeminiKey('');
      showToast('تم حذف المفتاح من جهازك.');
      draw();
    });

    // Instant Generate Book
    container.querySelector('#instant-gen-form')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (isGenerating) return;
      const title = container.querySelector('#ai-book-title')?.value?.trim();
      const author = container.querySelector('#ai-book-author')?.value?.trim() || '';
      const category = container.querySelector('#ai-book-cat')?.value || 'fiction';
      const spoilerFree = Boolean(container.querySelector('#ai-spoiler-free')?.checked);
      const typedKey = container.querySelector('#gemini-key-input')?.value?.trim();
      if (typedKey) saveGeminiKey(typedKey);

      const apiKey = typedKey || getSavedGeminiKey();
      if (!apiKey) {
        showToast('أضف مفتاح Gemini المجاني في الخانة أعلاه أولاً 🔑');
        return;
      }
      if (!title) return;

      isGenerating = true;
      draw();
      try {
        const book = await generateBookWithGemini({ apiKey, title, author, category, spoilerFree });
        store.addCustomBook(book);
        showToast(`تم تجهيز «${book.titleAr}» وحفظه في مكتبتك! ✨`);
        navigateTo(`#/book/${encodeURIComponent(book.slug)}`);
      } catch (err) {
        showToast(err?.message || 'حدث خطأ أثناء توليد الكتاب.');
      } finally {
        isGenerating = false;
        draw();
      }
    });

    // Delete custom generated book
    container.querySelectorAll('[data-del-custom]').forEach((btn) => {
      btn.addEventListener('click', () => {
        store.removeCustomBook(btn.dataset.delCustom);
        showToast('تم حذف الكتاب من مكتبتك.');
        draw();
      });
    });

    // Wishlist add
    container.querySelector('#wishlist-form')?.addEventListener('submit', (e) => {
      e.preventDefault();
      const titleInput = container.querySelector('#wish-title');
      const authorInput = container.querySelector('#wish-author');
      if (store.addWishlistItem(titleInput.value, authorInput.value)) {
        showToast('تمت إضافة الكتاب لقائمة رغباتك ✓');
        draw();
      }
    });

    // Wishlist delete
    container.querySelectorAll('[data-del-wish]').forEach((btn) => {
      btn.addEventListener('click', () => {
        store.removeWishlistItem(btn.dataset.delWish);
        showToast('تم الحذف من القائمة.');
        draw();
      });
    });

    // Copy wishlist for AI
    container.querySelector('#copy-wishlist-btn')?.addEventListener('click', async () => {
      const text = buildWishlistPromptText(store.getState().wishlist);
      const res = await shareOrCopy({ title: 'قائمة كتب خلاصة', text });
      if (res === 'copied') showToast('تم نسخ القائمة! الصقها في الشات لأكتبها لك بأغلفة 3D 📋');
    });

    // Backup export
    container.querySelector('#export-backup-btn')?.addEventListener('click', () => {
      const json = store.exportBackupJson();
      const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `khulasa-backup-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      showToast('تم تنزيل النسخة الاحتياطية ✓');
    });

    // Backup restore
    container.querySelector('#import-backup-input')?.addEventListener('change', async (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      try {
        const text = await file.text();
        store.importBackupJson(text);
        applyPrefs();
        showToast('تمت استعادة بياناتك وملاحظاتك بنجاح ✓');
        draw();
      } catch (err) {
        showToast(err.message || 'تعذّر قراءة ملف النسخة الاحتياطية.');
      }
    });

    // Theme & font toggles
    container.querySelectorAll('[data-set-theme]').forEach((btn) => {
      btn.addEventListener('click', () => {
        store.updatePrefs({ theme: btn.dataset.setTheme });
        applyPrefs();
        draw();
      });
    });

    container.querySelectorAll('[data-set-font]').forEach((btn) => {
      btn.addEventListener('click', () => {
        store.updatePrefs({ fontSize: btn.dataset.setFont });
        applyPrefs();
        draw();
      });
    });

    // PWA install button
    container.querySelector('#install-pwa-btn')?.addEventListener('click', async () => {
      const promptEv = getDeferredInstall?.();
      if (!promptEv) return;
      promptEv.prompt();
      await promptEv.userChoice;
      draw();
    });
  }

  draw();
}
