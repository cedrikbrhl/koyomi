// Koyomi, Bausteine: Elemente, Menü, Kalender, Hinweis und Ziehen. Wissen nichts über Aufgaben.
import { MONATE, abstand, datumText, farbe, glatt, heute, plus, tagImMonat, tagNr, wochentag } from './kern.js';
import { zeichen } from './zeichen.js';

export const GROB = matchMedia('(pointer: coarse)');
export const RUHIG = matchMedia('(prefers-reduced-motion: reduce)');
/** el('button.leise', { onclick }, 'Text', kind) */
export function el(was, dazu = {}, ...kinder) {
  const [name, ...klassen] = was.split('.'), e = document.createElement(name || 'div');
  if (klassen.length) e.className = klassen.join(' ');
  if (name === 'button') e.type = 'button';
  for (const [k, v] of Object.entries(dazu)) if (v == null || v === false) continue; else if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else if (k === 'html') e.innerHTML = v; else if (k in e && k !== 'list' && typeof v !== 'string') e[k] = v; else e.setAttribute(k, v === true ? '' : v);
  e.append(...kinder.flat().filter((k) => k != null && k !== false));
  return e;
}
export const knopf = (name, titel, tut, klasse = 'rund') => el(`button.${klasse}`, { html: zeichen(name), 'aria-label': titel, title: GROB.matches ? null : titel, onclick: tut });
/** Umschalt nur, wenn wirklich eine Taste gedrückt ist: Das iPhone meldet auch seine automatische Großschreibung als Umschalttaste. */
let gehaltenUm = false; for (const w of ['keydown', 'keyup']) addEventListener(w, (e) => { if (e.key === 'Shift') gehaltenUm = w === 'keydown'; }, true); addEventListener('blur', () => { gehaltenUm = false; });
export const umschalt = (e) => e.shiftKey && (!GROB.matches || gehaltenUm);
/** Hält die Tastatur offen: Antippen nimmt dem Textfeld nicht den Fokus. */
export const ohneFokus = (e) => { e.addEventListener('pointerdown', (x) => x.preventDefault()); e.addEventListener('mousedown', (x) => x.preventDefault()); return e; };

/* ---------- Schwebendes ---------- */
let schwebt = null, geradeZu = -1e3; const RUHE = matchMedia('(prefers-reduced-motion:reduce)');
/** Merkt sich, wo alles steht, lässt `tut` umräumen und schiebt jedes Stück von seinem alten an seinen neuen Platz. */
export function gleitend(teile, tut, dauer = 180) {
  if (RUHE.matches) { tut(); return; } const vor = new Map(teile().map((q) => [q, q.getBoundingClientRect()])); tut();
  for (const [q, r] of vor) { if (!q.isConnected || !r.height) continue; const n = q.getBoundingClientRect(), x = r.left - n.left, y = r.top - n.top; if (Math.abs(x) + Math.abs(y) > 1 && Math.abs(y) < innerHeight) q.animate([{ transform: `translate(${x}px,${y}px)` }, { transform: 'none' }], { duration: dauer, easing: 'cubic-bezier(.3,.7,.2,1)' }); }
}
/** Ändert sich durch `tut` die Höhe eines Kastens, gleitet er dorthin, statt zu springen. */
export function gleiteHoehe(kasten, tut) {
  const h = kasten.offsetHeight; for (const a of kasten.getAnimations()) if (a.id === 'hoehe') a.cancel(); tut(); const n = kasten.offsetHeight; if (RUHE.matches || Math.abs(n - h) < 2) return;
  kasten.animate([{ height: `${h}px`, overflow: 'clip' }, { height: `${n}px`, overflow: 'clip' }], { id: 'hoehe', duration: 220, easing: 'cubic-bezier(.3,.7,.2,1)' });
}
export const schwebendes = () => schwebt;
/** Verschluckt den Klick, der zu dieser Berührung noch kommt. Wer schon wieder neu tippt, meint es ernst: dann endet die Sperre sofort. */
function schluckeKlick(dauer, auchTouchend) {
  const halt = (x) => { x.stopPropagation(); x.preventDefault(); aus(); }, nicht = (x) => { if (x.cancelable) x.preventDefault(); }, aus = () => { clearTimeout(uhr); removeEventListener('click', halt, true); removeEventListener('touchend', nicht, true); removeEventListener('pointerdown', aus, true); }, uhr = setTimeout(aus, dauer);
  addEventListener('click', halt, true); addEventListener('pointerdown', aus, true); if (auchTouchend) addEventListener('touchend', nicht, { capture: true, once: true, passive: false });
}
export function schliesse(warum) { const s = schwebt; if (!s) return; schwebt = null; if (warum === 'gewählt' || warum === 'zurueck') geradeZu = performance.now(); s.zeile?.classList.remove('gemeint'); if (GROB.matches && !RUHE.matches && ['daneben', 'gewählt', 'weg'].includes(warum)) { const k = s.kasten; k.inert = true; k.classList.add('geht'); setTimeout(() => k.remove(), 130); } else s.kasten.remove(); s.schleier?.remove(); removeEventListener('pointerdown', s.ausserhalb, true); window.visualViewport?.removeEventListener('resize', s.passt); s.zu?.(warum); }
addEventListener('resize', () => { if (schwebt && schwebt.breit !== innerWidth) schliesse('weg'); }); // im breiter gezogenen Fenster hinge er sonst daneben
/** Derselbe Knopf noch einmal: Dann geht nur zu, was an ihm hängt. */
const nochmal = (bei) => { if (!schwebt || schwebt.behalte || schwebt.bei !== bei || !(bei instanceof Element)) return false; schliesse('daneben'); return true; };
/** Am Kreis einer Zeile zählt die ganze Zeile, sonst läge das Menü auf ihrer zweiten Textzeile. */
function stelle(bei) { if (!(bei instanceof Element)) return bei; const r = bei.getBoundingClientRect(), t = bei.matches('.k, .griff') && bei.closest('.z')?.querySelector('.tx')?.getBoundingClientRect(); return t ? { left: r.left, right: r.right, top: Math.min(r.top, t.top), bottom: Math.max(r.bottom, t.bottom) } : r; }
/** Setzt einen Kasten an ein Element oder Rechteck, immer ganz im sichtbaren Bereich. */
function schwebe(kasten, { bei, zu, rechts = false, behalte = false }) {
  schliesse('neu'); document.querySelectorAll('.menue.geht,.kalender.geht').forEach((k) => k.remove());
  const app = document.querySelector('.app'); app.append(kasten);
  const setze = () => {
  kasten.style.maxHeight = kasten.style.top = kasten.style.bottom = '';
  const r = stelle(bei), a = app.getBoundingClientRect(), k = { width: kasten.offsetWidth, height: kasten.offsetHeight }, rand = 10, tasten = app.querySelector('.tasten'), boden = tasten?.offsetHeight && !(bei instanceof Element && tasten.contains(bei)) ? tasten.getBoundingClientRect().top : a.bottom; // die Schreibleiste bleibt frei
  const unten = boden - r.bottom - rand, oben = r.top - a.top - rand, drunter = unten >= k.height + 6 || unten >= oben;
  let hoch = Math.max(120, (drunter ? unten : oben) - 6); if (GROB.matches && k.height > hoch && kasten.matches('.menue,.mittaten')) hoch = [...kasten.querySelectorAll('button')].map((e) => e.offsetTop + e.offsetHeight * .55).findLast((y) => y <= hoch && y > 100) ?? hoch; kasten.style.maxHeight = `${hoch}px`; // ein halb sichtbarer Eintrag zeigt, dass es weitergeht
  // Passt er weder darüber noch darunter, aber ganz in die App, steht er ganz da, rechts neben dem Kreis der Zeile.
  if (GROB.matches && !behalte && k.height > hoch && !kasten.matches('.mittaten')) { const sicher = parseFloat(getComputedStyle(app).getPropertyValue('--sicherunten')) || 0, obenab = parseFloat(getComputedStyle(app).getPropertyValue('--sicheroben')) || 0, frei = a.height - rand * 2 - sicher - obenab;
    if (frei >= k.height) { kasten.style.maxHeight = ''; kasten.style.left = `${a.width - k.width - rand}px`; kasten.style.top = `${drunter ? a.height - k.height - rand - sicher : rand + obenab}px`; kasten.style.transformOrigin = 'right center'; return; } }
  const h = Math.min(k.height, hoch), links = rechts ? r.right - k.width : r.left;
  kasten.style.left = `${Math.max(rand, Math.min(a.width - k.width - rand, links - a.left))}px`; if (drunter) kasten.style.top = `${r.bottom + 6 - a.top}px`; else if (h < r.top - a.top - 6) kasten.style.bottom = `${a.bottom - r.top + 6}px`; else kasten.style.top = `${r.top - h - 6 - a.top}px`; // über der Zeile hängt es an ihr, auch wenn Filtern es kürzer macht
  kasten.style.transformOrigin = `${rechts ? 'right' : 'left'} ${drunter ? 'top' : 'bottom'}`;
  };
  const zeile = bei instanceof Element ? bei.closest('.z') : null; zeile?.classList.add('gemeint'); if (performance.now() - geradeZu < 80) kasten.classList.add('gleich'); // die nächste Ebene steht einfach da, statt neu aufzugehen
  setze(); kasten.classList.add('da'); let uhr = 0;
  const s = { kasten, bei, zeile, breit: innerWidth, behalte, zu, passt: () => { clearTimeout(uhr); uhr = setTimeout(() => { if (schwebt === s && !(bei instanceof Element && !bei.isConnected)) setze(); }, 120); }, ausserhalb: (e) => { if (!kasten.contains(e.target) && !(bei instanceof Element && bei.contains(e.target))) { schliesse('daneben'); if (!behalte) { e.preventDefault(); schluckeKlick(400, true); } } } };
  schwebt = s; addEventListener('pointerdown', s.ausserhalb, true); window.visualViewport?.addEventListener('resize', s.passt); // geht die Tastatur danach zu, ist mehr Platz
  return s;
}

/** Öffnet ein Menüeintrag ein weiteres Menü oder den Kalender, führt dort oben eine Zeile eine Ebene zurück. `stufe` gilt nur, solange der Eintrag ausgeführt wird. */
let stufe = null; const nimmStufe = () => { const s = stufe; stufe = null; return s; };
const eineZurueck = (s) => { schliesse('zurueck'); s.auf(); };
const zurueckZeile = (s) => el('button.zurueck', { 'aria-label': `Zurück zu ${s.titel}`, tabindex: '-1', onclick: () => eineZurueck(s) }, el('span.bild', { html: zeichen('links') }), el('span.n', {}, s.titel));
/** `suche`: Lange Listen bekommen oben ein Feld zum Filtern. */
/** Einträge: { name, kurz, bild, an, tut } oder null für eine Trennung. `fremd`: Der Fokus bleibt im Textfeld, Tasten kommen über taste(). */
export function zeigeMenue({ bei, eintraege, fremd = false, suche = false, rechts = false, titel = 'Auswahl', fuss = null, neu = null, zu = null, auf = null, wieder = null, davor = null, ueber = fremd ? null : nimmStufe() }) {
  if (!fremd && nochmal(bei)) return null;
  const urliste = eintraege, hoch = ueber ? zurueckZeile(ueber) : null; davor ??= ueber?.davor ?? document.activeElement;
  const kasten = el('div.menue', { role: 'menu', 'aria-label': titel, tabindex: '-1' }), feld = suche && (neu || eintraege.length > 8) ? el('input.filter', { type: 'text', placeholder: 'Suchen', 'aria-label': `${titel}, suchen`, autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false' }) : null; let knoepfe = [], an = fremd ? 0 : -1;
  const waehle = (i) => { const k = knoepfe[i]; if (!k) return; if (k.bleibt) { k.tut(); return; } const rolle = kasten.scrollTop; schliesse('gewählt');
    stufe = { titel, davor, auf: () => { const m = wieder ? wieder() : (auf?.(), zeigeMenue({ bei, eintraege: urliste, suche, rechts, titel, fuss, neu, zu, auf, davor, ueber })); m?.steh(k.name, rolle); } }; try { k.tut(); } finally { stufe = null; }
    if (!fremd && !schwebt && document.activeElement === document.body && davor?.isConnected) davor.focus?.({ preventScroll: true }); };
  const zeige = (i) => { an = i; knoepfe.forEach((k, n) => { k.e.classList.toggle('an', n === i); if (n === i) { k.e.scrollIntoView({ block: 'nearest' }); if (!fremd && !feld) k.e.focus({ preventScroll: true }); } }); };
  const fuelle = (liste) => {
    knoepfe = []; let kacheln = null; const haken = liste.some((x) => x && x.an && !x.kachel); /* steht wie bei Apple links, dann rücken alle ein */ kasten.replaceChildren(...(hoch ? [hoch] : []), ...(feld ? [feld] : []), ...liste.map((x) => {
      if (!x) { kacheln = null; return el('hr'); } if (x.kopf) return el('p.gruppe', { role: 'presentation' }, x.kopf);
      const i = knoepfe.length, e = el('button', { role: 'menuitem', tabindex: '-1', 'aria-label': x.titel || null, title: x.kachel && !GROB.matches ? x.name : null, style: x.tiefe ? `--t:${Math.min(x.tiefe, 5)}` : null, onpointermove: () => { if (an !== i && !GROB.matches) zeige(i); }, onclick: () => waehle(i) }, haken && !x.kachel ? el('span.hak', { html: x.an ? zeichen('fertig') : '' }) : null, x.bild ? el('span.bild', { html: zeichen(x.bild) }) : null, el('span.n', {}, x.name), x.an && x.kachel ? el('span.bild', { html: zeichen('fertig') }) : x.kurz ? el('em', {}, x.kurz) : null);
      if (x.schlimm) e.classList.add('schlimm'); knoepfe.push({ ...x, e }); if (!x.kachel) return e; if (kacheln) { kacheln.append(e); return null; } return kacheln = el('div.kacheln', { role: 'group' }, e);
    }).filter(Boolean)); if (feld && !knoepfe.length && !benennt) kasten.append(el('p.nichts', {}, 'Nichts gefunden')); if (fuss) kasten.append(el('p.fussnote', {}, fuss)); if (liste[0]?.leise) zeige(-1); else if (fremd ? !liste[0]?.kachel : feld && !GROB.matches) zeige(knoepfe[0]?.bleibt && knoepfe[1] ? 1 : 0); else an = -1;
  };
  /* „Neue Seite“ fragt gleich hier nach dem Namen. Wer vergeblich sucht, kann den Suchtext dafür nehmen. */
  let benennt = false; const anlegen = (name) => ({ name: `„${name}“ anlegen`, bild: 'plus', tut: () => neu(name) });
  if (neu) eintraege = [{ name: 'Neue Seite', bild: 'plus', bleibt: true, tut: () => { benennt = true; feld.placeholder = 'Name der neuen Seite'; feld.setAttribute('aria-label', 'Name der neuen Seite'); feld.value = ''; fuelle([]); kasten.scrollTop = 0; feld.focus({ preventScroll: true }); } }, ...(eintraege.length ? [null, ...eintraege] : [])];
  fuelle(eintraege); if (fremd) ohneFokus(kasten);
  schwebe(kasten, { bei, rechts, behalte: fremd, zu: (w) => { if (!fremd && w !== 'neu' && w !== 'gewählt' && w !== 'zurueck') davor?.focus?.({ preventScroll: true }); zu?.(w); } });
  const taste = (e) => {
    const flach = kasten.classList.contains('raster'), quer = flach || knoepfe[an]?.kachel, um = quer && flach ? { ArrowDown: 5, ArrowUp: -5, ArrowRight: 1, ArrowLeft: -1 }[e.key] : quer ? { ArrowDown: knoepfe.filter((k) => k.kachel).length - an, ArrowUp: -an - 1, ArrowRight: 1, ArrowLeft: -1 }[e.key] : { ArrowDown: 1, ArrowUp: -1 }[e.key];
    if (um) zeige((an + um + knoepfe.length * 2 + (an < 0 && um < 0 ? 1 : 0)) % knoepfe.length); else if (ueber && (e.key === 'Escape' || (e.key === 'ArrowLeft' && !feld?.value))) eineZurueck(ueber); else if (e.key === 'Escape') schliesse('esc'); else if (e.key === 'Tab') waehle(Math.max(0, an)); else if (e.key === 'Enter' && !fremd) waehle(Math.max(0, an)); else return false;
    e.preventDefault(); e.stopPropagation(); return true;
  };
  if (feld) feld.addEventListener('input', () => { const w = glatt(feld.value).split(/\s+/).filter(Boolean); const name = feld.value.trim().replace(/\s+/g, ' '), gibt = new Set(), l = eintraege.filter((x) => x && !x.kopf && !x.bleibt && w.every((y) => glatt(x.name).includes(y)) && !gibt.has(x.id ?? x) && gibt.add(x.id ?? x));
    fuelle(!w.length ? (benennt ? [] : eintraege) : !neu || l.some((x) => glatt(x.name) === glatt(name)) ? l : benennt ? [anlegen(name), ...l] : [...l, anlegen(name)]); feld.focus({ preventScroll: true }); });
  if (!fremd) { kasten.addEventListener('keydown', taste); (feld && !GROB.matches ? feld : kasten).focus({ preventScroll: true }); }
  return { fuelle, taste, steh: (name, rolle) => { kasten.scrollTop = rolle; if (!GROB.matches) zeige(knoepfe.findIndex((k) => k.name === name)); }, waehle: () => waehle(an), get leer() { return !knoepfe.length; }, get gewaehlt() { return an >= 0; } };
}

/* Mit zwei Fingern seitlich über das Trackpad: je Schwung genau einmal. Nach dem Loslassen kommt noch bis zu zwei Sekunden Nachlauf.
   In der Mac-App meldet die Hülle, wann die Finger neu aufsetzen (neuerSchwung). Der Browser verrät das nicht: Dort zählt als neuer Schwung, was nach einer Stille kommt, umdreht oder nach deutlichem Abklingen kräftig zunimmt. */
let schwungNr = 0; export const neuerSchwung = () => { schwungNr++; };
export function seitlich(ziel, { gilt = () => true, tut }) {
  let nr = schwungNr, x = 0, y = 0, achse = '', fertig = false, spitze = 0, tief = 0, seit = 0, uhr = 0; const frisch = () => { x = y = 0; achse = ''; fertig = false; };
  ziel.addEventListener('wheel', (e) => {
    const { deltaX: dx, deltaY: dy } = e, st = Math.abs(dx); if (e.ctrlKey || (!dx && !dy) || !gilt()) return;
    if (st > Math.abs(dy)) e.preventDefault();
    if (schwungNr) { if (nr !== schwungNr) { nr = schwungNr; frisch(); } }
    else { clearTimeout(uhr); uhr = setTimeout(frisch, 140); if (fertig) { spitze = Math.max(spitze, st); tief = Math.min(tief, st); if (dx * x < 0 ? st > 4 : performance.now() - seit > 400 && tief < spitze * .35 && st > tief * 2 && st > tief + 8) frisch(); } }
    if (fertig || achse === 'y') return; x += dx; y += dy;
    if (!achse && Math.abs(x) + Math.abs(y) > 12) achse = Math.abs(x) > Math.abs(y) * 1.6 ? 'x' : 'y'; // schräg heißt rollen
    if (achse === 'x' && Math.abs(x) > 50) { fertig = true; spitze = tief = st; seit = performance.now(); tut(x > 0 ? 1 : -1); }
  }, { passive: false });
}
/** Ein Monat zum Auswählen. Tage mit Inhalt tragen ihre Jahresfarbe. `taten`: Einträge wie im Menü, sie stehen unter dem Monat. Von ihren Untermenüs führt `titel` hierher zurück. */
export function zeigeKalender({ bei, tag, voll = () => false, waehle, rechts = false, taten = null, titel = '', auf, zu }) {
  if (nochmal(bei)) return;
  const ueber = nimmStufe(), hoch = ueber ? [zurueckZeile(ueber)] : [];
  let [j, m] = (tag || heute()).split('-').map(Number); const jetzt = heute(), kasten = el(`div.kalender${taten ? '.mittaten' : ''}`, { role: 'dialog', tabindex: '-1', 'aria-label': taten ? 'Kalender und Aktionen' : 'Tag wählen' }), davor = ueber?.davor ?? document.activeElement;
  const nimm = (t) => { schliesse('gewählt'); waehle(t); };
  const tue = (x) => { schliesse('gewählt'); stufe = { titel, davor, auf: () => zeigeKalender({ bei, tag, voll, waehle, rechts, taten, titel, auf, zu }) }; try { x.tut(); } finally { stufe = null; } };
  const fuss = taten ? el('div.taten', {}, ...taten.map((x) => el('button', { onclick: () => tue(x) }, el('span.bild', { html: zeichen(x.bild) }), el('span.n', {}, x.name)))) : el('footer', {}, el('button.still', { onclick: () => nimm(jetzt) }, 'Heute'));
  let monate = false; const blaettere = (um) => { if (monate) j += um; else m += um; j += Math.floor((m - 1) / 12); m = (m - 1 + 120) % 12 + 1; zeichne(); };
  const oben = () => el('header', {}, el('button.monat', { 'aria-expanded': String(monate), 'aria-label': `${MONATE[m - 1]} ${j}, ${monate ? 'Tage zeigen' : 'anderen Monat wählen'}`, onclick: () => { monate = !monate; zeichne(); } }, monate ? String(j) : `${MONATE[m - 1]} ${j}`, el('i', { html: zeichen('runter') })), el('span', {}, knopf('links', monate ? 'Ein Jahr zurück' : 'Ein Monat zurück', () => blaettere(-1)), knopf('rechts', monate ? 'Ein Jahr weiter' : 'Ein Monat weiter', () => blaettere(1))));
  /* Beim Blättern entstehen die Tage neu. Stand der Cursor darin, bleibt er im Kalender, sonst gingen Pfeile und Escape ins Leere. */
  function zeichne(fokus) { const hatte = kasten.contains(document.activeElement); male(fokus); if (hatte && !kasten.contains(document.activeElement)) kasten.focus({ preventScroll: true }); }
  function male(fokus) {
    if (monate) { kasten.replaceChildren(...hoch, oben(), el('div.monate', {}, ...MONATE.map((n, i) => el(`button${i === m - 1 ? '.an' : ''}`, { onclick: () => { m = i + 1; monate = false; zeichne(); } }, n)))); return; }
    const erster = `${j}-${String(m).padStart(2, '0')}-01`, start = plus(erster, -((wochentag(erster) + 6) % 7)), zellen = [];
    for (let i = 0; i < 42; i++) {
      const t = plus(start, i), f = farbe(tagNr(t));
      zellen.push(el(`button${+t.slice(5, 7) === m ? '' : '.fremd'}${voll(t) ? '.voll' : ''}${t === jetzt ? '.heute' : ''}${t === tag ? '.an' : ''}`, { style: `--h:${f.h.toFixed(0)};--c:${f.c.toFixed(2)}`, 'data-t': t, 'aria-label': `${datumText(t)} ${t.slice(0, 4)}`, 'aria-current': t === jetzt ? 'date' : null, onclick: () => nimm(t) }, String(tagImMonat(t))));
    }
    kasten.replaceChildren(...hoch, oben(), el('div.wt', { 'aria-hidden': 'true' }, ...['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'].map((x) => el('span', {}, x))), el('div.gitter', {}, ...zellen), fuss);
    if (fokus) kasten.querySelector(`[data-t="${fokus}"]`)?.focus();
  }
  zeichne();
  kasten.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') { e.stopPropagation(); if (ueber) eineZurueck(ueber); else schliesse('esc'); return; }
    const t = document.activeElement.dataset?.t, um = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }[e.key]; if (!um || monate) return;
    e.preventDefault(); const erster = `${j}-${String(m).padStart(2, '0')}-01`, n = t ? plus(t, um) : tag?.startsWith(erster.slice(0, 7)) ? tag : erster; j = +n.slice(0, 4); m = +n.slice(5, 7); zeichne(n);
  });
  // Wischen blättert: ein Monat, in der Monatsübersicht ein Jahr. Am Trackpad mit zwei Fingern, siehe „seitlich“.
  const blatt = () => [...kasten.querySelectorAll('.wt,.gitter,.monate')], wische = (um) => { blaettere(um); if (!RUHE.matches) blatt().forEach((x) => x.animate([{ opacity: .2, transform: `translateX(${um > 0 ? 26 : -26}px)` }, { opacity: 1, transform: 'none' }], { duration: 200, easing: 'cubic-bezier(.3,.7,.2,1)' })); };
  let w = null; const lasse = (gilt) => { if (!w) return; const { dx, an, seit } = w; w = null; if (!an) return; const o = blatt()[0]?.style.opacity || 1; blatt().forEach((x) => { x.style.transform = ''; x.style.opacity = ''; }); if (gilt && (Math.abs(dx) > 50 || (Math.abs(dx) > 22 && Date.now() - seit < 260))) wische(dx < 0 ? 1 : -1); else if (!RUHE.matches) blatt().forEach((x) => x.animate([{ opacity: o, transform: `translateX(${dx * .35}px)` }, { opacity: 1, transform: 'none' }], { duration: 180, easing: 'cubic-bezier(.3,.7,.2,1)' })); };
  kasten.addEventListener('touchstart', (e) => { lasse(false); w = e.touches.length === 1 ? { x: e.touches[0].clientX, y: e.touches[0].clientY, dx: 0, an: false, seit: Date.now() } : null; }, { passive: true });
  kasten.addEventListener('touchmove', (e) => { if (!w) return; const dx = e.touches[0].clientX - w.x, dy = e.touches[0].clientY - w.y; if (!w.an) { if (Math.abs(dy) > 10 && Math.abs(dy) > Math.abs(dx)) { w = null; return; } if (Math.abs(dx) < 10) return; w.an = true; blatt().forEach((x) => x.getAnimations().forEach((a) => a.cancel())); } e.preventDefault(); w.dx = dx; blatt().forEach((x) => { x.style.transform = `translateX(${dx * .35}px)`; x.style.opacity = Math.max(.35, 1 - Math.abs(dx) / 260); }); }, { passive: false });
  kasten.addEventListener('touchend', () => lasse(true)); kasten.addEventListener('touchcancel', () => lasse(false));
  seitlich(kasten, { tut: wische });
  auf?.(); schwebe(kasten, { bei, rechts, zu: (w) => { if (w === 'esc') davor?.focus?.({ preventScroll: true }); zu?.(w); } });
  if (!GROB.matches) kasten.querySelector(`[data-t="${tag || jetzt}"]`)?.focus({ preventScroll: true });
}

/* ---------- Hinweis ---------- */
/* Kommt kurz über den Fuß und geht von selbst: mit einer Tat nach 5 s, sonst nach gut 2 s. Wer ihn berührt oder mit der Maus darauf steht, hält ihn; nach unten gewischt ist er weg.
   `BLEIBT` steht, bis man ihn schließt. Kommt etwas Kurzes dazwischen, ist er danach wieder da, sonst löschte ein „Gelöscht“ die Warnung, dass nichts gespeichert wird. */
export const BLEIBT = Infinity;
const stehen = []; let gezeigt = null;
const ansage = el('div.ansage', { role: 'status' }); document.querySelector('.app')?.append(ansage); // steht immer da, sonst liest VoiceOver den ersten Satz nicht vor
export function hinweis(text, tat = null, dauer = tat ? 5000 : 2200) {
  const h = { text, tat, dauer };
  if (dauer === BLEIBT) { const i = stehen.findIndex((x) => x.text === text); if (i >= 0) stehen.splice(i, 1); stehen.push(h); }
  zeigeHinweis(h); return () => loese(h);
}
const loese = (h) => { const i = stehen.indexOf(h); if (i >= 0) stehen.splice(i, 1); if (gezeigt?.h === h) gezeigt.weg(); };
function zeigeHinweis(h) {
  const folgt = !!gezeigt; gezeigt?.fort(); let uhr = 0, y = null; // folgt er auf einen anderen, wechselt nur der Text
  const app = document.querySelector('.app'), unten = [...app.querySelectorAll('.fuss,.tasten')];
  const e = el(`div.hinweis${h.dauer === BLEIBT ? '.bleibt' : ''}${folgt ? '.gleich' : ''}`, {}, el('span', {}, h.text), h.tat ? el('button.tat', { onclick: () => { loese(h); h.tat.tut(); } }, h.tat.name) : null, h.dauer === BLEIBT ? knopf('weg', 'Hinweis schließen', () => loese(h), 'x') : null);
  /* Er sitzt immer knapp über dem, was unten gerade steht: Fuß, Tastenleiste oder nichts von beidem. */
  const setze = () => { const r = app.getBoundingClientRect(), oben = Math.min(r.bottom, ...unten.map((x) => x.getBoundingClientRect()).filter((x) => x.height && x.width).map((x) => x.top)); e.style.setProperty('--ab', `${Math.round(r.bottom - oben)}px`); };
  const wacht = new ResizeObserver(setze); [app, ...unten].forEach((x) => wacht.observe(x));
  const los = () => { clearTimeout(uhr); if (h.dauer !== BLEIBT) uhr = setTimeout(weg, h.dauer); }, halt = () => clearTimeout(uhr);
  const fort = () => { clearTimeout(uhr); wacht.disconnect(); e.remove(); if (gezeigt?.h === h) gezeigt = null; };
  const weg = () => { clearTimeout(uhr); e.classList.add('geht'); setTimeout(() => { if (gezeigt?.h !== h) return; fort(); ansage.textContent = ''; if (stehen.length) zeigeHinweis(stehen.at(-1)); }, 180); };
  gezeigt = { h, weg, fort }; ohneFokus(e);
  e.addEventListener('pointerleave', () => { if (y === null) los(); });
  e.addEventListener('pointerdown', (x) => { halt(); y = x.clientY; });
  const um = (x) => Math.max(0, x.clientY - y);
  e.addEventListener('pointermove', (x) => { if (x.pointerType === 'mouse') { if (x.movementX || x.movementY) halt(); return; } /* nur wer sie bewegt, hält ihn; eine Maus, die zufällig dort liegt, nicht */ if (y === null) return; if (um(x) > 4) { e.setPointerCapture(x.pointerId); e.style.transition = 'none'; e.style.translate = `0 ${um(x)}px`; } });
  e.addEventListener('pointerup', (x) => { if (y === null) return; const d = x.pointerType === 'mouse' ? 0 : um(x); y = null; e.style.transition = ''; if (d > 18) loese(h); else { e.style.translate = ''; los(); } });
  e.addEventListener('pointercancel', () => { y = null; e.style.transition = e.style.translate = ''; los(); });
  setze(); app.append(e); ansage.textContent = h.text; los();
}

/* ---------- Ziehen in einer Liste ---------- */
/** Bis hierhin ist vom Blatt etwas zu sehen. Am Telefon schwebt der Fuß darüber. */
export const unterkante = (roller) => { const u = roller.getBoundingClientRect().bottom, f = document.querySelector('.fuss')?.getBoundingClientRect(); return f?.height && f.width ? Math.min(u, f.top) : u; };
/** Verschiebt ein Element senkrecht in seiner Liste. `ab(nachElement|null)` bekommt das Element, hinter dem es landen soll.
 *  `rand` macht die Seitenränder zu Nachbartagen: `schritt(tag|null, ±1)` nennt den nächsten, `wort` und `genau` benennen ihn, `zeig(tag|null)` meldet, was gerade gilt, `ab(tag)` legt ab. Wer am Rand bleibt, zählt weiter.
 *  `gilt(nachElement|null)`: Darf es dort liegen? Sonst nimmt es den nächsten Platz, an dem es darf. `quer`: Es geht nur zur Seite. */
export function ziehe({ e, element, mit = [element], liste, roller, ab, rand = null, gilt: darf = () => true, quer = false }) {
  const block = new Set(mit), app = document.querySelector('.app'), strich = el('div.ablage'), x0 = e.clientX, y0 = e.clientY, s0 = roller.scrollTop, tiefst = Math.max(0, roller.scrollHeight - roller.clientHeight) /* das Gezogene verlängert die Liste, sonst rollte es ihr endlos nach */, frei = new Map(); let x = x0, y = y0, ziel, lauf = 0, seite = 0, tag = null, uhr = 0;
  mit.forEach((q) => q.classList.add('zieht')); app.append(strich); app.classList.add('amZiehen');
  const andere = () => liste().filter((q) => !block.has(q));
  const griffe = rand ? [-1, 1].map((um) => { const t = rand.schritt(null, um); return t && el(`div.randtag${um < 0 ? '.links' : '.rechts'}`, { 'aria-hidden': 'true' }, el('span', {}, rand.wort(t))); }) : [], blase = el('div.randziel', { role: 'status' }); app.append(...griffe.filter(Boolean));
  /** Am Handy ist es der Bildschirmrand, im breiten Fenster ein Streifen neben dem Text. */
  const raender = () => { const r = roller.getBoundingClientRect(), t = element.parentNode.getBoundingClientRect(); return [Math.max(r.left, t.left - 90), Math.min(r.right, t.right + 90)]; };
  const setze = (t) => { tag = t; rand.zeig(t); griffe.forEach((g, i) => { const um = i ? 1 : -1; if (g) g.firstChild.textContent = rand.wort(t && seite === um ? t : rand.schritt(null, um)); }); if (!t) { blase.remove(); return; } blase.replaceChildren(el('b', {}, rand.wort(t)), el('small', {}, rand.genau(t))); if (!blase.isConnected) app.append(blase); blase.style.animation = 'none'; void blase.offsetWidth; blase.style.animation = ''; };
  const weiter = (um, warte) => { uhr = setTimeout(() => { const t = rand.schritt(tag, um); if (!t) return; const erster = !tag; setze(t); lege(); weiter(um, erster ? 950 : 600); }, warte); };
  function amRand() {
    if (!rand) return; const [l, r] = raender(), nah = GROB.matches ? 34 : 44, s = x < l + nah && x0 - x > 18 ? -1 : x > r - nah && x - x0 > 18 ? 1 : 0; if (s === seite) return;
    seite = s; clearTimeout(uhr); if (tag) setze(null); if (s) weiter(s, 130);
  }
  const erlaubt = (q) => { if (!frei.has(q)) frei.set(q, !!darf(q)); return frei.get(q); };
  /** Unter der Zeile, hinter der es landet, kann noch eine leere stehen: „Neue Aufgabe“ gehört zu den Aufgaben, eine Notiz kommt darunter. */
  const unter = (q) => { const n = q?.nextElementSibling, d = n?.nextElementSibling; return n?.matches('.phantom') && !element.matches('.aufgabe') && d && d !== element ? d : null; };
  function lege() {
    const a = app.getBoundingClientRect(), l = andere(); let nach = null; for (const q of l) { const r = q.getBoundingClientRect(); if (y > r.top + r.height / 2) nach = q; }
    if (!erlaubt(nach)) { let best = Infinity; for (const q of [null, ...l]) if (erlaubt(q)) { const w = Math.abs(y - (q ? q.getBoundingClientRect().bottom : l[0]?.getBoundingClientRect().top ?? y)); if (w < best) { best = w; nach = q; } } }
    ziel = nach; const d = unter(nach), r = (d || nach || l[0] || element).getBoundingClientRect(); strich.hidden = !!tag || !l.length; strich.style.cssText = `left:${r.left - a.left}px;width:${r.width}px;top:${(nach && !d ? r.bottom : r.top) - a.top - 1}px`;
    const um = quer ? 0 : y - y0 + roller.scrollTop - s0; mit.forEach((q) => { q.style.transform = `translate(${rand ? (x - x0) * .3 : 0}px,${um}px)`; q.classList.toggle('geht-weg', !!tag); });
    if (!rand) return; const [li, re] = raender(), h = Math.max(70, Math.min(a.height - 70, y - a.top));
    griffe.forEach((g, i) => { if (!g) return; g.style.top = `${h}px`; g.style[i ? 'right' : 'left'] = `${i ? a.right - re : li - a.left}px`; g.classList.toggle('an', !!tag && seite === (i ? 1 : -1)); });
    const oben = h > 170; blase.style.cssText = `top:${h + (oben ? -58 : 58)}px;${seite < 0 ? `left:${li - a.left + 40}px` : `right:${a.right - re + 40}px`}`;
  }
  const roll = () => { const r = roller.getBoundingClientRect(), u = unterkante(roller), v = seite ? 0 : y < r.top + 50 ? y - r.top - 50 : y > u - 60 ? Math.min(60, y - u + 60) : 0; if (v && !quer) { roller.scrollTop = Math.min(Math.max(tiefst, v < 0 ? roller.scrollTop : 0), roller.scrollTop + v * .25); lege(); } lauf = requestAnimationFrame(roll); };
  const zug = (q) => { q.preventDefault(); const p = q.touches?.[0] || q; x = p.clientX; y = p.clientY; amRand(); lege(); };
  const ende = (gilt) => { cancelAnimationFrame(lauf); clearTimeout(uhr); const t = tag; for (const [n, f] of hoerer) removeEventListener(n, f, true); gleitend(() => [...new Set([...liste(), ...mit])], () => { mit.forEach((q) => { q.classList.remove('zieht', 'geht-weg'); q.style.transform = ''; }); for (const q of [strich, blase, ...griffe]) q?.remove(); app.classList.remove('amZiehen'); if (tag) rand.zeig(null); if (!gilt) return; if (t) rand.ab(t); else if (!seite && Math.abs(y - y0) > 4) ab(ziel); }); };
  const hoerer = [['pointermove', zug], ['touchmove', zug], ['pointerup', () => ende(true)], ['pointercancel', () => { if (!GROB.matches) ende(false); }], ['touchend', () => ende(true)], ['touchcancel', () => ende(false)], ['keydown', (q) => { if (q.key === 'Escape') { q.preventDefault(); q.stopPropagation(); ende(false); } }]];
  for (const [n, f] of hoerer) addEventListener(n, f, { capture: true, passive: false }); lege(); roll();
}
/* ---------- Ziehen in der Seitenliste ---------- */
/** Seiten anders ordnen: mit dem Finger gedrückt halten und ziehen, mit der Maus gleich ziehen. Am Rand einer Zeile heißt davor oder dahinter, auf ihrer Mitte hinein.
 *  Die Zeilen tragen data-seite, data-unter (Seite darüber oder leer), data-tiefe und, wenn etwas darunter liegt, data-auf (1 offen, 0 zu).
 *  `drin(seite, in)`: Liegt „in“ in dieser Seite oder ist sie es selbst? `oeffne(seite)` klappt auf, wenn man darüber wartet. `ab(seite, { von, unter, nach })` ordnet um und zeichnet neu. */
export function macheSeitenzug(kasten, { roller, drin, oeffne, ab }) {
  kasten.addEventListener('pointerdown', (e) => {
    const zeile = e.target.closest('[data-seite]'), maus = e.pointerType === 'mouse'; if (!zeile || e.button || e.isPrimary === false) return; const x0 = e.clientX, y0 = e.clientY; let uhr = 0, haelt = false;
    const los = (x) => { aus(); fuehreSeite({ e: x, zeile, kasten, roller: roller(), drin, oeffne, ab }); };
    const zug = (x) => { const weit = Math.hypot(x.clientX - x0, x.clientY - y0); if (maus ? weit > 5 : false) los(x); else if (!maus && weit > 8) aus(); }, still = (x) => { if (haelt && x.cancelable) x.preventDefault(); };
    const aus = () => { clearTimeout(uhr); for (const [n, f] of [['pointermove', zug], ['pointerup', aus], ['pointercancel', aus]]) removeEventListener(n, f); setTimeout(() => removeEventListener('touchmove', still), haelt ? 400 : 0); };
    addEventListener('pointermove', zug); addEventListener('pointerup', aus); addEventListener('pointercancel', aus); addEventListener('touchmove', still, { passive: false });
    if (!maus) uhr = setTimeout(() => { haelt = true; los(e); }, 380);
  });
}
function fuehreSeite({ e, zeile, kasten, roller, drin, oeffne, ab }) {
  const app = document.querySelector('.app'), id = zeile.dataset.seite, von = zeile.dataset.unter, strich = el('div.ablage.baum'), bild = el('div.getragen', { 'aria-hidden': 'true' }, zeile.querySelector('i').cloneNode(true), el('span', {}, zeile.querySelector('i + *').textContent)); let x = e.clientX, y = e.clientY, ziel = null, lauf = 0, uhr = 0, ueber = null;
  const reihen = () => [...kasten.querySelectorAll('[data-seite]')], t = (q) => +q.dataset.tiefe, name = (q) => `${q.dataset.unter}>${q.dataset.seite}`, marke = (q) => q.querySelector('i').getBoundingClientRect().left;
  app.append(strich, bild); app.classList.add('amZiehen'); bild.animate([{ opacity: 0, scale: RUHE.matches ? 1 : .8 }, {}], { duration: 160, easing: 'cubic-bezier(.3,.7,.2,1)' });
  /** Das Schildchen schwebt über dem Finger oder neben dem Mauszeiger, damit die Stelle darunter zu sehen bleibt. */
  const trage = (a) => { const b = bild.offsetWidth, h = bild.offsetHeight, finger = GROB.matches; bild.style.translate = `${Math.max(8, Math.min(a.width - b - 8, x - a.left + (finger ? -b / 2 : 14)))}px ${Math.max(8, y - a.top + (finger ? -h - 26 : 10))}px`; };
  function lege() {
    const alle = reihen(), i = alle.findIndex((q) => q.dataset.seite === id && q.dataset.unter === von); let j = i + 1; while (i >= 0 && j < alle.length && t(alle[j]) > t(alle[i])) j++; const eigen = new Set(i < 0 ? [] : alle.slice(i, j)), l = alle.filter((q) => !eigen.has(q));
    alle.forEach((q) => { q.classList.toggle('gehoben', eigen.has(q)); q.classList.remove('hinein'); }); ziel = null; strich.hidden = true;
    /* Über dem eigenen Platz gilt nichts, dort bleibt sie liegen. */
    const a = app.getBoundingClientRect(); trage(a); const q = !l.length || [...eigen].some((x) => { const r = x.getBoundingClientRect(); return y >= r.top && y <= r.bottom; }) ? null : l.reduce((b, z) => { const r = z.getBoundingClientRect(), w = Math.max(r.top - y, y - r.bottom, 0); return !b || w < b.w ? { z, r, w } : b; }, null);
    const warte = (x) => { if (ueber === x) return; ueber = x; clearTimeout(uhr); if (x) uhr = setTimeout(() => { oeffne(x); lege(); }, 700); };
    if (!q) return warte(null);
    const { z, r } = q, wo = (y - r.top) / r.height, n = l.indexOf(z), letzte = n === l.length - 1, offen = z.dataset.auf === '1' && l[n + 1] && t(l[n + 1]) > t(z); let links = marke(z), oben = r.top;
    if (wo >= .28 && wo <= .72) { if (drin(id, z.dataset.seite)) return warte(null); ziel = { unter: z.dataset.seite }; z.classList.add('hinein'); return warte(z.dataset.auf === '0' ? z.dataset.seite : null); }
    warte(null);
    if (wo < .28) { let k = n - 1; while (k >= 0 && t(l[k]) > t(z)) k--; ziel = { unter: z.dataset.unter, nach: k >= 0 && t(l[k]) === t(z) ? l[k].dataset.seite : null }; }
    else if (offen) { ziel = { unter: z.dataset.seite, nach: null }; links = marke(l[n + 1]); oben = r.bottom; }
    else if (letzte && wo > 1.1) { const w = l.filter((k) => !t(k)).at(-1); ziel = { unter: '', nach: w.dataset.seite }; links = marke(w); oben = r.bottom; } // unter der ganzen Liste: ganz oben im Baum, als letzte
    else { ziel = { unter: z.dataset.unter, nach: z.dataset.seite }; oben = r.bottom; }
    if (ziel.unter && drin(id, ziel.unter)) { ziel = null; return; }
    strich.hidden = false; strich.style.cssText = `left:${links - a.left}px;width:${r.right - links - 14}px;top:${oben - a.top - 1}px`;
  }
  const rolle = () => { const r = roller.getBoundingClientRect(), v = y < r.top + 50 ? Math.max(-60, y - r.top - 50) : y > r.bottom - 60 ? Math.min(60, y - r.bottom + 60) : 0, h = roller.scrollTop; if (v) { roller.scrollTop += v * .2; if (roller.scrollTop !== h) lege(); } lauf = requestAnimationFrame(rolle); };
  const zug = (q) => { if (q.cancelable) q.preventDefault(); const p = q.touches?.[0] || q; x = p.clientX; y = p.clientY; lege(); };
  const ende = (gilt, q) => {
    if (q?.cancelable) q.preventDefault(); cancelAnimationFrame(lauf); clearTimeout(uhr); for (const [n, f] of hoerer) removeEventListener(n, f, true);
    schluckeKlick(350);
    const vor = new Map(reihen().map((r) => [name(r), r.getBoundingClientRect().top])), z = gilt && ziel; strich.remove(); reihen().forEach((r) => r.classList.remove('hinein', 'gehoben')); app.classList.remove('amZiehen');
    if (z) ab(id, { von: von || null, unter: z.unter || null, nach: z.nach }); if (RUHE.matches) { bild.remove(); return; }
    /* Die anderen rücken nach, die gezogene Seite gleitet an ihren neuen Platz. Ist er nicht zu sehen, verblasst sie. */
    const nun = reihen(), dort = nun.find((r) => r.dataset.seite === id && r.dataset.unter === (z ? z.unter : von)), weich = { duration: 220, easing: 'cubic-bezier(.3,.7,.2,1)' };
    for (const r of nun) { const war = vor.get(name(r)), um = war - r.getBoundingClientRect().top; if (r !== dort && war !== undefined && Math.abs(um) > 1) r.animate([{ transform: `translateY(${um}px)` }, { transform: 'none' }], weich); }
    const d = dort?.querySelector('i').getBoundingClientRect(), a = app.getBoundingClientRect(); if (d) dort.animate([{ opacity: 0 }, { opacity: 0, offset: .6 }, { opacity: 1 }], { duration: 260 });
    bild.animate([{}, d ? { translate: `${d.left - a.left - 12}px ${d.top + d.height / 2 - a.top - bild.offsetHeight / 2}px`, opacity: 0 } : { opacity: 0, scale: .9 }], { duration: 230, easing: 'cubic-bezier(.3,.7,.2,1)', fill: 'forwards' }).finished.finally(() => bild.remove());
  };
  const hoerer = [['pointermove', zug], ['touchmove', zug], ['pointerup', (q) => { if (q.pointerType === 'mouse') ende(true, q); }], ['touchend', (q) => ende(true, q)], ['touchcancel', () => ende(false)], ['keydown', (q) => { if (q.key === 'Escape') { q.preventDefault(); q.stopPropagation(); ende(false); } }], ['blur', (q) => { if (q.target === window) ende(false); }]];
  for (const [n, f] of hoerer) addEventListener(n, f, { capture: true, passive: false }); lege(); rolle();
}
export { abstand };
