// Koyomi, Belohnung: Belohnt wird, was im Leben geschafft ist, nie das Öffnen der App. Gutes klingt kurz nach, alles andere bleibt still: kein Lob, keine Serie, die reißt (Cedrik, 02.01.2027).
//   tag: die letzte offene Aufgabe von heute ist erledigt, eine Welle im Zeitstrahl, höchstens einmal am Tag
//   woche: ein Wochenziel ist erreicht, im Zeitstrahl heben sich genau diese Tage
//   alle: jedes Wochenziel ist erreicht, eine große Welle
// Gespielt wird nur die höchste Stufe, und erst, wenn der Zeitstrahl zu sehen ist.
import { aufgabenAm, getaneTage, istFertig, wocheVon, wochenstand } from './kern.js';

const RANG = { tag: 1, woche: 2, alle: 3 }, FACH = 'tagein-klang';
/** Beim wievielten Mal es dasteht: 10, 25, 50 und jedes Hundert. */
export const rund = (n) => [10, 25, 50].includes(n) || (n > 0 && n % 100 === 0);
export function standVon(zeilen, gewohnheiten, tag) {
  const offen = new Set(), fertig = new Set(); for (const z of aufgabenAm(zeilen, tag)) (istFertig(z, tag) ? fertig : offen).add(z.id);
  return { tag, offen, fertig, ziele: new Map(gewohnheiten.map((z) => { const { n, gut } = wochenstand(z, tag); return [z.id, { n, gut }]; })) };
}
const alleGut = (s) => s.ziele.size > 1 && [...s.ziele.values()].every((x) => x.gut), tagGut = (s) => !s.offen.size && s.fertig.size > 1;
/** Was sich von einem Stand zum nächsten gelohnt hat. Löschen, Verschieben oder ein kleineres Ziel gehören nicht dazu. */
export function stufe(vor, nach) {
  if (vor.tag !== nach.tag) return null;
  for (const [id, x] of nach.ziele) { const v = vor.ziele.get(id); if (v && x.gut && !v.gut && x.n > v.n) return { was: alleGut(nach) ? 'alle' : 'woche', id }; }
  return tagGut(nach) && [...vor.offen].some((id) => nach.fertig.has(id)) ? { was: 'tag' } : null;
}
/** Hat Duo das Ziel erreicht, während Koyomi zu war? Nur wenn der letzte Haken der Woche von dort kam. */
export const nachzuholen = (gewohnheiten, tag, schon) => gewohnheiten.find((z) => { const s = wochenstand(z, tag), letzter = s.tage.findLast((t) => t.an)?.tag; return s.gut && !schon.includes(z.id) && z[`an${letzter.replaceAll('-', '')}`] === 2; })?.id ?? null;

/** heute(), frei(): ist der Zeitstrahl zu sehen? farbe(nr): Farbe der Gewohnheit. beiAlle(): auch der kleine Ring feiert. */
export function macheLohn({ lager, taten, band, heute, frei, farbe, beiAlle }) {
  const ziele = () => (taten.taeglichAn() ? taten.taeglich() : []), miss = () => standVon(lager.zeilen(), ziele(), heute());
  const lies = () => { let m = null; try { m = JSON.parse(localStorage.getItem(FACH)); } catch { /* leer */ } const woche = wocheVon(heute())[0]; return { tag: m?.tag, woche, ids: m?.woche === woche && Array.isArray(m.ids) ? m.ids : [] }; };
  const merke = (mehr) => { try { localStorage.setItem(FACH, JSON.stringify({ ...lies(), ...mehr })); } catch { /* kein Platz */ } };
  let stand = miss(), wartet = null, uhr = 0;
  const gilt = ({ was, id }) => (was === 'tag' ? tagGut(stand) && lies().tag !== heute() : was === 'alle' ? alleGut(stand) : !!stand.ziele.get(id)?.gut);
  function spiele() {
    clearTimeout(uhr); if (!wartet || document.hidden) return; if (!gilt(wartet)) { wartet = null; return; }
    if (!frei()) { uhr = setTimeout(spiele, 200); return; }
    const { was, id } = wartet, l = ziele(), nr = l.findIndex((z) => z.id === id), woche = wocheVon(heute()); wartet = null;
    if (was === 'tag') { merke({ tag: heute() }); band.klinge({ was, farbe: farbe(-1), kraft: .75, dauer: 620, halt: 60, warte: 200 }); return; }
    merke({ ids: [...new Set([...lies().ids, id])] });
    if (was === 'woche') band.klinge({ was, tage: getaneTage(l[nr]).filter((t) => t >= woche[0] && t <= woche[6]), farbe: farbe(nr), kraft: .95, versatz: 130, halt: 900, warte: 260 });
    else { beiAlle(); band.klinge({ was, farbe: farbe(nr), kraft: .95, dauer: 900, halt: 260, warte: 260 }); }
  }
  const hole = () => { const id = nachzuholen(ziele(), heute(), lies().ids); if (id && !wartet) { wartet = { was: 'woche', id }; uhr = setTimeout(spiele, 600); } };
  document.addEventListener('visibilitychange', () => { if (document.hidden) clearTimeout(uhr); else { hole(); spiele(); } });
  setTimeout(hole, 500);
  return {
    /** Nach jeder Änderung. Rückgängig und fremde Geräte feiern nicht. */
    sieh(art) {
      const vor = stand; stand = miss(); if (art === 'fremd') { hole(); return; }
      const neu = art === 'eigen' ? stufe(vor, stand) : null; if (!neu) { if (wartet && !gilt(wartet)) wartet = null; if ([...stand.ziele].some(([id, x]) => x.n < (vor.ziele.get(id)?.n ?? 0)) || stand.offen.size > vor.offen.size) band.still(); return; }
      if (!wartet || RANG[neu.was] >= RANG[wartet.was]) wartet = neu; clearTimeout(uhr); uhr = setTimeout(spiele, 0);
    },
  };
}
