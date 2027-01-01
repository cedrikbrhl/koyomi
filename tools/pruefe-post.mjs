// Der Briefkasten für den Kurzbefehl, mit zwei Geräten: node tools/pruefe-post.mjs. Braucht die Firebase-Emulatoren (9099, 8080) mit firestore.rules und tools/server.mjs.
import { chrome, warte } from './chrome.mjs';
let fehler = 0; const ok = (t, w, mehr = '') => { if (!w) fehler++; console.log(`${w ? 'ok    ' : 'FEHLER'} ${t}${w ? '' : `  → ${JSON.stringify(mehr)}`}`); };
const P = 'demo-koyomi', FS = `http://127.0.0.1:8080/v1/projects/${P}/databases/(default)/documents`, ruf = (url, body, method = 'POST') => fetch(url, { method, headers: { 'content-type': 'application/json', authorization: 'Bearer owner' }, body: body && JSON.stringify(body) });
await Promise.all([ruf(`http://127.0.0.1:9099/emulator/v1/projects/${P}/accounts`, null, 'DELETE'), ruf(`http://127.0.0.1:8080/emulator/v1/projects/${P}/databases/(default)/documents`, null, 'DELETE')]);
await ruf(`http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1/projects/${P}/accounts`, { localId: 'probe', email: 'probe@example.test', password: 'nur-zum-testen' });
const CONFIG = `export const VERBINDUNG = { apiKey: 'demo', projectId: '${P}', emulator: '127.0.0.1' }; export const CODE = false; export const POST = true;`;
async function geraet(opt) {
  const c = await chrome({ heute: '2026-12-30', daten: null, ...opt });
  await c.s('Fetch.enable', { patterns: [{ urlPattern: '*config.js' }] }); c.beiEreignis('Fetch.requestPaused', (p) => c.s('Fetch.fulfillRequest', { requestId: p.requestId, responseCode: 200, responseHeaders: [{ name: 'content-type', value: 'text/javascript' }], body: Buffer.from(CONFIG).toString('base64') }));
  await c.lade(); await c.js('tagein.einstellungen()'); await c.js(`(()=>{const f=document.querySelector('form.kasten');f.email.value='probe@example.test';f.password.value='nur-zum-testen';f.requestSubmit()})()`);
  await c.bis(`/neuesten Stand/.test(document.querySelector('.kasten').innerText)`, 10000); return c;
}
// So wirft der Kurzbefehl ein: ohne Anmeldung, nur mit dem Zugang
let zugang = ''; const wirf = async (text, art = 'aufgabe', zeit = '2026-12-30T21:15:00+01:00', id = '') => (await fetch(`${FS}/briefkasten/${zugang}/post${id && `?documentId=${id}`}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ fields: { text: { stringValue: text }, art: { stringValue: art }, zeit: { stringValue: zeit } } }) })).status;
const imKasten = async () => ((await (await ruf(`${FS}/briefkasten/${zugang}/post`, null, 'GET')).json()).documents || []).length;
const texte = (c) => c.js(`[...document.querySelectorAll('.zeilen .z:not(.phantom)')].map(e=>e.querySelector('textarea').value)`), hat = (c, ...t) => c.bis(`(()=>{const l=[...document.querySelectorAll('.zeilen textarea')].map(e=>e.value);return ${JSON.stringify(t)}.every(x=>l.includes(x))})()`, 8000);
const knopf = (c, t) => c.js(`[...document.querySelectorAll('.kasten button')].find(e=>e.innerText===${JSON.stringify(t)})?.click()`); const zu = async (c) => { await c.js(`[...document.querySelectorAll('button')].filter(e=>/^Schließen/.test(e.getAttribute('aria-label')||'')&&e.getClientRects().length).at(-1)?.click()`); if (!await c.bis(`!document.querySelector('.kasten')`, 3000)) ok('Fenster geht zu', false); }; // Das alte Fenster blendet erst aus
const [iph, mac] = await Promise.all([geraet({}), geraet({ breite: 1100, hoehe: 720 })]);
ok('Knopf ist da', await iph.bis(`[...document.querySelectorAll('.kasten button')].some(e=>e.innerText==='Vom iPhone aufschreiben')`, 5000)); await knopf(iph, 'Vom iPhone aufschreiben'); await knopf(iph, 'Einrichten');
ok('Zugang erscheint', await iph.bis(`document.querySelector('.kasten input[readonly]')?.value.length===40`, 5000), await iph.js(`document.querySelector('.kasten').innerText`)); zugang = await iph.js(`document.querySelector('.kasten input[readonly]').value`);
ok('Link zum Kurzbefehl', /\/In%20Koyomi%20aufschreiben\.shortcut$/.test(await iph.js(`document.querySelector('.kasten a').href`)), await iph.js(`document.querySelector('.kasten a').href`)); if (process.env.BILD) await iph.bild(process.env.BILD);
await knopf(mac, 'Vom iPhone aufschreiben'); ok('der Mac zeigt denselben Zugang', await mac.bis(`document.querySelector('.kasten input[readonly]')?.value===${JSON.stringify(zugang)}`, 5000)); await zu(iph); await zu(mac);
ok('einwerfen geht', (await wirf('Lampe')) === 200); ok('kommt auf beiden an', (await hat(iph, 'Lampe')) && (await hat(mac, 'Lampe')), [await texte(iph), await texte(mac)]);
ok('als Aufgabe', await iph.js(`!!document.querySelector('.zeilen .z.aufgabe')`));
for (let i = 1; i < 6; i++) await wirf(`Nummer ${i}`, 'text', `2026-12-30T21:16:0${i}+01:00`);
await hat(iph, 'Nummer 5'); await hat(mac, 'Nummer 5'); await warte(500); const SOLL = ['Lampe', 1, 2, 3, 4, 5].map((x) => (x === 'Lampe' ? x : `Nummer ${x}`)).join();
ok('fünf auf einmal, keines doppelt, in der Reihenfolge', (await texte(iph)).join() === SOLL && (await texte(mac)).join() === SOLL, [await texte(iph), await texte(mac)]); ok('der Briefkasten ist leer', (await imKasten()) === 0);
await iph.js(`document.querySelector('.zeilen .z.aufgabe textarea').focus()`); await iph.tippe(' kaufen'); ok('lässt sich normal ändern', await hat(mac, 'Lampe kaufen'), await texte(mac));
// Duo meldet ein Training: Die Notiz kommt, und „Sport“ ist abgehakt, überall
await wirf('Sport'); await wirf('Sportschuhe kaufen'); await hat(iph, 'Sport', 'Sportschuhe kaufen'); await hat(mac, 'Sport', 'Sportschuhe kaufen'); await wirf('Trainiert: Einheit A', 'text', '2026-12-30T21:20:00', 'duo-probe1');
const haken = (c, soll) => c.bis(`(()=>{const f=(n)=>{const e=[...document.querySelectorAll('.zeilen .z')].filter(e=>e.querySelector('textarea')?.value===n);return e.length===1&&e[0].classList.contains('fertig')};return f('Sport')===${soll}&&!f('Sportschuhe kaufen')&&[...document.querySelectorAll('.zeilen textarea')].filter(e=>e.value==='Trainiert: Einheit A').length===1})()`, 8000);
ok('Training: „Sport“ ist auf beiden abgehakt, sonst nichts', (await haken(iph, true)) && (await haken(mac, true)), [await iph.zeilen(), await mac.zeilen()]);
await iph.js(`[...document.querySelectorAll('.zeilen .z')].find(e=>e.querySelector('textarea')?.value==='Sport').querySelector('.k').click()`); ok('wieder öffnen bleibt möglich', (await haken(iph, false)) && (await haken(mac, false))); await warte(1500); ok('und der Haken kommt nicht zurück', (await haken(iph, false)) && (await haken(mac, false)));
await wirf('Trainiert: von Hand', 'text', '2026-12-30T21:21:00'); await hat(iph, 'Trainiert: von Hand'); await warte(800); ok('nur Duo hakt ab', await haken(iph, false));
// Koyomi ist nirgends offen: Der Brief wartet
await Promise.all([iph.ende(), mac.ende()]); await wirf('Gestern notiert', 'aufgabe', '2026-12-29T23:50:00+01:00'); await wirf('Zahnarzt morgen'); await wirf('Training', 'aufgabe', '2026-12-29T08:00:00'); await wirf('Trainiert: Einheit B', 'text', '2026-12-29T23:55:00', 'duo-probe2'); await warte(800); ok('ohne offene App wartet die Post', (await imKasten()) === 4);
const neu = await geraet({}); await zu(neu); ok('beim nächsten Öffnen wird geleert', await (async () => { for (let i = 0; i < 40; i++) { if ((await imKasten()) === 0) return true; await warte(150); } })());
await neu.js(`tagein.zeige('2026-12-29')`); ok('Gestriges steht bei gestern', await hat(neu, 'Gestern notiert', 'Trainiert: Einheit B'), await texte(neu)); ok('und das Training von gestern ist auch abgehakt', await neu.bis(`[...document.querySelectorAll('.zeilen .z')].some(e=>e.querySelector('textarea')?.value==='Training'&&e.classList.contains('fertig'))`, 5000), await neu.zeilen()); await neu.js(`tagein.zeige('2026-12-31')`); ok('„morgen“ steht bei morgen', await hat(neu, 'Zahnarzt'), await texte(neu));
await neu.js('tagein.einstellungen()'); await knopf(neu, 'Vom iPhone aufschreiben'); await neu.bis(`!!document.querySelector('.kasten input[readonly]')`); await knopf(neu, 'Ausschalten'); await neu.bis(`/Abgleich ist an/.test(document.querySelector('.kasten').innerText)`, 5000);
ok('ausgeschaltet nimmt er nichts mehr an', (await wirf('zu spät')) === 403); await knopf(neu, 'Vom iPhone aufschreiben'); ok('und lässt sich neu einrichten', await neu.bis(`[...document.querySelectorAll('.kasten button')].some(e=>e.innerText==='Einrichten')`, 4000), await neu.js(`document.querySelector('.kasten').innerText`));
const echt = neu.meldungen.filter((x) => !/cleardot|vibrate/i.test(x)); ok('keine Fehlermeldungen', !echt.length, echt);
await neu.ende(); console.log(fehler ? `${fehler} Fehler` : 'Alles gut'); process.exit(fehler ? 1 : 0);
