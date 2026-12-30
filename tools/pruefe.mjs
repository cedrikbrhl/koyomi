// Bedient die App im echten Chrome wie ein Mensch: node tools/pruefe.mjs (vorher: node tools/server.mjs)
import { beispiel, chrome, warte } from './chrome.mjs';
import { AsyncLocalStorage } from 'node:async_hooks';
let fehler = 0; const blatt = new AsyncLocalStorage(), sage = (...x) => (blatt.getStore() || console).log(...x), ok = (t, w, mehr = '') => { if (!w) fehler++; sage(`${w ? 'ok    ' : 'FEHLER'} ${t}${w ? '' : `  → ${typeof mehr === 'string' ? mehr : JSON.stringify(mehr)}`}`); }, gl = (t, a, b) => ok(t, JSON.stringify(a) === JSON.stringify(b), `ist ${JSON.stringify(a)}, soll ${JSON.stringify(b)}`);
const D = { breite: 1100, hoehe: 720, heute: '2026-12-30' }, U = 'http://127.0.0.1:4173/', nur = process.argv[2];
// Jeder Abschnitt hat sein eigenes Chrome; vier laufen gleichzeitig, die Ausgabe bleibt je Abschnitt zusammen.
const schlange = [], lauf = (name, opt, fn) => { if (!nur || name.includes(nur)) schlange.push(async () => { const zeilen = [`\n${name}`]; await blatt.run({ log: (...x) => zeilen.push(x.map((y) => (typeof y === 'string' ? y : JSON.stringify(y))).join(' ')) }, () => einer(name, opt, fn)); console.log(zeilen.join('\n')); }); };
const einer = async (name, opt, fn) => { const c = await chrome({ heute: '2026-12-30', ...opt }); try { await c.lade(opt.url); await fn(c); } catch (e) { ok(name, false, e.stack.split('\n').slice(0, 3).join(' ')); } ok('keine Fehlermeldungen', !c.meldungen.length, c.meldungen.slice(0, 3)); await c.ende(); };
const fokus = (c) => c.js(`document.activeElement.tagName==='TEXTAREA'?[document.activeElement.value,document.activeElement.selectionStart]:null`);

lauf('Schreiben am Mac', { ...D, daten: null }, async (c) => {
  await c.klick('.phantom textarea'); await c.tippe('Milch{Enter}Brot{Enter}Käse'); gl('drei Aufgaben', await c.zeilen(), ['oMilch', 'oBrot', 'oKäse']);
  await c.tippe('{Enter}{Enter}'); await c.tippe('Notiz'); gl('Enter auf leerer Aufgabe wird Text', await c.zeilen(), ['oMilch', 'oBrot', 'oKäse', 'Notiz']);
  await c.tippe('{Enter}# Titel{Enter}- eins{Enter}zwei{Enter}{Enter}[] Haken'); gl('Kürzel', await c.zeilen(), ['oMilch', 'oBrot', 'oKäse', 'Notiz', '#Titel', '-eins', '-zwei', 'oHaken']);
  await c.tippe('{Tab}'); ok('Einrücken nur unter Passendem', (await c.zeilen()).at(-1).includes('Haken')); await c.tippe('{Shift+Tab}');
  await c.tippe('{Meta+Enter}'); ok('⌘Enter hakt ab', (await c.zeilen()).at(-1) === 'xHaken', await c.zeilen());
  await c.tippe('{Meta+z}'); ok('⌘Z nimmt den Haken zurück', (await c.zeilen()).at(-1) === 'oHaken', await c.zeilen());
  for (let i = 0; i < 30; i++) await c.tippe('{Meta+z}'); gl('⌘Z bis leer', await c.zeilen(), []);
  for (let i = 0; i < 40; i++) await c.tippe('{Meta+Shift+z}'); ok('Wiederholen bis zum Ende', (await c.zeilen()).length === 8 && (await c.zeilen()).at(-1) === 'xHaken', await c.zeilen());
  await c.lade(); gl('nach Neuladen alles da', (await c.zeilen()).length, 8);
});
lauf('Teilen, Verbinden, Pfeile', { ...D, daten: null }, async (c) => {
  await c.klick('.phantom textarea'); await c.tippe('HalloWelt'); for (let i = 0; i < 4; i++) await c.tippe('{ArrowLeft}'); await c.tippe('{Enter}'); gl('Teilen', await c.zeilen(), ['oHallo', 'oWelt']); gl('Cursor vorn', await fokus(c), ['Welt', 0]);
  await c.tippe('{Backspace}'); gl('erst Haken weg', await c.zeilen(), ['oHallo', 'Welt']); await c.tippe('{Backspace}'); gl('dann verbinden', await c.zeilen(), ['oHalloWelt']); gl('Cursor an der Naht', await fokus(c), ['HalloWelt', 5]);
  await c.tippe('{Enter}{ArrowUp}'); gl('Pfeil hoch', (await fokus(c))[0], 'Hallo'); await c.tippe('{ArrowDown}'); gl('Pfeil runter', (await fokus(c))[0], 'Welt');
  await c.tippe('{Alt+Meta+ArrowUp}'); gl('Verschieben', await c.zeilen(), ['oWelt', 'oHallo']);
  await c.tippe('{Meta+Shift+Backspace}'); gl('Löschen', await c.zeilen(), ['oHallo']); await c.tippe('{Meta+z}'); gl('und zurück', await c.zeilen(), ['oWelt', 'oHallo']);
});
lauf('Datum lesen, Menü, Kalender', { ...D, daten: null }, async (c) => {
  await c.klick('.phantom textarea'); await c.tippe('Zahnarzt morgen'); await warte(100); gl('bietet morgen an', await c.js(`document.querySelector('.angebot')?.textContent`), 'Morgen');
  await c.klick('.angebot'); await warte(100); gl('zieht nach Klick um', await c.zeilen(), []); sage('      ', await c.js(`document.querySelector('.hinweis').textContent`)); await c.tippe('{Meta+z}'); gl('ein Schritt zurück', await c.zeilen(), ['oZahnarzt morgen']);
  await c.klick('.z textarea'); await c.js(`document.activeElement.setSelectionRange(99,99)`); await c.tippe('{Tab}'); await warte(80); await c.js(`tagein.zeige('2026-12-31')`); await warte(80); gl('liegt morgen, ohne das Wort', await c.zeilen(), ['oZahnarzt']); await c.js(`tagein.heute()`); await warte(80); await c.klick('.phantom textarea');
  await c.tippe('Brief{Meta+d}'); await warte(250); ok('⌘D öffnet Auswahl', await c.js(`!!document.querySelector('.menue,.kalender')`)); sage('      ', await c.js(`document.querySelector('.menue')?.innerText.replace(/\\n+/g,' | ')`)); await c.tippe('{Escape}'); await warte(100); ok('Esc schließt', await c.js(`!document.querySelector('.menue,.kalender')`)); gl('Fokus bleibt', (await fokus(c))?.[0], 'Brief');
  await c.tippe(' /'); await warte(100); await c.tippe('über'); ok('Menü filtert', await c.js(`document.querySelectorAll('.menue button').length===1`), await c.js(`document.querySelector('.menue')?.innerText`)); await c.tippe('{Enter}'); ok('wird Überschrift', (await c.zeilen()).includes('#Brief'), await c.zeilen());
});
lauf('Einfügen', { ...D, daten: null }, async (c) => {
  const fuege = (t) => c.js(`(()=>{const d=new DataTransfer();d.setData('text/plain',${JSON.stringify(t)});document.activeElement.dispatchEvent(new ClipboardEvent('paste',{clipboardData:d,bubbles:true,cancelable:true}))})()`);
  await c.klick('.phantom textarea'); await fuege('# Einkauf\n- [ ] Eier\n- [x] Mehl\n  - [ ] Zucker\n• Punkt\nText'); await warte(80); gl('Liste aus Markdown', await c.zeilen(), ['#Einkauf', 'oEier', 'xMehl', 'o>Zucker', '-Punkt', 'Text']); await c.tippe('{Meta+z}'); gl('in einem Schritt zurück', await c.zeilen(), []);
});
lauf('Tage, Seiten, Später', D, async (c) => {
  await c.klick('.zahl'); gl('Rückblick führt ins Vorjahr', await c.js('location.hash'), '#2025-12-30'); ok('Knopf Heute da', await c.js(`!!document.querySelector('.heim')`)); await c.js('history.back()'); await warte(200); gl('Zurück geht', await c.js('location.hash'), '#heute');
  await c.klick('.offenzeile'); gl('zwei offene', await c.js(`document.querySelectorAll('.offen li').length`), 2); await c.klick('.alle'); await warte(100); ok('Alle auf heute', (await c.zeilen()).includes('oAkkus laden') && await c.js(`document.querySelector('.offen').hidden`), await c.zeilen()); await c.klick('.hinweis .tat'); await warte(100); ok('Rückgängig im Hinweis', !(await c.zeilen()).includes('oAkkus laden'));
  await c.klick('.nav [data-ort=spaeter]'); await warte(100); gl('Später', await c.zeilen(), ['oMal nach Island']); gl('Liegen geblieben', await c.js(`document.querySelector('.liegen li .t').firstChild.textContent`), 'Keller aufräumen');
  await c.klick('.nav [data-ort=s2]'); await c.klick('.z .k'); await warte(600); ok('Haken auf Seite', (await c.zeilen())[0].startsWith('o'), await c.zeilen());
  await c.js(`document.querySelector('.nav button.unten').previousSibling.click()`); await warte(80); await c.tippe('Garten{Enter}Rasen säen'); await warte(80); gl('neue Seite', await c.zeilen(), ['Rasen säen']); ok('in der Leiste', await c.js(`[...document.querySelectorAll('.nav .seiten span')].some(e=>e.textContent==='Garten')`));
  await c.klick('.kopf .mehr'); await warte(200); await c.js(`[...document.querySelectorAll('.menue button')].at(-1).click()`); await warte(200); ok('Seite gelöscht, wieder bei Heute', await c.js(`!document.documentElement.classList.contains('zeitlos')&&![...document.querySelectorAll('.nav .seiten span')].some(e=>e.textContent==='Garten')`)); await c.klick('.hinweis .tat'); await warte(100); ok('Seite wieder da', await c.js(`[...document.querySelectorAll('.nav .seiten span')].some(e=>e.textContent==='Garten')`));
  await c.tippe('{Meta+k}'); await c.tippe('lissabon'); await warte(80); await c.tippe('{Enter}'); await warte(100); gl('Suche öffnet Seite', await c.js('location.hash'), '#s2'); await c.tippe('{Meta+j}'); await warte(80); ok('⌘J Heute', await c.js(`document.querySelector('h1').textContent==='30. Dezember'`));
  await c.tippe('{Meta+k}'); await c.tippe('Fenster putzen am 12. März'); await warte(60); await c.js(`[...document.querySelectorAll('.reihe')].at(-2).click()`); await warte(100); sage('      ', await c.js(`document.querySelector('.hinweis').textContent`)); await c.klick('.hinweis .tat'); await warte(100); gl('Aufgeschrieben für März', [await c.js('location.hash'), (await c.zeilen()).at(-1)], ['#2027-03-12', 'oFenster putzen']);
});
lauf('Ziehen am Mac', D, async (c) => {
  const vor = await c.zeilen(), n = await c.js(`[...document.querySelectorAll('.zeilen .z')].map(e=>e.getBoundingClientRect()).map(r=>({x:r.x,y:r.y+r.height/2,h:r.height}))`);
  await c.s('Input.dispatchMouseEvent', { type: 'mouseMoved', x: n[4].x + 20, y: n[4].y }); await warte(150); await c.ziehe({ x: n[4].x - 14, y: n[4].y }, { x: n[1].x - 14, y: n[1].y - 18 }); await warte(200); const nach = await c.zeilen(); gl('Mama ganz nach vorn', nach.slice(0, 3), ['oWohnung in Graça anfragen', 'oMama anrufen', 'oObjektiv aus der Reparatur abholen']); await c.tippe('{Meta+z}'); gl('und zurück', await c.zeilen(), vor);
});
lauf('Zeitband', D, async (c) => {
  const b = await c.ort('.band'); await c.klick({ x: 28 + (1100 - 56) / 2, y: b.y - 8 }); await warte(400); ok('Klick in die Mitte führt in den Sommer', /2026-0[67]/.test(await c.js('location.hash')), await c.js('location.hash')); await c.tippe('{Meta+j}');
  await c.js(`document.querySelector('.band').focus()`); await c.tippe('{ArrowLeft}{ArrowLeft}'); await warte(200); ok('Pfeile auf dem Band', await c.js(`document.querySelector('h1').textContent==='28. Dezember'`), await c.js(`document.querySelector('h1').textContent`));
});
lauf('iPhone-Größe', {}, async (c) => {
  await c.klick('.eing textarea'); await c.tippe('Blumen gießen{Enter}'); await warte(80); ok('Eingabefeld legt an', (await c.zeilen()).at(-2) === 'oBlumen gießen', await c.zeilen()); ok('Fokus bleibt im Feld', await c.js(`document.activeElement.matches('.eing textarea')`));
  await c.tippe('Tickets am Freitag'); await warte(80); ok('Datumsmarke', await c.js(`!!document.querySelector('.marke')`)); sage('      ', await c.js(`document.querySelector('.marke').textContent`)); await c.klick('.plus'); await warte(80); sage('      ', await c.js(`document.querySelector('.hinweis')?.textContent`));
  await c.tippe('Pullover @gesch'); await warte(80); await c.klick('.menue button'); await warte(80); gl('Seite als Marke', await c.js(`document.querySelector('.marke').textContent`), 'Geschenkideen'); await c.tippe('{Enter}'); await warte(80); await c.js('document.activeElement.blur()'); await warte(150);
  await c.klick('.sk'); await warte(400); await c.js(`[...document.querySelectorAll('.reihe')].find(e=>e.textContent==='Geschenkideen').click()`); await warte(300); ok('liegt auf der Seite', (await c.zeilen()).some((z) => z.endsWith('Pullover')), await c.zeilen());
  await c.js(`tagein.heute()`); await warte(300); await c.ziehe({ x: 300, y: 300 }, { x: 120, y: 306 }); await warte(400); gl('Wischen: morgen', await c.js(`document.querySelector('h1').textContent`), '31. Dezember'); await c.ziehe({ x: 100, y: 300 }, { x: 300, y: 296 }); await warte(400); gl('Wischen: zurück', await c.js(`document.querySelector('h1').textContent`), '30. Dezember');
  const k = await c.ort('.zeilen .z:nth-child(2) .k'); await c.klick(k); await warte(100); ok('Haken antippen', (await c.zeilen())[1].startsWith('x')); ok('Tastatur bleibt zu', await c.js(`document.activeElement.tagName!=='TEXTAREA'`));
  await c.klick('.zeilen .z:nth-child(3) textarea'); await warte(100); ok('Leiste über der Tastatur', await c.js(`getComputedStyle(document.querySelector('.tasten')).display==='flex'&&getComputedStyle(document.querySelector('.fuss')).display==='none'`)); await c.klick('.fertigKnopf'); await warte(200); ok('Fertig schließt', await c.js(`getComputedStyle(document.querySelector('.fuss')).display!=='none'`));
  ok('nichts ragt seitlich heraus', await c.js(`document.querySelector('.roller').scrollWidth<=innerWidth&&document.documentElement.scrollWidth<=innerWidth`));
});
lauf('Tastatur bleibt auf dem iPhone', { daten: null }, async (c) => {
  await c.klick('.phantom textarea'); await c.js(`(()=>{window.da=document.activeElement;window.weg=0;da.addEventListener('blur',()=>{weg++})})()`);
  await c.tippe('Eins{Enter}Zwei{Enter}Drei{Enter}Vier'); gl('vier Aufgaben', await c.zeilen(), ['oEins', 'oZwei', 'oDrei', 'oVier']); ok('immer dasselbe Feld, nie ohne Fokus', await c.js('document.activeElement===da&&weg===0'), await c.js('weg'));
  for (let i = 0; i < 6; i++) await c.tippe('{Backspace}'); gl('zurück in die Zeile davor', await fokus(c), ['Drei', 4]); ok('auch beim Löschen dasselbe Feld', await c.js('document.activeElement===da&&weg===0'), await c.js('weg'));
  await c.klick('.zeilen .z:nth-child(1) .k'); await warte(80); gl('Haken lässt den Cursor stehen', [(await c.zeilen())[0], await fokus(c)], ['xEins', ['Drei', 4]]);
  for (let i = 0; i < 20; i++) await c.tippe(`${i}{Enter}`); ok('zwanzig weitere Zeilen', (await c.zeilen()).length === 23, (await c.zeilen()).length); ok('Cursor bleibt über der Leiste sichtbar', await c.js(`(()=>{const r=document.activeElement.getBoundingClientRect(),t=document.querySelector('.tasten').getBoundingClientRect();return r.top>0&&r.bottom<=t.top})()`));
});
for (const [breite, hoehe] of [[375, 667], [320, 568]]) lauf(`Schmal ${breite}`, { breite, hoehe }, async (c) => {
  const passt = (was) => c.js(`(()=>{const l=[...document.querySelectorAll('h1,.titel textarea,.fuss button,.eing,.tasten button,.zeilen textarea,.blatt button,.kopf button')].filter(e=>e.offsetParent&&!e.closest('.band')).filter(e=>{const r=e.getBoundingClientRect();return r.width&&(r.left<-1||r.right>innerWidth+1)}).map(e=>e.className||e.tagName);return document.documentElement.scrollWidth>innerWidth?['Seite',...l]:l})()`).then((l) => gl(was, l, []));
  await passt('Heute passt'); await c.js(`tagein.zeige('2026-09-30')`); await warte(250); await passt('30. September passt'); gl('Überschrift bleibt einzeilig', await c.js(`(()=>{const h=document.querySelector('h1');return h.getBoundingClientRect().height<parseFloat(getComputedStyle(h).fontSize)*1.6})()`), true);
  await c.klick('.phantom textarea'); await warte(120); await passt('Schreibleiste passt'); await c.js('document.activeElement.blur()'); await warte(120); await c.klick('.sk'); await warte(400); await passt('Übersicht passt');
});
lauf('Menüleiste', { breite: 340, hoehe: 460, finger: false, url: `${U}?klein` }, async (c) => {
  ok('Feld sofort bereit', await c.js(`document.activeElement.matches('.eing textarea')`)); await c.tippe('Schnell notiert{Enter}'); await warte(80); ok('angelegt', (await c.zeilen()).includes('oSchnell notiert')); await c.klick('.kopf .mehr'); await warte(200); ok('Menü passt ins Fenster', await c.js(`(()=>{const r=document.querySelector('.menue').getBoundingClientRect();return r.left>=0&&r.right<=innerWidth&&r.bottom<=innerHeight})()`)); sage('      ', await c.js(`document.querySelector('.menue').innerText.replace(/\\n+/g,' | ')`));
});
const N = { ...D, daten: beispiel('2026-12-30', true) }, titel = (c) => c.js(`document.querySelector('.titel textarea')?.value ?? document.querySelector('h1').textContent`);
lauf('Verlinkte Seiten', N, async (c) => {
  await c.js(`tagein.zeige('h0')`); await warte(250); await c.klick('.zeilen .z.seite .tx'); await warte(250); gl('Klick öffnet die Seite', await titel(c), 'Freunde'); gl('Weg nach oben', await c.js(`document.querySelector('.oben').textContent`), 'Home'); await c.klick('.oben button'); await warte(250); gl('und zurück', await titel(c), 'Home');
  await c.js(`tagein.zeige('h3')`); await warte(250); await c.klick('.phantom textarea'); await c.tippe('@Til'); await warte(80); await c.tippe('{Enter}'); await warte(80); await c.tippe('{Enter}'); await warte(80); await c.tippe('Kaffee mit @Til'); await warte(80); await c.tippe('{Enter}'); await warte(80); await c.tippe(' und Kuchen{Enter}'); await warte(80); await c.tippe('@Neuling'); await warte(80); await c.tippe('{Enter}'); await warte(80); await c.tippe('{Enter}'); await warte(150);
  gl('@ allein wird Weg, im Satz bleibt Text', await c.js(`[...document.querySelectorAll('.zeilen .z')].map(e=>e.classList[1]+':'+e.querySelector('textarea').value)`), ['seite:Tilda', 'text:Kaffee mit Tilda und Kuchen', 'seite:Neuling', 'text:', 'text:']);
  await c.js(`document.activeElement.blur()`); await warte(100); await c.js(`tagein.zeige('h0')`); await warte(200); ok('in der Leiste unter Oskar', await c.js(`(()=>{const f=n=>[...document.querySelectorAll('.nav .zweig')].find(e=>e.textContent===n);f('Oskar').querySelector('.auf').click();return f('Neuling')?.firstChild.dataset.tiefe==='3'})()`));
  await c.js(`tagein.zeige('h2')`); await warte(200); ok('Aus deinen Tagen', await c.js(`document.querySelector('.frueher').innerText.includes('Weihnachtsmarkt')`)); await c.klick('.frueher .zahl'); await warte(250); gl('führt zum Tag', await titel(c), '20. Dezember');
});
lauf('Weiterschieben mit >>', D, async (c) => {
  await c.klick('.zeilen .z:nth-child(5) textarea'); await c.tippe(' >>'); await warte(150); ok('steht durchgestrichen da', await c.js(`document.querySelector('.weiter').innerText.replace(/\\s+/g,' ').includes('›› Mama anrufen Morgen')`)); ok('nicht mehr in der Liste', !(await c.zeilen()).includes('oMama anrufen')); await c.klick('.weiter button'); await warte(250); ok('liegt auf morgen', (await c.zeilen()).includes('oMama anrufen')); await c.tippe('{Meta+z}'); await c.tippe('{Meta+j}'); await warte(250); ok('Rückgängig', (await c.zeilen()).includes('oMama anrufen') && await c.js(`document.querySelector('.weiter').hidden`));
});
await Promise.all([1, 2, 3, 4].map(async () => { for (let f; (f = schlange.shift());) await f(); }));
console.log(fehler ? `\n${fehler} Fehler` : '\nAlles gut'); process.exit(fehler ? 1 : 0);
