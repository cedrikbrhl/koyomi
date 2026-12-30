// Prüfhelfer: echtes Chrome ohne Fenster, eigenes leeres Profil, mit Beispieltagen.
import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { setTimeout as warte } from 'node:timers/promises';
export { warte };
const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const WERTE = { Enter: [13, '\r'], Backspace: [8], Delete: [46], Tab: [9], Escape: [27], ArrowUp: [38], ArrowDown: [40], ArrowLeft: [37], ArrowRight: [39] };
/** Beispieldaten als Sofortnotiz: Die App holt sie beim Start nach. */
export function beispiel(heute = '2026-12-30', mehr = false) {
  const p = []; let r = 0; const z = (ort, art, text, dazu = {}) => { const id = `b${++r}`; p.push({ k: `z:${id}`, offen: true, d: { id, ort, art, text, einzug: 0, rang: r * 1024, fertig: null, am: 1e12 + r, ...dazu } }); return id; };
  const s = (id, titel, zeichen = '') => p.push({ k: `s:${id}`, offen: true, d: { id, titel, zeichen, rang: ++r * 1024, am: 1798000000000 } });
  s('s1', 'Hochzeiten 2027'); s('s2', 'Lissabon im Mai', 'boot'); s('s3', 'Zuhause'); s('s4', 'Geschenkideen'); s('s5', 'Gelesen');
  z(heute, 'aufgabe', 'Objektiv aus der Reparatur abholen'); z(heute, 'aufgabe', 'Galerie für Familie Berger freigeben'); z(heute, 'aufgabe', 'Raclettekäse und Baguette besorgen', { fertig: heute }); z(heute, 'aufgabe', 'Mama anrufen'); z(heute, 'text', 'Gestern Abend am Rhein war das Licht ganz flach und fast rosa. Im Januar nochmal hin, dann mit Stativ.');
  z('2026-12-29', 'aufgabe', 'Akkus laden'); z('2026-12-28', 'aufgabe', 'Rechnung schreiben'); z('2026-11-02', 'aufgabe', 'Keller aufräumen'); z('spaeter', 'aufgabe', 'Mal nach Island');
  z('2025-12-30', 'text', 'Ersten Entwurf fürs Jahrbuch gedruckt. Zu dunkel, nächstes Mal Papier vorher testen.'); z('2024-12-30', 'text', 'Spaziergang im Schnee, 38 Bilder, zwei davon gut.'); z('2024-12-30', 'aufgabe', 'Karten verschicken', { fertig: '2024-12-30' }); z('2023-12-30', 'text', 'Vorsatz: weniger Listen, mehr draußen sein.');
  z('s2', 'aufgabe', 'Flüge vergleichen, lieber Dienstag', { fertig: heute }); z('s2', 'aufgabe', 'Wohnung in Graça anfragen', { tag: heute }); z('s2', 'aufgabe', 'Film für die alte Kamera'); z('s2', 'titel', 'Orte'); z('s2', 'text', 'Miradouro da Senhora do Monte, kurz vor Sonnenuntergang. Fähre nach Cacilhas, von dort zurück auf die Stadt.'); z('s2', 'titel', 'Einpacken'); z('s2', 'liste', '35 mm und 85 mm, sonst nichts'); z('s2', 'liste', 'https://www.carris.pt/ für die Fahrkarten');
  if (mehr) {
    s('h0', 'Home', 'haus'); p.at(-1).d.rang = 1; s('h1', 'Freunde', 'person'); s('h2', 'Tilda'); s('h3', 'Oskar'); s('h4', 'Fotobücher', 'buch'); s('h5', 'Sommer am See', 'boot'); const v = (ort, ziel, titel, m = {}) => z(ort, 'seite', titel, { ziel, ...m });
    z('h0', 'titel', 'Menschen'); v('h0', 'h1', 'Freunde'); z('h0', 'titel', 'Gerade wichtig'); v('h0', 's1', 'Hochzeiten 2027'); v('h0', 's2', 'Lissabon im Mai'); v('h0', 's4', 'Geschenkideen'); z('h0', 'titel', 'Nachschlagen'); v('h0', 's5', 'Gelesen'); v('h0', 'h4', 'Fotobücher'); z('h0', 'liste', 'Alles andere steht unter Später');
    v('h1', 'h2', 'Tilda'); v('h1', 'h3', 'Oskar'); v('h1', 'h5', 'Sommer am See'); v('h4', 'h5', 'Sommer am See');
    z('h2', 'titel', 'Daten'); z('h2', 'unter', 'Geburtstag'); z('h2', 'text', '14. März 1994'); z('h2', 'unter', 'Mag'); z('h2', 'liste', 'Bittere Schokolade, keine Nüsse'); z('h2', 'liste', 'Alte Straßenkarten'); z('h2', 'liste', 'Klavier, spielt seit dem Sommer wieder'); z('h2', 'titel', 'Treffen'); z('h2', 'unter', '7. November 2026'); z('h2', 'text', 'Lange am Kanal gelaufen und danach Suppe gekocht. Sie will im Frühjahr die Wohnung tauschen, am liebsten Altbau mit Balkon.'); z('h2', 'text', ''); z('h2', 'text', 'Beim nächsten Mal:'); z('h2', 'liste', 'Nach dem Umzug fragen'); z('h2', 'liste', 'Kamera mitbringen', { einzug: 1 }); z('h2', 'liste', 'Karten für das Konzert klären'); z('h2', 'unter', '2. September 2026'); z('h2', 'text', 'Kurz auf dem Markt gesehen. Neue Stelle, viel unterwegs.'); v('h2', 's4', 'Geschenkideen'); z('h2', 'aufgabe', 'Straßenkarte rahmen lassen');
    z('2026-12-20', 'text', 'Mit Tilda auf dem Weihnachtsmarkt, eiskalt, trotzdem drei Stunden.', { ziel: 'h2' }); z('2026-12-20', 'liste', 'Sie sucht noch jemanden für den Umzug am 6. Februar', { einzug: 1 }); z('2026-12-03', 'aufgabe', 'Tilda das Buch zurückgeben', { ziel: 'h2', fertig: '2026-12-03' }); z('2025-08-11', 'text', 'Tilda ruft aus Triest an.', { ziel: 'h2' });
  }
  for (let i = 1; i < 366; i++) if ((i * 7919) % 10 > 2) { const t = new Date(Date.UTC(2026, 0, i)).toISOString().slice(0, 10); if (t < '2026-12-15' && t !== '2026-11-02') z(t, 'text', 'Ein Tag'); }
  return p;
}
/** Ein einziges Chrome für alle Abschnitte. Jeder bekommt darin ein eigenes, leeres Profil. */
const ARG = (profil) => ['--headless=new', '--no-first-run', '--hide-scrollbars', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows', `--user-data-dir=${profil}`, '--remote-debugging-port=0', 'about:blank'];
let gemeinsam = null;
async function starte() {
  const profil = mkdtempSync(join(tmpdir(), 'tagein-')), p = spawn(...(process.arch === 'arm64' ? ['/usr/bin/arch', ['-arm64', CHROME, ...ARG(profil)]] : [CHROME, ARG(profil)]), { stdio: ['ignore', 'ignore', 'pipe'] }); // sonst startet es unter einem Intel-Programm (etwa Homebrews timeout) übersetzt und quälend langsam
  process.on('exit', () => { p.kill('SIGKILL'); try { rmSync(profil, { recursive: true, force: true, maxRetries: 5 }); } catch { /* räumt das System auf */ } });
  const adresse = await new Promise((r) => { let t = ''; p.stderr.on('data', (d) => { t += d; const m = t.match(/ws:\/\/\S+/); if (m) r(m[0]); }); }), ws = new WebSocket(adresse); await new Promise((r) => { ws.onopen = r; });
  let nr = 0; const offen = new Map(); ws.onmessage = (m) => { const d = JSON.parse(m.data); offen.get(d.id)?.(d.result); offen.delete(d.id); };
  return { port: new URL(adresse).port, rufe: (method, params = {}) => new Promise((r) => { offen.set(++nr, r); ws.send(JSON.stringify({ id: nr, method, params })); }) };
}
export async function chrome({ breite = 390, hoehe = 844, finger = breite < 700, dunkel = false, url = 'http://127.0.0.1:4173/', daten = beispiel(), heute = null, dichte = +process.env.DICHTE || 2 } = {}) {
  const b = await (gemeinsam ??= starte()), { browserContextId } = await b.rufe('Target.createBrowserContext'), { targetId } = await b.rufe('Target.createTarget', { url: 'about:blank', browserContextId });
  const ws = new WebSocket(`ws://127.0.0.1:${b.port}/devtools/page/${targetId}`); await new Promise((r) => { ws.onopen = r; }); let nr = 0; const offen = new Map(), meldungen = [], ereignisse = new Map();
  ws.onmessage = (m) => { const d = JSON.parse(m.data); if (d.id) offen.get(d.id)?.(d); ereignisse.get(d.method)?.(d.params); if (d.method === 'Runtime.exceptionThrown') meldungen.push(d.params.exceptionDetails.exception?.description || d.params.exceptionDetails.text); if (d.method === 'Runtime.consoleAPICalled' && ['error', 'warning'].includes(d.params.type)) meldungen.push(d.params.args.map((a) => a.value ?? a.description).join(' ')); if (d.method === 'Log.entryAdded' && d.params.entry.level === 'error') meldungen.push(d.params.entry.text + ' ' + (d.params.entry.url || '')); };
  const s = (method, params = {}) => new Promise((r, nein) => { const n = ++nr, uhr = setTimeout(() => nein(new Error(`Keine Antwort: ${method} ${JSON.stringify(params).slice(0, 160)}`)), 8000); offen.set(n, (d) => { clearTimeout(uhr); offen.delete(n); r(d); }); ws.send(JSON.stringify({ id: n, method, params })); });
  const js = async (expression) => { const r = (await s('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true })).result; if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text); return r.result.value; };
  await s('Runtime.enable'); await s('Page.enable'); await s('Log.enable'); await s('Emulation.setDeviceMetricsOverride', { width: breite, height: hoehe, deviceScaleFactor: dichte, mobile: finger }); if (finger) await s('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
  await s('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: dunkel ? 'dark' : 'light' }] });
  let start = heute ? `{const D=Date,d=new D('${heute}T09:41:00')-D.now();globalThis.Date=class extends D{constructor(...a){a.length?super(...a):super(D.now()+d)}static now(){return D.now()+d}}};` : '';
  start += `if(location.protocol==='http:'&&!localStorage.da){localStorage.da=1;${daten ? `localStorage.setItem('tagein-notiz-beispiel',${JSON.stringify(JSON.stringify(daten))})` : ''}}`;
  await s('Page.addScriptToEvaluateOnNewDocument', { source: start });
  const g = { s, js, meldungen, url, beiEreignis: (name, fn) => ereignisse.set(name, fn),
    async lade(u = url) { await s('Page.navigate', { url: u }); await g.bis(`document.documentElement.classList.contains('bereit')`); await js('document.fonts.ready.then(()=>1)'); await warte(350); },
    async bis(a, ms = 6000) { const t = Date.now(); while (Date.now() - t < ms) { try { if (await js(a)) return true; } catch { /* lädt */ } await warte(40); } return false; },
    async bild(datei) { const r = await s('Page.captureScreenshot', { format: 'png' }); writeFileSync(datei, Buffer.from(r.result.data, 'base64')); },
    ort: (w) => js(`(()=>{const e=typeof ${JSON.stringify(w)}==='string'&&document.querySelector(${JSON.stringify(w)});if(!e)return null;e.scrollIntoView({block:'nearest'});const r=e.getBoundingClientRect();return{x:r.x+r.width/2,y:r.y+r.height/2,w:r.width,h:r.height}})()`),
    async klick(w, dx = 0) { const o = typeof w === 'string' ? await g.ort(w) : w; if (!o) throw new Error(`nicht gefunden: ${w}`); const q = { x: o.x + dx, y: o.y }; if (finger) { await s('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [q] }); await s('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); } else { await s('Input.dispatchMouseEvent', { type: 'mouseMoved', ...q }); for (const type of ['mousePressed', 'mouseReleased']) await s('Input.dispatchMouseEvent', { type, ...q, button: 'left', clickCount: 1 }); } await warte(60); },
    async ziehe(a, b, schritte = 10, halten = 0) { const f = (type, o) => finger ? s('Input.dispatchTouchEvent', { type: { mousePressed: 'touchStart', mouseMoved: 'touchMove', mouseReleased: 'touchEnd' }[type], touchPoints: type === 'mouseReleased' ? [] : [o] }) : s('Input.dispatchMouseEvent', { type, ...o, button: 'left', buttons: type === 'mouseReleased' ? 0 : 1, clickCount: 1 }); await f('mousePressed', a); if (halten) await warte(halten); for (let i = 1; i <= schritte; i++) { await f('mouseMoved', { x: a.x + (b.x - a.x) * i / schritte, y: a.y + (b.y - a.y) * i / schritte }); await warte(16); } await f('mouseReleased', b); await warte(60); },
    /** Tippt Zeichen für Zeichen; {Enter} und {Meta+z} sind Tasten. */
    async tippe(text) { for (const t of text.match(/\{[^}]+\}|[\s\S]/gu)) { if (t.length > 1 && t[0] === '{') { const teile = t.slice(1, -1).split('+'), k = teile.pop() || '+', mod = teile.reduce((m, x) => m | { Alt: 1, Control: 2, Meta: 4, Shift: 8 }[x], 0), [code, txt] = WERTE[k] || [k.toUpperCase().charCodeAt(0)]; const o = { key: k, code: k.length === 1 ? `Key${k.toUpperCase()}` : k, windowsVirtualKeyCode: code, modifiers: mod, ...(txt && !(mod & 7) ? { text: txt } : {}) }; const bef = mod === 4 && { a: ['selectAll'], c: ['copy'], v: ['paste'] }[k]; await s('Input.dispatchKeyEvent', { type: txt && !(mod & 7) ? 'keyDown' : 'rawKeyDown', ...o, ...(bef ? { commands: bef } : {}) }); await s('Input.dispatchKeyEvent', { type: 'keyUp', ...o }); } else await s('Input.dispatchKeyEvent', { type: 'char', text: t, key: t }); } await warte(50); },
    zeilen: () => js(`[...document.querySelectorAll('.zeilen>.z:not(.phantom)')].map(e=>({aufgabe:e.classList.contains('fertig')?'x':'o',text:'',titel:'#',liste:'-',strich:'~'})[e.classList[1]]+(e.classList.contains('e1')?'>':e.classList.contains('e2')?'>>':'')+e.querySelector('textarea').value)`),
    async ende() { ws.close(); await b.rufe('Target.disposeBrowserContext', { browserContextId }); } };
  return g;
}
