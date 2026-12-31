// Zwei Geräte, eine Test-Datenbank: node tools/pruefe-abgleich.mjs. Braucht die Firebase-Emulatoren (Anmeldung 9099, Firestore 8080) mit firestore.rules und tools/server.mjs.
import { chrome, warte } from './chrome.mjs';
let fehler = 0; const ok = (t, w, mehr = '') => { if (!w) fehler++; console.log(`${w ? 'ok    ' : 'FEHLER'} ${t}${w ? '' : `  → ${JSON.stringify(mehr)}`}`); };
const P = 'demo-koyomi', ruf = (url, body, method = 'POST') => fetch(url, { method, headers: { 'content-type': 'application/json', authorization: 'Bearer owner' }, body: body && JSON.stringify(body) });
await ruf(`http://127.0.0.1:9099/emulator/v1/projects/${P}/accounts`, null, 'DELETE'); await ruf(`http://127.0.0.1:8080/emulator/v1/projects/${P}/databases/(default)/documents`, null, 'DELETE');
for (const n of ['cedrik', 'fremd']) await ruf(`http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1/projects/${P}/accounts`, { localId: n, email: `${n}@example.test`, password: 'nur-zum-testen' });
const CONFIG = `export const VERBINDUNG = { apiKey: 'demo', projectId: '${P}', emulator: '127.0.0.1' }; export const CODE = false; export const POST = false;`;
async function geraet(opt) {
  const c = await chrome({ heute: '2026-12-30', daten: null, ...opt });
  await c.s('Fetch.enable', { patterns: [{ urlPattern: '*config.js' }] }); c.beiEreignis('Fetch.requestPaused', (p) => c.s('Fetch.fulfillRequest', { requestId: p.requestId, responseCode: 200, responseHeaders: [{ name: 'content-type', value: 'text/javascript' }], body: Buffer.from(CONFIG).toString('base64') }));
  await c.lade(); return c;
}
const melde = async (c, wer, wort = 'nur-zum-testen') => { await c.js(`tagein.einstellungen()`); await c.js(`(()=>{const f=document.querySelector('form.kasten');f.email.value='${wer}@example.test';f.password.value='${wort}';f.requestSubmit()})()`); };
const KONTO = `[...document.querySelectorAll('.kasten')].map(e=>e.innerText).join(' ')`, kasten = (c) => c.js(KONTO), hat = (c, ...t) => c.bis(`(()=>{const l=[...document.querySelectorAll('.zeilen .z:not(.phantom)')].map(e=>(e.classList.contains('fertig')?'x':'')+e.querySelector('textarea').value);return ${JSON.stringify(t)}.every(x=>l.includes(x))})()`, 8000), zu = (c) => c.tippe('{Escape}');
// Erwartet: falsches Passwort (400), Netz aus, Vibration ohne Berührung, Firestores eigener Verbindungstest gegen die Inhaltsregel
const echt = (c) => c.meldungen.filter((x) => !/400|403|permission|auth\/|ERR_INTERNET|offline|unavailable|WebChannel|Could not reach|cleardot|vibrate/i.test(x));
const mac = await geraet({ breite: 1100, hoehe: 720 }), iph = await geraet({});
await mac.klick('.phantom textarea'); await mac.tippe('Milch{Enter}Brot'); await warte(150);
await melde(mac, 'cedrik', 'falsch-falsch'); ok('falsches Passwort sagt es', await mac.bis(`/stimmt nicht/.test(document.querySelector('.kasten').innerText)`), await kasten(mac));
await melde(mac, 'cedrik'); ok('Mac angemeldet, alles gesendet', await mac.bis(`/neuesten Stand/.test(document.querySelector('.kasten').innerText)`), await kasten(mac)); await zu(mac);
await melde(iph, 'cedrik'); ok('iPhone angemeldet', await iph.bis(`/neuesten Stand/.test(${KONTO})`), await kasten(iph)); await iph.js(`document.querySelector('.schleier')?.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true}))`);
ok('Altes kommt an', await hat(iph, 'Milch', 'Brot'), await iph.zeilen());
await iph.js(`document.querySelector('.zeilen .z .k').click()`); ok('Haken kommt am Mac an', await hat(mac, 'xMilch'), await mac.zeilen());
await mac.js(`document.querySelector('.zeilen .z:nth-child(2) textarea').focus()`); await mac.tippe(' und Käse'); ok('Tippen kommt am iPhone an', await hat(iph, 'Brot und Käse'), await iph.zeilen());
// ohne Netz auf beiden Seiten weiterschreiben
await iph.s('Network.enable'); await iph.s('Network.emulateNetworkConditions', { offline: true, latency: 0, downloadThroughput: -1, uploadThroughput: -1 }); await warte(200);
await iph.js(`(()=>{const e=document.querySelector('.eing textarea');e.value='Unterwegs notiert';e.dispatchEvent(new Event('input'));document.querySelector('.eing .plus').click()})()`); await mac.tippe('{Enter}Am Mac notiert'); await warte(1200);
ok('ohne Netz bleibt es beim iPhone', !(await mac.zeilen()).some((x) => x.includes('Unterwegs')) && (await iph.zeilen()).some((x) => x.includes('Unterwegs')));
await iph.s('Network.emulateNetworkConditions', { offline: false, latency: 0, downloadThroughput: -1, uploadThroughput: -1 }); await iph.js(`dispatchEvent(new Event('online'))`);
ok('danach hat der Mac beides', await mac.bis(`(()=>{const l=[...document.querySelectorAll('.zeilen textarea')].map(e=>e.value);return l.includes('Unterwegs notiert')&&l.includes('Am Mac notiert')})()`, 25000), await mac.zeilen());
ok('und das iPhone auch', await hat(iph, 'Am Mac notiert', 'Unterwegs notiert'), await iph.zeilen());
// Neustart: bleibt angemeldet
await mac.lade(); await mac.js(`document.querySelector('.eing textarea').value='Nach dem Neustart';document.querySelector('.eing textarea').dispatchEvent(new Event('input'));document.querySelector('.eing .plus').click()`); ok('nach dem Neustart weiter angemeldet', await hat(iph, 'Nach dem Neustart'), await iph.zeilen());
// Seite samt Zeilen löschen und zurückholen
await mac.js(`tagein.neueSeite()`); await mac.tippe('Japan{Enter}Kirschblüte'); await warte(1500); ok('Seite kommt an', await iph.js(`(()=>{tagein.suche();const t=document.querySelector('.koerper').innerText;return t.includes('Japan')})()`));
// Seite löschen kommt an
await mac.js(`(async()=>{const m=document.querySelector('.kopf .mehr');m.click()})()`); await warte(200); await mac.js(`[...document.querySelectorAll('.menue button')].find(e=>e.innerText.includes('Seite löschen')).click()`); await warte(1500);
ok('gelöschte Seite ist auf dem iPhone weg', await iph.js(`(()=>{tagein.suche();return !document.querySelector('.koerper').innerText.includes('Japan')})()`));
// Große Erstübertragung: 3.000 Zeilen auf 200 Seiten
const viel = { app: 'tagein', zeilen: Array.from({ length: 3000 }, (_, i) => ({ id: `g${i}`, ort: `gs${i % 200}`, art: 'text', text: `Zeile ${i}`, einzug: 0, rang: i, fertig: null, am: 1e12 + i })), seiten: Array.from({ length: 200 }, (_, i) => ({ id: `gs${i}`, titel: `Seite ${i}`, zeichen: '', rang: i, am: 1e12 })) };
let t0 = Date.now(); await mac.js(`tagein.spieleEin(${JSON.stringify(JSON.stringify(viel))})`); await mac.js('tagein.einstellungen()'); await mac.bis(`!/neuesten Stand/.test(${KONTO})`, 3000); const fertig = await mac.bis(`/neuesten Stand/.test(${KONTO})`, 90000); ok(`3.200 Dinge gesendet in ${((Date.now() - t0) / 1000).toFixed(1)} s`, fertig, await kasten(mac));
await iph.js(`document.querySelector('.schleier')?.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true}))`); ok('und auf dem iPhone angekommen', await iph.bis(`tagein.zeige('gs199'),document.querySelectorAll('.zeilen .z:not(.phantom)').length===15`, 20000), (await iph.zeilen()).length);
const fremd = await geraet({ breite: 1100, hoehe: 720 }); await melde(fremd, 'fremd'); await fremd.bis(`/neuesten Stand/.test(${KONTO})`); await warte(1500); const dort = await fremd.js(`(()=>{const z=[...document.querySelectorAll('.zeilen textarea')].map(e=>e.value).filter(Boolean);tagein.suche();return z.join('|')+document.querySelector('.koerper').innerText})()`);
ok('ein fremdes Konto sieht nichts davon', /neuesten Stand/.test(await fremd.js(`(tagein.einstellungen(),${KONTO})`)) && !/Milch|notiert|Seite \d/.test(dort), dort);
ok('keine Fehlermeldungen', !echt(mac).length && !echt(iph).length, [echt(mac), echt(iph)]);
for (const c of [mac, iph, fremd]) await c.ende(); console.log(fehler ? `${fehler} Fehler` : 'Alles gut'); process.exit(fehler ? 1 : 0);
