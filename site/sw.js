// Koyomi: startet sofort und ohne Netz. Eine neue Fassung wird erst ganz geladen und löst die alte dann als Ganzes ab.
// Unter derselben Adresse liegen weitere Apps: nur eigene Zwischenspeicher anfassen.
const VORSATZ = 'koyomi-', CACHE = `${VORSATZ}__FASSUNG__`;
const DATEIEN = ['./', 'app.css', 'app.js', 'kern.js', 'journal.js', 'morgen.js', 'lager.js', 'taten.js', 'vorlagen.js', 'band.js', 'lohn.js', 'editor.js', 'bilder.js', 'teile.js', 'hilfe.js', 'zeichen.js', 'konto.js', 'config.js', 'abgleich.js', 'briefkasten.js', 'verbindung.js', 'fassung.js', 'firebase/firebase-app.js', 'firebase/firebase-auth.js', 'firebase/firebase-firestore.js', 'schrift/text.woff2', 'schrift/text-ext.woff2', 'schrift/display.woff2', 'manifest.webmanifest', 'symbol/klein.svg', 'symbol/180.png', 'symbol/192.png', 'symbol/512.png'];
// Prüfsummen aus tools/fassung.mjs. Passt eine Datei nicht zu dieser Fassung, bleibt die alte ganz in Betrieb, und der nächste Versuch kommt von selbst.
const SUMMEN = {};
async function hole(d) {
  const a = await fetch(new Request(d, { cache: 'reload' })); if (!a.ok) throw Error(`${d}: ${a.status}`);
  const inhalt = await a.arrayBuffer(); // sofort ganz lesen: Ungelesene Antworten halten Verbindungen fest, dann wartet alles aufeinander
  if (SUMMEN[d] && [...new Uint8Array(await crypto.subtle.digest('SHA-256', inhalt))].map((b) => b.toString(16).padStart(2, '0')).join('') !== SUMMEN[d]) throw Error(`${d} gehört zu einer anderen Fassung`);
  return [d, new Response(inhalt, { headers: { 'content-type': a.headers.get('content-type') || 'application/octet-stream' } })];
}
self.addEventListener('install', (e) => e.waitUntil(Promise.all(DATEIEN.map(hole)).then(async (l) => { const c = await caches.open(CACHE); await Promise.all(l.map(([d, a]) => c.put(d, a))); }).then(() => self.skipWaiting())));
self.addEventListener('activate', (e) => e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k.startsWith(VORSATZ) && k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url); if (e.request.method !== 'GET' || url.origin !== self.location.origin || url.pathname.endsWith('.shortcut')) return;
  e.respondWith(caches.open(CACHE).then((c) => c.match(e.request.mode === 'navigate' ? './' : e.request, { ignoreSearch: true })).then((da) => da || fetch(e.request)));
});
