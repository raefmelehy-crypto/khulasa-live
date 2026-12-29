import { toArabicDigits, escapeHtml, ltr } from '../format.js';
import { store } from '../store.js';
import { renderIllustration } from '../illustrations.js';
import { buildWishlistPromptText, shareOrCopy } from '../share.js';

export function renderSpaceView(container, { index, showToast, applyPrefs, getDeferredInstall }) {
  function draw() {
    const state = store.getState();
    const wishlist = state.wishlist || [];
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
          <p class="eyebrow">ملاحظاتك ورغباتك وإعداداتك</p>
          <h1 class="page-title">مساحتي</h1>
        </div>

        <!-- Wishlist: Books I Want -->
        <section class="card">
          <div class="card-head">
            <h3>📚 كتب نفسي فيها (${toArabicDigits(wishlist.length)})</h3>
            ${wishlist.length > 0
              ? '<button type="button" id="copy-wishlist-btn" class="pill-btn">انسخ القائمة للـ AI</button>'
              : ''}
          </div>
          <p class="muted-xs">أضف أي كتاب إنجليزي أو عربي نفسك فيه (أو رشحته لك زميلتك)، وانسخ القائمة بضغطة تبعتهالي أكتبهملك.</p>

          <form id="wishlist-form" class="wishlist-form">
            <label for="wish-title" class="sr-only">اسم الكتاب</label>
            <input type="text" id="wish-title" class="text-input" placeholder="اسم الكتاب (إنجليزي أو عربي)…" required />
            <label for="wish-author" class="sr-only">المؤلف (اختياري)</label>
            <input type="text" id="wish-author" class="text-input" placeholder="اسم المؤلف (اختياري)…" />
            <button type="submit" class="btn btn-primary">أضف للقائمة</button>
          </form>

          ${wishlist.length === 0
            ? `
            <div class="empty-mini">
              ${renderIllustration('empty-shelf', 'قائمة فارغة', 'empty-mini-illus')}
              <p>قائمتك فاضية حالياً — أضف أول كتاب يخطر على بالك!</p>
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
          <p class="muted-xs">بياناتك وملاحظاتك محفوظة محلياً على جهازك فقط. احفظ نسخة كملف أو استعدها على جهاز تاني في أي وقت.</p>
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
              <button type="button" class="pill-btn ${state.prefs.theme === 'light' ? 'active' : ''}" data-set-theme="light">نهاري دافئ</button>
              <button type="button" class="pill-btn ${state.prefs.theme === 'dark' ? 'active' : ''}" data-set-theme="dark">ليلي مريح</button>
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
      if (res === 'copied') showToast('تم نسخ القائمة! الصقها في شات جديد لأكتبها لك 📋');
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
