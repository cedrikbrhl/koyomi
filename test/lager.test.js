import test from 'node:test';
import assert from 'node:assert/strict';
import { fuehreZusammen, oeffneLager, ueberholt } from '../site/lager.js';
import { starteAbgleich } from '../site/abgleich.js';
const T = '2026-12-30', warte = (ms = 5) => new Promise((r) => setTimeout(r, ms));
export function falschePlatte() { const m = new Map(); return { m, kaputt: false, langsam: 0, async lies() { return structuredClone([...m.values()]); }, async lege(p) { if (this.langsam) await warte(this.langsam); if (this.kaputt) throw new Error('voll'); for (const x of p) m.set(x.k, structuredClone(x)); } }; }
export function falscheNotiz() { const o = {}; Object.defineProperties(o, { getItem: { value: (k) => o[k] ?? null }, setItem: { value: (k, v) => { o[k] = v; } }, removeItem: { value: (k) => { delete o[k]; } } }); return o; }
const neu = (l, text, mehr = {}) => l.tue((t) => t.neueZeile({ ort: T, text, art: 'aufgabe', rang: t.platz(T), ...mehr }));
const texte = (l) => l.von(T).map((z) => z.text);

test('Anlegen, ändern, neu öffnen: alles da, in der richtigen Reihenfolge', async () => {
  const platte = falschePlatte(), l = await oeffneLager({ platte }); const a = neu(l, 'a'); neu(l, 'b');
  l.tue((t) => t.neueZeile({ ort: T, text: 'mitte', rang: t.platz(T, a.id) })); await warte();
  assert.deepEqual(texte(await oeffneLager({ platte })), ['a', 'mitte', 'b']);
});
test('Absturz direkt nach dem Tippen: die Sofortnotiz rettet den Text', async () => {
  const platte = falschePlatte(), notiz = falscheNotiz(), l = await oeffneLager({ platte, notiz }); platte.langsam = 1e4;
  neu(l, 'fast verloren'); assert.equal(platte.m.size, 0); platte.langsam = 0;
  const l2 = await oeffneLager({ platte, notiz }); assert.deepEqual(texte(l2), ['fast verloren']); assert.equal(platte.m.size, 1); assert.equal(l2.ungesendet().length, 1);
  assert.equal(Object.keys(notiz).filter((n) => n.startsWith('tagein-notiz-')).length, 0);
});
test('Datenbank streikt: Status meldet es, Notiz bleibt liegen, danach heilt es', async () => {
  const platte = falschePlatte(), notiz = falscheNotiz(), l = await oeffneLager({ platte, notiz }); platte.kaputt = true;
  neu(l, 'x'); await warte(); assert.equal(l.gesichert, false); assert.equal(Object.keys(notiz).filter((n) => n.startsWith("tagein-notiz-")).length, 1);
  platte.kaputt = false; neu(l, 'y'); await warte(); assert.equal(l.gesichert, true); assert.equal(platte.m.size, 2); assert.equal(Object.keys(notiz).filter((n) => n.startsWith("tagein-notiz-")).length, 0);
});
test('Rückgängig und Wiederholen: anlegen, ändern, löschen', async () => {
  const l = await oeffneLager({ platte: falschePlatte() }), a = neu(l, 'a');
  l.tue((t) => t.zeile(a.id, { text: 'aa', fertig: T })); l.tue((t) => t.loesche(a.id)); assert.deepEqual(texte(l), []);
  l.zurueck(); assert.deepEqual(texte(l), ['aa']); l.zurueck(); assert.equal(l.zeile(a.id).text, 'a'); assert.equal(l.zeile(a.id).fertig, null); l.zurueck(); assert.deepEqual(texte(l), []); assert.equal(l.zurueck(), null);
  l.vor(); assert.deepEqual(texte(l), ['a']); l.vor(); l.vor(); assert.deepEqual(texte(l), []); assert.equal(l.vor(), null);
});
test('Tippen wird gebündelt, nach einer Pause beginnt ein neuer Schritt', async () => {
  let uhr = 1000; const l = await oeffneLager({ platte: falschePlatte(), jetzt: () => uhr }), a = neu(l, '');
  for (const s of ['H', 'Ha', 'Hal']) { uhr += 100; l.tue((t) => t.zeile(a.id, { text: s }), { buendel: `t:${a.id}` }); }
  uhr += 5000; l.tue((t) => t.zeile(a.id, { text: 'Hallo' }), { buendel: `t:${a.id}` });
  l.zurueck(); assert.equal(l.zeile(a.id).text, 'Hal'); l.zurueck(); assert.equal(l.zeile(a.id).text, '');
});
test('Rückgängig dreht nur die eigenen Felder zurück', async () => {
  const l = await oeffneLager({ platte: falschePlatte() }), a = neu(l, 'a'); l.tue((t) => t.zeile(a.id, { fertig: T }));
  l.uebernimm([{ k: `z:${a.id}`, d: { ...l.zeile(a.id), text: 'von woanders', am: Date.now() + 1000 } }], { vomServer: true });
  l.zurueck(); assert.equal(l.zeile(a.id).text, 'von woanders'); assert.equal(l.zeile(a.id).fertig, null);
});
test('Ein bestimmter Schritt geht zurück, Späteres bleibt', async () => {
  const l = await oeffneLager({ platte: falschePlatte() }), a = neu(l, 'a'), b = neu(l, 'b');
  l.tue((t) => t.loesche(a.id)); const weg = l.letzterSchritt(); l.tue((t) => t.zeile(b.id, { text: 'bb' })); l.nimm(weg); assert.deepEqual(texte(l), ['a', 'bb']);
  l.tue((t) => t.zeile(a.id, { fertig: T })); const haken = l.letzterSchritt(); l.tue((t) => t.zeile(a.id, { text: 'aa' })); l.nimm(haken); assert.equal(l.zeile(a.id).text, 'aa'); assert.equal(l.zeile(a.id).fertig, null);
  assert.equal(l.nimm(haken), null); l.zurueck(); assert.equal(l.zeile(a.id).text, 'a');
});
test('Eng gewordene Ränge werden neu gezählt', async () => {
  const l = await oeffneLager({ platte: falschePlatte() }), a = neu(l, 'oben'); neu(l, 'unten');
  for (let i = 0; i < 80; i++) l.tue((t) => t.neueZeile({ ort: T, text: String(i), rang: t.platz(T, a.id) }));
  assert.deepEqual(texte(l), ['oben', ...[...Array(80).keys()].reverse().map(String), 'unten']);
});
test('Zwei Fenster: Änderungen kommen an, nichts läuft im Kreis', async () => {
  const platte = falschePlatte(); let A, B; const zu = (andere) => ({ postMessage(d) { const e = andere(); queueMicrotask(() => e.onmessage?.({ data: structuredClone(d) })); } });
  A = zu(() => B); B = zu(() => A);
  const a = await oeffneLager({ platte, kanal: A }), b = await oeffneLager({ platte, kanal: B });
  neu(a, 'hallo'); await warte(); assert.deepEqual(texte(b), ['hallo']); b.tue((t) => t.zeile(b.von(T)[0].id, { fertig: T })); await warte(); assert.equal(a.von(T)[0].fertig, T);
  assert.equal(a.ungesendet().length, 1); a.gesendet(a.ungesendet()); await warte(); assert.equal(b.ungesendet().length, 0);
});
test('Papierkorb: nach 30 Tagen bleibt nur ein leerer Grabstein', async () => {
  let uhr = 1e12; const l = await oeffneLager({ platte: falschePlatte(), jetzt: () => uhr }), a = neu(l, 'geheim'); l.tue((t) => t.loesche(a.id));
  assert.equal(l.papierkorb().zeilen.length, 1); uhr += 31 * 864e5; l.raeumeAuf(); assert.equal(l.papierkorb().zeilen.length, 0); assert.equal(l.zeile(a.id).text, ''); assert.ok(l.zeile(a.id).geloescht);
});
test('Sicherung einspielen: Neueres bleibt, Fremdes wird abgelehnt', async () => {
  const a = await oeffneLager({ platte: falschePlatte() }), x = neu(a, 'x'), s = structuredClone(a.sicherung()); a.tue((t) => t.zeile(x.id, { text: 'neuer' })); assert.equal(a.spieleEin(s), 0); assert.deepEqual(texte(a), ['neuer']);
  const b = await oeffneLager({ platte: falschePlatte() }); assert.equal(b.spieleEin(s), 1); assert.deepEqual(texte(b), ['x']); assert.throws(() => b.spieleEin({ zeilen: [] }));
});

/* ---------- Abgleich ---------- */
function falscherServer() {
  const alle = new Map(); let nr = 0; const lauscher = new Set();
  return { alle, tor(netz = { an: true }) {
    return { netz,
      lausche(marke, melde) { const l = { marke: marke ?? 0, stoss() { if (!netz.an) return; const neu = [...alle.values()].filter((x) => x.nr > l.marke); const erst = !l.erst; l.erst = true; if (neu.length || erst) { l.marke = nr; melde(structuredClone(neu.map(({ k, d }) => ({ k, d }))), nr); } } }; lauscher.add(l); queueMicrotask(l.stoss); return () => lauscher.delete(l); },
      async schreibe(pakete) { if (!netz.an) throw { code: 'unavailable' }; netz.gleichzeitig = Math.max(netz.gleichzeitig || 0, netz.jetzt = (netz.jetzt || 0) + 1); await null; netz.jetzt--; const alt = []; for (const { k, d, basis } of pakete) { const da = alle.get(k); if (ueberholt({ d, basis }, da?.d)) alt.push({ k, d: structuredClone(da.d) }); else alle.set(k, { k, d: structuredClone(d), nr: ++nr }); } for (const l of lauscher) l.stoss(); return alt; } };
  }, stoss() { for (const l of lauscher) l.stoss(); } };
}
const geraet = async (server, netz) => { const l = await oeffneLager({ platte: falschePlatte() }); return { l, a: starteAbgleich({ lager: l, tor: server.tor(netz), pause: 1, nochmal: 10 }) }; };
test('Abgleich: beide Richtungen', async () => {
  const s = falscherServer(), A = await geraet(s), B = await geraet(s); neu(A.l, 'vom iPhone'); await warte(20); assert.deepEqual(texte(B.l), ['vom iPhone']);
  neu(B.l, 'vom Mac'); await warte(20); assert.deepEqual(texte(A.l), ['vom iPhone', 'vom Mac']); assert.equal(A.a.status, 'aktuell'); assert.equal(A.l.ungesendet().length, 0);
});
test('Abgleich: ohne Netz schreiben, später nachreichen; kein Text geht verloren', async () => {
  const s = falscherServer(), A = await geraet(s), netz = { an: true }, B = await geraet(s, netz); const x = neu(A.l, 'eins'); await warte(20);
  netz.an = false; B.l.tue((t) => t.zeile(x.id, { text: 'alt vom Mac' })); neu(B.l, 'offline'); await warte(10);
  A.l.tue((t) => t.zeile(x.id, { text: 'neu vom iPhone' })); await warte(20);
  netz.an = true; s.stoss(); await warte(40);
  for (const g of [A, B]) assert.deepEqual(texte(g.l).sort(), ['alt vom Mac', 'neu vom iPhone', 'offline']); // beide haben dieselbe Zeile umgeschrieben: Das Neuere gilt, das andere steht darunter
  assert.equal(B.l.ungesendet().length, 0);
});
test('Abgleich: zwei verschiedene Zeilen gleichzeitig, keine verschwindet', async () => {
  const s = falscherServer(), A = await geraet(s), B = await geraet(s); neu(A.l, 'a'); neu(B.l, 'b'); await warte(30); assert.equal(texte(A.l).length, 2); assert.deepEqual(texte(A.l), texte(B.l));
});
test('Abgleich: löschen kommt an', async () => { const s = falscherServer(), A = await geraet(s), B = await geraet(s), x = neu(A.l, 'weg'); await warte(20); B.l.tue((t) => t.loesche(x.id)); await warte(20); assert.deepEqual(texte(A.l), []); });
test('Abgleich: Tausende auf einmal gehen in Bündeln, nichts bleibt liegen', async () => {
  const s = falscherServer(), netz = { an: true }, A = await geraet(s, netz), B = await geraet(s);
  A.l.spieleEin({ app: 'tagein', seiten: [], zeilen: Array.from({ length: 1500 }, (_, i) => ({ id: `v${i}`, ort: 's', art: 'text', text: `${i}`, einzug: 0, rang: i, fertig: null, am: i + 1 })) });
  for (let i = 0; i < 100 && (A.l.ungesendet().length || B.l.zeilen().length < 1500); i++) await warte(10);
  assert.equal(A.l.ungesendet().length, 0); assert.equal(B.l.zeilen().length, 1500); assert.equal(A.a.status, 'aktuell'); assert.ok(netz.gleichzeitig <= 4, String(netz.gleichzeitig));
});

/* ---------- Beide Geräte ändern dieselbe Zeile ---------- */
async function getrennt(vorher, amMac, amIphone) {
  const s = falscherServer(), A = await geraet(s), netz = { an: true }, B = await geraet(s, netz), x = neu(A.l, 'Milch', vorher); await warte(25);
  netz.an = false; amMac(B.l, x.id); await warte(8); amIphone(A.l, x.id); await warte(25); netz.an = true; s.stoss(); await warte(60);
  assert.deepEqual(A.l.sicherung().zeilen.map(({ g, ...z }) => z).sort((a, b) => (a.id < b.id ? -1 : 1)), B.l.sicherung().zeilen.map(({ g, ...z }) => z).sort((a, b) => (a.id < b.id ? -1 : 1)), 'beide Geräte zeigen dasselbe');
  assert.equal(A.l.ungesendet().length + B.l.ungesendet().length, 0); return { A, B, x, z: A.l.zeile(x.id) };
}
const zeile = (f) => (l, id) => l.tue((t) => t.zeile(id, f));
test('Zusammenführen: Text hier, Haken dort: beides bleibt', async () => {
  let r = await getrennt({}, zeile({ text: 'Milch und Brot' }), zeile({ fertig: T })); assert.equal(r.z.text, 'Milch und Brot'); assert.equal(r.z.fertig, T);
  r = await getrennt({}, zeile({ fertig: T }), zeile({ text: 'Milch und Brot' })); assert.equal(r.z.text, 'Milch und Brot'); assert.equal(r.z.fertig, T);
});
test('Zusammenführen: Text hier, Umzug dort', async () => { const r = await getrennt({}, zeile({ text: 'Hafermilch' }), zeile({ ort: '2027-01-02', rang: 5 })); assert.equal(r.z.text, 'Hafermilch'); assert.equal(r.z.ort, '2027-01-02'); });
test('Zusammenführen: Wer länger schrieb und das andere enthält, verdoppelt nichts', async () => { const r = await getrennt({}, zeile({ text: 'Milch und Brot' }), zeile({ text: 'Milch' + ' und Brot und Käse' })); assert.deepEqual(texte(r.A.l), ['Milch und Brot und Käse']); });
test('Zusammenführen: Löschen verliert gegen neuen Text, nicht gegen einen Haken', async () => {
  let r = await getrennt({}, zeile({ text: 'Milch, wichtig' }), (l, id) => l.tue((t) => t.loesche(id))); assert.deepEqual(texte(r.B.l), ['Milch, wichtig']);
  r = await getrennt({}, (l, id) => l.tue((t) => t.loesche(id)), zeile({ text: 'Milch, wichtig' })); assert.deepEqual(texte(r.B.l), ['Milch, wichtig']);
  r = await getrennt({}, zeile({ fertig: T }), (l, id) => l.tue((t) => t.loesche(id))); assert.deepEqual(texte(r.B.l), []);
});
test('Weiterschreiben, während gesendet wird, verdoppelt nichts', async () => {
  const s = falscherServer(), A = await geraet(s), B = await geraet(s), x = neu(A.l, ''); let t = '';
  for (const c of 'Das ist ein langer Satz') { t += c; A.l.tue((q) => q.zeile(x.id, { text: t }), { buendel: 'x' }); await warte(2); } await warte(60);
  assert.deepEqual(texte(A.l), [t]); assert.deepEqual(texte(B.l), [t]); assert.equal(A.l.ungesendet().length, 0);
});
test('Der gemeinsame Stand übersteht einen Neustart', async () => {
  const s = falscherServer(), platte = falschePlatte(), l = await oeffneLager({ platte }), A = await geraet(s), x = neu(A.l, 'Milch'); await warte(20); let a = starteAbgleich({ lager: l, tor: s.tor(), pause: 1 }); await warte(20); a.beende();
  l.tue((t) => t.zeile(x.id, { text: 'Milch, 2 Liter' })); await warte(5); A.l.tue((t) => t.zeile(x.id, { fertig: T })); await warte(20);
  const l2 = await oeffneLager({ platte }); starteAbgleich({ lager: l2, tor: s.tor(), pause: 1 }); await warte(50); for (const q of [l2, A.l]) { assert.equal(q.zeile(x.id).text, 'Milch, 2 Liter'); assert.equal(q.zeile(x.id).fertig, T); }
});
test('Abgleich: Reißt die Leitung, hört er danach wieder', async () => {
  const s = falscherServer(), l = await oeffneLager({ platte: falschePlatte() }), tor = s.tor(); let bruch, male = 0; const horch = tor.lausche; tor.lausche = (m, melde, fehler) => { male++; bruch = fehler; return horch(m, melde); };
  const a = starteAbgleich({ lager: l, tor, pause: 1, nochmal: 5 }); await warte(10); bruch('unavailable'); assert.equal(a.status, 'stockt'); const B = await geraet(s); neu(B.l, 'danach'); await warte(40); assert.equal(male, 2); assert.deepEqual(texte(l), ['danach']); assert.equal(a.status, 'aktuell');
});
test('Abgleich: Die Marke wird erst gemerkt, wenn alles gesichert ist', async () => {
  const s = falscherServer(), B = await geraet(s); neu(B.l, 'x'); await warte(20); const platte = falschePlatte(), l = await oeffneLager({ platte }), marken = []; platte.kaputt = true;
  starteAbgleich({ lager: l, tor: s.tor(), merkeMarke: (m) => marken.push(m), pause: 1 }); await warte(20); assert.deepEqual(marken, []);
});
test('Sicherung zurückspielen holt Gelöschtes wieder, rückgängig geht auch', async () => {
  const l = await oeffneLager({ platte: falschePlatte() }), x = neu(l, 'wichtig'), s = structuredClone(l.sicherung()); l.tue((t) => t.loesche(x.id)); assert.equal(l.spieleEin(s), 1); assert.deepEqual(texte(l), ['wichtig']); l.zurueck(); assert.deepEqual(texte(l), []);
});
test('Kaputte Sicherung: Unsinn in den Feldern macht die App nicht kaputt', async () => {
  const l = await oeffneLager({ platte: falschePlatte() }); l.spieleEin({ app: 'tagein', seiten: [], zeilen: [{ id: 'a', am: 1, ort: T, text: 'x', art: 'quatsch', tag: 'morgen', war: 'nie', einzug: 99, rang: 'z', fertig: true }] });
  const { am, g, ...z } = l.zeile('a'); assert.deepEqual(z, { id: 'a', ort: T, text: 'x', art: 'text', einzug: 2, rang: 0, fertig: null });
});
test('Rückgängig überschreibt keinen neueren Text von woanders', async () => {
  const l = await oeffneLager({ platte: falschePlatte() }), a = neu(l, 'a'); l.tue((t) => t.zeile(a.id, { text: 'ab' })); l.gesendet(l.ungesendet());
  l.uebernimm([{ k: `z:${a.id}`, d: { ...l.zeile(a.id), text: 'vom iPhone', am: Date.now() + 1000 } }], { vomServer: true }); l.zurueck(); assert.equal(l.zeile(a.id).text, 'vom iPhone');
});
/** Mehrere Fenster einer App: gemeinsame Datenbank, gemeinsame Sofortnotiz, ein Kanal, und jedes gleicht für sich ab. Der Server braucht `ms` je Weg. */
async function fensterPaar(server, ms, wie = {}) {
  const platte = wie.platte ?? falschePlatte(), notiz = wie.notiz ?? falscheNotiz(), alle = [], A = [];
  for (let i = 0; i < (wie.fenster ?? 2); i++) {
    const kanal = { postMessage(d) { const x = structuredClone(d); for (const o of alle) if (o !== kanal) setTimeout(() => o.onmessage?.({ data: structuredClone(x) }), 1); } }; alle.push(kanal);
    const l = await oeffneLager({ platte, notiz, kanal }), t = server.tor(), tor = { lausche: (m, melde, f) => t.lausche(m, (p, n) => { setTimeout(() => melde(p, n), ms); }, f), schreibe: async (p) => { p = structuredClone(p); await warte(ms); const r = await t.schreibe(p); await warte(ms); return r; } };
    A.push({ l, a: starteAbgleich({ lager: l, tor, pause: 5, nochmal: 20 }) });
  }
  return { platte, notiz, A };
}
test('Zwei Fenster einer App gleichen ab: Tippen verdoppelt nichts', async () => {
  const alle = await Promise.all([3, 6, 9, 14].flatMap((ms) => [1, 2, 3].map(async () => {
    const s = falscherServer(), { A: [a, b] } = await fensterPaar(s, ms); await warte(ms * 3); const x = neu(a.l, ''); let feld = '';
    for (const c of 'Brot kaufem<n und Mi<<Honig') { feld = a.l.zeile(x.id).text; feld = c === '<' ? feld.slice(0, -1) : feld + c; a.l.tue((q) => q.zeile(x.id, { text: feld }), { buendel: 'x' }); await warte(7); }
    await warte(ms * 8 + 60); const r = [texte(a.l), texte(b.l)]; a.a.beende(); b.a.beende(); return r;
  })));
  for (const [a, b] of alle) { assert.deepEqual(a, ['Brot kaufen und Honig']); assert.deepEqual(b, a); }
});
test('Mitten im Senden beendet, danach weitergeschrieben: verdoppelt nichts', async () => {
  const s = falscherServer(), eins = await fensterPaar(s, 12, { fenster: 1 }), a = eins.A[0]; await warte(40);
  const x = neu(a.l, 'Hallo Wekt'); await warte(20); a.a.beende();
  const { A: [b] } = await fensterPaar(s, 12, { fenster: 1, platte: eins.platte, notiz: eins.notiz }); b.l.tue((q) => q.zeile(x.id, { text: 'Hallo Welt' })); await warte(150); b.a.beende();
  assert.deepEqual(texte(b.l), ['Hallo Welt']);
});
