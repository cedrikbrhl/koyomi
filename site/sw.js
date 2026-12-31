// Koyomi: startet sofort und ohne Netz. Eine neue Fassung wird erst ganz geladen und löst die alte dann als Ganzes ab.
// Unter derselben Adresse liegen weitere Apps: nur eigene Zwischenspeicher anfassen.
const VORSATZ = 'koyomi-', CACHE = `${VORSATZ}__FASSUNG__`;
const DATEIEN = ['./', 'app.css', 'app.js', 'kern.js', 'lager.js', 'taten.js', 'vorlagen.js', 'band.js', 'editor.js', 'teile.js', 'hilfe.js', 'zeichen.js', 'konto.js', 'config.js', 'abgleich.js', 'briefkasten.js', 'verbindung.js', 'fassung.js', 'firebase/firebase-app.js', 'firebase/firebase-auth.js', 'firebase/firebase-firestore.js', 'schrift/text.woff2', 'schrift/text-ext.woff2', 'schrift/display.woff2', 'manifest.webmanifest', 'symbol/klein.svg', 'symbol/180.png', 'symbol/192.png', 'symbol/512.png'];
self.addEventListener('install', (e) => e.waitUntil(caches.open(CACHE).then((c) => c.addAll(DATEIEN.map((d) => new Request(d, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', (e) => e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k.startsWith(VORSATZ) && k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url); if (e.request.method !== 'GET' || url.origin !== self.location.origin || url.pathname.endsWith('.shortcut')) return;
  e.respondWith(caches.open(CACHE).then((c) => c.match(e.request.mode === 'navigate' ? './' : e.request, { ignoreSearch: true })).then((da) => da || fetch(e.request)));
});
