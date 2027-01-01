const CACHE_VERSION = 'khulasa-v4.1-45b-18i';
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
  "./src/elevenlabs.js",
  "./src/share.js",
  "./src/illustrations.js",
  "./src/aiGenerator.js",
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
  "./data/books/salat-al-qalaq.json",
  "./data/books/one-hundred-years-of-solitude.json",
  "./data/books/al-thulathiya-mahfouz.json",
  "./data/books/a-thousand-splendid-suns.json",
  "./data/books/khubz-ala-tawilat-al-khal-milad.json",
  "./data/books/of-mice-and-men.json",
  "./data/books/malhamat-al-harafish.json",
  "./data/books/beloved.json",
  "./data/books/awlad-haretna.json",
  "./data/books/firan-ummi-hissa.json",
  "./data/books/saq-al-bamboo.json",
  "./data/books/the-spy-and-the-traitor.json",
  "./data/books/wahat-al-ghoroub.json",
  "./data/books/the-forty-rules-of-love.json",
  "./data/books/this-is-going-to-hurt.json",
  "./data/books/thulathiyat-gharnata.json",
  "./data/books/the-shadow-of-the-wind.json",
  "./data/books/the-expectation-effect.json",
  "./data/books/turab-al-mas.json",
  "./data/books/a-gentleman-in-moscow.json",
  "./data/books/yutubia.json",
  "./data/books/silk-baricco.json",
  "./data/books/azazeel.json",
  "./data/books/piranesi.json",
  "./data/books/operation-mincemeat.json",
  "./data/books/imarat-yaqoubian.json",
  "./data/books/surely-youre-joking-feynman.json",
  "./data/books/the-kite-runner.json",
  "./data/books/shantaram.json",
  "./data/books/never-split-the-difference.json",
  "./data/books/frankenstein-in-baghdad.json",
  "./data/books/harry-august.json",
  "./data/books/the-art-of-possibility.json",
  "./data/books/the-billion-dollar-spy.json",
  "./data/books/all-creatures-great-and-small.json",
  "./data/books/the-comfort-crisis.json",
  "./data/books/housekeeper-and-professor.json",
  "./data/books/a-short-stay-in-hell.json",
  "./data/books/woman-of-no-importance.json",
  "./data/books/man-who-mistook-his-wife.json",
  "./data/books/die-with-zero.json",
  "./data/books/four-thousand-weeks.json",
  "./data/books/chatter-ethan-kross.json",
  "./data/books/the-scout-mindset.json",
  "./data/books/sum-forty-tales.json",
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
  "./illustrations/cat-arabic-fiction.webp",
  "./illustrations/cat-espionage.webp",
  "./illustrations/cat-fiction.webp",
  "./illustrations/cat-life.webp",
  "./illustrations/cat-psychology.webp",
  "./illustrations/cat-stories.webp",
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
