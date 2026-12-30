const CACHE_VERSION = 'khulasa-v2-10b-15i';
const CORE_ASSETS = [
  "./",
  "./index.html",
  "./manifest.webmanifest",
  "./styles/main.css",
  "./src/main.js",
  "./src/format.js",
  "./src/store.js",
  "./src/router.js",
  "./src/audio.js",
  "./src/share.js",
  "./src/illustrations.js",
  "./src/views/todayView.js",
  "./src/views/libraryView.js",
  "./src/views/bookView.js",
  "./src/views/challengeView.js",
  "./src/views/spaceView.js",
  "./icons/icon-192.png",
  "./icons/icon-512.png",
  "./icons/icon-maskable-512.png",
  "./icons/apple-touch-icon.png",
  "./data/books/index.json",
  "./data/books/the-expectation-effect.json",
  "./data/books/the-art-of-possibility.json",
  "./data/books/the-comfort-crisis.json",
  "./data/books/die-with-zero.json",
  "./data/books/the-scout-mindset.json",
  "./data/books/harry-august.json",
  "./data/books/piranesi.json",
  "./data/books/a-short-stay-in-hell.json",
  "./data/books/sum-forty-tales.json",
  "./data/books/housekeeper-and-professor.json",
  "./illustrations/book-a-short-stay-in-hell.webp",
  "./illustrations/book-die-with-zero.webp",
  "./illustrations/book-harry-august.webp",
  "./illustrations/book-housekeeper-and-professor.webp",
  "./illustrations/book-piranesi.webp",
  "./illustrations/book-sum-forty-tales.webp",
  "./illustrations/book-the-art-of-possibility.webp",
  "./illustrations/book-the-comfort-crisis.webp",
  "./illustrations/book-the-expectation-effect.webp",
  "./illustrations/book-the-scout-mindset.webp",
  "./illustrations/cat-fiction.webp",
  "./illustrations/cat-life.webp",
  "./illustrations/cat-psychology.webp",
  "./illustrations/empty-shelf.webp",
  "./illustrations/logo-3d.webp"
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_VERSION)
      .then((cache) => cache.addAll(CORE_ASSETS))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(
        keys.filter((key) => key !== CACHE_VERSION).map((key) => caches.delete(key))
      ))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) {
    // Cache Google Fonts opportunistically when online
    if (url.hostname.includes('fonts.googleapis.com') || url.hostname.includes('fonts.gstatic.com')) {
      event.respondWith(
        caches.match(request).then((cached) => {
          const network = fetch(request).then((res) => {
            if (res && res.ok) {
              const copy = res.clone();
              caches.open(CACHE_VERSION).then((c) => c.put(request, copy));
            }
            return res;
          }).catch(() => cached);
          return cached || network;
        })
      );
    }
    return;
  }

  // Same-origin: cache-first with background refresh for instant offline loading
  event.respondWith(
    caches.match(request).then((cached) => {
      const fetchPromise = fetch(request)
        .then((response) => {
          if (response && response.ok) {
            const copy = response.clone();
            caches.open(CACHE_VERSION).then((cache) => cache.put(request, copy));
          }
          return response;
        })
        .catch(() => {
          if (request.mode === 'navigate') {
            return caches.match('./index.html');
          }
          return cached;
        });
      return cached || fetchPromise;
    })
  );
});
