// Koyomi, Briefkasten: Hier wirft der Kurzbefehl vom iPhone etwas ein, ohne dass Koyomi offen ist. Kennt Firebase nicht, nur ein „Fach“:
//   fach.lausche(melde({ zugaenge, briefe: [{ zugang, id, zeit }] }), fehler()) → beenden()
//   fach.nimm(zugang, id, mache(brief) → Zeilen) → Promise     nimmt den Brief heraus und legt die Zeilen ab, in einem Schritt: nichts doppelt, nichts verloren
import { heute, istTag, leseEingabe, leseText, ordnung, rangZwischen } from './kern.js';

/** Der Zugang ist das ganze Geheimnis: 40 zufällige Zeichen, ohne Verwechselbares. */
export const neuerZugang = () => [...crypto.getRandomValues(new Uint8Array(40))].map((b) => 'abcdefghijkmnpqrstuvwxyz23456789'[b % 32]).join('');

/** Der Tag, an dem etwas eingeworfen wurde. */
const tagVon = (zeit) => { const am = String(zeit ?? '').slice(0, 10); return istTag(am) ? am : heute(); };
/** Aus einem Brief werden Zeilen, so als hätte man es an dem Tag unten ins Feld geschrieben. `von(ort)`: was dort schon steht. */
export function zeilenAus(id, { text, art, zeit }, von, jetzt = Date.now()) {
  const tag = tagVon(zeit), grund = art === 'aufgabe' ? 'aufgabe' : 'text', roh = String(text ?? '').trim();
  const g = roh.includes('\n') ? { text: roh, tag: null } : leseEingabe(roh, tag), ort = g.tag || tag, liste = [...von(ort)];
  return leseText(g.text, grund).map((x) => (x.art === 'strich' ? { ...x, art: 'text', text: g.text } : x.art === 'seite' ? { ...x, art: 'text' } : x)).filter((x) => x.text).map((x, n) => {
    let i = liste.length - 1; if (x.art === 'aufgabe') { const o = ordnung(liste), nach = o.um.at(-1) ?? o.nach; i = liste.findIndex((z) => z.id === nach); }
    const d = { id: `post-${id}-${n}`, ort, art: x.art, text: x.text, einzug: 0, fertig: x.fertig ? jetzt : null, rang: rangZwischen(liste[i]?.rang, liste[i + 1]?.rang) ?? liste[i].rang, am: jetzt, g: `post:${jetzt}` };
    liste.splice(i + 1, 0, d); return { k: `z:${d.id}`, d };
  });
}

/** `beiAbgelegt(id, tag)`: Dieses Gerät hat den Brief geholt und abgelegt. */
export function starteBriefkasten({ fach, von, beiStatus = () => {}, beiAbgelegt = () => {}, nochmal = 8000 }) {
  const wartend = new Map(), neu = []; let zugaenge = [], ende = false, laeuft = false, uhr = 0, hoerUhr = 0, versuche = 0, beenden = null;
  // Was gerade abgelegt wurde, ist vielleicht noch nicht zurück auf dem Gerät. Für die Reihenfolge zählt es schon mit.
  const stand = (ort) => { const da = von(ort), ids = new Set(da.map((z) => z.id)); return [...da, ...neu.filter((z) => z.ort === ort && !ids.has(z.id))].sort((a, b) => a.rang - b.rang); };
  async function leere() {
    if (laeuft || ende) return; laeuft = true; clearTimeout(uhr);
    while (wartend.size && !ende) {
      const [k, b] = [...wartend].sort((x, y) => (x[1].zeit < y[1].zeit ? -1 : 1))[0];
      try { let l = []; await fach.nimm(b.zugang, b.id, (brief) => (l = zeilenAus(b.id, brief, stand))); neu.push(...l.map((x) => x.d)); neu.splice(0, neu.length - 50); wartend.delete(k); versuche = 0; if (l.length) setTimeout(beiAbgelegt, 0, b.id, tagVon(b.zeit)); } catch { uhr = setTimeout(leere, nochmal * 2 ** Math.min(versuche++, 5)); uhr.unref?.(); break; }
    }
    laeuft = false;
  }
  function horche() {
    clearTimeout(hoerUhr); hoerUhr = 0; beenden?.(); if (ende) return;
    beenden = fach.lausche(({ zugaenge: z, briefe = [] }) => {
      if (ende) return; if (z && z.join() !== zugaenge.join()) { zugaenge = z; beiStatus(); }
      for (const b of briefe) wartend.set(`${b.zugang}/${b.id}`, b); leere();
    }, () => { if (ende) return; clearTimeout(hoerUhr); hoerUhr = setTimeout(horche, nochmal * 4); hoerUhr.unref?.(); });
  }
  horche();
  return { get zugang() { return zugaenge[0] ?? null; }, wecke() { if (hoerUhr) horche(); versuche = 0; leere(); }, richteEin: () => fach.richteEin(neuerZugang()), schliesse: () => fach.schliesse(zugaenge), beende() { ende = true; clearTimeout(uhr); clearTimeout(hoerUhr); beenden?.(); } };
}
