import { toArabicDigits, ltr, escapeHtml, formatMinutes, formatSpeed } from '../format.js';
import { store } from '../store.js';
import { audio, AUDIO_SPEEDS } from '../audio.js';
import { getBookAudioProfile, buildBookSectionQueue, isElevenLabsReady, getElevenLabsConfig } from '../elevenlabs.js';
import { renderIllustration } from '../illustrations.js';
import { buildBookWhatsAppText, buildDiscussionShareText, buildBookShareUrl, shareOrCopy } from '../share.js';

function renderParagraphs(text, cls = '') {
  return String(text || '')
    .split(/\n+/)
    .map((p) => p.trim())
    .filter(Boolean)
    .map((p) => `<p class="${cls}">${escapeHtml(p)}</p>`)
    .join('');
}

export async function renderBookView(container, { slug, params, loadBook, showToast }) {
  const book = await loadBook(slug);
  if (!book) {
    container.innerHTML = `
      <div class="empty-card">
        <h3>الكتاب غير موجود</h3>
        <a href="#/library" class="btn btn-primary">العودة للمكتبة</a>
      </div>
    `;
    return;
  }

  store.setCurrentBook(book.slug);

  let activeTab = ['deep', 'coffee', 'episodes'].includes(params?.tab) ? params.tab : 'deep';
  let activeEp = Number(params?.ep) || 1;
  const state = store.getState();
  const isFinished = state.finishedBooks.includes(book.slug);
  const showTerms = state.prefs.showEnglishTerms !== false;
  const audioStatus = audio.getStatus();
  const audioProfile = getBookAudioProfile(book);
  const elReady = isElevenLabsReady();
  const elCfg = getElevenLabsConfig();
  const elVoiceSummary = elReady
    ? elCfg.multiVoice && elCfg.voice2Id
      ? `🎙️ ElevenLabs (${elCfg.voice3Id ? '٣ أصوات' : 'صوتان'}: ${escapeHtml(elCfg.voiceName || 'الراوية ١')} + ${escapeHtml(elCfg.voice2Name || 'الراوية ٢')}${elCfg.voice3Id ? ` + ${escapeHtml(elCfg.voice3Name || 'الصوت ٣')}` : ''})`
      : `🎙️ ElevenLabs (${escapeHtml(elCfg.voiceName || 'صوت نسائي طبيعي')})`
    : '';

  container.innerHTML = `
    <article class="page-stack book-page" style="--book-accent: ${escapeHtml(book.accentColor)}">
      <div class="book-topbar-nav">
        <a href="#/library" class="back-btn" aria-label="العودة للمكتبة">→ المكتبة</a>
        <div class="book-top-actions">
          <button type="button" id="share-book-btn" class="btn btn-soft btn-sm">شارك الكتاب</button>
        </div>
      </div>

      <!-- Luxury Full-Bleed 3D Book Showcase -->
      <header class="book-hero">
        <div class="book-hero-art-bleed">
          ${renderIllustration(book.coverKey, book.titleAr, 'book-header-illus-bleed')}
          <div class="hero-scrim"></div>
          <span class="rarity-pill">💎 ${escapeHtml(book.rarityLabelAr)}</span>
          <span class="duration-pill">⏱ ${formatMinutes(book.readingMinutes)} قراءة عميقة</span>
        </div>
        <div class="book-hero-info">
          <span class="cat-tag">${escapeHtml(book.categoryLabelAr)}</span>
          <h1 class="book-title-ar">${escapeHtml(book.titleAr)}</h1>
          <p class="book-title-en">${ltr(book.titleEn)}</p>
          <p class="book-meta-line">
            ${ltr(book.author)} · ${toArabicDigits(book.year)} · ٥ فصول متعمّقة + قعدة قهوة
          </p>
          <p class="book-hook-lead">${escapeHtml(book.hookAr)}</p>
        </div>
      </header>

      <!-- Anti-Spoiler Shield for novels & thrillers -->
      ${book.spoilerFree
        ? `
        <div class="spoiler-shield">
          <strong>🛡️ قراءة بدون حرق النهاية</strong>
          <span>غُص في عالم القصة والشخصيات والأجواء بدون ما نحرق لك المفاجأة الأخيرة لو قررت تقرأها أو تسمعها كاملة!</span>
        </div>
      `
        : ''}

      <!-- Bookworm Colleague Spotlight Note -->
      ${book.bookwormNote
        ? `
        <section class="critic-card">
          <div class="critic-label">💎 ليه الكتاب ده هيبهر دودة القراءة؟</div>
          <p>${escapeHtml(book.bookwormNote)}</p>
        </section>
      `
        : ''}

      <!-- Storytel 1-line Verdict -->
      <section class="verdict-card ${book.storytelVerdict.worthFull ? 'worth-yes' : 'worth-no'}">
        <div class="verdict-head">
          <span class="verdict-badge">
            ${book.storytelVerdict.worthFull ? '🎧 يستاهل Storytel كامل: نعم' : '✦ يستاهل Storytel كامل؟ القراءة العميقة هنا كافية'}
          </span>
        </div>
        <p>${escapeHtml(book.storytelVerdict.reasonAr)}</p>
      </section>

      <!-- Built-in Audio Listen Bar -->
      <section class="card listen-card" aria-label="الاستماع للكتاب">
        <div class="listen-head">
          <div>
            <h3>🎧 استمع للكتاب بالسماعات</h3>
            <p class="muted-xs" id="audio-hint">
              ${elReady
                ? `${elVoiceSummary} · ${escapeHtml(audioProfile.badgeAr)}`
                : audioStatus.supported
                  ? 'شغّل القسم الحالي أو الكتاب كله — أو فعّل ElevenLabs لصوت ست درامي حي بأكثر من صوت!'
                  : 'المتصفح الحالي لا يدعم القراءة الصوتية — يمكنك الاستمتاع بالقراءة العميقة بسلاسة.'}
            </p>
            ${elReady
              ? `<p class="audio-cast-note">${escapeHtml(audioProfile.castNoteAr)}</p>`
              : `<a href="#/space" class="audio-studio-cta">🎙️ فعّل صوت ست طبيعي ومشاعر بـ ElevenLabs ←</a>`}
          </div>
        </div>
        <div class="listen-controls">
          <button type="button" id="listen-current-btn" class="btn btn-primary">▶ اسمع القسم ده</button>
          <button type="button" id="listen-all-btn" class="btn btn-soft">اسمع الكتاب كله</button>
        </div>
        <div class="listen-subcontrols">
          <div class="speed-group" role="group" aria-label="سرعة الصوت">
            <span class="sub-lbl">السرعة:</span>
            ${AUDIO_SPEEDS.map(
              (spd) => `
              <button type="button" class="pill-btn ${Math.abs(audioStatus.rate - spd) < 0.05 ? 'active' : ''}" data-speed="${spd}">
                ${formatSpeed(spd)}
              </button>
            `
            ).join('')}
          </div>
          <div class="sleep-group">
            <label for="sleep-select" class="sub-lbl">مؤقّت نوم:</label>
            <select id="sleep-select" class="sleep-select">
              <option value="0" ${audioStatus.sleepMinutes === 0 ? 'selected' : ''}>بدون</option>
              <option value="10" ${audioStatus.sleepMinutes === 10 ? 'selected' : ''}>١٠ دقائق</option>
              <option value="20" ${audioStatus.sleepMinutes === 20 ? 'selected' : ''}>٢٠ دقيقة</option>
              <option value="30" ${audioStatus.sleepMinutes === 30 ? 'selected' : ''}>٣٠ دقيقة</option>
            </select>
          </div>
        </div>
      </section>

      <!-- 3 Rich Reading Mode Tabs -->
      <div class="segmented-tabs" role="tablist" aria-label="أسلوب القراءة">
        <button type="button" class="seg-tab ${activeTab === 'deep' ? 'active' : ''}" data-tab="deep" role="tab" aria-selected="${activeTab === 'deep'}">
          القراءة العميقة
        </button>
        <button type="button" class="seg-tab ${activeTab === 'coffee' ? 'active' : ''}" data-tab="coffee" role="tab" aria-selected="${activeTab === 'coffee'}">
          قعدة قهوة
        </button>
        <button type="button" class="seg-tab ${activeTab === 'episodes' ? 'active' : ''}" data-tab="episodes" role="tab" aria-selected="${activeTab === 'episodes'}">
          ٥ فصول صوتية
        </button>
      </div>

      <!-- Dynamic Reading Content Container -->
      <section id="book-tab-panel" class="reading-panel"></section>

      <!-- Optional English Terms with persistent toggle -->
      <section class="card terms-card">
        <div class="card-head">
          <h3>مصطلحات إنجليزي مهمة من الكتاب</h3>
          <button type="button" id="toggle-terms-btn" class="pill-btn" aria-expanded="${showTerms}">
            ${showTerms ? 'إخفاء' : 'إظهار'}
          </button>
        </div>
        <div id="terms-list" class="terms-list" ${showTerms ? '' : 'hidden'}>
          ${book.englishTerms
            .map(
              (t) => `
            <div class="term-item">
              <div class="term-en">${ltr(t.term)}</div>
              <div class="term-ar">${escapeHtml(t.meaningAr)}</div>
            </div>
          `
            )
            .join('')}
        </div>
      </section>

      <!-- Coffee Discussion Questions for Colleague -->
      <section class="card discuss-card">
        <div class="card-head">
          <h3>☕ ٣ أسئلة للنقاش على قهوة</h3>
          <button type="button" id="share-discuss-btn" class="pill-btn">نسخ لواتساب</button>
        </div>
        <p class="muted-xs">ابعتهم لزميلتك بعد ما تقرأوا الكتاب وشوفوا النقاش هيروح فين!</p>
        <ol class="discuss-list">
          ${book.discussionQuestions.map((q) => `<li>${escapeHtml(q)}</li>`).join('')}
        </ol>
      </section>

      <!-- My Personal Notes per Book -->
      <section class="card notes-card">
        <div class="card-head">
          <h3>ملاحظاتي على الكتاب</h3>
          <span id="note-status" class="muted-xs">تُحفظ تلقائياً على جهازك</span>
        </div>
        <label for="book-note-input" class="sr-only">اكتب ملاحظاتك هنا</label>
        <textarea
          id="book-note-input"
          class="note-textarea"
          rows="4"
          placeholder="اكتب فكرة عجبتك، جملة عايز تفتكرها، أو رأيك بعد ما خلصت…"
        >${escapeHtml(store.getNote(book.slug))}</textarea>
      </section>

      <!-- Finish Book & Share Footer -->
      <div class="book-footer-actions">
        <button type="button" id="toggle-finish-btn" class="btn ${isFinished ? 'btn-soft' : 'btn-primary'} btn-lg">
          ${isFinished ? '✓ تم إنجاز الكتاب (اضغط للإلغاء)' : 'علّم الكتاب كمكتمل ✓'}
        </button>
        <button type="button" id="share-book-btn-bottom" class="btn btn-soft btn-lg">
          شارك مع زميلتك على واتساب
        </button>
      </div>
    </article>
  `;

  const panel = container.querySelector('#book-tab-panel');

  function renderTabContent() {
    const latestDone = new Set(store.getState().completedEpisodes[book.slug] || []);

    if (activeTab === 'deep') {
      const ds = book.deepSummary;
      panel.innerHTML = `
        <div class="prose-stack">
          <div class="prose-intro-wrap">
            ${renderParagraphs(ds.intro, 'prose-intro')}
          </div>

          <h2 class="prose-h2">✦ محاور الكتاب العميقة</h2>
          <div class="idea-cards">
            ${ds.mainIdeas
              .map(
                (idea, idx) => `
              <div class="idea-card">
                <div class="idea-num">${toArabicDigits(idx + 1)}</div>
                <div>
                  <h3>${escapeHtml(idea.title)}</h3>
                  ${renderParagraphs(idea.body)}
                </div>
              </div>
            `
              )
              .join('')}
          </div>

          <h2 class="prose-h2">✦ قصص وتجارب ومشاهد لا تُنسى</h2>
          <div class="story-cards">
            ${ds.storiesAndExamples
              .map(
                (st) => `
              <div class="story-card">
                <h3>${escapeHtml(st.title)}</h3>
                ${renderParagraphs(st.body)}
              </div>
            `
              )
              .join('')}
          </div>

          <h2 class="prose-h2">✦ خطوات وتأملات عملية</h2>
          <ul class="steps-list">
            ${ds.practicalSteps.map((step) => `<li>${escapeHtml(step)}</li>`).join('')}
          </ul>

          ${ds.shortQuote
            ? `
            <blockquote class="book-quote">
              <p class="quote-en">${ltr(ds.shortQuote.textEn)}</p>
              <p class="quote-ar">${escapeHtml(ds.shortQuote.textAr)}</p>
              <cite class="quote-src">— ${escapeHtml(ds.shortQuote.source)}</cite>
            </blockquote>
          `
            : ''}
        </div>
      `;
    } else if (activeTab === 'coffee') {
      panel.innerHTML = `
        <div class="coffee-card">
          <div class="coffee-badge">☕ قعدة قهوة مطوّلة بالعامية المصرية</div>
          <div class="prose-stack">
            ${book.egyptianCoffee.map((p) => `<p class="coffee-para">${escapeHtml(p)}</p>`).join('')}
          </div>
        </div>
      `;
    } else {
      panel.innerHTML = `
        <div class="episodes-stack">
          <p class="muted-xs">٥ فصول غنية — حوالي ٤ دقائق لكل فصل (~٢٠ دقيقة استماع متواصل). اضغط على أي فصل أو اسمعهم ورا بعض.</p>
          ${book.episodes
            .map((ep) => {
              const isDone = latestDone.has(ep.number);
              const isOpen = ep.number === activeEp;
              return `
              <div class="episode-card ${isOpen ? 'open' : ''} ${isDone ? 'done' : ''}" data-ep="${ep.number}">
                <button type="button" class="episode-header" data-toggle-ep="${ep.number}" aria-expanded="${isOpen}">
                  <span class="ep-num-badge">${isDone ? '✓' : toArabicDigits(ep.number)}</span>
                  <span class="ep-head-text">
                    <strong>${escapeHtml(ep.title)}</strong>
                    <small>الفصل ${toArabicDigits(ep.number)} · ${formatMinutes(ep.minutes)}</small>
                  </span>
                  <span class="ep-chevron" aria-hidden="true">${isOpen ? '−' : '+'}</span>
                </button>
                <div class="episode-body" ${isOpen ? '' : 'hidden'}>
                  ${renderParagraphs(ep.body)}
                  <div class="ep-actions">
                    <button type="button" class="btn btn-soft btn-sm" data-play-ep="${ep.number}">🎧 اسمع الفصل</button>
                    <button type="button" class="btn ${isDone ? 'btn-soft' : 'btn-primary'} btn-sm" data-done-ep="${ep.number}">
                      ${isDone ? '✓ تم الفصل' : 'علّمه كمكتمل'}
                    </button>
                  </div>
                </div>
              </div>
            `;
            })
            .join('')}
        </div>
      `;
    }
  }

  function getCurrentSectionAudioItems() {
    return buildBookSectionQueue(book, activeTab, activeEp);
  }

  function getFullBookAudioItems() {
    return buildBookSectionQueue(book, 'full', activeEp);
  }

  // Tab switching
  container.querySelectorAll('.seg-tab').forEach((btn) => {
    btn.addEventListener('click', () => {
      activeTab = btn.dataset.tab;
      container.querySelectorAll('.seg-tab').forEach((t) => {
        const isSel = t.dataset.tab === activeTab;
        t.classList.toggle('active', isSel);
        t.setAttribute('aria-selected', String(isSel));
      });
      renderTabContent();
    });
  });

  // Episode interactions
  panel.addEventListener('click', (e) => {
    const toggleBtn = e.target.closest('[data-toggle-ep]');
    if (toggleBtn) {
      const num = Number(toggleBtn.dataset.toggleEp);
      activeEp = activeEp === num ? 0 : num;
      renderTabContent();
      return;
    }
    const playBtn = e.target.closest('[data-play-ep]');
    if (playBtn) {
      const num = Number(playBtn.dataset.playEp);
      const ep = book.episodes.find((item) => item.number === num);
      if (ep) {
        const ok = audio.playQueue({
          bookSlug: book.slug,
          title: book.titleAr,
          items: buildBookSectionQueue(book, 'episodes', num),
        });
        showToast(ok ? `جاري تشغيل الفصل ${toArabicDigits(ep.number)} 🎧` : 'القراءة الصوتية غير مدعومة في هذا المتصفح.');
      }
      return;
    }
    const doneBtn = e.target.closest('[data-done-ep]');
    if (doneBtn) {
      const num = Number(doneBtn.dataset.doneEp);
      const marked = store.toggleEpisodeDone(book.slug, num);
      showToast(marked ? `أحسنت! تم إنجاز الفصل ${toArabicDigits(num)} ✓` : 'تم إلغاء علامة الإتمام.');
      if (marked && num < book.episodes.length) {
        activeEp = num + 1;
      }
      renderTabContent();
    }
  });

  // Listen controls
  container.querySelector('#listen-current-btn')?.addEventListener('click', () => {
    const ok = audio.playQueue({ bookSlug: book.slug, title: book.titleAr, items: getCurrentSectionAudioItems() });
    showToast(ok ? 'بدأ الاستماع 🎧' : 'المتصفح الحالي لا يدعم القراءة الصوتية.');
  });

  container.querySelector('#listen-all-btn')?.addEventListener('click', () => {
    const ok = audio.playQueue({ bookSlug: book.slug, title: book.titleAr, items: getFullBookAudioItems() });
    showToast(ok ? 'بدأ التشغيل المتواصل للكتاب كله 🎧' : 'المتصفح الحالي لا يدعم القراءة الصوتية.');
  });

  container.querySelectorAll('[data-speed]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const spd = Number(btn.dataset.speed);
      audio.setRate(spd);
      container.querySelectorAll('[data-speed]').forEach((b) =>
        b.classList.toggle('active', Math.abs(Number(b.dataset.speed) - spd) < 0.05)
      );
      showToast(`سرعة الصوت: ${formatSpeed(spd)}`);
    });
  });

  container.querySelector('#sleep-select')?.addEventListener('change', (e) => {
    const mins = Number(e.target.value);
    audio.setSleepTimer(mins);
    showToast(mins > 0 ? `سيتوقف الصوت تلقائياً بعد ${formatMinutes(mins)}` : 'تم إيقاف مؤقّت النوم');
  });

  // English terms toggle
  const termsBtn = container.querySelector('#toggle-terms-btn');
  const termsList = container.querySelector('#terms-list');
  termsBtn?.addEventListener('click', () => {
    const next = termsList.hidden;
    termsList.hidden = !next;
    termsBtn.textContent = next ? 'إخفاء' : 'إظهار';
    termsBtn.setAttribute('aria-expanded', String(next));
    store.updatePrefs({ showEnglishTerms: next });
  });

  // Share buttons
  const handleShareBook = async () => {
    const res = await shareOrCopy({
      title: `خلاصة: ${book.titleAr}`,
      text: buildBookWhatsAppText(book),
      url: buildBookShareUrl(book.slug),
    });
    if (res === 'copied') showToast('تم نسخ كارت الكتاب لواتساب! 📋');
    else if (res === 'shared') showToast('تمت المشاركة بنجاح ✓');
  };
  container.querySelector('#share-book-btn')?.addEventListener('click', handleShareBook);
  container.querySelector('#share-book-btn-bottom')?.addEventListener('click', handleShareBook);

  container.querySelector('#share-discuss-btn')?.addEventListener('click', async () => {
    const res = await shareOrCopy({
      title: `أسئلة نقاش: ${book.titleAr}`,
      text: buildDiscussionShareText(book),
      url: buildBookShareUrl(book.slug),
    });
    if (res === 'copied') showToast('تم نسخ أسئلة النقاش لواتساب! ☕');
  });

  // Notes autosave
  const noteInput = container.querySelector('#book-note-input');
  const noteStatus = container.querySelector('#note-status');
  let saveTimer;
  noteInput?.addEventListener('input', () => {
    clearTimeout(saveTimer);
    noteStatus.textContent = 'جاري الحفظ…';
    saveTimer = setTimeout(() => {
      store.setNote(book.slug, noteInput.value);
      noteStatus.textContent = 'تم الحفظ على جهازك ✓';
    }, 300);
  });

  // Mark book finished
  const finishBtn = container.querySelector('#toggle-finish-btn');
  finishBtn?.addEventListener('click', () => {
    const nowDone = store.toggleBookFinished(book.slug);
    finishBtn.textContent = nowDone ? '✓ تم إنجاز الكتاب (اضغط للإلغاء)' : 'علّم الكتاب كمكتمل ✓';
    finishBtn.className = `btn ${nowDone ? 'btn-soft' : 'btn-primary'} btn-lg`;
    showToast(nowDone ? 'رائع! أُضيف الكتاب لقائمة كتبك المنجزة ✓' : 'تمت إزالة علامة الإنجاز.');
  });

  renderTabContent();
}
