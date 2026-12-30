import { toArabicDigits, escapeHtml, ltr } from '../format.js';
import { store } from '../store.js';
import { renderIllustration } from '../illustrations.js';
import { buildWishlistPromptText, shareOrCopy } from '../share.js';
import { generateBookWithGemini, getSavedGeminiKey, saveGeminiKey } from '../aiGenerator.js';
import { navigateTo } from '../router.js';

export function renderSpaceView(container, { index, showToast, applyPrefs, getDeferredInstall }) {
  let isGenerating = false;

  function draw() {
    const state = store.getState();
    const wishlist = state.wishlist || [];
    const customBooks = state.customBooks || [];
    const hasKey = Boolean(getSavedGeminiKey());
    const noteEntries = Object.entries(state.notes || {})
      .map(([slug, obj]) => ({
        slug,
        text: obj.text,
        book: index.find((b) => b.slug === slug),
      }))
      .filter((e) => e.book && e.text.trim());

    const installPrompt = getDeferredInstall ? getDeferredInstall() : null;

    container.innerHTML = `
      <section class="page-stack">
        <div class="greeting-header">
          <p class="eyebrow">✦ أضف أي كتاب جديد بالطريقة اللي تريحك</p>
          <h1 class="page-title">مساحتي</h1>
        </div>

        <!-- METHOD 2: Instant In-App AI Book Generator -->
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

        <!-- METHOD 1: Wishlist to send to Antigravity for handcrafted 3D editions -->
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
