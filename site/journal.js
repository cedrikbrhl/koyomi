// Koyomi, Journal: morgens kurz festhalten, wie die Nacht war, wie es gestern ging und was los war. Später zeigt es, was zusammen vorkommt.
//   Eine Frage ist eine Zeile mit `frage: 1`. Ohne Ring liegt sie am Ort JOURNAL, mit Ring ist sie eine Gewohnheit (TAEGLICH). So wird alles nur einmal eingetragen.
//   Ja ist dasselbe Feld wie der getane Tag einer Gewohnheit (an20261229: 1, von Duo gemeldet 2), Nein ein eigenes (nein20261229: 1). Fehlt beides, gibt es keine Angabe. Das zählt nie als Nein.
//   Der Schlaf steht am Morgen danach (s20261230: 1 bis 5), das Befinden an dem Tag, den es beschreibt (b20261229), je Jahr in einer Zeile. Morgens weiß man noch nicht, wie der Tag wird. f20261230: „Fertig“ getippt.
import { MONATE, TAEGLICH, abstand, datumText, getan, glatt, jahrVon, lebt, monatVon, plus, tagFeld, wochentag, zeilenVon } from './kern.js';

export const JOURNAL = 'journal', TAGE_ORT = 'journaltage', HOECHSTENS = 8, WORTE = ['schlecht', 'mäßig', 'okay', 'gut', 'sehr gut'];
export const KATALOG = [
  { name: 'Abend', fragen: [['Kaffee nach 15 Uhr', 'Gab es gestern nach 15 Uhr noch Kaffee?'], ['Alkohol', 'Hast du gestern Alkohol getrunken?'], ['Spät gegessen', 'Hast du gestern spät gegessen?'], ['Handy im Bett', 'Warst du gestern im Bett noch am Handy?'], ['Vor dem Schlafen gelesen', 'Hast du gestern vor dem Schlafen gelesen?']] },
  { name: 'Körper', fragen: [['Training', 'Hast du gestern trainiert?'], ['Laufen', 'Warst du gestern laufen?'], ['Draußen gewesen', 'Warst du gestern länger draußen?'], ['Yoga', 'Hast du gestern Yoga gemacht?'], ['Genug getrunken', 'Hast du gestern genug getrunken?'], ['Krank gefühlt', 'Hast du dich gestern krank gefühlt?']] },
  { name: 'Kopf und Menschen', fragen: [['Freunde getroffen', 'Hast du gestern Freunde getroffen?'], ['Spät gearbeitet', 'Hast du gestern spät gearbeitet?'], ['Stress', 'Hattest du gestern viel Stress?'], ['Zeit zu zweit', 'Hattet ihr gestern Zeit zu zweit?'], ['Zeit für mich', 'Hattest du gestern Zeit für dich?'], ['Fotografiert', 'Hast du gestern fotografiert?']] },
];
const START = ['Training', 'Laufen', 'Kaffee nach 15 Uhr', 'Freunde getroffen', 'Spät gearbeitet', 'Stress'];
/** „Sport“ und „Training“ sind dasselbe, so wie Duo es auch meldet. */
const schluessel = (text) => { const s = glatt(text).replace(/[^a-z0-9]+/g, ' ').trim(); return s === 'sport' ? 'training' : s; };
const saetze = new Map(KATALOG.flatMap((g) => g.fragen.map(([t, f]) => [schluessel(t), f])));
export const fragesatz = (text) => saetze.get(schluessel(text)) ?? `Gestern: ${text}?`;
const zahl = (tag) => tag.replaceAll('-', ''), neinFeld = (tag) => `nein${zahl(tag)}`, jahresId = (tag) => `journal-${jahrVon(tag)}`;
/** 1 ja, 0 nein, null keine Angabe. Ein Haken zählt mehr als ein früheres Nein. */
export const antwort = (z, tag) => (getan(z, tag) ? 1 : z[neinFeld(tag)] ? 0 : null);
const jahre = (zeilen) => new Map(zeilenVon(zeilen, TAGE_ORT).map((z) => [z.id, z]));
export const wertVon = (zeilen, was, tag, j = jahre(zeilen)) => j.get(jahresId(tag))?.[was + zahl(tag)] ?? null;

/** Zu welchem Tag gehört, was am Morgen `tag` gefragt wird? */
export const gehoertZu = (was, tag) => (was === 'b' ? plus(tag, -1) : tag);
/** Hängt etwas mit dem Schlaf danach oder dem Befinden am selben Tag zusammen? tage: [{ i: Tagnummer, we: Wochenende, x: 1|0|null, y: 1..5|null }]
    Verglichen wird nur innerhalb von vier Wochen und getrennt nach Wochenende, sonst sähe der Winter wie der Kaffee aus. Die hohe Schwelle hält bei acht Fragen den Zufall draußen. */
export function urteil(tage, Z = 3.3) {
  const d = tage.filter((t) => t.x != null && t.y != null), ja = d.filter((t) => t.x).length;
  if (d.length < 50 || Math.min(ja, d.length - ja) < 10) return { s: 'sammelt' };
  const g = {}; for (const t of d) (g[Math.floor(t.i / 28) + (t.we ? 'w' : 'a')] ??= []).push(t);
  const r = Object.values(g).flatMap((a) => { const mx = a.reduce((s, t) => s + t.x, 0) / a.length, my = a.reduce((s, t) => s + t.y, 0) / a.length; return a.map((t) => ({ i: t.i, x: t.x - mx, y: t.y - my })); }).sort((a, b) => a.i - b.i);
  const sum = (f) => r.reduce((s, t, j) => s + f(t, j), 0), sxx = sum((t) => t.x * t.x); if (sxx < 5) return { s: 'sammelt' };
  const diff = sum((t) => t.x * t.y) / sxx; r.forEach((t) => { t.e = t.y - diff * t.x; }); const see = sum((t) => t.e * t.e);
  const ac = (k, v) => v && sum((t, j) => (j && t.i - r[j - 1].i === 1 ? t[k] * r[j - 1][k] : 0)) / v, q = Math.min(.5, Math.max(0, ac('x', sxx) * ac('e', see))); // mehrere gleiche Tage hintereinander zählen weniger
  const se = Math.sqrt(see / (r.length - Object.keys(g).length - 1) / sxx * (1 + q) / (1 - q)), klar = Math.abs(diff) >= .3 && Math.abs(diff) > Z * se;
  return { s: klar ? 'auffaellig' : 'unklar', diff };
}
/** Zu jeder Frage ein Urteil. Gerechnet wird bis zum Ende des letzten Monats: Wer täglich nachsieht, fände sonst irgendwann immer etwas. */
export function rueckblick(zeilen, fragen, was, heute) {
  const j = jahre(zeilen), morgen = []; for (const z of j.values()) for (const f of Object.keys(z)) if (f[0] === was && /^.\d{8}$/.test(f) && z[f]) morgen.push([`${f.slice(1, 5)}-${f.slice(5, 7)}-${f.slice(7)}`, z[f]]);
  const ab = `${heute.slice(0, 8)}01`, naechster = MONATE[monatVon(heute) % 12];
  return fragen.map((z) => {
    const alle = morgen.map(([t, y]) => ({ t, i: abstand('2026-01-01', t), we: [0, 6].includes(wochentag(t)), x: antwort(z, was === 'b' ? t : plus(t, -1)), y })).filter((t) => t.x != null), bis = alle.filter((t) => t.t < ab), u = urteil(bis), zaehle = (l) => l.filter((t) => t.x).length, ja = zaehle(alle), nein = alle.length - ja;
    const fehlt = alle.length < 50 ? `Noch ${50 - alle.length} ${alle.length === 49 ? 'Tag' : 'Tage'}, dann lässt es sich vergleichen` : ja < 10 ? 'Kam noch zu selten vor' : nein < 10 ? 'Kam fast jeden Tag vor, da fehlt der Vergleich' : urteil(alle).s === 'sammelt' ? 'Zu gleichmäßig, da fehlt der Vergleich' : `Genug gesammelt, Ergebnis ab 1. ${naechster}`;
    return { z, ...u, tage: bis.length, ja: zaehle(bis), ...(u.s === 'sammelt' ? { fehlt } : {}) };
  }).sort((a, b) => Math.abs(b.diff ?? 0) - Math.abs(a.diff ?? 0));
}
/** Für „Alles als Text“: ein Satz je Morgen, neueste zuerst. */
export function journalText(zeilen, tage = null) {
  const j = jahre(zeilen), fragen = [...zeilenVon(zeilen, TAEGLICH), ...zeilenVon(zeilen, JOURNAL)];
  tage ??= [...new Set([...j.values()].flatMap((z) => Object.keys(z).filter((f) => /^[sb]\d{8}$/.test(f) && z[f]).map((f) => plus(`${f.slice(1, 5)}-${f.slice(5, 7)}-${f.slice(7)}`, f[0] === 'b' ? 1 : 0))))].sort().reverse();
  const wort = (was, name, t) => { const w = wertVon(zeilen, was, t, j); return w ? [`${name} ${WORTE[w - 1]}`] : []; };
  return tage.map((t) => `- ${datumText(t)} ${jahrVon(t)}: ${[...wort('s', 'Schlaf', t), ...(((l) => (l.length ? [`am Tag davor ${l.join(', ')}`] : []))([...wort('b', 'Befinden', plus(t, -1)), ...fragen.filter((z) => antwort(z, plus(t, -1)) === 1).map((z) => z.text)]))].join(', ')}`).join('\n');
}

export function macheJournal(lager, { jetzt }) {
  const alle = () => [...lager.von(TAEGLICH), ...lager.von(JOURNAL)], fragen = () => alle().filter((z) => z.frage), finde = (text) => alle().find((z) => schluessel(z.text) === schluessel(text));
  const einst = () => lager.zeile('journal'), jahresZeile = (t, tag) => { const id = jahresId(tag); if (!lager.zeile(id)) t.neueZeile({ id, ort: TAGE_ORT, art: 'text', text: '', rang: jahrVon(tag) }); return id; };
  const setzeTag = (feld, tag, wert) => lager.tue((t) => t.zeile(jahresZeile(t, tag), { [feld + zahl(tag)]: wert }), { still: true });
  const gib = (t, z, tag, w) => t.zeile(z.id, { [tagFeld(tag)]: w === 1 ? 1 : undefined, [neinFeld(tag)]: w === 0 ? 1 : undefined, ...(w !== 1 && z.fertig === tag ? { fertig: null } : {}) });
  const merkeEinst = (t, felder) => { if (!einst()) t.neueZeile({ id: 'journal', ort: TAGE_ORT, art: 'text', text: '', rang: 0 }); t.zeile('journal', felder); };
  const neu = (t, text, id) => (id && lager.zeile(id) ? (t.zeile(id, { geloescht: undefined, ort: JOURNAL, frage: 1 }), id) : t.neueZeile({ ...(id ? { id } : {}), ort: JOURNAL, art: 'text', text, frage: 1, rang: t.platz(JOURNAL) }).id);
  const J = {
    fragen, an: () => !einst()?.ruht,
    zeige(an) { lager.tue((t) => merkeEinst(t, { ruht: an ? undefined : true })); },
    /** Beim ersten Öffnen: die Startfragen. Feste Kennungen, damit zwei Geräte nicht zweimal dieselbe anlegen. Was schon Gewohnheit ist, wird mitbenutzt. */
    richteEin() { if (einst()?.da) return; lager.tue((t) => { for (const text of START) { const z = finde(text); if (z) t.zeile(z.id, { frage: 1 }); else neu(t, text, `frage-${schluessel(text).replaceAll(' ', '-')}`); } merkeEinst(t, { da: 1 }); }, { still: true }); },
    /** Steht heute noch etwas aus? Fertig ist es mit „Fertig“ oder wenn alles beantwortet ist. */
    offen() { const t = jetzt(), z = lager.zeilen(), j = jahre(z); if (!J.an()) return false; if (wertVon(z, 'f', t, j)) return false; return !(wertVon(z, 's', t, j) && wertVon(z, 'b', gehoertZu('b', t), j) && fragen().every((x) => antwort(x, plus(t, -1)) !== null)); },
    wert: (was, tag) => wertVon(lager.zeilen(), was, tag),
    /** Dieselbe Stufe noch einmal nimmt sie zurück. */
    werte(was, tag, n) { setzeTag(was, tag, J.wert(was, tag) === n ? undefined : n); },
    antworte(id, tag, w) { const z = lager.zeile(id); if (lebt(z)) lager.tue((t) => gib(t, z, tag, antwort(z, tag) === w ? null : w), { still: true }); },
    restNein(tag) { lager.tue((t) => fragen().filter((z) => antwort(z, tag) === null).forEach((z) => gib(t, z, tag, 0)), { still: true }); },
    schliesseAb(tag) { setzeTag('f', tag, 1); },
    /** Was gerade zum ersten Mal deutlich geworden ist. Nur Gutes: Was schadet, steht still unter „Was dir guttut“. Der Merker liegt an der Frage, so kommt es auf keinem Gerät zweimal. */
    neues() { for (const was of ['s', 'b']) { const x = rueckblick(lager.zeilen(), fragen(), was, jetzt()).find((e) => e.s === 'auffaellig' && e.diff > 0 && !e.z[`neu${was}`]); if (x) return { was, x }; } return null; },
    merkeNeues({ was, x }) { lager.tue((t) => t.zeile(x.z.id, { [`neu${was}`]: 1 }), { still: true }); },
    ausDuo: (z, tag) => z[tagFeld(tag)] === 2,
    /** Höchstens acht. Gab es den Eintrag schon, lebt er mit allen alten Antworten weiter. */
    fuegeHinzu(text) { text = text.trim(); if (!text || fragen().length >= HOECHSTENS) return null; const z = finde(text); const id = lager.tue((t) => (z ? (t.zeile(z.id, { frage: 1 }), z.id) : neu(t, text))); return lager.zeile(id); },
    /** Frage und Ring weg, die Antworten bleiben. */
    nimmHeraus(id) { const z = lager.zeile(id); if (lebt(z)) lager.tue((t) => t.zeile(id, { frage: undefined })); },
    setzeFrage(id, an) { if (an && fragen().length >= HOECHSTENS) return false; lager.tue((t) => t.zeile(id, { frage: an ? 1 : undefined })); return true; },
    setzeRing(id, an) { lager.tue((t) => { if (an) lager.von(TAEGLICH).forEach((z) => { if (z.ruht) t.zeile(z.id, { ruht: undefined }); }); const ort = an ? TAEGLICH : JOURNAL; t.zeile(id, { ort, art: an ? 'aufgabe' : 'text', rang: t.platz(ort), ruht: undefined }); }); },
    entferne(id) { lager.tue((t) => { const z = lager.zeile(id); t.zeile(id, { frage: undefined, ...(z.ort === JOURNAL ? {} : { ort: JOURNAL, art: 'text', rang: t.platz(JOURNAL) }) }); }); },
    /** Was sich noch fragen ließe, in Gruppen: eigene Gewohnheiten, früher Gefragtes, dann der Katalog. */
    vorschlaege(q = '') {
      const gefragt = new Set(fragen().map((z) => schluessel(z.text))), s = glatt(q.trim()), passt = (t) => !gefragt.has(schluessel(t)) && (!s || glatt(t).includes(s)), g = lager.von(TAEGLICH).map((z) => z.text), eigen = lager.von(JOURNAL).map((z) => z.text).filter((t) => !saetze.has(schluessel(t))), schonDa = new Set(g.map(schluessel));
      return [{ name: 'Deine Gewohnheiten', texte: g.filter(passt) }, { name: 'Eigene', texte: eigen.filter(passt) }, ...KATALOG.map((k) => ({ name: k.name, texte: k.fragen.map(([t]) => t).filter((t) => passt(t) && !schonDa.has(schluessel(t))) }))].filter((x) => x.texte.length);
    },
  };
  return J;
}
