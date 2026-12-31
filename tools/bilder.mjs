// Bildschirmfotos aller Ansichten: node tools/bilder.mjs <Ordner>
import { beispiel, chrome, warte } from './chrome.mjs';
const o = process.argv[2], H = '2026-12-30', G = { heute: H };
const mach = async (name, opt, tu = async () => {}) => { const c = await chrome({ ...G, ...opt }); try { await c.lade(opt.url); await tu(c); await warte(350); await c.bild(`${o}/${name}.png`); } catch (e) { console.log(name, e.message); } if (c.meldungen.length) console.log(name, c.meldungen.slice(0, 5)); await c.ende(); };
const U = 'http://127.0.0.1:4173/', D = { breite: 1100, hoehe: 720 };
await Promise.all([
  mach('desk', D), mach('desk-dunkel', { ...D, dunkel: true }), mach('fon', {}), mach('fon-dunkel', { dunkel: true }), mach('klein', { breite: 340, hoehe: 460, finger: false, url: `${U}?klein` })]);
await Promise.all([
  mach('desk-seite', { ...D, url: `${U}#s2` }), mach('fon-seite', { url: `${U}#s2` }), mach('fon-leer', { daten: null }), mach('desk-menue', D, async (c) => { await c.klick('.phantom textarea'); await c.tippe('/'); }),
  mach('fon-blatt', {}, (c) => c.klick('.sk')), mach('desk-suche', D, async (c) => { await c.tippe('{Meta+k}'); await c.tippe('kamera'); })]);
await Promise.all([
  mach('fon-offen', {}, (c) => c.klick('.offenzeile')), mach('fon-juni', { url: `${U}#2026-06-21` }), mach('fon-oktober', { url: `${U}#2026-10-14` }), mach('desk-kalender', D, (c) => c.klick('.datum')), mach('desk-breit', { breite: 1600, hoehe: 950 }), mach('fon-einst', {}, async (c) => { await c.klick('.sk'); await warte(400); await c.js(`document.querySelector('.koerper').lastElementChild.click()`); })]);
await Promise.all([
  mach('fon-tippt', {}, (c) => c.klick('.zeilen .z:nth-child(5) textarea')), mach('fon-kalender', {}, (c) => c.klick('.datum')), mach('fon-spaeter', { url: `${U}#spaeter` }), mach('fon-zeile', {}, async (c) => { const k = await c.ort('.zeilen .z:nth-child(3) .k'); await c.ziehe(k, k, 1, 500); await warte(200); }), mach('fon-marke', {}, async (c) => { await c.klick('.zeilen textarea[placeholder="Neue Aufgabe"]'); await c.tippe('Zahnarzt am 12. März'); })]);
await Promise.all([
  mach('desk-seite-dunkel', { ...D, dunkel: true, url: `${U}#s2` }), mach('desk-angebot', D, async (c) => { await c.klick('.zeilen .z:nth-child(5) textarea'); await c.tippe(' morgen'); }), mach('desk-tasten', D, async (c) => { await c.tippe('{Meta+k}'); await c.js(`document.querySelector('.koerper').lastElementChild.click()`); await c.js(`document.querySelector('.koerper').lastElementChild.click()`); }), mach('desk-mittel', { breite: 820, hoehe: 700 }), mach('klein-mehr', { breite: 340, hoehe: 460, finger: false, dunkel: true, url: `${U}?klein` }, (c) => c.klick('.kopf .mehr'))]);
const N = { daten: beispiel(H, true) };
await Promise.all([
  mach('note-desk-home', { ...D, ...N, url: `${U}#h0` }), mach('note-desk-tilda', { ...D, ...N, url: `${U}#h2` }), mach('note-desk-tilda-dunkel', { ...D, ...N, dunkel: true, url: `${U}#h2` }), mach('note-fon-home', { ...N, url: `${U}#h0` }), mach('note-fon-tilda', { ...N, url: `${U}#h2` }),
  mach('note-fon-tilda-unten', { ...N, url: `${U}#h2` }, (c) => c.js("document.querySelector('.roller').scrollTop=9999"))]);
await Promise.all([
  mach('note-fon-zettel', N, async (c) => { await c.klick('.zeilen .z:nth-child(5) textarea'); await c.tippe(' >>'); await warte(150); await c.js('document.activeElement.blur()'); }), mach('note-klein-tag', { ...N, breite: 340, hoehe: 480, finger: false, url: `${U}?klein` }), mach('note-desk-at', { ...D, ...N, url: `${U}#h3` }, async (c) => { await c.klick('.phantom textarea'); await c.tippe('Kaffee mit @t'); }), mach('note-fon-blatt', { ...N, url: `${U}#h3` }, (c) => c.klick('.sk')), mach('note-desk-tag', { ...D, ...N, url: `${U}#2026-12-20` }),
  mach('note-klein', { ...N, breite: 340, hoehe: 480, finger: false, url: `${U}?klein` }, (c) => c.js("tagein.zeige('h2')")), mach('note-desk-schraeg', { ...D, ...N, url: `${U}#h3` }, async (c) => { await c.klick('.phantom textarea'); await c.tippe('/'); })]);
