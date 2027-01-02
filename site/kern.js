// Koyomi, Rechenkern: Datum, Tagesfarbe, Zeilen, Rückblick, Datumssprache, Suche, Ein- und Ausfuhr.
// Kennt weder Bildschirm noch Speicher. Ein Tag ist überall ein Text wie „2026-12-30“.

/* ---------- Datum ---------- */
export const MONATE = ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'];
export const TAGE = ['Sonntag', 'Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag'];
const zwei = (n) => String(n).padStart(2, '0');
/** Rechnet in UTC, damit die Zeitumstellung keinen Tag verschluckt. */
const gemerkt = new Map(), tagGemerkt = new Map(), merke = (m, t, w) => { if (m.size > 20000) m.clear(); m.set(t, w); return w; };
const ms = (t) => { const g = gemerkt.get(t); if (g !== undefined) return g; const [j, m, d] = t.split('-').map(Number); return merke(gemerkt, t, Date.UTC(j, m - 1, d)); };
const alsUTC = (t) => new Date(ms(t));
const ausUTC = (d) => `${d.getUTCFullYear()}-${zwei(d.getUTCMonth() + 1)}-${zwei(d.getUTCDate())}`;
export const heute = (d = new Date()) => `${d.getFullYear()}-${zwei(d.getMonth() + 1)}-${zwei(d.getDate())}`;
export const istTag = (x) => typeof x === 'string' && x.length === 10 && (tagGemerkt.get(x) ?? merke(tagGemerkt, x, /^\d{4}-\d\d-\d\d$/.test(x) && ausUTC(alsUTC(x)) === x));
export const plus = (t, n) => ausUTC(new Date(ms(t) + n * 864e5));
export const abstand = (von, bis) => Math.round((ms(bis) - ms(von)) / 864e5);
export const wochentag = (t) => alsUTC(t).getUTCDay();
export const jahrVon = (t) => +t.slice(0, 4);
export const tagImMonat = (t) => +t.slice(8);
export const monatVon = (t) => +t.slice(5, 7);
/** Derselbe Kalendertag in einem anderen Jahr. Der 29. Februar fällt sonst auf den 28. */
export const imJahr = (t, jahr) => { const neu = `${String(jahr).padStart(4, '0')}${t.slice(4)}`; return istTag(neu) ? neu : `${String(jahr).padStart(4, '0')}-02-28`; };
/** Platz im Jahr, immer mit 29. Februar gezählt: So hat jeder Kalendertag jedes Jahr dieselbe Nummer (1 bis 366). */
export const tagNr = (t) => abstand('2024-01-01', `2024${t.slice(4)}`) + 1;
export const datumText = (t) => `${tagImMonat(t)}. ${MONATE[monatVon(t) - 1]}`;
export const kurz = (t, ab = heute()) => `${tagImMonat(t)}. ${MONATE[monatVon(t) - 1].replace(/^(.{3}).{2,}$/, '$1.')}${jahrVon(t) === jahrVon(ab) ? '' : ` ${jahrVon(t)}`}`;
/** Heute, Morgen, Freitag, 12. März: so kurz wie möglich, nie missverständlich. */
export function naehe(t, ab = heute()) {
  const n = abstand(ab, t);
  if (n === 0) return 'Heute'; if (n === 1) return 'Morgen'; if (n === -1) return 'Gestern';
  return n > 1 && n < 7 ? TAGE[wochentag(t)] : kurz(t, ab);
}

/* ---------- Jahreslicht ---------- */
// Tag im Jahr, Farbton, Sättigung. Die Helligkeit steht fest im Stylesheet, darum bleibt der Kontrast das ganze Jahr gleich.
const ANKER = [[1, 240, .6], [32, 232, .62], [61, 196, .7], [92, 158, .85], [122, 138, 1], [153, 116, 1], [183, 97, 1.05], [214, 84, 1.1], [245, 72, 1.05], [275, 58, .9], [306, 38, .8], [325, 8, .6], [340, -45, .55], [350, -85, .6], [367, -120, .6]];
export function farbe(nr) {
  const d = Math.min(367, Math.max(1, nr));
  for (let i = 0; i < ANKER.length - 1; i++) {
    const [a, h, c] = ANKER[i], [b, h2, c2] = ANKER[i + 1];
    if (d <= b) { const t = (d - a) / (b - a); return { h: (h + (h2 - h) * t + 360) % 360, c: c + (c2 - c) * t }; }
  }
}

/* ---------- Zeilen ---------- */
// Zeile: { id, ort, art, text, einzug, rang, fertig, tag?, ruht?, jaehrlich?, von?, am, geloescht? }
//   auch: weitere Seiten neben `ziel` · geboren: Jahrgang bei einem Geburtstag
//   art „seite“: die ganze Zeile führt zur Seite `ziel`. Bei anderen Zeilen heißt `ziel`: Hier geht es (auch) um diese Seite.
//   war: Tage, von denen eine Aufgabe weitergeschoben wurde. Dort bleibt sie durchgestrichen mit ›› stehen, wie auf einem Zettel.
//   ort: ein Tag, die Kennung einer Seite oder SPAETER · fertig: der Tag des Abhakens oder null · tag: nur auf Seiten, „auch an diesem Tag zeigen“
export const SPAETER = 'spaeter';
/** Was jeden Tag dran ist, liegt an einem eigenen Ort. `fertig` ist der letzte Tag mit Haken, `ruht` heißt ausgeblendet. Nichts davon zählt als offen. */
export const TAEGLICH = 'taeglich';
// Gewohnheit: eine Zeile mit ort TAEGLICH. Jeder getane Tag ist ein eigenes Feld (an20270101: 1), damit zwei Geräte sich beim Abgleich keinen Tag nehmen.
//   proWoche: das Ziel, 1 bis 6. Ohne Angabe heißt es täglich. fertig: der zuletzt abgehakte Tag, so wie es die erste Fassung schrieb.
export const tagFeld = (t) => `an${t.replaceAll('-', '')}`;
export const getan = (z, tag) => !!z[tagFeld(tag)] || z.fertig === tag;
export const getaneTage = (z) => [...new Set([...Object.keys(z).filter((f) => z[f] && /^an\d{8}$/.test(f)).map((f) => `${f.slice(2, 6)}-${f.slice(6, 8)}-${f.slice(8)}`), ...(istTag(z.fertig) ? [z.fertig] : [])])].sort();
export const wocheVon = (t) => { const mo = plus(t, -((wochentag(t) + 6) % 7)); return Array.from({ length: 7 }, (_, i) => plus(mo, i)); };
export const wochenziel = (z) => (z.proWoche >= 1 && z.proWoche < 7 ? z.proWoche : 7);
export function wochenstand(z, tag) { const tage = wocheVon(tag).map((t) => ({ tag: t, an: getan(z, t) })), n = tage.filter((t) => t.an).length, ziel = wochenziel(z); return { tage, n, ziel, gut: n >= ziel }; }
export const ARTEN = ['aufgabe', 'text', 'titel', 'unter', 'liste', 'seite', 'strich', 'bild'];
export const istKopf = (z) => z.art === 'titel' || z.art === 'unter';
export const RUECKSTAND_TAGE = 14;
export const kennung = () => Array.from(crypto.getRandomValues(new Uint8Array(10)), (b) => (b % 36).toString(36)).join('') + Date.now().toString(36);
export const lebt = (x) => !!x && !x.geloescht;
/** Um welche Seiten geht es in dieser Zeile? `ziel` ist die erste, `auch` sind weitere: „Treffen mit Tilda und Oskar“. */
/** Reihenfolge beim Wählen einer Seite. vorschlag: erst was im Text der Zeile vorkommt, dann das zuletzt Benutzte. alle: nach dem Alphabet. Bloßes Einordnen zählt nicht als Benutzen. */
export function seitenwahl(seiten, zeilen, text = '', zahl = 5) {
  const am = new Map(), nutze = (id, t) => { if (t > (am.get(id) || 0)) am.set(id, t); }, worte = (s) => glatt(s || '').match(/[\p{L}]{4,}/gu) || [], da = new Set(worte(text)), passt = (s) => worte(s.titel).some((w) => da.has(w));
  for (const z of zeilen) if (lebt(z)) { if (!istTag(z.ort)) nutze(z.ort, z.am); if (z.art !== 'seite') for (const x of ziele(z)) nutze(x, z.am); }
  const alle = [...seiten].sort((a, b) => (a.titel || '\uffff').localeCompare(b.titel || '\uffff', 'de', { numeric: true }));
  return { alle, vorschlag: alle.filter((s) => passt(s) || am.has(s.id)).sort((a, b) => passt(b) - passt(a) || (am.get(b.id) || 0) - (am.get(a.id) || 0)).slice(0, zahl) };
}
export const ziele = (z) => (z?.ziel ? [z.ziel, ...(z.auch || [])] : []);
const nachRang = (a, b) => a.rang - b.rang || (a.id < b.id ? -1 : 1);
/** Geburtstage stehen im Kalender. Früher von Koyomi eingetragene bleiben gespeichert, zeigen sich aber nirgends. */
export const istGeburtstag = (z) => !!z.jaehrlich && !!z.ziel && z.art === 'text' && (!!z.geboren || / hat Geburtstag\s*$/.test(z.text));
const zeigbar = (z) => lebt(z) && !istGeburtstag(z);
/** Einmal je Fassung der Zeilen sortiert: nach Ort, Termin, Kalendertag und Spur. Das Zeitband fragt Hunderte Tage ab, das muss beim Tippen schnell gehen. */
const register = new WeakMap();
function reg(alle) {
  let r = register.get(alle); if (r) return r;
  const lege = (m, k, z) => { const l = m.get(k); if (l) l.push(z); else m.set(k, [z]); };
  r = { ort: new Map(), termin: new Map(), kalender: new Map(), spur: new Map() };
  for (const z of alle) if (zeigbar(z)) { lege(r.ort, z.ort, z); if (z.tag) lege(r.termin, z.tag, z); if (istTag(z.ort)) lege(r.kalender, z.ort.slice(4), z); for (const t of z.war || []) lege(r.spur, t, z); }
  register.set(alle, r); return r;
}
export const zeilenVon = (alle, ort) => (reg(alle).ort.get(ort) || []).slice().sort(nachRang);
/** Ein Rang zwischen zwei Nachbarn. null: Die Lücke ist zu klein, dann muss neu durchgezählt werden. */
export function rangZwischen(vor, nach) {
  if (vor == null && nach == null) return 1024;
  if (vor == null) return nach - 1024;
  if (nach == null) return vor + 1024;
  const m = (vor + nach) / 2;
  return m > vor && m < nach && nach - vor > 1e-6 ? m : null;
}
/** Eine jährliche Zeile ist nur in dem Jahr erledigt, in dem der Haken gesetzt wurde. */
export const istFertig = (z, tag) => !!z.fertig && (!z.jaehrlich || !tag || jahrVon(z.fertig) >= jahrVon(tag));
/** Die Zeile und alles, was darunter eingerückt ist. */
export function mitAnhang(liste, id) {
  const i = liste.findIndex((z) => z.id === id);
  if (i < 0) return [];
  let j = i + 1;
  while (j < liste.length && (liste[j].einzug || 0) > (liste[i].einzug || 0)) j++;
  return liste.slice(i, j);
}

/** Am Tag stehen Aufgaben zusammen, Notizen darunter. Was muss dafür umziehen, wohin, und welche Leerzeilen dazwischen fallen weg?
    Eingerücktes bleibt bei seiner Zeile, Aufgaben direkt unter „Für die Reise:“ auch. Ab der ersten Überschrift oder Trennlinie bleibt alles, wie es ist. */
export function ordnung(liste) {
  const ende = liste.findIndex((z) => istKopf(z) || z.art === 'strich'), l = ende < 0 ? liste : liste.slice(0, ende), bloecke = [];
  for (let i = 0; i < l.length;) {
    const b = mitAnhang(l, l[i].id); i += b.length;
    if (b[0].art === 'text' && /:\s*$/.test(b[0].text)) while (l[i]?.art === 'aufgabe') { const x = mitAnhang(l, l[i].id); b.push(...x); i += x.length; }
    bloecke.push(b);
  }
  const auf = (b) => b[0].art === 'aufgabe', leer = (b) => b.length === 1 && b[0].art === 'text' && !b[0].text.trim() && !b[0].ziel, kopf = [];
  while (bloecke.length && (auf(bloecke[0]) || bloecke[0][0].jaehrlich)) kopf.push(bloecke.shift());
  const um = bloecke.filter(auf), rest = bloecke.filter((b) => !auf(b)), weg = []; if (um.length || kopf.some(auf)) while (rest.length > 1 && leer(rest[0])) weg.push(rest.shift()[0].id);
  /* Stand eine Aufgabe zwischen zwei Leerzeilen, bliebe sonst eine doppelte Lücke zurück. */
  rest.forEach((b, i) => { const v = rest[i - 1]; if (v && leer(b) && leer(v) && bloecke.indexOf(b) - bloecke.indexOf(v) > 1) weg.push(b[0].id); });
  return { nach: kopf.at(-1)?.at(-1).id ?? null, um: um.flat().map((z) => z.id), weg };
}

/** Alles, was ein Tagesblatt zeigt. */
export function tagesblatt(alle, tag) {
  const r = reg(alle), eigene = zeilenVon(alle, tag), mt = tag.slice(4);
  const wieder = [...(r.kalender.get(mt) || []), ...(mt === '-02-28' && !istTag(`${tag.slice(0, 4)}-02-29`) ? r.kalender.get('-02-29') || [] : [])].filter((z) => z.jaehrlich && z.ort < tag).sort(nachRang);
  const vonSeiten = (r.termin.get(tag) || []).filter((z) => z.ort !== tag).sort(nachRang);
  const weiter = (r.spur.get(tag) || []).filter((z) => z.ort !== tag).sort(nachRang);
  return { eigene, wieder, vonSeiten, weiter };
}

const tagVonAufgabe = (z) => (istTag(z.ort) ? z.ort : z.tag);
const offeneAufgabe = (z) => lebt(z) && z.art === 'aufgabe' && !z.fertig && !z.jaehrlich && z.text.trim() !== '';
/** Ein Tag mitten im Satz: „auf morgen“, „für Samstag“, „auf den 5. März“. */
export const tagWort = (t, ab = heute()) => { const n = naehe(t, ab); return /^(Heute|Morgen|Gestern)$/.test(n) ? n.toLowerCase() : /^\d/.test(n) ? `den ${n}` : n; };
/** Wann war diese Aufgabe dran? Bei Jährlichem der letzte Jahrestag vor `ab`. */
export function faellig(z, ab = heute()) {
  if (!z.jaehrlich || !istTag(z.ort)) return tagVonAufgabe(z);
  const t = imJahr(z.ort, jahrVon(ab)), letzter = t < ab ? t : imJahr(z.ort, jahrVon(ab) - 1); return letzter < z.ort ? null : letzter;
}
/** Offenes der letzten zwei Wochen, auch nicht Abgehaktes, das jedes Jahr kommt. Nichts wird verschoben, das ist nur eine Ansicht. */
export function offenVonVorher(alle, ab = heute()) {
  const grenze = plus(ab, -RUECKSTAND_TAGE), wann = new Map();
  for (const z of alle) {
    if (!lebt(z) || z.art !== 'aufgabe' || z.ruht || (z.fertig && !z.jaehrlich) || !z.text.trim()) continue;
    const t = faellig(z, ab); if (t && t < ab && t >= grenze && !istFertig(z, t)) wann.set(z, t);
  }
  return [...wann.keys()].sort((a, b) => (wann.get(a) < wann.get(b) ? -1 : wann.get(a) > wann.get(b) ? 1 : nachRang(a, b)));
}
/** Was auf einem Tag liegen blieb, auch als Termin von einer Seite, und älter ist oder bewusst ruht. Steht unter „Später“. */
export function liegenGeblieben(alle, ab = heute()) {
  const grenze = plus(ab, -RUECKSTAND_TAGE);
  return alle.filter((z) => { const t = tagVonAufgabe(z); return t && offeneAufgabe(z) && t < ab && (z.ruht || t < grenze); }).sort((a, b) => (tagVonAufgabe(a) > tagVonAufgabe(b) ? -1 : tagVonAufgabe(a) < tagVonAufgabe(b) ? 1 : nachRang(a, b)));
}
/** Alle Aufgaben, die an einem Tag dran sind, auch die von Seiten. */
export const aufgabenAm = (alle, tag) => { const { eigene, wieder, vonSeiten } = tagesblatt(alle, tag); return [...eigene, ...wieder, ...vonSeiten].filter((z) => z.art === 'aufgabe' && z.text.trim()); };
/** Für Band und Menüleiste: offen, erledigt und Anteil am Tag. */
export function fortschritt(alle, tag) {
  const a = aufgabenAm(alle, tag);
  const fertig = a.filter((z) => istFertig(z, tag)).length;
  return { offen: a.length - fertig, fertig, gesamt: a.length };
}
const sagtEtwas = (z) => z.art === 'seite' || (z.art !== 'strich' && z.text.trim() !== '');
/** Tage mit Inhalt, einmal durchgezählt. */
export function volleTage(alle) { const s = new Set(); for (const z of alle) if (zeigbar(z) && sagtEtwas(z)) { if (istTag(z.ort)) s.add(z.ort); if (z.tag) s.add(z.tag); for (const t of z.war || []) s.add(t); } return s; }

/** Derselbe Tag früherer Jahre, das neueste zuerst. */
export function rueckblick(alle, tag) {
  const jahre = new Map();
  for (const z of reg(alle).kalender.get(tag.slice(4)) || []) if (z.ort < tag && !z.jaehrlich && sagtEtwas(z)) { if (!jahre.has(z.ort)) jahre.set(z.ort, []); jahre.get(z.ort).push(z); }
  return [...jahre].sort((a, b) => (a[0] < b[0] ? 1 : -1)).map(([t, zeilen]) => ({ tag: t, titel: String(jahrVon(t)), zeilen: zeilen.sort(nachRang) }));
}

/* ---------- Seiten ---------- */
/** Welche Seite liegt unter welcher? Das ergibt sich allein aus den Seitenzeilen, niemand muss es pflegen. Jede Seite bleibt erreichbar, auch wenn zwei aufeinander zeigen. */
export function seitenbaum(zeilen, seiten) {
  const da = new Map(seiten.filter((s) => lebt(s) && !s.vorlage).map((s) => [s.id, s])), kinder = new Map(), ueber = new Map(), pfad = new Map(), wurzeln = [];
  for (const z of zeilen.filter((x) => x.art === 'seite' && lebt(x) && da.has(x.ort) && da.has(x.ziel) && x.ort !== x.ziel).sort(nachRang)) {
    const k = kinder.get(z.ort) || kinder.set(z.ort, []).get(z.ort); if (k.includes(z.ziel)) continue;
    k.push(z.ziel); (ueber.get(z.ziel) || ueber.set(z.ziel, []).get(z.ziel)).push(z.ort);
  }
  const alle = [...da.values()].sort(nachRang).map((s) => s.id);
  const lauf = (id) => { wurzeln.push(id); pfad.set(id, []); for (const q of [id]) { const l = [q]; while (l.length) { const x = l.shift(); for (const k of kinder.get(x) || []) if (!pfad.has(k)) { pfad.set(k, [...pfad.get(x), x]); l.push(k); } } } };
  for (const id of alle) if (!ueber.has(id)) lauf(id);
  for (const id of alle) if (!pfad.has(id)) lauf(id);
  return { wurzeln, kinder: (id) => kinder.get(id) || [], pfad: (id) => pfad.get(id) || [], alleEltern: (id) => ueber.get(id) || [], eltern: (id) => (ueber.get(id) || []).filter((e) => !(pfad.get(e) || []).includes(id)) };
}
/** Der Weg von oben bis zur Seite, ohne sie selbst. Liegt sie mehrfach, zählt der Weg, über den man kam, sonst der kürzeste. Liegt sie aber auf „Projekte“ und auf „Meine Apps“ gleich darunter, ist „Projekte › Meine Apps“ gemeint. */
export function wegZu(baum, id, von = null) {
  const weg = [], da = new Set([id]);
  for (let x = id; ;) {
    const l = baum.eltern(x).filter((e) => !da.has(e)); if (!l.length) return weg;
    let e = l.includes(von) ? von : l.reduce((a, b) => (baum.pfad(b).length < baum.pfad(a).length ? b : a));
    if (e !== von) for (let k, war = new Set([e]); (k = l.find((q) => !war.has(q) && baum.eltern(q).includes(e))); war.add(k)) e = k;
    x = e; da.add(x); weg.unshift(x);
  }
}
/** Alle Seiten in der Reihenfolge des Baums, jede einmal, mit ihrer Tiefe. */
export function baumListe(baum) {
  const l = [], da = new Set(), lauf = (id, tiefe) => { if (da.has(id)) return; da.add(id); l.push({ id, tiefe }); baum.kinder(id).filter((k) => wegZu(baum, k).at(-1) === id).forEach((k) => lauf(k, tiefe + 1)); };
  baum.wurzeln.forEach((id) => lauf(id, 0)); return l;
}
/** Wo eine Seite sonst vorkommt: Tage zuerst, neueste oben. Eingerücktes gehört dazu. */
export function erwaehnt(alle, id) {
  const orte = new Map();
  for (const z of alle) if (zeigbar(z) && z.ziel && ziele(z).includes(id) && z.ort !== id && (z.art !== 'seite' || istTag(z.ort))) { if (!orte.has(z.ort)) orte.set(z.ort, []); orte.get(z.ort).push(z); }
  return [...orte].sort(([a], [b]) => istTag(b) - istTag(a) || (a < b ? 1 : -1)).map(([ort, l]) => {
    const blatt = zeilenVon(alle, ort), dabei = new Set(), zeilen = [];
    for (const z of l.sort(nachRang)) for (const x of mitAnhang(blatt, z.id)) if (!dabei.has(x.id)) { dabei.add(x.id); if (x.id !== z.id || z.art !== 'seite') zeilen.push({ ...x, einzug: x.einzug - z.einzug - (z.art === 'seite' ? 1 : 0) }); }
    return { ort, zeilen: zeilen.filter((z, i) => sagtEtwas(z) && !(/^[^:]{1,30}:\s*$/.test(z.text) && !(zeilen[i + 1]?.einzug > z.einzug && sagtEtwas(zeilen[i + 1])))) }; // „Nächstes Mal:“ ohne etwas dahinter schweigt
  });
}

/* ---------- Datumssprache ---------- */
const WOCHENTAGE = { mo: 1, montag: 1, di: 2, dienstag: 2, mi: 3, mittwoch: 3, do: 4, donnerstag: 4, fr: 5, freitag: 5, sa: 6, samstag: 6, sonnabend: 6, so: 0, sonntag: 0 };
const ZAHLWORT = { einem: 1, einer: 1, ein: 1, zwei: 2, drei: 3, vier: 4, fünf: 5, sechs: 6, sieben: 7, acht: 8, neun: 9, zehn: 10 };
const MONATSNAME = 'januar|februar|märz|april|mai|juni|juli|august|september|oktober|november|dezember|jan|feb|mär|apr|jun|jul|aug|sep|sept|okt|nov|dez';
const monatNr = (w) => MONATE.findIndex((m) => m.toLowerCase().startsWith(w.toLowerCase().replace(/^sept$/, 'sep'))) + 1;

/** Ein einzelner Ausdruck wie „morgen“, „am Fr“, „in 3 Tagen“, „12.3.“ → Tag oder null. */
export function deuteTag(ausdruck, ab = heute()) {
  const a = ausdruck.trim().toLowerCase().replace(/\s+/g, ' ').replace(/^(am )?(?:mo|di|mi|do|fr|sa|so|[a-zäö]+tag|sonnabend)\.?,? (?:den )?(?=\d)/, '$1');
  if (a === 'heute') return ab; if (a === 'morgen') return plus(ab, 1); if (a === 'übermorgen') return plus(ab, 2);
  if (a === 'gestern') return plus(ab, -1);
  if (/^(nächste|kommende) woche$/.test(a)) return plus(ab, (8 - wochentag(ab)) % 7 || 7);
  if (/^(am|dieses|kommendes) wochenende$/.test(a)) return plus(ab, (6 - wochentag(ab) + 7) % 7);
  let m = a.match(/^(?:am |nächsten |kommenden )?([a-zäöü]+)\.?$/);
  if (m && m[1] in WOCHENTAGE) { const n = (WOCHENTAGE[m[1]] - wochentag(ab) + 7) % 7; return plus(ab, n || 7); }
  m = a.match(/^in (\d{1,3}|[a-zäöü]+) (tag|tagen|woche|wochen|monat|monaten|jahr|jahren)$/);
  if (m) {
    const n = /^\d/.test(m[1]) ? +m[1] : ZAHLWORT[m[1]];
    if (!n) return null;
    if (m[2].startsWith('tag')) return plus(ab, n);
    if (m[2].startsWith('woche')) return plus(ab, 7 * n);
    if (m[2].startsWith('jahr')) return imJahr(ab, jahrVon(ab) + n);
    const [j, mo, d] = ab.split('-').map(Number), z = j * 12 + mo - 1 + n, jahr = Math.floor(z / 12), monat = z % 12 + 1;
    return `${jahr}-${zwei(monat)}-${zwei(Math.min(d, new Date(Date.UTC(jahr, monat, 0)).getUTCDate()))}`;
  }
  m = a.match(/^(?:am )?(\d{1,2})\.\s?(\d{1,2})\.(\d{4}|\d{2})?$/) || a.match(new RegExp(`^(?:am )?(\\d{1,2})\\.? (${MONATSNAME})\\.?(?: (\\d{4}))?$`));
  if (m) {
    const monat = /^\d/.test(m[2]) ? +m[2] : monatNr(m[2]), genau = m[3] ? (m[3].length === 2 ? 2000 + +m[3] : +m[3]) : null;
    for (let jahr = genau ?? jahrVon(ab); jahr <= (genau ?? jahrVon(ab) + 8); jahr++) { const t = `${jahr}-${zwei(monat)}-${zwei(+m[1])}`; if (istTag(t) && (genau || t >= ab)) return t; }
  }
  return null;
}
const TAGLANG = 'montag|dienstag|mittwoch|donnerstag|freitag|samstag|sonnabend|sonntag', TAGKURZ = 'mo|di|mi|do|fr|sa|so', DAVOR = `(?:(?:${TAGLANG}|${TAGKURZ})\\.?,? (?:den )?)?`;
const LANG = `heute|morgen|übermorgen|(?:am |nächsten |kommenden )?(?:${TAGLANG})|(?:am|dieses|kommendes) wochenende|(?:nächste|kommende) woche|in (?:\\d{1,3}|einem|einer|zwei|drei|vier|fünf|sechs|sieben|acht|neun|zehn) (?:tagen|tag|wochen|woche|monaten|monat|jahren|jahr)|(?:am )?${DAVOR}\\d{1,2}\\.\\s?\\d{1,2}\\.(?:\\d{4}|\\d{2})?|(?:am )?${DAVOR}\\d{1,2}\\.? (?:${MONATSNAME})\\.?(?: \\d{4})?`;
const KURZ = `(?:am |nächsten |kommenden )?(?:${TAGKURZ})`, STUNDE = '\\d{1,2}(?:[:.]\\d{2})?';
/* „Freitag 14 Uhr“, „morgen Abend“: Die Zeit gehört zum Tag, bleibt aber im Text stehen, denn Koyomi kennt nur Tage. */
const ZEIT = `(?:,? (früh|morgens?|vormittags?|mittags?|nachmittags?|abends?|nachts?))?(?:,? ((?:(?:um|gegen|ab) )?${STUNDE}(?: ?(?:-|–|bis) ?${STUNDE})? ?uhr|(?:um|gegen|ab) ${STUNDE}|\\d{1,2}:\\d{2}))?`;
const AM_ENDE = new RegExp(`(?:^|\\s)(${LANG}|${KURZ})${ZEIT}[.!?]?$`, 'i'), AM_ANFANG = new RegExp(`^(${LANG}|${KURZ})${ZEIT}([:,]?)\\s+(?=\\S)`, 'i');
/* „Mama Freitag anrufen“: mitten im Satz nur, wenn danach noch wenige Worte und ein Tunwort kommen */
const MITTEN = new RegExp(`\\s(${LANG})${ZEIT}\\s+(?=(?:\\S+ ){0,2}[a-zäöüß]*(?:en|ern|eln)$)`, 'i');
const HAELT = /(?:^|\s)(bis|seit|vom|von|ab|vor|nach|jeden|am|zum|zu|für|ist|wie|und|oder)$/i, HAELT_WOCHENTAG = /(?:^|\s)(der|den|dem|das|dieser|jeder|jedem|letzte[nr]?|vergangene[nr]?|vorige[nr]?)$/i, HAELT_ZAHL = /(?:^|\s)(version|fassung|kapitel|abschnitt|absatz|punkt|teil|seite|zimmer|nummer|nr\.?|ios|macos|android|§)$/i;
const ausgeschrieben = (w) => { const k = w.toLowerCase().replace(/s$/, ''); return k === 'früh' ? 'früh' : `${k}s`; };
/** Findet in einer Eingabe ein Datum. „bis Freitag“, „am Morgen“, „Version 1.2.“ und „so“ im Satz bleiben Text. */
export function leseEingabe(text, ab = heute()) {
  const roh = text.trim();
  for (const [re, wo] of [[AM_ENDE, 'ende'], [AM_ANFANG, 'anfang'], [MITTEN, 'mitten']]) {
    const m = roh.match(re);
    if (!m) continue;
    const [, wort, tageszeit, uhr] = m, kurzform = new RegExp(`^(?:${TAGKURZ})$`, 'i').test(wort), davor = roh.slice(0, m.index).trim().replace(/,$/, ''), danach = roh.slice(m.index + m[0].length).trim();
    if (/^so$/i.test(wort) && !(wo === 'ende' && wort === 'So')) continue;
    if (wo === 'anfang' && kurzform && (wort[0] !== wort[0].toUpperCase() || !(m[4] || uhr || tageszeit))) continue; // „Fr: Müll raus“, aber nicht „Fr Müller“
    if (wort === 'Morgen' && wo !== 'anfang' && !uhr) continue; // „Guten Morgen“, „am Morgen“
    if (!davor && !danach) continue;
    if (HAELT.test(davor) || (/[a-z]tag$|abend$/i.test(wort) && HAELT_WOCHENTAG.test(davor)) || (/^\d/.test(wort) && HAELT_ZAHL.test(davor)) || (/^in /i.test(wort) && new RegExp(`(?:${TAGLANG})$`, 'i').test(davor))) continue;
    const tag = deuteTag(wort, ab);
    if (tag) return { text: [davor, tageszeit && (wo === 'anfang' ? ausgeschrieben(tageszeit).replace(/^./, (c) => c.toUpperCase()) : ausgeschrieben(tageszeit)), uhr, danach].filter(Boolean).join(' '), tag, wort };
  }
  return { text: roh, tag: null, wort: '' };
}

/* ---------- Suche ---------- */
export const glatt = (s) => s.toLowerCase().replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss').normalize('NFD').replace(/[\u0300-\u036f]/g, '');
export function suche(zeilen, seiten, frage, ab = heute()) {
  const worte = glatt(frage).split(/\s+/).filter(Boolean);
  if (!worte.length) return { tag: null, seiten: [], zeilen: [] };
  const passt = (s) => { const g = glatt(s); return worte.every((w) => g.includes(w)); };
  const lebende = new Set(seiten.filter((s) => lebt(s) && !s.vorlage).map((s) => s.id));
  return {
    tag: deuteTag(frage, ab),
    seiten: seiten.filter((s) => lebende.has(s.id) && passt(s.titel || '')).sort((a, b) => glatt(b.titel).startsWith(worte[0]) - glatt(a.titel).startsWith(worte[0]) || b.am - a.am),
    zeilen: zeilen.filter((z) => zeigbar(z) && z.art !== 'seite' && sagtEtwas(z) && (istTag(z.ort) || z.ort === SPAETER || lebende.has(z.ort)) && passt(z.text)).sort((a, b) => b.am - a.am).slice(0, 60),
  };
}

/* ---------- Einfügen und Ausgeben ---------- */
/** Mehrzeiliger Text aus Apple Notes, Notion oder Markdown → Zeilen. */
export function leseText(text, grundart = 'text') {
  const roh = text.replace(/\r\n?/g, '\n').split('\n');
  while (roh.length && !roh[roh.length - 1].trim()) roh.pop();
  return roh.map((z) => {
    const einzug = Math.min(2, Math.floor((z.match(/^[ \t]*/)[0].replace(/\t/g, '    ').length + 1) / 3)), t = z.trim();
    let m;
    if ((m = t.match(/^(?:[-*+•◦]\s*)?\[([ xX✓]?)\]\s*(.*)$/))) return { art: 'aufgabe', text: m[2], einzug, fertig: /[xX✓]/.test(m[1]) };
    if ((m = t.match(/^[☐□○◯]\s*(.*)$/))) return { art: 'aufgabe', text: m[1], einzug, fertig: false };
    if ((m = t.match(/^[☑☒✅✔✓]\uFE0F?\s*(.*)$/))) return { art: 'aufgabe', text: m[1], einzug, fertig: true };
    if (/^(-{3,}|—-|—{1,}|\*{3,})$/.test(t)) return { art: 'strich', text: '', einzug: 0, fertig: false };
    if ((m = t.match(/^(?:[-*•◦–⁃]\s*)?\[\[([^\]]+)\]\]$/))) return { art: 'seite', text: m[1].trim(), einzug, fertig: false };
    if ((m = t.match(/^#{3,6}\s+(.*)$/))) return { art: 'unter', text: m[1], einzug: 0, fertig: false };
    if ((m = t.match(/^#{1,2}\s+(.*)$/))) return { art: 'titel', text: m[1], einzug: 0, fertig: false };
    if ((m = t.match(/^[-*•◦–⁃](?:\s+(.*))?$/))) return { art: 'liste', text: m[1] || '', einzug, fertig: false };
    return { art: t ? grundart : 'text', text: t, einzug: grundart === 'text' && !einzug ? 0 : einzug, fertig: false };
  });
}
export function alsText(zeilen, tag, titelVon = () => null) {
  return zeilen.map((z) => {
    const e = '  '.repeat(z.einzug || 0);
    if (z.art === 'aufgabe') return `${e}- [${istFertig(z, tag) ? 'x' : ' '}] ${z.text}`;
    if (z.art === 'liste') return `${e}- ${z.text}`;
    if (z.art === 'titel') return `## ${z.text}`;
    if (z.art === 'unter') return `### ${z.text}`;
    if (z.art === 'seite') return `${e}- [[${titelVon(z.ziel) || z.text || 'Ohne Titel'}]]`;
    if (z.art === 'strich') return '---';
    if (z.art === 'bild') return `${e}[Bild]`;
    return `${e}${z.text}`;
  }).join('\n');
}
/** Eine Zeile, wie sie in „Alles auswählen“ steht: dieselben Kürzel wie beim Tippen, eingerückt mit Tabulator. */
export function alsBlattzeile(z, tag, titelVon = () => null, nummer = 1) {
  const e = '\t'.repeat(z.einzug || 0);
  return z.art === 'titel' ? `# ${z.text}` : z.art === 'unter' ? `## ${z.text}` : z.art === 'seite' ? `${e}[[${titelVon(z.ziel) || z.text || 'Ohne Titel'}]]` : z.art === 'strich' ? '---' : z.art === 'bild' ? `${e}[Bild ${nummer}]` : `${e}${z.art === 'aufgabe' ? `- [${istFertig(z, tag) ? 'x' : ' '}] ` : z.art === 'liste' ? '- ' : ''}${z.text}`;
}
export function leseBlattzeile(zeile) {
  const m = zeile.match(/^\s*(#{1,6})(?:\s+(.*?))?\s*$/); if (m) return { art: m[1].length > 1 ? 'unter' : 'titel', text: m[2] || '', einzug: 0, fertig: false };
  const b = zeile.match(/^(\t*)\s*\[Bild \d+\]\s*$/); if (b) return { art: 'bild', text: 'Bild', einzug: Math.min(2, b[1].length), fertig: false };
  return leseText(zeile)[0] || { art: 'text', text: '', einzug: 0, fertig: false };
}
const kern = (s) => s.replace(/^\s*(?:#{1,6}\s+|(?:[-*+•]\s*)?\[[ xX]?\]\s*|[-*+•]\s+)?/, '').trim();
function gleichheit(a, b) {
  a = kern(a); b = kern(b); if (a === b) return 1; const n = Math.min(a.length, b.length); let v = 0, h = 0;
  while (v < n && a[v] === b[v]) v++; while (h < n - v && a[a.length - 1 - h] === b[b.length - 1 - h]) h++; return Math.max((v + h) / Math.max(a.length, b.length), n > 2 && v + h === n ? .5 : 0); // nur etwas dazugeschrieben oder weggenommen: gehört zusammen
}
/** Welche alte Zeile steckt in welcher neuen? Zu jeder neuen die Stelle der alten oder -1. Erst das Unveränderte, dann das Umgestellte, zuletzt das Geänderte dazwischen. So behält eine Zeile, was man im Text nicht sieht: Tag, Verknüpfung, Herkunft. */
export function zuordnung(alt, neu) {
  const zu = neu.map(() => -1), frei = new Set(alt.keys()), nimm = (j, i) => { zu[j] = i; frei.delete(i); };
  let v = 0, a = alt.length, n = neu.length; while (v < a && v < n && alt[v] === neu[v]) { nimm(v, v); v++; } while (a > v && n > v && alt[a - 1] === neu[n - 1]) nimm(--n, --a);
  const h = a - v, b = n - v;
  if (h * b && h * b < 4e6) {
    const m = new Uint32Array((h + 1) * (b + 1)), w = b + 1; for (let i = h - 1; i >= 0; i--) for (let j = b - 1; j >= 0; j--) m[i * w + j] = alt[v + i] === neu[v + j] ? m[(i + 1) * w + j + 1] + 1 : Math.max(m[(i + 1) * w + j], m[i * w + j + 1]);
    for (let i = 0, j = 0; i < h && j < b;) if (alt[v + i] === neu[v + j]) nimm(v + j++, v + i++); else if (m[(i + 1) * w + j] >= m[i * w + j + 1]) i++; else j++;
  }
  neu.forEach((t, j) => { if (zu[j] < 0 && t.trim()) { const i = [...frei].find((x) => alt[x] === t); if (i !== undefined) nimm(j, i); } });
  for (let j = 0; j < neu.length;) {
    if (zu[j] >= 0) { j++; continue; } let e = j; while (e < neu.length && zu[e] < 0) e++;
    const ab = zu[j - 1] ?? -1, bis = zu[e] ?? alt.length, l = [...frei].filter((i) => i > ab && i < bis);
    if (l.length * (e - j) < 2e5) { // das Ähnlichste zuerst, gleich in welcher Reihenfolge
      const paare = []; for (let k = j; k < e; k++) l.forEach((i, m) => { const g = gleichheit(alt[i], neu[k]); if (g > .4) paare.push([g, Math.abs(m - (k - j)), i, k]); });
      paare.sort((x, y) => y[0] - x[0] || x[1] - y[1]); for (const [, , i, k] of paare) if (zu[k] < 0 && frei.has(i)) nimm(k, i);
    }
    const rest = l.filter((i) => frei.has(i)), offen = []; for (let k = j; k < e; k++) if (zu[k] < 0) offen.push(k);
    if (rest.length === offen.length) rest.forEach((i, k) => nimm(offen[k], i));
    j = e;
  }
  return zu;
}
/** Alles als ein lesbares Textdokument: erst die Seiten, dann die Tage, neueste zuerst. */
export function allesAlsText(zeilen, seiten) {
  const teile = [], namen = new Map(seiten.map((s) => [s.id, s.titel]));
  const nimm = (titel, ort) => { const z = zeilenVon(zeilen, ort); if (z.length) teile.push(`# ${titel}\n\n${alsText(z, istTag(ort) ? ort : undefined, (id) => namen.get(id))}\n`); };
  nimm('Gewohnheiten', TAEGLICH); nimm('Später', SPAETER);
  for (const s of seiten.filter((x) => lebt(x) && !x.vorlage).sort(nachRang)) nimm(s.titel || 'Ohne Titel', s.id);
  for (const t of [...new Set(zeilen.filter((z) => lebt(z) && istTag(z.ort)).map((z) => z.ort))].sort().reverse()) nimm(`${TAGE[wochentag(t)]}, ${datumText(t)} ${jahrVon(t)}`, t);
  return teile.join('\n');
}
export const link = (text) => text.match(/\bhttps?:\/\/[^\s<>"„“]+[^\s<>"„“.,;:!?)\]]/)?.[0] || null;
