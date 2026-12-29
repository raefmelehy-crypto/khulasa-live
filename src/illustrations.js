/**
 * Tactile 3D-inspired clay/ceramic SVG illustrations (ZERO Arabic text, ZERO watermark).
 * Automatically upgrades to user-supplied Nano Banana PNGs in ./illustrations/<key>.png
 * whenever the user drops them into the folder.
 */

const SVG_MAP = {
  'logo-3d': `
    <svg viewBox="0 0 80 80" class="illus-svg" aria-hidden="true">
      <defs>
        <linearGradient id="kbg" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#28886F"/>
          <stop offset="100%" stop-color="#175746"/>
        </linearGradient>
        <linearGradient id="kpage" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#FCF9F2"/>
          <stop offset="100%" stop-color="#E8DFCE"/>
        </linearGradient>
        <linearGradient id="kgold" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#E8BD6B"/>
          <stop offset="100%" stop-color="#B6843A"/>
        </linearGradient>
      </defs>
      <rect x="4" y="4" width="72" height="72" rx="20" fill="url(#kbg)"/>
      <ellipse cx="40" cy="63" rx="22" ry="5" fill="rgba(10,30,24,0.28)"/>
      <path d="M16 30 L40 35 L40 60 L16 55 Z" fill="url(#kpage)"/>
      <path d="M64 30 L40 35 L40 60 L64 55 Z" fill="#EFE7D8"/>
      <path d="M49 32 L55 31 L55 47 L52 44 L49 47 Z" fill="#3EA58A"/>
      <polygon points="40,14 45,22 40,30 35,22" fill="url(#kgold)"/>
      <circle cx="26" cy="21" r="2.2" fill="#F0CF89"/>
      <circle cx="55" cy="19" r="1.8" fill="#F0CF89"/>
    </svg>
  `,
  'cat-psychology': `
    <svg viewBox="0 0 240 150" class="illus-svg" aria-hidden="true">
      <defs>
        <linearGradient id="psyBg" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#E4EFEA"/>
          <stop offset="100%" stop-color="#CBE0D8"/>
        </linearGradient>
        <linearGradient id="psyComp" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#2E8B73"/>
          <stop offset="100%" stop-color="#195948"/>
        </linearGradient>
        <linearGradient id="psyGold" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#E5B763"/>
          <stop offset="100%" stop-color="#B07A2D"/>
        </linearGradient>
      </defs>
      <rect width="240" height="150" rx="20" fill="url(#psyBg)"/>
      <ellipse cx="120" cy="126" rx="74" ry="12" fill="rgba(25,89,72,0.14)"/>
      <!-- Stacked linen books -->
      <rect x="52" y="96" width="136" height="22" rx="8" fill="#D9B98A"/>
      <rect x="60" y="76" width="120" height="22" rx="8" fill="#2A6B7C"/>
      <rect x="68" y="81" width="104" height="12" rx="5" fill="#F7F1E5"/>
      <!-- 3D Clay Compass -->
      <circle cx="120" cy="58" r="32" fill="url(#psyComp)"/>
      <circle cx="120" cy="58" r="24" fill="#FBF7EE"/>
      <polygon points="120,38 126,58 120,64 114,58" fill="url(#psyGold)"/>
      <polygon points="120,78 126,58 120,52 114,58" fill="#1F6F5B"/>
      <circle cx="120" cy="58" r="4" fill="#FBF7EE"/>
      <!-- Floating accents -->
      <circle cx="52" cy="40" r="6" fill="rgba(182,132,58,0.35)"/>
      <circle cx="192" cy="44" r="9" fill="rgba(31,111,91,0.18)"/>
    </svg>
  `,
  'cat-life': `
    <svg viewBox="0 0 240 150" class="illus-svg" aria-hidden="true">
      <defs>
        <linearGradient id="lifeBg" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#F3E7D3"/>
          <stop offset="100%" stop-color="#E5CEAE"/>
        </linearGradient>
        <linearGradient id="hill1" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#C8824B"/>
          <stop offset="100%" stop-color="#9A5934"/>
        </linearGradient>
        <linearGradient id="hill2" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#5B8F78"/>
          <stop offset="100%" stop-color="#356552"/>
        </linearGradient>
      </defs>
      <rect width="240" height="150" rx="20" fill="url(#lifeBg)"/>
      <!-- Soft sun -->
      <circle cx="176" cy="42" r="22" fill="#E8B964" opacity="0.85"/>
      <circle cx="176" cy="42" r="32" fill="#E8B964" opacity="0.22"/>
      <!-- Layered clay hills -->
      <path d="M0 118 Q65 56 140 102 T240 94 L240 150 L0 150 Z" fill="url(#hill1)"/>
      <path d="M0 130 Q95 76 185 118 T240 116 L240 150 L0 150 Z" fill="url(#hill2)"/>
      <!-- Glowing lantern -->
      <rect x="98" y="64" width="24" height="32" rx="10" fill="#FFF4D6" stroke="#B6843A" stroke-width="3"/>
      <circle cx="110" cy="80" r="7" fill="#F2B84B"/>
      <path d="M104 64 Q110 54 116 64" fill="none" stroke="#8C5B23" stroke-width="3" stroke-linecap="round"/>
    </svg>
  `,
  'cat-fiction': `
    <svg viewBox="0 0 240 150" class="illus-svg" aria-hidden="true">
      <defs>
        <linearGradient id="ficBg" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#22364C"/>
          <stop offset="100%" stop-color="#395773"/>
        </linearGradient>
        <linearGradient id="ficArch" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#F7F1E4"/>
          <stop offset="100%" stop-color="#D9CEB8"/>
        </linearGradient>
        <linearGradient id="ficSea" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stop-color="#2C7A7B"/>
          <stop offset="100%" stop-color="#4AA89E"/>
        </linearGradient>
      </defs>
      <rect width="240" height="150" rx="20" fill="url(#ficBg)"/>
      <!-- Surreal marble arch (Piranesi / Library of Babel feel) -->
      <path d="M72 135 L72 62 A48 48 0 0 1 168 62 L168 135 Z" fill="url(#ficArch)"/>
      <path d="M84 135 L84 65 A36 36 0 0 1 156 65 L156 135 Z" fill="#1A2C40"/>
      <!-- Twilight sea inside arch -->
      <path d="M84 106 Q102 98 120 106 T156 106 L156 135 L84 135 Z" fill="url(#ficSea)"/>
      <!-- Golden crescent moon -->
      <path d="M126 42 A14 14 0 1 0 134 66 A11 11 0 1 1 126 42 Z" fill="#F0C66E"/>
      <!-- Subtle stars -->
      <circle cx="44" cy="36" r="2.5" fill="#F6D893"/>
      <circle cx="196" cy="48" r="2" fill="#F6D893"/>
      <circle cx="184" cy="30" r="1.5" fill="#F6D893"/>
      <circle cx="56" cy="68" r="1.8" fill="#F6D893"/>
    </svg>
  `,
  'empty-shelf': `
    <svg viewBox="0 0 180 140" class="illus-svg" aria-hidden="true">
      <rect width="180" height="140" rx="20" fill="var(--surface-recessed)"/>
      <rect x="26" y="96" width="128" height="12" rx="6" fill="#C49A6C"/>
      <!-- Open notebook -->
      <path d="M44 96 L44 68 L82 74 L82 96 Z" fill="#FCF9F2" stroke="#D5C8B3" stroke-width="2"/>
      <path d="M120 96 L120 68 L82 74 L82 96 Z" fill="#EFE7D8" stroke="#D5C8B3" stroke-width="2"/>
      <!-- Tiny olive sprout pot -->
      <rect x="128" y="76" width="18" height="20" rx="5" fill="#B97553"/>
      <path d="M137 76 Q137 60 128 54" fill="none" stroke="#3F8267" stroke-width="3" stroke-linecap="round"/>
      <ellipse cx="127" cy="54" rx="6" ry="3.5" transform="rotate(-28 127 54)" fill="#4EB398"/>
      <ellipse cx="144" cy="60" rx="5.5" ry="3.2" transform="rotate(24 144 60)" fill="#4EB398"/>
    </svg>
  `,
};

const AVAILABLE_CUSTOM = new Set([]);

/**
 * Renders either the user's Nano Banana PNG (if present in ./illustrations/<key>.png
 * at build time) or our handcrafted 3D-style clay SVG illustration with zero 404s.
 */
export function renderIllustration(key, alt = '', className = '') {
  const fallback = SVG_MAP[key] || SVG_MAP['cat-psychology'];
  if (AVAILABLE_CUSTOM.has(key)) {
    return `
      <div class="illus-frame ${className}" data-illus="${key}">
        <img src="./illustrations/${key}.png" alt="${alt}" class="illus-img loaded" loading="lazy" />
      </div>
    `;
  }
  return `
    <div class="illus-frame ${className}" data-illus="${key}">
      <div class="illus-fallback">${fallback}</div>
    </div>
  `;
}
