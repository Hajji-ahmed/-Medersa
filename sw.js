/* Service worker : la quête reste jouable sans réseau une fois chargée
   (les sites patrimoniaux ont souvent une couverture mobile faible).
   La version Web et la visite 3D sont mises en cache à la première ouverture. */
var CACHE = 'talib1341-v5';
var ASSETS = [
  'app.html', 'manifest.webmanifest',
  'assets/css/base.css', 'assets/css/app.css',
  'assets/js/content.js', 'assets/js/i18n.js', 'assets/js/lang/ar.js', 'assets/js/lang/en.js',
  'assets/js/icons.js', 'assets/js/shared.js', 'assets/js/app.js',
  'assets/img/icon.svg', 'assets/img/portail-aujourdhui.svg', 'assets/img/portail-1341.svg',
  'assets/img/cour.svg', 'assets/img/terrasse.svg',
  'assets/fonts/manrope-latin-400-normal.woff2', 'assets/fonts/manrope-latin-500-normal.woff2',
  'assets/fonts/manrope-latin-600-normal.woff2', 'assets/fonts/manrope-latin-700-normal.woff2',
  'assets/fonts/manrope-latin-800-normal.woff2', 'assets/fonts/cormorant-garamond-latin-500-normal.woff2',
  'assets/fonts/cormorant-garamond-latin-500-italic.woff2', 'assets/fonts/cormorant-garamond-latin-600-normal.woff2',
  'assets/fonts/cormorant-garamond-latin-700-normal.woff2', 'assets/fonts/amiri-arabic-400-normal.woff2',
  'assets/fonts/amiri-arabic-700-normal.woff2', 'assets/fonts/ibm-plex-sans-arabic-arabic-400-normal.woff2',
  'assets/fonts/ibm-plex-sans-arabic-arabic-500-normal.woff2', 'assets/fonts/ibm-plex-sans-arabic-arabic-600-normal.woff2',
  'assets/fonts/ibm-plex-sans-arabic-arabic-700-normal.woff2',
];

self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(CACHE).then(function (c) { return c.addAll(ASSETS); }).then(function () { return self.skipWaiting(); }));
});

self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (keys) {
    return Promise.all(keys.filter(function (k) { return k !== CACHE; }).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});

self.addEventListener('fetch', function (e) {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== self.location.origin) return;
  // « Stale-while-revalidate » : réponse immédiate depuis le cache (hors ligne),
  // mise à jour en arrière-plan pour la visite suivante.
  e.respondWith(caches.open(CACHE).then(function (c) {
    return c.match(e.request, { ignoreSearch: true }).then(function (hit) {
      var net = fetch(e.request).then(function (res) {
        if (res.ok) c.put(e.request, res.clone());
        return res;
      }).catch(function () { return hit; });
      return hit || net;
    });
  }));
});
