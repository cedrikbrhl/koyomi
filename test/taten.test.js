import test from 'node:test';
import assert from 'node:assert/strict';
import { oeffneLager } from '../site/lager.js';
import { macheTaten } from '../site/taten.js';
import { tagesblatt, offenVonVorher, liegenGeblieben, SPAETER } from '../site/kern.js';
const T = '2026-12-30';
async function auf(zeilen = [], ort = T) {
  const l = await oeffneLager({ platte: { async lies() { return []; }, async lege() {} } }), t = macheTaten(l, { jetzt: () => T }), ids = {};
  for (const [text, art = 'aufgabe', einzug = 0, mehr = {}] of zeilen) ids[text] = l.tue((x) => x.neueZeile({ ort, text, art, einzug, rang: x.platz(mehr.ort ?? ort), ...mehr })).id;
  return { l, t, ids, bild: (o = ort) => l.von(o).map((z) => `${'>'.repeat(z.einzug)}${{ aufgabe: z.fertig ? 'x' : 'o', text: '', titel: '#', unter: '##', seite: '@', liste: '-', strich: '~' }[z.art]}${z.text}`) };
}
test('Enter: teilen, anhängen, davor Platz schaffen', async () => {
  const { t, ids, bild } = await auf([['Hallo Welt'], ['b']]);
  t.teile(ids['Hallo Welt'], 5, { bis: 6 }); assert.deepEqual(bild(), ['oHallo', 'oWelt', 'ob']);
  const r = t.teile(ids.b, 1); assert.deepEqual(bild(), ['oHallo', 'oWelt', 'ob', 'o']); assert.notEqual(r.id, ids.b);
  assert.deepEqual(t.teile(ids['Hallo Welt'], 0), { id: ids['Hallo Welt'], pos: 0 }); assert.deepEqual(bild(), ['o', 'oHallo', 'oWelt', 'ob', 'o']);
});
test('Enter auf leerer Zeile: ausrücken, dann Text, dann Leerzeile', async () => {
  const { l, t, bild } = await auf([['a'], ['', 'aufgabe', 1]]), id = l.von(T)[1].id;
  t.teile(id, 0); assert.deepEqual(bild(), ['oa', 'o']); t.teile(id, 0); assert.deepEqual(bild(), ['oa', '']); t.teile(id, 0); assert.deepEqual(bild(), ['oa', '', '']);
});
test('Enter nach Überschrift und an einem Kopf mit Eingerücktem', async () => {
  const { t, ids, bild } = await auf([['Orte', 'titel'], ['a'], ['k', 'liste', 1]]);
  t.teile(ids.Orte, 4); t.teile(ids.a, 1); assert.deepEqual(bild(), ['#Orte', 'o', 'oa', '>o', '>-k']); t.teile(ids.a, 1, { weich: true }); assert.deepEqual(bild()[3], '>');
});
test('Rücktaste: ausrücken, Text, verbinden, Strich weg', async () => {
  const { t, ids, bild } = await auf([['a'], ['b', 'liste', 1], ['', 'strich'], ['c', 'text']]);
  t.zurueck(ids.b, ids.a); t.zurueck(ids.b, ids.a); assert.deepEqual(bild(), ['oa', 'b', '~', 'c']); assert.deepEqual(t.zurueck(ids.b, ids.a), { id: ids.a, pos: 1 });
  t.zurueck(ids.c, ids['']); assert.deepEqual(bild(), ['oab', 'c']);
});
test('Verschieben nimmt Eingerücktes mit', async () => {
  const { t, ids, bild } = await auf([['a'], ['b'], ['b1', 'aufgabe', 1], ['c']]);
  t.hebe(ids.b, -1); assert.deepEqual(bild(), ['ob', '>ob1', 'oa', 'oc']); t.hebe(ids.b, 1); assert.deepEqual(bild(), ['oa', 'ob', '>ob1', 'oc']); t.hebe(ids.b, 1); assert.deepEqual(bild(), ['oa', 'oc', 'ob', '>ob1']); t.hebe(ids.b, 1);
  t.setze(ids.b, null); assert.deepEqual(bild(), ['ob', '>ob1', 'oa', 'oc']); t.aufTag(ids.b, '2027-01-02'); assert.deepEqual(bild(), ['oa', 'oc']); assert.deepEqual(bild('2027-01-02'), ['ob', '>ob1']);
});
test('Einrücken nur unter einer Zeile, höchstens zwei Stufen', async () => { const { t, ids, bild } = await auf([['a'], ['b'], ['c']]); t.ruecke(ids.a, 1); t.ruecke(ids.b, 1); t.ruecke(ids.b, 1); t.ruecke(ids.c, 1); t.ruecke(ids.c, 1); t.ruecke(ids.c, 1); assert.deepEqual(bild(), ['oa', '>ob', '>>oc']); t.ruecke(ids.b, -1); assert.deepEqual(bild(), ['oa', 'ob', '>oc']); });
test('Einfügen: Checkliste in eine angefangene Zeile', async () => {
  const { t, ids, bild } = await auf([['Kaufen: ', 'text']]); const r = t.fuegeEin(ids['Kaufen: '], 8, 8, 'Brot\n\n- [ ] Käse\n- [x] Wein\n'); assert.deepEqual(bild(), ['Kaufen: Brot', 'oKäse', 'xWein']); assert.equal(r.pos, 4);
});
test('Später: Vergangenes ruht auf seinem Tag, Heutiges zieht um', async () => {
  const { l, t, ids } = await auf([['alt', 'aufgabe', 0, { ort: '2026-12-29' }], ['neu']]); assert.equal(offenVonVorher(l.zeilen(), T).length, 1); t.spaeter([ids.alt, ids.neu]);
  assert.equal(l.zeile(ids.alt).ort, '2026-12-29'); assert.equal(offenVonVorher(l.zeilen(), T).length, 0); assert.equal(liegenGeblieben(l.zeilen(), T).length, 1); assert.equal(l.zeile(ids.neu).ort, SPAETER);
  t.aufTag(ids.alt, T); assert.equal(l.zeile(ids.alt).ruht, undefined); assert.equal(l.zeile(ids.alt).ort, T);
});
test('Seite: Aufgabe mit Tag zeigt sich dort und bleibt auf der Seite', async () => {
  const { l, t } = await auf(); const s = t.neueSeite('Reise'), z = t.lege({ text: 'Flug buchen', ort: s.id, tag: T }); assert.equal(z.ort, s.id); assert.equal(tagesblatt(l.zeilen(), T).vonSeiten.length, 1);
  t.loescheSeite(s.id); assert.equal(tagesblatt(l.zeilen(), T).vonSeiten.length, 0); t.holeSeite(s.id); assert.equal(tagesblatt(l.zeilen(), T).vonSeiten.length, 1); l.zurueck(); l.zurueck(); assert.equal(tagesblatt(l.zeilen(), T).vonSeiten.length, 1);
});
test('Eingabefeld: Aufgabe stellt sich zu den Aufgaben', async () => { const { t, bild } = await auf([['a'], ['Notiz', 'text']]); t.lege({ text: 'b', ort: T }); assert.deepEqual(bild(), ['oa', 'ob', 'Notiz']); t.lege({ text: 'c', ort: T, tag: '2027-01-01' }); assert.deepEqual(bild('2027-01-01'), ['oc']); assert.equal(t.lege({ text: '  ', ort: T }), null); });
test('In einem Jahr, jedes Jahr, abhaken', async () => {
  const { l, t, ids } = await auf([['a'], ['geb']]); assert.equal(t.inEinemJahr(ids.a), '2027-12-30'); assert.equal(l.zeile(ids.a).von, T); t.jaehrlich(ids.geb); t.hake(ids.geb, '2027-12-30'); assert.equal(l.zeile(ids.geb).fertig, '2027-12-30'); assert.equal(t.hake(ids.geb, '2028-12-30'), true);
});
test('Leere Zeilen am Ende verschwinden beim Verlassen', async () => { const { t, bild } = await auf([['a'], ['', 'text'], ['', 'aufgabe']]); t.fegeEnde(T); assert.deepEqual(bild(), ['oa']); });
test('Seiten umsortieren', async () => { const { l, t } = await auf(), s = ['a', 'b', 'c'].map((x) => t.neueSeite(x).id); t.seiteNach(s[2], null); assert.deepEqual(l.seiten().sort((a, b) => a.rang - b.rang).map((x) => x.titel).join(''), 'cab'); });
test('Weitergeschoben: bleibt auf dem alten Tag stehen, auch über mehrere Tage', async () => {
  const { l, t, ids } = await auf([['Altglas'], ['Wäsche']], '2026-12-29'), auf29 = () => tagesblatt(l.zeilen(), '2026-12-29').weiter.map((z) => z.text);
  t.aufTag(ids.Altglas, T); assert.deepEqual(auf29(), ['Altglas']); t.aufTag(ids.Altglas, '2026-12-31'); assert.deepEqual(l.zeile(ids.Altglas).war, ['2026-12-29', T]);
  t.aufTag(ids.Altglas, T); assert.deepEqual(l.zeile(ids.Altglas).war, ['2026-12-29']); t.aufTag(ids.Altglas, '2026-12-29'); assert.deepEqual(auf29(), []);
  l.zurueck(); l.zurueck(); assert.deepEqual(auf29(), ['Altglas']);
});
test('Künftiges verschieben hinterlässt keine Spur', async () => { const { l, t, ids } = await auf([['x']], '2027-01-05'); t.aufTag(ids.x, '2027-01-07'); assert.equal(l.zeile(ids.x).war, undefined); });
test('@Seite: Text bleibt Text, der Titel allein wird zum Weg', async () => {
  const { l, t, ids } = await auf([['a', 'text'], ['b', 'text']]), s = t.neueSeite('Mara');
  t.verknuepfe(ids.a, '', s.id, 0); assert.equal(l.zeile(ids.a).text, 'Mara'); assert.equal(t.festige(ids.a), true); assert.equal(l.zeile(ids.a).art, 'seite');
  t.verknuepfe(ids.b, 'Kaffee mit ', s.id, 11); assert.equal(l.zeile(ids.b).text, 'Kaffee mit Mara'); assert.equal(t.festige(ids.b), false);
  t.loescheSeite(s.id); assert.equal(l.von(T).length, 1); t.holeSeite(s.id); assert.equal(l.von(T).length, 2); t.schreib(ids.b, '', 0); assert.equal(l.zeile(ids.b).ziel, undefined);
});
test('Eigene Seite daraus nimmt Eingerücktes mit', async () => {
  const { l, t, ids, bild } = await auf([['Umzug'], ['Kisten', 'liste', 1], ['klein', 'liste', 2], ['danach']]), s = t.alsSeite(ids.Umzug);
  assert.deepEqual(bild(), ['@Umzug', 'odanach']); assert.deepEqual(bild(s.id), ['-Kisten', '>-klein']); l.zurueck(); assert.deepEqual(bild(), ['oUmzug', '>-Kisten', '>>-klein', 'odanach']);
});
test('Einfügen: Seitennamen finden ihre Seite, Absätze behalten ihre Leerzeile', async () => {
  const { l, t, ids, bild } = await auf([['', 'text']]), s = t.neueSeite('Mara'); t.fuegeEin(ids[''], 0, 0, '- [[Mara]]\nErster Absatz\n\nZweiter\n#freelance'); assert.deepEqual(bild(), ['@Mara', 'Erster Absatz', '', 'Zweiter', '#freelance']); assert.equal(l.von(T)[0].ziel, s.id);
});
const seite = (l, titel) => l.seiten().find((s) => s.titel === titel && !s.geloescht && !s.vorlage);
test('Vorlage füllt eine leere Seite und ordnet sie ein, Rückgängig nimmt alles zurück', async () => {
  const { l, t, bild } = await auf(), s = t.neueSeite('Mara'); const r = t.fuelleAus(s.id, 'vorlage-mensch');
  assert.equal(bild(s.id)[0], '#Daten'); assert.equal(l.zeile(r.id).text, 'Geburtstag: '); assert.equal(r.pos, 12);
  assert.deepEqual(l.von(seite(l, 'Menschen').id).map((z) => z.ziel), [s.id]); assert.equal(l.seite(s.id).zeichen, 'person');
  const s2 = t.neueSeite('Ole'); t.fuelleAus(s2.id, 'vorlage-mensch'); assert.equal(l.seiten().filter((x) => x.titel === 'Menschen').length, 1);
  l.zurueck(); assert.deepEqual(bild(s2.id), []); assert.equal(l.von(seite(l, 'Menschen').id).length, 1);
});
test('Vorlage mit „/“: am Tag Zeilen, sonst eine neue Seite', async () => {
  const { l, t, ids, bild } = await auf([['', 'text'], ['danach']]); const r = t.setzeEin(ids[''], 'vorlage-treffen');
  assert.deepEqual(bild(), ['Treffen mit ', '>-', '>Nächstes Mal: ', 'odanach']); assert.deepEqual(r, { id: ids[''], pos: 12 });
  const r2 = t.setzeEin(ids.danach, 'vorlage-reise'); assert.equal(l.seite(r2.seite).titel, 'danach'); assert.equal(bild()[3], '@danach'); assert.equal(l.von(seite(l, 'Reisen').id)[0].ziel, r2.seite);
});
test('Eigene Fassung einer Vorlage gilt, Zurücksetzen bringt die mitgebrachte wieder', async () => {
  const { l, t, bild } = await auf(), id = t.oeffneVorlage('vorlage-packliste'); assert.equal(t.oeffneVorlage('vorlage-packliste'), id);
  t.schreib(l.von(id)[1].id, 'Reisepass', 9); const a = t.neueSeite('Rom'); t.fuelleAus(a.id, id); assert.equal(bild(a.id)[1], 'oReisepass');
  t.loescheSeite(id); const b = t.neueSeite('Wien'); t.fuelleAus(b.id, id); assert.equal(bild(b.id)[1], 'oAusweis');
  t.oeffneVorlage(id); assert.equal(l.von(id)[1].text, 'Ausweis'); assert.equal(l.von(id).length, l.von(b.id).length);
});
test('Seite als Vorlage sichern, Haken entfernen', async () => {
  const { l, t, bild } = await auf(), s = t.neueSeite('Wanderung'), m = l.tue((x) => x.neueZeile({ ort: s.id, text: 'Wasser', art: 'aufgabe', einzug: 0, rang: 1, fertig: T }));
  const v = t.alsVorlage(s.id); assert.equal(v.vorlage, 'seite'); assert.deepEqual(bild(v.id), ['oWasser']); assert.ok(t.vorlagen().some((x) => x.id === v.id));
  t.ohneHaken(s.id); assert.equal(l.zeile(m.id).fertig, null);
});
test('Treffen eintragen steht heute und zeigt auf den Menschen; mehrere @ bleiben', async () => {
  const { l, t, bild } = await auf(), a = t.neueSeite('Mara'), b = t.neueSeite('Ole'), r = t.treffen(a.id);
  assert.deepEqual(bild(), ['Treffen mit Mara', '>-', '>Nächstes Mal: ']); assert.equal(r.id, l.von(T)[1].id);
  const kopf = l.von(T)[0]; t.verknuepfe(kopf.id, `${kopf.text} und `, b.id, 21); assert.deepEqual([l.zeile(kopf.id).ziel, l.zeile(kopf.id).auch], [a.id, [b.id]]); assert.equal(l.zeile(kopf.id).text, 'Treffen mit Mara und Ole');
  t.loese(kopf.id, a.id); assert.deepEqual([l.zeile(kopf.id).ziel, l.zeile(kopf.id).auch], [b.id, undefined]);
});
test('Geburtstag jedes Jahr', async () => { const { l, t } = await auf(), s = t.neueSeite('Mara'); assert.equal(t.hatGeburtstag(s.id), false); t.geburtstag(s.id, { tag: '2027-03-14', jahr: 1994 }); assert.equal(t.hatGeburtstag(s.id), true); assert.equal(tagesblatt(l.zeilen(), '2028-03-14').wieder[0].geboren, 1994); });
