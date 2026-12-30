// Bedient die App im echten Chrome wie ein Mensch: node tools/pruefe.mjs (vorher: node tools/server.mjs)
import { beispiel, chrome, warte } from './chrome.mjs';
import { AsyncLocalStorage } from 'node:async_hooks';
let fehler = 0; const blatt = new AsyncLocalStorage(), sage = (...x) => (blatt.getStore() || console).log(...x), ok = (t, w, mehr = '') => { if (!w) fehler++; sage(`${w ? 'ok    ' : 'FEHLER'} ${t}${w ? '' : `  → ${typeof mehr === 'string' ? mehr : JSON.stringify(mehr)}`}`); }, gl = (t, a, b) => ok(t, JSON.stringify(a) === JSON.stringify(b), `ist ${JSON.stringify(a)}, soll ${JSON.stringify(b)}`);
const D = { breite: 1100, hoehe: 720, heute: '2026-12-30' }, U = 'http://127.0.0.1:4173/', nur = process.argv[2] === 'teil' ? null : process.argv[2], teil = process.argv[2] === 'teil' ? process.argv[3].split('/').map(Number) : null; let nummer = 0;
// Jeder Abschnitt hat sein eigenes Chrome; vier laufen gleichzeitig, die Ausgabe bleibt je Abschnitt zusammen.
const schlange = [], lauf = (name, opt, fn) => { if (teil ? nummer++ % teil[1] === teil[0] - 1 : !nur || name.includes(nur)) schlange.push(async () => { const ab = Date.now(), zeilen = [`\n${name}`]; await blatt.run({ log: (...x) => zeilen.push(x.map((y) => (typeof y === 'string' ? y : JSON.stringify(y))).join(' ')) }, () => einer(name, opt, fn)); zeilen[0] += `  (${((Date.now() - ab) / 1000).toFixed(1)} s)`; console.log(zeilen.join('\n')); }); };
const einer = async (name, opt, fn) => { const c = await chrome({ heute: '2026-12-30', ...opt }); try { if (opt.url !== 'about:blank') await c.lade(opt.url); await fn(c); } catch (e) { ok(name, false, e.stack.split('\n').slice(0, 3).join(' ')); } ok('keine Fehlermeldungen', !c.meldungen.length, c.meldungen.slice(0, 3)); await c.ende(); };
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
  gl('nur Erledigtes trägt einen Strich', await c.js(`[...document.querySelectorAll('.zeilen .z.aufgabe:not(.phantom)')].every(e=>(getComputedStyle(e.querySelector('textarea')).textDecorationLine==='line-through')===e.classList.contains('fertig'))`), true); // sonst streicht Chrome Tippfehler durch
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
  await c.klick('.offenzeile'); gl('zwei offene', await c.js(`document.querySelectorAll('.offen li').length`), 2); await c.klick('.alle .still'); await warte(100); ok('Alle auf heute', (await c.zeilen()).includes('oAkkus laden') && await c.js(`document.querySelector('.offen').hidden`), await c.zeilen()); await c.klick('.hinweis .tat'); await warte(100); ok('Rückgängig im Hinweis', !(await c.zeilen()).includes('oAkkus laden'));
  await c.klick('.nav [data-ort=spaeter]'); await warte(100); gl('Später', await c.zeilen(), ['oMal nach Island']); gl('Liegen geblieben', await c.js(`document.querySelector('.liegen li .t').firstChild.textContent`), 'Keller aufräumen');
  await c.klick('.nav [data-ort=s2]'); await c.klick('.z .k'); await warte(600); ok('Haken auf Seite', (await c.zeilen())[0].startsWith('o'), await c.zeilen());
  await c.js(`document.querySelector('.nav button.unten').previousSibling.click()`); await warte(80); await c.tippe('Garten{Enter}Rasen säen'); await warte(350); gl('neue Seite', await c.zeilen(), ['Rasen säen']); ok('in der Leiste', await c.js(`[...document.querySelectorAll('.nav .seiten span')].some(e=>e.textContent==='Garten')`), await c.js(`[...document.querySelectorAll('.nav .seiten span')].map(e=>e.textContent)`));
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
  await c.tippe('Pullover @gesch'); await warte(80); await c.klick('.menue button:last-child'); await warte(80); gl('Seite als Marke', await c.js(`document.querySelector('.marke').textContent`), 'Auf „Geschenkideen“'); await c.tippe('{Enter}'); await warte(80); await c.js('document.activeElement.blur()'); await warte(150);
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
  await c.js(`document.activeElement.blur()`); await warte(100); await c.js(`tagein.zeige('h0')`); await warte(200); ok('verlassene Zweige gehen wieder zu', !(await texte(c, '.nav .zweig')).includes('Oskar')); ok('in der Leiste unter Oskar', await c.js(`(()=>{const f=n=>[...document.querySelectorAll('.nav .zweig')].find(e=>e.textContent===n);[...['Home','Freunde']].forEach(n=>{const k=f(n)?.querySelector('.auf');if(k?.ariaExpanded==='false')k.click()});f('Oskar').querySelector('.auf').click();return f('Neuling')?.firstChild.dataset.tiefe==='3'})()`));
  await c.js(`tagein.zeige('h2')`); await warte(200); ok('Aus deinen Tagen', await c.js(`document.querySelector('.frueher').innerText.includes('Weihnachtsmarkt')`)); await c.klick('.frueher .zahl'); await warte(250); gl('führt zum Tag', await titel(c), '20. Dezember');
});
lauf('Weiterschieben mit >>', D, async (c) => {
  await c.klick('.zeilen .z:nth-child(5) textarea'); await c.tippe(' >>'); await warte(150); ok('steht durchgestrichen da', await c.js(`document.querySelector('.weiter').innerText.replace(/\\s+/g,' ').includes('›› Mama anrufen Morgen')`)); ok('nicht mehr in der Liste', !(await c.zeilen()).includes('oMama anrufen')); await c.klick('.weiter button'); await warte(250); ok('liegt auf morgen', (await c.zeilen()).includes('oMama anrufen')); await c.tippe('{Meta+z}'); await c.tippe('{Meta+j}'); await warte(250); ok('Rückgängig', (await c.zeilen()).includes('oMama anrufen') && await c.js(`document.querySelector('.weiter').hidden`));
});
const texte = (c, w) => c.js(`[...document.querySelectorAll(${JSON.stringify(w)})].map(e=>e.innerText.replace(/\\s+/g,' ').trim())`), menue = async (c, name) => { await c.klick('.kopf .mehr'); await warte(150); await c.js(`[...document.querySelectorAll('.menue [role^=menuitem],.menue button')].find(e=>e.innerText.includes(${JSON.stringify(name)})).click()`); await warte(250); };
lauf('Vorlagen', N, async (c) => {
  await c.js('tagein.neueSeite()'); await warte(250); await c.tippe('Mara'); await warte(200); const da = await texte(c, '.auswahl button'); ok('leere Seite bietet Vorlagen an', da.includes('Mensch') && da.includes('Hochzeit') && !da.includes('Treffen'), da);
  await c.js(`[...document.querySelectorAll('.auswahl button')].find(e=>e.innerText.includes('Mensch')).click()`); await warte(250); ok('gefüllt, Cursor bei Geburtstag', (await c.zeilen()).length > 6 && (await fokus(c))[0].startsWith('Geburtstag'), await fokus(c)); ok('Angebot ist weg', await c.js(`document.querySelector('.auswahl').hidden`)); gl('liegt unter Menschen', await c.js(`[...document.querySelectorAll('.oben button')].map((b) => b.textContent).join(' · ')`), 'Heute · Menschen');
  await c.tippe('14. März 1994'); await warte(150); await c.klick('.zeilen .geburtstag'); await warte(200); ok('Geburtstag übernommen', !(await c.js(`!!document.querySelector('.zeilen .geburtstag')`)));
  await c.js(`tagein.zeige('2027-03-14')`); await warte(250); ok('Alter am Tag', await c.js(`document.querySelector('.blattseite').innerText.includes('wird 33')`), await c.js(`document.querySelector('.blattseite').innerText`)); await c.klick('.zeilen .ziel'); await warte(250); gl('führt zum Menschen', await titel(c), 'Mara');
  await c.js(`[...document.querySelectorAll('.tagname .heim')].find(e=>/Treffen/.test(e.textContent)).click()`); await warte(250); ok('Treffen steht heute', (await c.zeilen()).some((x) => x.includes('Treffen mit Mara'))); await c.tippe('neue Wohnung'); await warte(150);
  await c.js(`document.activeElement.blur();[...document.querySelectorAll('.zeilen .z')].find(e=>e.querySelector('textarea')?.value.startsWith('Treffen mit')).querySelector('.ziel').click()`); await warte(250); ok('und neben Mara', await c.js(`document.querySelector('.frueher').innerText.includes('neue Wohnung')`)); ok('leeres „Nächstes Mal“ bleibt weg', !(await c.js(`document.querySelector('.frueher').innerText.includes('Nächstes Mal')`)));
});
lauf('Vorlage mit Schrägstrich', D, async (c) => {
  await c.js(`tagein.zeige('2027-01-04')`); await warte(250); await c.klick('.phantom textarea'); await c.tippe('/treff'); await warte(150); await c.tippe('{Enter}'); await warte(200); const l = await c.js(`[...document.querySelectorAll('.zeilen .z:not(.phantom) textarea')].map(e=>e.value.trim())`); gl('Tagesvorlage', l.slice(0, 3), ['Treffen mit', '', 'Nächstes Mal:']); gl('Cursor hinter „Treffen mit“', await fokus(c), ['Treffen mit ', 12]);
});
lauf('Eigene Vorlage', D, async (c) => {
  await c.js('tagein.einstellungen()'); await warte(200); await c.js(`[...document.querySelectorAll('.koerper button')].find(e=>e.innerText.includes('Vorlagen')).click()`); await warte(150); await c.js(`[...document.querySelectorAll('.koerper button')].find(e=>e.innerText.includes('Reise')).click()`); await warte(250); gl('geöffnet', await titel(c), 'Reise'); ok('nicht in der Seitenleiste', !(await texte(c, '.nav .zweig')).includes('Reise')); ok('sagt, was sie ist', /Vorlage für neue Seiten/.test(await c.js(`document.querySelector('.tagname').innerText`)));
  await menue(c, 'zurücksetzen'); ok('zurück in der Liste', await c.js(`document.querySelector('.koerper').innerText.includes('Neue Vorlage')`));
});
lauf('Demnächst und lange Listen', { ...D, daten: [...beispiel('2026-12-30', true), ...Array.from({ length: 30 }, (_, i) => ({ k: `s:lang${i}`, offen: true, d: { id: `lang${i}`, titel: `Thema ${i}`, zeichen: '', rang: 1e6 + i, am: 1 } })), { k: 'z:bald', offen: true, d: { id: 'bald', ort: '2027-01-01', art: 'aufgabe', text: 'Neujahr anstoßen', einzug: 0, rang: 1, fertig: null, am: 1 } }] }, async (c) => {
  ok('steht neben heute', await c.js(`document.querySelector('.bald').innerText.includes('Neujahr anstoßen')`)); await c.klick('.bald button'); await warte(250); gl('führt zum Tag', await titel(c), '1. Januar');
  await c.js(`tagein.zeige('lang3')`); await warte(200); await menue(c, 'Einordnen'); ok('Suchfeld hat den Fokus', await c.js(`document.activeElement.matches('.menue .filter')`)); await c.tippe('Oskar'); await warte(120); await c.tippe('{Enter}'); await warte(250); ok('gefiltert eingeordnet', (await c.js(`document.querySelector('.oben').textContent`)).endsWith('Oskar'));
});
/* ---------- Verlinken, Abbrechen, Tastatur: aus den Befunden der Tester vom 30.12.2026 ---------- */
const M = { daten: beispiel('2026-12-30', true) }, knopfLeiste = (c, n) => c.klick(`.tasten button[aria-label="${n}"]`), eintrag = async (c, n) => { ok(`Eintrag „${n}“ da`, await c.js(`(()=>{const e=[...document.querySelectorAll('.menue button')].find(e=>e.innerText.trim().startsWith(${JSON.stringify(n)}));if(!e)return false;e.click();return true})()`), await c.js(`document.querySelector('.menue')?.innerText`)); await warte(150); };
const verweis = (c, n) => c.js(`(()=>{const u=[...document.querySelectorAll('.verweis u')].find(e=>e.textContent===${JSON.stringify(n)});if(!u)return null;const r=u.getBoundingClientRect();return{x:r.x+r.width/2,y:r.y+r.height/2}})()`), feldText = (c) => c.js('document.activeElement.value');
lauf('Verlinken am Handy', M, async (c) => {
  await c.js(`tagein.zeige('2026-12-20')`); await warte(300); await c.klick(await verweis(c, 'Tilda')); await warte(300); gl('Name im Text öffnet die Seite', await titel(c), 'Tilda'); ok('Tastatur bleibt zu', await c.js(`document.activeElement.tagName!=='TEXTAREA'`));
  gl('Zurück steht oben', await c.js(`document.querySelector('.kam')?.textContent`), '20. Dez.'); await c.klick('.kam'); await warte(300); gl('und führt zurück', await titel(c), '20. Dezember');
  await c.js(`tagein.zeige('s2')`); await warte(300); await c.klick('.zeilen .z:nth-child(3) textarea'); await c.js('document.activeElement.setSelectionRange(99,99)'); const vor = await feldText(c);
  await knopfLeiste(c, 'Seite verlinken'); await warte(150); ok('@ zeigt Seiten', await c.js(`!!document.querySelector('.menue')`)); await knopfLeiste(c, 'Seite verlinken'); await warte(120); gl('Abbrechen lässt nichts zurück', await feldText(c), vor);
  await knopfLeiste(c, 'Seite verlinken'); await c.tippe('Tild'); await warte(120); await c.klick('.menue button'); await warte(150); gl('verlinkt', await feldText(c), `${vor} Tilda`); ok('kein @ übrig', !(await feldText(c)).includes('@'));
  await c.tippe(' am @Neue Liste'); await warte(120); await eintrag(c, 'Neue Seite „Neue Liste“'); gl('neue Seite mit zwei Wörtern', await feldText(c), `${vor} Tilda am Neue Liste`); await c.klick('.fertigKnopf'); await warte(250);
  await c.klick(await verweis(c, 'Neue Liste')); await warte(300); gl('beide Namen antippbar', await titel(c), 'Neue Liste');
  await c.klick('.titel textarea'); await c.tippe('n'); await c.js('document.activeElement.blur()'); await warte(200); await c.js('history.back()'); await warte(300); ok('neuer Name zieht im Text nach', (await c.zeilen()).some((z) => z.endsWith('am Neue Listen')), await c.zeilen());
});
lauf('Listen untereinander', M, async (c) => {
  await c.js(`tagein.zeige('s4')`); await warte(300); await menue(c, 'Andere Seite verlinken'); await warte(150); await eintrag(c, 'Gelesen'); ok('Verweis steht auf der Seite', await c.js(`[...document.querySelectorAll('.z.seite textarea')].some(e=>e.value==='Gelesen')`));
  await c.js(`tagein.zeige('s5')`); await warte(300); await menue(c, 'Andere Seite verlinken'); await warte(150); await eintrag(c, 'Geschenkideen'); ok('und zurück verlinkt', await c.js(`[...document.querySelectorAll('.z.seite textarea')].some(e=>e.value==='Geschenkideen')`)); ok('beide zeigen aufeinander', (await c.js(`document.querySelector('.oben').textContent`)).includes('Geschenkideen'));
  await c.klick('.z.seite .tx'); await warte(300); gl('öffnet', await titel(c), 'Geschenkideen'); ok('Gegenrichtung sichtbar', (await c.js(`document.querySelector('.oben').textContent`)).includes('Gelesen'));
  await menue(c, 'Seite löschen'); await warte(300); await c.klick('.hinweis .tat'); await warte(300); gl('Rückgängig führt auf die Seite zurück', await titel(c), 'Geschenkideen');
});
lauf('Mehr-Knopf über der Tastatur', M, async (c) => {
  await c.klick('.zeilen .z:nth-child(4) textarea'); await warte(150); const vor = await feldText(c), n = (await c.zeilen()).length;
  await knopfLeiste(c, 'Mehr'); await warte(200); await eintrag(c, 'Nach oben'); ok('Menü bleibt beim Verschieben offen', await c.js(`!!document.querySelector('.menue')`)); gl('eine Zeile höher', (await c.zeilen())[2].slice(1), vor); gl('Cursor bleibt', await feldText(c), vor); await knopfLeiste(c, 'Mehr'); await warte(120); gl('Text unberührt', await feldText(c), vor);
  await knopfLeiste(c, 'Mehr'); await warte(150); await eintrag(c, 'Auf eine Seite legen'); await eintrag(c, 'Neue Seite'); await warte(300); ok('neue Seite, Titel bereit', await c.js(`document.activeElement.matches('.kopf .titel textarea')`)); await c.tippe('Sammlung'); gl('die Zeile liegt darauf', (await c.zeilen()).map((z) => z.slice(1)), [vor]);
  await c.js('tagein.heute()'); await warte(300); gl('und heute nicht mehr', (await c.zeilen()).length, n - 1); await c.klick('.zeilen .z:nth-child(2) textarea'); await warte(120); await knopfLeiste(c, 'Mehr'); await warte(120); await eintrag(c, 'Löschen'); gl('Löschen', (await c.zeilen()).length, n - 2);
});
lauf('Tastatur zu, Menü zu', M, async (c) => {
  await c.klick('.zeilen .z:nth-child(4) textarea'); await warte(150); const vor = await feldText(c); await knopfLeiste(c, 'Seite verlinken'); await warte(150); await c.js('document.activeElement.blur()'); await warte(250);
  ok('Menü ist zu', !(await c.js(`!!document.querySelector('.menue')`))); gl('kein @ bleibt stehen', (await c.zeilen())[3].slice(1), vor);
  await c.s('Emulation.setDeviceMetricsOverride', { width: 390, height: 440, deviceScaleFactor: 2, mobile: true }); await c.klick('.zeilen .z:nth-child(1) textarea'); await warte(200); await knopfLeiste(c, 'Mehr'); await warte(200);
  ok('angeschnittener Eintrag zeigt, dass es weitergeht', await c.js(`(()=>{const m=document.querySelector('.menue'),r=m.getBoundingClientRect();return m.scrollHeight>m.clientHeight&&r.top>=0&&[...m.querySelectorAll('button')].some(b=>{const q=b.getBoundingClientRect();return q.top<r.bottom-15&&q.bottom>r.bottom+8})})()`));
});
lauf('Automatische Großschreibung', { daten: null }, async (c) => {
  const um = async () => { for (const type of ['keyDown', 'keyUp']) await c.s('Input.dispatchKeyEvent', { type, key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13, modifiers: 8, ...(type === 'keyDown' ? { text: '\r' } : {}) }); await warte(60); };
  await c.klick('.phantom textarea'); await c.tippe('Eins'); await um(); await um(); await c.tippe('Notiz'); gl('Enter auf leerer Aufgabe beendet die Liste', await c.zeilen(), ['oEins', 'Notiz']);
});
lauf('iPhone verkleinert das Fenster mit', M, async (c) => {
  await c.klick('.eing textarea'); await c.s('Emulation.setDeviceMetricsOverride', { width: 390, height: 440, deviceScaleFactor: 2, mobile: true }); await warte(250); ok('Tastatur erkannt', await c.js(`document.querySelector('.app').classList.contains('tastatur')`));
  await c.tippe('Ganz neue Aufgabe{Enter}'); await warte(500); ok('Gesendetes ist zu sehen', await c.js(`(()=>{const e=[...document.querySelectorAll('.zeilen textarea')].find(e=>e.value==='Ganz neue Aufgabe'),r=e.getBoundingClientRect(),f=document.querySelector('.eing').getBoundingClientRect();return r.top>=0&&r.bottom<=f.top&&f.bottom<=innerHeight})()`));
  await c.js('document.activeElement.blur()'); await c.s('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true }); await warte(250); ok('danach wieder volle Höhe', await c.js(`document.querySelector('.app').getBoundingClientRect().height===innerHeight&&!document.querySelector('.app').classList.contains('tastatur')`));
});
lauf('Telefon quer', { ...M, breite: 844, hoehe: 390, finger: true }, async (c) => {
  ok('Eingabe und Band nebeneinander', await c.js(`(()=>{const a=document.querySelector('.eing').getBoundingClientRect(),b=document.querySelector('.band').getBoundingClientRect();return a.width>250&&b.left>=a.right&&b.width>250&&b.bottom<=innerHeight})()`)); await c.klick('.zeilen .z:nth-child(2) textarea'); await warte(200);
  ok('Knöpfe groß genug', await c.js(`[...document.querySelectorAll('.tasten button')].every(e=>{const r=e.getBoundingClientRect();return r.width>=44&&r.height>=44&&r.right<=innerWidth&&r.bottom<=innerHeight})`)); ok('Zeile bleibt sichtbar', await c.js(`(()=>{const r=document.activeElement.getBoundingClientRect(),t=document.querySelector('.tasten').getBoundingClientRect();return r.top>=0&&r.bottom<=t.top})()`));
});
lauf('Abbrechen und Zurückfinden', N, async (c) => {
  await c.klick('.phantom textarea'); await c.tippe('halb /'); await warte(100); await c.tippe('{Escape}'); await c.tippe('halb'); await warte(100); ok('nach Escape bleibt das Menü zu', !(await c.js(`!!document.querySelector('.menue')`))); gl('und der Schrägstrich steht', await feldText(c), 'halb /halb');
  await c.js('document.activeElement.blur()'); await c.js(`tagein.zeige('h2')`); await warte(250); await c.js(`document.querySelector('.roller').scrollTop=180`); await c.js(`tagein.zeige('h3')`); await warte(250); await c.js('history.back()'); await warte(300); ok('Zurück an dieselbe Stelle', Math.abs((await c.js(`document.querySelector('.roller').scrollTop`)) - 180) < 3);
  await c.js(`location.hash='#100%'`); await warte(200); ok('kaputte Adresse schadet nicht', (await titel(c)).includes('Dezember'));
  await c.js('tagein.einstellungen()'); await warte(250); await c.tippe('{ArrowDown}'); await warte(60); ok('Einstellungen mit Pfeilen', await c.js(`!!document.querySelector('.reihe.an')`)); await c.tippe('{Escape}'); await warte(300); ok('Escape schließt', !(await c.js(`!!document.querySelector('.blatt')`)));
});
lauf('Erster Sprung hat einen Rückweg', N, async (c) => {
  await c.js(`tagein.zeige('h2')`); await warte(250); ok('Zurück zu Heute ist da', await c.js(`!!document.querySelector('.oben .kam, .oben button[aria-label^="Zurück"]')`)); await c.js(`document.querySelector('.oben .kam').click()`); await warte(300); ok('und führt zu Heute', (await titel(c)).includes('Dezember'));
});
const RUECK = `(()=>{const e=document.querySelector('.oben .kam');if(!e)return 'fehlt';const r=e.getBoundingClientRect(),m=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);return e.contains(m)?e.textContent:'verdeckt'})()`;
lauf('Offenes auf morgen', { heute: '2026-12-30' }, async (c) => {
  const texte = () => c.js(`[...document.querySelectorAll('.offen li .t')].map(e=>e.firstChild.textContent)`), sagt = () => c.js(`document.querySelector('.hinweis span')?.textContent`);
  await c.klick('.offenzeile'); await warte(80); gl('beides da', await texte(), ['Rechnung schreiben', 'Akkus laden']);
  ok('nichts liegt übereinander', await c.js(`[...document.querySelectorAll('.offen li')].every(l=>{const s=l.querySelector('small'),r=document.createRange();r.selectNodeContents(s);return r.getBoundingClientRect().right<=l.querySelector('span').getBoundingClientRect().left&&l.querySelector('span').getBoundingClientRect().right<=innerWidth})`));
  await c.klick('.offen li .still:nth-child(2)'); await warte(120); gl('eine auf morgen', await texte(), ['Akkus laden']); gl('sagt es', await sagt(), 'Liegt jetzt auf morgen'); await c.klick('.hinweis .tat'); await warte(120); gl('zurück', (await texte()).length, 2);
  await c.klick('.alle .still:nth-child(2)'); await warte(120); ok('alle auf morgen', await c.js(`document.querySelector('.offen').hidden`)); await c.js(`tagein.zeige('2026-12-31')`); await warte(120); const m = await c.zeilen(); ok('liegen morgen', m.includes('oRechnung schreiben') && m.includes('oAkkus laden'), m); await c.js(`tagein.heute()`); await c.klick('.hinweis .tat'); await warte(150);
  await c.klick('.offenzeile'); await warte(80); await c.klick('.offen .x'); await warte(300); ok('drei Punkte zeigen Später', await c.js(`document.querySelector('.menue')?.innerText.includes('Später')`)); await c.klick({ x: 195, y: 700 }); await warte(200);
  await c.js(`tagein.zeige('spaeter')`); await warte(120); await c.klick('.liegen .still:nth-child(2)'); await warte(120); gl('auch Älteres geht auf morgen', await sagt(), 'Liegt jetzt auf morgen'); ok('und ist dort weg', await c.js(`document.querySelector('.liegen').hidden`));
});
lauf('Heute sieht anders aus als andere Tage', { heute: '2026-12-30' }, async (c) => {
  const kopf = () => c.js(`[document.querySelector('.tagname').innerText.replace(/\\s+/g,' ').trim(),!!document.querySelector('h1.anders'),document.querySelector('.eing textarea').placeholder]`);
  gl('heute', await kopf(), ['Heute, Mittwoch', false, 'Aufschreiben …']); await c.js(`tagein.zeige('2026-12-29')`); await warte(120); gl('gestern', await kopf(), ['Gestern, Dienstag Zu heute', true, 'Für gestern …']); await c.js(`tagein.zeige('2027-01-08')`); await warte(120); gl('später', (await kopf())[2], 'Für den 8. Jan. 2027 …');
  ok('Knopf und Punkte berühren sich nicht', await c.js(`document.querySelector('.heim').getBoundingClientRect().right<=document.querySelector('.rechts').getBoundingClientRect().left`)); await c.klick('.heim'); await warte(200); gl('Zu heute führt zu heute', (await kopf())[0], 'Heute, Mittwoch');
});
lauf('Heute aufgeschrieben, morgen offen', { heute: '2026-12-30', daten: null }, async (c) => {
  await c.klick('.phantom textarea'); await c.tippe('Paket abholen'); await c.js('document.activeElement.blur()'); await warte(150); await c.klick('.phantom textarea'); await warte(80); await c.tippe('Blumen gießen'); await c.js('document.activeElement.blur()'); await warte(150);
  await c.klick('.eing textarea'); await c.tippe('Lampe kaufen'); await c.klick('.plus'); await c.js('document.activeElement.blur()'); await warte(200); gl('alles sind Aufgaben', (await c.zeilen()).sort(), ['oBlumen gießen', 'oLampe kaufen', 'oPaket abholen']);
  await c.js(`{const D=Date;globalThis.Date=class extends D{constructor(...a){if(a.length)super(...a);else super(D.now()+864e5)}static now(){return D.now()+864e5}}};tagein.pruefe()`); await warte(300); gl('der neue Tag ist da', await c.js(`document.querySelector('h1').textContent`), '31. Dezember'); gl('und zeigt, was offen blieb', await c.js(`document.querySelector('.offenzeile').innerText.trim()`), '3 offen von gestern');
});
lauf('Unter einer Notiz bleibt es eine Notiz', { heute: '2026-12-30' }, async (c) => { await c.klick('.phantom textarea'); await c.tippe('Noch ein Gedanke'); await warte(100); ok('ohne Kreis', (await c.zeilen()).includes('Noch ein Gedanke'), await c.zeilen()); });
const mitte = (c, n) => c.ort(`.zeilen .z:nth-child(${n}) textarea`), meldung = (c) => c.js(`document.querySelector('.hinweis span')?.textContent`);
lauf('Leicht löschen am Handy', M, async (c) => {
  const vor = await c.zeilen(); await c.klick('.zeilen .z:nth-child(3) textarea'); await warte(120); await knopfLeiste(c, 'Löschen'); await warte(200);
  gl('zwei Tipps, Zeile weg', await c.zeilen(), vor.filter((_, i) => i !== 2)); ok('Tastatur ist zu', await c.js(`document.activeElement.tagName!=='TEXTAREA'`)); ok('Leiste ist weg', await c.js(`getComputedStyle(document.querySelector('.tasten')).display==='none'`)); gl('Meldung', await meldung(c), 'Gelöscht'); await c.klick('.hinweis button'); await warte(200); gl('Rückgängig', await c.zeilen(), vor);
  await c.klick('.phantom textarea'); await warte(120); await knopfLeiste(c, 'Löschen'); await warte(120); gl('leere Zeile: nichts geht verloren', await c.zeilen(), vor); await c.js('document.activeElement.blur()'); await warte(100);
  await c.klick('.offenzeile'); await warte(200); const n = await c.js(`document.querySelectorAll('.offen li').length`); ok('Gestern ist ganz zu lesen', await c.js(`[...document.querySelectorAll('.offen small')].every(e=>e.scrollWidth<=e.clientWidth)`)); await c.klick('.offen li [aria-label^="Löschen"]'); await warte(200); gl('auch Offenes von früher', await c.js(`document.querySelectorAll('.offen li').length`), n - 1);
});
lauf('Ein Knopf rückt ein und aus', M, async (c) => {
  await c.klick('.zeilen .z:nth-child(3) textarea'); await warte(100); const stufe = () => c.js(`document.activeElement.closest('.z').className.match(/ e(\\d)/)?.[1]||'0'`), l = []; for (let i = 0; i < 3; i++) { await knopfLeiste(c, 'Ein- oder ausrücken'); await warte(80); l.push(await stufe()); } gl('rein, raus, rein', l, ['1', '0', '1']);
});
lauf('Halten und ziehen am Handy', M, async (c) => {
  const vor = await c.zeilen(), a = await mitte(c, 5), b = await mitte(c, 2); await c.ziehe(a, { x: a.x, y: b.y - 16 }, 12, 450); await warte(250);
  const soll = [vor[0], vor[4], ...vor.slice(1, 4), ...vor.slice(5)]; gl('am Text gefasst und nach oben gezogen', await c.zeilen(), soll); ok('Tastatur bleibt zu', await c.js(`document.activeElement.tagName!=='TEXTAREA'`)); ok('kein Menü', !(await c.js(`!!document.querySelector('.menue')`)));
  const u = await mitte(c, 2), z = await mitte(c, 5); await c.ziehe(u, { x: u.x, y: z.y + 14 }, 12, 450); await warte(250); gl('und wieder nach unten', await c.zeilen(), vor); gl('derselbe Tag', await titel(c), '30. Dezember');
  await c.ziehe(a, { x: a.x, y: a.y - 90 }, 8); await warte(200); gl('ohne Halten wird nichts verschoben', await c.zeilen(), vor);
  const m = await mitte(c, 3); await c.ziehe(m, m, 1, 450); await warte(250); ok('nur halten zeigt das Menü', await c.js(`document.querySelector('.menue')?.innerText.includes('Löschen')`)); await eintrag(c, 'Löschen'); gl('und löscht von dort', (await c.zeilen()).length, vor.length - 1);
  await c.klick('.zeilen .z:nth-child(2) textarea'); await warte(100); ok('kurzer Tipp schreibt', await c.js(`document.activeElement.tagName==='TEXTAREA'`));
});
lauf('Löschen und ziehen mit der Maus', { ...M, breite: 1100, hoehe: 720 }, async (c) => {
  const vor = await c.zeilen(), p = await mitte(c, 3); await c.s('Input.dispatchMouseEvent', { type: 'mouseMoved', x: p.x, y: p.y }); await warte(200); await c.klick('.zeilen .z:nth-child(3) .tilge'); await warte(200); gl('Papierkorb am Rand', await c.zeilen(), vor.filter((_, i) => i !== 2)); await c.tippe('{Meta+z}'); await warte(150); gl('⌘Z', await c.zeilen(), vor);
  const a = await c.ort('.zeilen .z:nth-child(5) .k'), b = await c.ort('.zeilen .z:nth-child(2) .k'); await c.ziehe(a, { x: b.x, y: b.y - 16 }); await warte(200); gl('am Kreis gezogen, nicht abgehakt', await c.zeilen(), [vor[0], vor[4], ...vor.slice(1, 4), ...vor.slice(5)]); await c.klick('.zeilen .z:nth-child(2) .k'); await warte(150); ok('Klick hakt ab', (await c.zeilen())[1][0] !== 'o', (await c.zeilen())[1]);
});
lauf('Kein Nachtragen', { heute: '2026-12-30', daten: null }, async (c) => {
  ok('nichts nachzutragen', !(await c.js(`document.body.innerText`)).includes('nachtragen')); ok('der leere Tag erklärt sich', (await c.js(`document.querySelector('.anfang')?.innerText`))?.includes('30. Dezember 2027'));
});
{ // Ein eigener Server spielt „neue Fassung veröffentlicht“ nach. Er läuft nur, solange der Abschnitt läuft.
  const start = async () => { const { createServer } = await import('node:http'), { readFile } = await import('node:fs/promises'), o = { fassung: 'eins', geht: true }; const TYP = { html: 'text/html; charset=utf-8', js: 'text/javascript; charset=utf-8', css: 'text/css; charset=utf-8', svg: 'image/svg+xml', png: 'image/png', woff2: 'font/woff2', webmanifest: 'application/manifest+json' };
    const s = createServer(async (q, a) => { try { if (!o.geht) { a.destroy(); return; } let p = new URL(q.url, 'http://x').pathname; if (p === '/') p = '/index.html'; let d = await readFile(new URL(`../site${p}`, import.meta.url)); if (p === '/sw.js') d = String(d).replace('__FASSUNG__', o.fassung); if (p === '/index.html') d = String(d).replace('<html', `<html data-fassung="${o.fassung}"`); a.writeHead(200, { 'content-type': TYP[p.split('.').pop()] || 'application/octet-stream', 'cache-control': 'no-store' }); a.end(d); } catch { a.writeHead(404); a.end(); } });
    await new Promise((r) => s.listen(0, '127.0.0.1', r)); o.url = `http://127.0.0.1:${s.address().port}/?dienst`; o.ende = () => { s.closeAllConnections(); s.close(); }; return o; };
  const ziehen = async (c, bis) => { await c.ziehe({ x: 195, y: 330 }, { x: 197, y: 330 + bis }, 12); }, steht = (c, f) => c.bis(`document.documentElement.dataset.fassung==='${f}'&&document.documentElement.classList.contains('bereit')`, 8000), sagt = (c, t) => c.bis(`document.querySelector('.hinweis span')?.textContent===${JSON.stringify(t)}`, 5000);
  for (const [name, fn] of Object.entries({
    'Aktualisieren von Hand': async (c, o) => {
      await c.klick('.sk'); await warte(300); await c.js(`[...document.querySelectorAll('.koerper .reihe')].find(r=>r.innerText.includes('Einstellungen')).click()`); await warte(200); const knopf = `[...document.querySelectorAll('.koerper .reihe')].find(r=>r.innerText.includes('Koyomi aktualisieren'))`;
      await c.js(`${knopf}.click()`); ok('sagt „Alles aktuell“', await c.bis(`${knopf}.innerText.includes('Alles aktuell')`)); o.fassung = 'zwei'; await c.js(`${knopf}.click()`); ok('lädt die neue Fassung', await steht(c, 'zwei')); ok('und sagt es', await sagt(c, 'Koyomi ist jetzt aktuell')); ok('Notizen sind noch da', (await c.zeilen()).includes('oMama anrufen'), await c.zeilen());
    },
    'Aktualisieren durch Herunterziehen': async (c, o) => {
      await ziehen(c, 70); await warte(900); ok('kurz gezogen tut nichts', !(await c.js(`document.querySelector('.hinweis')?.innerText`))); await ziehen(c, 190); ok('ganz gezogen: alles aktuell', await sagt(c, 'Alles aktuell'));
      await c.js(`document.querySelector('.roller').scrollTop=120`); await c.js(`document.querySelector('.hinweis')?.remove()`); o.fassung = 'zwei'; await ziehen(c, 110); await warte(900); gl('mitten im Text rollt es nur', await c.js(`document.documentElement.dataset.fassung`), 'eins');
      await c.js(`document.querySelector('.roller').scrollTop=0`); await warte(100); await ziehen(c, 190); ok('neue Fassung ist da', await steht(c, 'zwei'));
      o.geht = false; await warte(200); await c.js(`document.querySelector('.hinweis')?.remove()`); await ziehen(c, 190); ok('ohne Netz sagt es das', await sagt(c, 'Keine Verbindung')); c.meldungen.length = 0;
    },
    'Aktualisieren von selbst': async (c, o) => {
      await c.klick('.phantom textarea'); await c.tippe('Mitten im Satz'); o.fassung = 'zwei'; await c.js(`navigator.serviceWorker.getRegistration().then(r=>r.update()).then(()=>1)`); ok('beim Schreiben wird nur gefragt', await sagt(c, 'Eine neue Fassung von Koyomi ist da')); gl('alte Fassung läuft weiter', await c.js(`document.documentElement.dataset.fassung`), 'eins');
      await c.klick('.hinweis .tat'); ok('„Laden“ lädt', await steht(c, 'zwei')); ok('der Satz ist da', (await c.zeilen()).includes('Mitten im Satz'), await c.zeilen());
      await warte(900); o.fassung = 'drei'; await c.js(`navigator.serviceWorker.getRegistration().then(r=>r.update()).then(()=>1)`); ok('gleich nach dem Öffnen kommt sie allein', await steht(c, 'drei')); await warte(1200); gl('und lädt nicht im Kreis', await c.js(`performance.getEntriesByType('navigation').length+':'+document.documentElement.dataset.fassung`), '1:drei');
    } })) lauf(name, { heute: '2026-12-30', url: 'about:blank' }, async (c) => { const o = await start(); try { await c.lade(o.url); await c.bis(`navigator.serviceWorker.controller`); await fn(c, o); } finally { o.ende(); } });
}
lauf('Streifen hinter der Uhr', M, async (c) => {
  const himmel = () => c.js(`(()=>{const e=document.querySelector('.himmel'),r=e.getBoundingClientRect(),s=getComputedStyle(e);return [s.position,r.top,r.width===innerWidth,r.height>=12,s.backgroundColor===getComputedStyle(document.body).backgroundColor]})()`), soll = ['fixed', 0, true, true, true];
  gl('auf dem Tag', await himmel(), soll); await c.js(`tagein.zeige('s2')`); await warte(400); gl('auf einer Seite', await himmel(), soll); await c.klick('.kam'); await warte(500); gl('wieder auf dem Tag', await himmel(), soll);
  await c.klick('.sk'); await warte(500); const farben = await c.js(`(()=>{const f=(a,b)=>{const k=document.createElement('canvas').getContext('2d');for(const x of [a,b])if(x){k.fillStyle=x;k.fillRect(0,0,1,1)}return [...k.getImageData(0,0,1,1).data]},s=e=>getComputedStyle(document.querySelector(e)).backgroundColor;return [f(s('.himmel')),f(s('body'),s('.schleier'))]})()`); ok('mit offenem Blatt genauso abgedunkelt', farben[0].every((x, i) => Math.abs(x - farben[1][i]) < 3), farben);
  await c.klick({ x: 195, y: 60 }); await warte(500); gl('danach wieder hell', await himmel(), soll);
});
lauf('Am Telefon kommt man immer zurück', M, async (c) => {
  await c.lade(`${U}#h0`); gl('Direkt geöffnet: Heute steht oben', await c.js(RUECK), 'Heute'); await c.klick('.kam'); await warte(300); gl('und führt hin', await titel(c), '30. Dezember');
  await c.js(`tagein.zeige('h1')`); await warte(200); await c.js(`tagein.zeige('h2')`); await warte(300); gl('Rückweg zur Sammelseite trägt den Pfeil', await c.js(RUECK), 'Freunde');
  await c.js(`document.querySelector('.roller').scrollTop=9999`); await warte(200); gl('bleibt beim Rollen stehen', await c.js(RUECK), 'Freunde');
  await c.s('Page.reload'); await warte(300); await c.bis(`document.documentElement.classList.contains('bereit')`); await warte(300); gl('Neu geladen: weiß noch, woher', await c.js(RUECK), 'Freunde'); await c.klick('.kam'); await warte(300); gl('führt zurück', await titel(c), 'Freunde'); await c.klick('.kam'); await warte(300); gl('und weiter zu Heute', await titel(c), '30. Dezember');
  await c.js(`tagein.zeige('h1')`); await warte(250); await c.js(`history.back=()=>{}`); await c.klick('.kam'); await warte(800); gl('auch ohne Verlauf', await titel(c), '30. Dezember');
  await c.js(`tagein.zeige('spaeter')`); await warte(250); gl('Später hat ihn auch', await c.js(RUECK), 'Heute');
});
lauf('Am Telefon quer kommt man zurück', { ...M, breite: 844, hoehe: 390, finger: true, url: `${U}#h2` }, async (c) => { gl('Heute steht oben', await c.js(RUECK), 'Heute'); await c.js(`document.querySelector('.roller').scrollTop=9999`); await warte(200); gl('auch gerollt', await c.js(RUECK), 'Heute'); });
lauf('Eingabefeld verlinkt und vergisst nichts', M, async (c) => {
  await c.klick('.eing textarea'); await c.tippe('Kuchen für @Tild'); await warte(100); await c.klick('.menue button'); await warte(100); gl('Name im Text', await c.js(`document.querySelector('.eing textarea').value`), 'Kuchen für Tilda'); await c.lade(); gl('Entwurf übersteht Neuladen', await c.js(`document.querySelector('.eing textarea').value`), 'Kuchen für Tilda');
  await c.klick('.plus'); await warte(200); ok('bleibt heute, verlinkt', (await c.zeilen()).includes('oKuchen für Tilda') && !!(await verweis(c, 'Tilda'))); gl('Entwurf ist weg', await c.js(`localStorage.getItem('tagein-entwurf')`), null);
});
/* ---------- Untermenüs gehen eine Ebene zurück ---------- */
const obenauf = (c) => c.js(`(()=>{const m=document.querySelector('.menue,.kalender');return m&&[m.getAttribute('aria-label'),m.querySelector('.zurueck')?.innerText.trim()||'']})()`), eineHoch = async (c) => { await c.klick('.zurueck'); await warte(150); };
for (const [name, opt] of [['am Telefon', M], ['am Mac', { ...D, daten: M.daten }]]) lauf(`Eine Ebene zurück ${name}`, opt, async (c) => {
  await c.js(`tagein.zeige('s2')`); await warte(250); await menue(c, 'Einordnen'); gl('Untermenü nennt die Ebene darüber', await obenauf(c), ['Einordnen unter', 'Mehr']); await eineHoch(c); gl('zurück im Menü', await obenauf(c), ['Mehr', '']);
  await eintrag(c, 'Andere Seite'); gl('von dort in ein anderes', await obenauf(c), ['Welche Seite?', 'Mehr']); await c.tippe('{Escape}'); await warte(120); gl('Escape geht eine Ebene zurück', (await obenauf(c))?.[0], 'Mehr'); await c.tippe('{Escape}'); await warte(120); gl('dann zu', await obenauf(c), null);
  await c.js(`tagein.heute()`); await warte(250); await c.klick('.zeilen .z:nth-child(2) textarea'); await warte(100); await c.tippe('{End} /'); await warte(120); await eintrag(c, 'Wann'); gl('Wann aus dem Schreibmenü', await obenauf(c), ['Wann?', 'Einfügen']); const vorher = await c.zeilen();
  await eintrag(c, 'Anderer Tag'); gl('Kalender', await obenauf(c), ['Tag wählen', 'Wann?']); await c.klick('.kalender .monat'); await warte(80); gl('bleibt beim Monatswechsel', (await obenauf(c))[1], 'Wann?'); await eineHoch(c); gl('zurück zu Wann', await obenauf(c), ['Wann?', 'Einfügen']); await eineHoch(c); gl('zurück zum ersten Menü', await obenauf(c), ['Einfügen', '']); gl('Text unverändert', await c.zeilen(), vorher);
  await eintrag(c, 'Überschrift'); ok('Eintrag wirkt danach noch', (await c.zeilen())[1].startsWith('#'), await c.zeilen()); gl('alles zu', await obenauf(c), null);
  await c.js('tagein.einstellungen()'); await warte(250); await c.js(`[...document.querySelectorAll('.koerper button')].find(e=>e.innerText.includes('Vorlagen')).click()`); await warte(150); await c.tippe('{Escape}'); await warte(150); gl('Escape im Blatt: eine Ebene', await c.js(`document.querySelector('.koerper header b')?.textContent`), 'Einstellungen');
});
lauf('Daneben tippen schließt alles', M, async (c) => {
  await c.js(`tagein.zeige('s2')`); await warte(250); await menue(c, 'Einordnen'); const r = await c.js(`(()=>{const r=document.querySelector('.menue').getBoundingClientRect();return{x:20,y:Math.min(innerHeight-90,r.bottom+40),w:innerWidth,b:r.bottom,k:document.querySelector('.menue .zurueck').offsetHeight}})()`); ok('groß genug für den Finger', r.k >= 44, r); await c.klick({ x: r.x, y: r.y }); await warte(200); gl('alles zu', await obenauf(c), null);
  await c.klick('.zeilen .z:nth-child(1) textarea'); await warte(120); await knopfLeiste(c, 'Mehr'); await warte(150); await eintrag(c, 'Auf eine Seite'); gl('Auf eine Seite legen', await obenauf(c), ['Auf welche Seite?', 'Mehr']); await eineHoch(c); gl('zurück', await obenauf(c), ['Mehr', '']); ok('Menü ganz im Bild', await c.js(`(()=>{const r=document.querySelector('.menue').getBoundingClientRect();return r.top>=0&&r.bottom<=innerHeight&&r.left>=0&&r.right<=innerWidth})()`));
});
await Promise.all((teil ? [1, 2] : [1, 2, 3, 4]).map(async () => { for (let f; (f = schlange.shift());) await f(); }));
console.log(fehler ? `\n${fehler} Fehler` : '\nAlles gut'); process.exit(fehler ? 1 : 0);
