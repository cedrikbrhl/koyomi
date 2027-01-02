import test from 'node:test';
import assert from 'node:assert/strict';
import { oeffneLager, ueberholt } from '../site/lager.js';
import { macheTaten } from '../site/taten.js';
import { TAEGLICH, getan, getaneTage, plus, volleTage, suche, offenVonVorher } from '../site/kern.js';
import { JOURNAL, TAGE_ORT, HOECHSTENS, KATALOG, antwort, fragesatz, rueckblick, urteil, wertVon, journalText } from '../site/journal.js';
const T = '2026-12-30', G = '2026-12-29';
const auf = async (gewohnheiten = [], tag = () => T) => {
  const l = await oeffneLager({ platte: { async lies() { return []; }, async lege() {} } }), t = macheTaten(l, { jetzt: tag });
  for (const g of gewohnheiten) t.neuTaeglich(g); return { l, t, j: t.journal, namen: () => t.journal.fragen().map((z) => z.text) };
};
test('Erstes Mal: Startfragen, Gewohnheiten werden mitbenutzt statt doppelt angelegt', async () => {
  const { l, t, j, namen } = await auf(['Shake mit Kreatin', 'Sport']); assert.equal(j.offen(), true); assert.deepEqual(namen(), []);
  j.richteEin(); assert.deepEqual(namen(), ['Sport', 'Laufen', 'Kaffee nach 15 Uhr', 'Freunde getroffen', 'Spät gearbeitet', 'Stress']);
  assert.deepEqual(t.taeglich().map((z) => z.text), ['Shake mit Kreatin', 'Sport'], 'reine Fragen werden keine Ringe'); j.richteEin(); assert.equal(namen().length, 6);
  const alle = l.zeilen(); assert.equal(volleTage(alle).size, 0); assert.equal(offenVonVorher(alle, T).length, 0); assert.deepEqual(suche(alle, [], 'Stress', T).zeilen, []);
});
test('Zwei Geräte richten gleichzeitig ein: gleiche Kennungen', async () => {
  const a = await auf(), b = await auf(); a.j.richteEin(); b.j.richteEin(); assert.deepEqual(a.j.fragen().map((z) => z.id), b.j.fragen().map((z) => z.id));
});
/* Der Server hat schon Werte, dieses Gerät kennt sie noch nicht und trägt selbst etwas ein: Beides muss bleiben, egal wer neuer ist. */
for (const neuer of ['hier', 'dort']) test(`Zwei Geräte ohne Abgleich tragen ein (${neuer} zuletzt): nichts geht verloren`, async () => {
  const a = await auf(), b = await auf(); const erst = neuer === 'hier' ? a : b, dann = neuer === 'hier' ? b : a; const pause = () => new Promise((r) => setTimeout(r, 4));
  for (const x of [erst, dann]) { x.j.richteEin(); x.j.werte(x === a ? 's' : 'b', T, 4); x.j.antworte(x.j.fragen()[x === a ? 1 : 2].id, G, x === a ? 0 : 1); await pause(); }
  const server = new Map(a.l.zeilen().map((z) => [`z:${z.id}`, z])); // a hat hochgeladen, b kommt dazu
  for (const z of b.l.zeilen()) { const k = `z:${z.id}`, da = server.get(k); if (da.am !== z.am) assert.equal(ueberholt({ d: z, basis: null }, da), true, `${k} darf nicht blind ersetzen`); }
  b.l.uebernimm([...server].map(([k, d]) => ({ k, d })), { vomServer: true });
  assert.equal(b.j.wert('s', T), 4); assert.equal(b.j.wert('b', T), 4); const f = b.j.fragen(); assert.equal(f.length, 6); assert.deepEqual([antwort(f[1], G), antwort(f[2], G)], [0, 1]);
});
test('Antworten: ja, nein, zurücknehmen; leer ist keine Angabe', async () => {
  const { l, j } = await auf(); j.richteEin(); const id = j.fragen()[2].id, a = () => antwort(l.zeile(id), G);
  assert.equal(a(), null); j.antworte(id, G, 1); assert.equal(a(), 1); assert.ok(getan(l.zeile(id), G)); j.antworte(id, G, 0); assert.equal(a(), 0); assert.equal(getan(l.zeile(id), G), false); j.antworte(id, G, 0); assert.equal(a(), null);
});
test('Rest: Nein lässt Gegebenes stehen', async () => {
  const { l, j } = await auf(); j.richteEin(); const f = j.fragen(); j.antworte(f[1].id, G, 1); j.restNein(G); assert.deepEqual(j.fragen().map((z) => antwort(z, G)), [0, 1, 0, 0, 0, 0]);
});
test('Ein Nein nimmt auch einen alten Haken in „fertig“ zurück, ein späterer Haken schlägt das Nein', async () => {
  const { l, t, j } = await auf(['Laufen'], () => T); const id = t.taeglich()[0].id; t.hakeTaeglich(id); j.antworte(id, T, 0); assert.equal(antwort(l.zeile(id), T), 0); t.hakeTaeglich(id); assert.equal(antwort(l.zeile(id), T), 1);
});
test('Schlaf und Befinden, und wann die Zeile verschwindet', async () => {
  const { l, j } = await auf(); j.richteEin(); assert.equal(j.offen(), true); j.werte('s', T, 4); assert.equal(wertVon(l.zeilen(), 's', T), 4); assert.equal(j.offen(), true); j.werte('s', T, 4); assert.equal(wertVon(l.zeilen(), 's', T), null);
  j.werte('s', T, 2); j.werte('b', T, 5); assert.equal(j.offen(), true); j.restNein(G); assert.equal(j.offen(), true, 'das Befinden von heute weiß man noch nicht'); j.werte('b', G, 5); assert.equal(j.offen(), false);
  const x = await auf(); x.j.richteEin(); x.j.schliesseAb(T); assert.equal(x.j.offen(), false, 'Fertig gilt auch mit Lücken'); assert.ok(x.l.von(TAGE_ORT).every((z) => z.id.startsWith('journal')));
});
test('Neuer Tag fragt neu, ausgeblendet fragt nie', async () => {
  let tag = T; const { j } = await auf([], () => tag); j.richteEin(); j.schliesseAb(T); assert.equal(j.offen(), false); tag = plus(T, 1); assert.equal(j.offen(), true); j.zeige(false); assert.equal(j.offen(), false); assert.equal(j.an(), false); j.zeige(true); assert.equal(j.offen(), true);
});
test('Hinzufügen, entfernen, wiederholen: Antworten bleiben', async () => {
  const { l, j, namen } = await auf(); j.richteEin(); const id = j.fragen().at(-1).id; j.antworte(id, G, 1); j.nimmHeraus(id); assert.ok(!namen().includes('Stress')); assert.ok(getan(l.zeile(id), G)); const wieder = j.fuegeHinzu('stress'); assert.equal(wieder.id, id); assert.deepEqual(getaneTage(l.zeile(id)), [G]);
  j.fuegeHinzu('Alkohol'); j.fuegeHinzu('  Gitarre gespielt '); assert.equal(namen().length, HOECHSTENS); assert.equal(namen().at(-1), 'Gitarre gespielt'); assert.equal(j.fuegeHinzu('Yoga'), null); assert.equal(namen().length, 8); assert.equal(j.fuegeHinzu('   '), null);
});
test('Ein Eintrag kann Ring und Frage sein, beides einzeln', async () => {
  const { l, t, j, namen } = await auf(['Shake']); j.richteEin(); const id = j.fragen().find((z) => z.text === 'Laufen').id; j.antworte(id, G, 1);
  j.setzeRing(id, true); assert.deepEqual(t.taeglich().map((z) => z.text), ['Shake', 'Laufen']); assert.ok(namen().includes('Laufen')); assert.ok(getan(l.zeile(id), G));
  j.setzeFrage(id, false); assert.ok(!namen().includes('Laufen')); assert.equal(t.taeglich().length, 2); j.setzeRing(id, false); assert.equal(t.taeglich().length, 1); assert.equal(l.zeile(id).ort, JOURNAL);
});
test('Ring an, obwohl die Ringe ausgeblendet sind: Sie kommen wieder', async () => { const { t, j } = await auf(['Shake']); j.richteEin(); t.zeigeTaeglich(false); j.setzeRing(j.fragen()[1].id, true); assert.equal(t.taeglichAn(), true); });
test('Duo: Training zählt als Ja und nennt Duo, mit und ohne Ring', async () => {
  for (const g of [[], ['Training']]) { const { t, j } = await auf(g); j.richteEin(); t.trainiert(G); const z = j.fragen().find((x) => x.text === 'Training'); assert.equal(antwort(z, G), 1); assert.equal(j.ausDuo(z, G), true); j.antworte(z.id, G, 0); j.antworte(z.id, G, 1); assert.equal(j.ausDuo(j.fragen().find((x) => x.text === 'Training'), G), false); }
});
test('Aus dem Papierkorb zurück an seinen Ort', async () => { const { l, t, j } = await auf(); j.richteEin(); const id = j.fragen()[2].id; t.loesche(id); assert.equal(t.holeZeile(id), JOURNAL); assert.equal(l.zeile(id).ort, JOURNAL); assert.equal(t.rette(), 0); });
test('Vorschläge: ohne das, wonach schon gefragt wird, mit eigenen Gewohnheiten', async () => {
  const { j } = await auf(['Shake']); j.richteEin(); const v = () => j.vorschlaege().map((g) => [g.name, g.texte]); assert.deepEqual(v()[0], ['Deine Gewohnheiten', ['Shake']]); assert.ok(!v().flat(2).includes('Stress')); assert.ok(v().flat(2).includes('Alkohol'));
  const e = j.fuegeHinzu('Gitarre'); j.nimmHeraus(e.id); assert.deepEqual(v()[1], ['Eigene', ['Gitarre']]); assert.deepEqual(j.vorschlaege('GITA').map((g) => g.texte).flat(), ['Gitarre']);
});
test('Jeder Vorschlag hat einen Fragesatz, Eigenes einen einfachen', () => { for (const g of KATALOG) for (const [t, f] of g.fragen) { assert.match(f, /gestern.*\?$/, t); assert.equal(fragesatz(t), f); } assert.equal(fragesatz('Gitarre gespielt'), 'Gestern: Gitarre gespielt?'); assert.equal(fragesatz('Sport'), fragesatz('Training')); });
/* ---------- Auswerten ---------- */
const zufall = (s) => () => { s = (s * 1664525 + 1013904223) % 4294967296; return s / 4294967296; };
const reihe = (n, wirkung, s = 7) => { const r = zufall(s); let x0 = 0; return Array.from({ length: n }, (_, i) => { const y = Math.max(1, Math.min(5, Math.round(3.4 + wirkung * x0 + (r() + r() + r() - 1.5) * 1.3))), d = { i, we: i % 7 > 4, x: x0, y }; x0 = r() < .35 ? 1 : 0; return d; }); };
test('Urteil: sammelt, deutlich, unklar', () => {
  assert.equal(urteil(reihe(49, -1)).s, 'sammelt'); const u = urteil(reihe(140, -1)); assert.equal(u.s, 'auffaellig'); assert.ok(u.diff < -.6 && u.diff > -1.4, u.diff); assert.equal(urteil(reihe(140, 0)).s, 'unklar');
  let falsch = 0; for (let s = 1; s <= 200; s++) if (urteil(reihe(140, 0, s * 97)).s === 'auffaellig') falsch++; assert.ok(falsch <= 2, `${falsch} von 200 reinen Zufällen`);
});
test('Rückblick: gestern zählt für heute, gerechnet wird bis Monatsende', async () => {
  const { l, j } = await auf([], () => '2027-06-10'); j.richteEin(); const [, , kaffee, freunde] = j.fragen().map((z) => z.id), an = {}, s = {}, r = zufall(5); let vor = null;
  l.tue((t) => { for (let d = '2027-01-02'; d <= '2027-06-09'; d = plus(d, 1)) { const k = d.replaceAll('-', ''); const x = r() < .3; an[`${x ? 'an' : 'nein'}${k}`] = 1; if (vor !== null) s[`s${k}`] = vor ? (r() < .5 ? 2 : 3) : r() < .5 ? 4 : 5; vor = x; } t.zeile(kaffee, an); t.neueZeile({ id: 'journal-2027', ort: TAGE_ORT, art: 'text', text: '', rang: 1, ...s }); });
  const b = rueckblick(l.zeilen(), j.fragen(), 's', '2027-06-10'), k = b.find((x) => x.z.id === kaffee); assert.equal(k.s, 'auffaellig'); assert.ok(k.diff < -1.5); assert.equal(k.tage, 149, 'Januar bis Ende Mai, ohne den ersten Morgen'); assert.ok(k.ja > 30);
  const f = b.find((x) => x.z.id === freunde); assert.equal(f.s, 'sammelt'); assert.equal(f.fehlt, 'Noch 50 Tage, dann lässt es sich vergleichen'); assert.equal(rueckblick(l.zeilen(), j.fragen(), 'b', '2027-06-10')[0].s, 'sammelt');
  const frueh = rueckblick(l.zeilen(), j.fragen(), 's', '2027-02-25').find((x) => x.z.id === kaffee); assert.equal(frueh.s, 'sammelt'); assert.equal(frueh.fehlt, 'Genug gesammelt, Ergebnis ab 1. März');
  assert.match(journalText(l.zeilen(), ['2027-01-04']), /4\. Januar 2027: Schlaf (gut|sehr gut|okay|mäßig)/);
});
test('Befinden gehört zu gestern: verglichen mit demselben Tag, auch über den Jahreswechsel', async () => {
  const { l, j } = await auf([], () => '2027-06-10'); j.richteEin(); const [, , kaffee, freunde] = j.fragen().map((z) => z.id), an = {}, k = {}, b = {}, r = zufall(5);
  l.tue((t) => { for (let d = '2027-01-02'; d <= '2027-06-09'; d = plus(d, 1)) { const q = d.replaceAll('-', ''), x = r() < .3; an[`${x ? 'an' : 'nein'}${q}`] = 1; k[`${r() < .3 ? 'an' : 'nein'}${q}`] = 1; b[`b${q}`] = x ? (r() < .5 ? 4 : 5) : r() < .5 ? 2 : 3; } t.zeile(freunde, an); t.zeile(kaffee, k); t.neueZeile({ id: 'journal-2027', ort: TAGE_ORT, art: 'text', text: '', rang: 1, ...b }); });
  const u = (id) => rueckblick(l.zeilen(), j.fragen(), 'b', '2027-06-10').find((x) => x.z.id === id); assert.equal(u(freunde).s, 'auffaellig'); assert.ok(u(freunde).diff > 1.5); assert.equal(u(kaffee).s, 'unklar');
  const n = await auf([], () => '2027-01-01'); n.j.richteEin(); n.j.werte('s', '2027-01-01', 4); n.j.werte('b', '2026-12-31', 3); n.j.antworte(n.j.fragen()[2].id, '2026-12-31', 1); assert.equal(n.l.zeile('journal-2026').b20261231, 3); assert.equal(n.l.zeile('journal-2027').s20270101, 4);
  assert.equal(journalText(n.l.zeilen()), '- 1. Januar 2027: Schlaf gut, am Tag davor Befinden okay, Kaffee nach 15 Uhr');
});
test('Neues fällt einmal auf, und nur Gutes', async () => {
  const { l, t, j } = await auf(['Training'], () => '2026-12-30'); j.richteEin(); j.fragen().forEach((z) => j.nimmHeraus(z.id)); const g = t.taeglich()[0].id; j.setzeFrage(g, true); const k = j.fuegeHinzu('Kaffee nach 15 Uhr').id;
  let s = 5; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let i = 1; i <= 150; i++) { const tag = plus('2026-12-30', -i), vor = plus(tag, -1), a = r() < .4, b = r() < .4; j.antworte(g, vor, a ? 1 : 0); j.antworte(k, vor, b ? 1 : 0); j.werte('s', tag, Math.max(1, Math.min(5, Math.round(3 + (a ? 1 : 0) - (b ? 1 : 0) + (r() - .5))))); }
  const namen = rueckblick(l.zeilen(), j.fragen(), 's', '2026-12-30').filter((x) => x.s === 'auffaellig').map((x) => x.z.id).sort(); assert.deepEqual(namen, [g, k].sort(), 'beides ist deutlich');
  const n = j.neues(); assert.equal(n.x.z.id, g); assert.equal(n.was, 's'); assert.ok(n.x.diff > 0); j.merkeNeues(n); assert.equal(j.neues(), null);
});
