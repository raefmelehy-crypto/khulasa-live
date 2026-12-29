/**
 * Lightweight hash router compatible with GitHub Pages subpaths and offline PWA.
 * Routes:
 *   #/today
 *   #/library
 *   #/book/<slug>
 *   #/book/<slug>?tab=episodes&ep=2
 *   #/challenge
 *   #/space
 */
export function parseRoute(hashStr = window.location.hash) {
  const cleaned = (hashStr || '#/today').replace(/^#\/?/, '');
  const [pathPart, queryPart = ''] = cleaned.split('?');
  const segments = pathPart.split('/').filter(Boolean);
  const params = Object.fromEntries(new URLSearchParams(queryPart));

  const root = segments[0] || 'today';
  if (root === 'book' && segments[1]) {
    return { name: 'book', slug: decodeURIComponent(segments[1]), params };
  }
  if (['today', 'library', 'challenge', 'space'].includes(root)) {
    return { name: root, params };
  }
  return { name: 'today', params: {} };
}

export function navigateTo(hash) {
  if (window.location.hash === hash) {
    window.dispatchEvent(new HashChangeEvent('hashchange'));
  } else {
    window.location.hash = hash;
  }
}
