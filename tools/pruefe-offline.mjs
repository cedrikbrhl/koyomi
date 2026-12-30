// Prüft den Start ohne Netz und das Ablösen einer alten Fassung: node tools/pruefe-offline.mjs. Liegt wie bei GitHub unter /koyomi/.
import { createServer } from 'node:http'; import { readFile } from 'node:fs/promises'; import { extname, join, normalize } from 'node:path';
import { chrome, warte } from './chrome.mjs';
const TYP = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.webmanifest': 'application/manifest+json', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2' }, wurzel = new URL('../site/', import.meta.url).pathname;
let fassung = 'eins', an = true, fehler = 0; const ok = (t, w, mehr = '') => { if (!w) fehler++; console.log(`${w ? 'ok    ' : 'FEHLER'} ${t}${w ? '' : `  → ${JSON.stringify(mehr)}`}`); };
const web = createServer(async (q, a) => { if (!an) return q.socket.destroy(); try { let p = normalize(decodeURIComponent(new URL(q.url, 'http://x').pathname)); if (!p.startsWith('/koyomi/')) throw 0; p = p.slice(7); if (p.endsWith('/')) p += 'index.html'; let d = await readFile(join(wurzel, p)); if (p === '/sw.js') d = String(d).replace('__FASSUNG__', fassung); a.writeHead(200, { 'content-type': TYP[extname(p)] || 'application/octet-stream', 'cache-control': 'max-age=600' }); a.end(d); } catch { a.writeHead(404); a.end(); } });
await new Promise((r) => web.listen(0, '127.0.0.1', r)); const url = `http://127.0.0.1:${web.address().port}/koyomi/`, c = await chrome({ url, daten: null });
await c.lade(); await c.js(`caches.open('andere-app').then(()=>navigator.serviceWorker.register('sw.js')).then(()=>1)`);
ok('Hintergrundhelfer läuft', await c.bis('!!navigator.serviceWorker.controller')); an = false;
await c.lade(); ok('startet ohne Netz', await c.js(`!!document.querySelector('h1')`)); await c.klick('.phantom textarea'); await c.tippe('Ohne Netz geschrieben'); await warte(500);
await c.lade(`${url}?neu#2026-12-31`); await c.lade(); ok('Geschriebenes bleibt ohne Netz', (await c.zeilen()).includes('oOhne Netz geschrieben'), await c.zeilen()); ok('Schrift kommt mit', await c.js(`document.fonts.size>0&&[...document.fonts].some(f=>f.status==='loaded')`));
an = true; fassung = 'zwei'; await c.js('navigator.serviceWorker.getRegistration().then(r=>r.update()).then(()=>1)'); ok('neue Fassung löst die alte ab', await c.bis(`caches.keys().then(k=>k.includes('koyomi-zwei')&&!k.includes('koyomi-eins'))`), await c.js('caches.keys()'));
ok('fremde Zwischenspeicher unberührt', await c.js(`caches.keys().then(k=>k.includes('andere-app'))`)); ok('keine Fehlermeldungen', !c.meldungen.length, c.meldungen);
web.close(); console.log(fehler ? `\n${fehler} Fehler` : '\nAlles gut'); process.exit(fehler ? 1 : 0);
