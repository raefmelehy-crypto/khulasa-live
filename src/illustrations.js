/**
 * Renders bespoke Cinema4D/Octane 3D illustrations (WebP or user Nano Banana PNGs)
 * discovered at build time, with a clean tactile SVG fallback if an asset is missing.
 */
const AVAILABLE_ART = {
  "book-a-short-stay-in-hell": "./illustrations/book-a-short-stay-in-hell.webp",
  "book-die-with-zero": "./illustrations/book-die-with-zero.webp",
  "book-harry-august": "./illustrations/book-harry-august.webp",
  "book-housekeeper-and-professor": "./illustrations/book-housekeeper-and-professor.webp",
  "book-piranesi": "./illustrations/book-piranesi.webp",
  "book-sum-forty-tales": "./illustrations/book-sum-forty-tales.webp",
  "book-the-art-of-possibility": "./illustrations/book-the-art-of-possibility.webp",
  "book-the-comfort-crisis": "./illustrations/book-the-comfort-crisis.webp",
  "book-the-expectation-effect": "./illustrations/book-the-expectation-effect.webp",
  "book-the-scout-mindset": "./illustrations/book-the-scout-mindset.webp",
  "cat-arabic-fiction": "./illustrations/cat-arabic-fiction.webp",
  "cat-espionage": "./illustrations/cat-espionage.webp",
  "cat-fiction": "./illustrations/cat-fiction.webp",
  "cat-life": "./illustrations/cat-life.webp",
  "cat-psychology": "./illustrations/cat-psychology.webp",
  "cat-stories": "./illustrations/cat-stories.webp",
  "empty-shelf": "./illustrations/empty-shelf.webp",
  "logo-3d": "./illustrations/logo-3d.webp"
};

const FALLBACK_SVG = `
  <svg viewBox="0 0 240 160" class="illus-svg" aria-hidden="true">
    <defs>
      <linearGradient id="kfall" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="#173832"/>
        <stop offset="100%" stop-color="#0E1A1E"/>
      </linearGradient>
    </defs>
    <rect width="240" height="160" rx="18" fill="url(#kfall)"/>
    <circle cx="120" cy="80" r="34" fill="rgba(227,184,102,0.16)"/>
    <polygon points="120,54 134,80 120,106 106,80" fill="#E3B866"/>
  </svg>
`;

export function renderIllustration(key, alt = '', className = '') {
  const src = AVAILABLE_ART[key] || AVAILABLE_ART['logo-3d'];
  if (src) {
    return `
      <div class="illus-frame ${className}" data-illus="${key}">
        <img src="${src}" alt="${alt}" class="illus-img loaded" />
      </div>
    `;
  }
  return `
    <div class="illus-frame ${className}" data-illus="${key}">
      <div class="illus-fallback">${FALLBACK_SVG}</div>
    </div>
  `;
}
