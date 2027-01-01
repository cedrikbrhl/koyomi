import test from 'node:test';
import assert from 'node:assert/strict';
import { oeffneLager } from '../site/lager.js';
import { macheTaten } from '../site/taten.js';
import { alsBlattzeile, tagesblatt, offenVonVorher, liegenGeblieben, seitenbaum, SPAETER } from '../site/kern.js';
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
test('Leere Aufgabe räumt sich weg, aber nichts mit Inhalt', async () => {
  const { l, t, ids, bild } = await auf([['a'], ['', 'aufgabe']]), leer = l.von(T)[1].id; assert.equal(t.raeume(ids.a), false); assert.equal(t.raeume(leer), true); assert.deepEqual(bild(), ['oa']);
  const b = await auf([['', 'liste'], ['Kind', 'aufgabe', 1], ['', 'text'], ['', 'aufgabe', 0, { tag: '2027-01-02' }]]); for (const z of b.l.von(T)) assert.equal(b.t.raeume(z.id), false); assert.equal(b.bild().length, 4);
});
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

test('Name gelöscht: der Link geht mit, vertippt kommt er wieder, ohne Namen bleibt er', async () => {
  const { l, t, ids } = await auf([['Tasche', 'liste'], ['Buch', 'unter']]), a = t.neueSeite('Mara'), b = t.neueSeite('Ole'), id = ids.Tasche, zu = (x = id) => [l.zeile(x).ziel, l.zeile(x).auch];
  t.verknuepfe(id, 'Tasche ', a.id, 7); t.schreib(id, 'Tasche Mar', 10); assert.deepEqual(zu(), [undefined, undefined]); t.schreib(id, 'Tasche Mara', 11); assert.deepEqual(zu(), [a.id, undefined]);
  t.schreib(id, 'Tasche', 6); t.festige(id); assert.deepEqual(zu(), [undefined, undefined]); t.schreib(id, 'Tasche Mara', 11); assert.deepEqual(zu(), [undefined, undefined]); // erst verlassen, dann nur geschrieben: kein Link
  t.verknuepfe(id, 'für  und ', b.id, 9); t.verknuepfe(id, l.zeile(id).text, a.id, 4); t.schreib(id, 'für Mara und ', 13); assert.deepEqual(zu(), [a.id, undefined]);
  const u = ids.Buch; t.merkeSeite(u, a.id); t.schreib(u, 'Buc', 3); assert.deepEqual(zu(u), [a.id, undefined]); t.schreib(u, 'Bücher', 6); assert.deepEqual(zu(u), [a.id, undefined]);
  t.verknuepfe(u, 'Bücher ', b.id, 7); t.schreib(u, 'Bücher', 6); assert.deepEqual(zu(u), [a.id, undefined]); l.zurueck(); assert.equal(l.zeile(u).text, 'Bücher Ole'); assert.deepEqual(zu(u), [a.id, [b.id]]);
});
test('In der Textansicht gelöschter Name löst den Link auch', async () => {
  const { l, t, ids } = await auf([['Tasche', 'liste']]), a = t.neueSeite('Mara'), id = ids.Tasche; t.verknuepfe(id, 'Tasche ', a.id, 7);
  t.schreibBlatt(T, [{ id, roh: alsBlattzeile(l.zeile(id), T, () => '') }], '- Tasche rot'); assert.deepEqual([l.zeile(id).text, l.zeile(id).ziel], ['Tasche rot', undefined]);
});

/* ---------- Verknüpfungen, Termine und Gelöschtes überstehen jede Bedienung ---------- */
test('Auf eine Seite legen: Der Termin bleibt', async () => {
  const { l, t, ids } = await auf([['Zahnarzt', 'aufgabe', 0, { ort: '2027-02-03' }], ['Heute', 'aufgabe']]), s = t.neueSeite('Gesundheit');
  t.aufSeite(ids.Zahnarzt, s.id); assert.equal(l.zeile(ids.Zahnarzt).ort, s.id); assert.equal(l.zeile(ids.Zahnarzt).tag, '2027-02-03');
  const n = t.aufNeueSeite(ids.Heute); assert.equal(l.zeile(ids.Heute).ort, n.id); assert.equal(l.zeile(ids.Heute).text, 'Heute'); l.zurueck(); assert.equal(l.zeile(ids.Heute).ort, T); assert.ok(!l.seite(n.id) || l.seite(n.id).geloescht);
});
test('Teilen und Verbinden: Die Verknüpfung geht mit dem Namen', async () => {
  const { l, t } = await auf(), a = t.neueSeite('Alpha'), b = t.neueSeite('Beta'), z = t.lege({ text: 'Alpha und Beta', ort: T, zu: [a.id, b.id] });
  assert.deepEqual([z.ziel, z.auch], [a.id, [b.id]]); const r = t.teile(z.id, 6);
  assert.equal(l.zeile(z.id).ziel, a.id); assert.ok(!l.zeile(z.id).auch?.length); assert.equal(l.zeile(r.id).ziel, b.id);
  assert.equal(t.ziehHeran(z.id, r.id), true); assert.deepEqual([l.zeile(z.id).ziel, l.zeile(z.id).auch], [a.id, [b.id]]); assert.equal(l.zeile(z.id).text.replace(/\s+/g, ' '), 'Alpha und Beta');
});
test('Entf zieht nur heran, was am selben Ort liegt', async () => {
  const { l, t, ids } = await auf([['a'], ['b', 'aufgabe', 0, { ort: '2027-01-05' }]]);
  assert.equal(t.ziehHeran(ids.a, ids.b), false); assert.equal(l.zeile(ids.b).text, 'b'); assert.ok(!l.zeile(ids.b).geloescht);
});
test('Seite umbenennen: Verlinkte Texte ziehen nach, andere nicht', async () => {
  const { l, t, ids } = await auf([['Ohne Bezug zu Garten', 'text']]), s = t.neueSeite('Garten'), z = t.lege({ text: 'Samen für Garten kaufen', ort: T, zu: [s.id] });
  assert.equal(t.benenneNach(s.id, 'Garten', 'Balkon'), 1); assert.equal(l.zeile(z.id).text, 'Samen für Balkon kaufen'); assert.equal(l.zeile(ids['Ohne Bezug zu Garten']).text, 'Ohne Bezug zu Garten'); assert.equal(t.benenneNach(s.id, 'Balkon', ''), 0);
});
test('Zeilen auf einer woanders gelöschten Seite kommen nach Später', async () => {
  const { l, t } = await auf(), s = t.neueSeite('Weg'), z = t.lege({ text: 'spät geschrieben', ort: s.id }); l.tue((x) => x.loescheSeite(s.id)); const am = l.seite(s.id).geloescht;
  assert.equal(t.rette(am + 1000), 0); assert.equal(t.rette(am + 61000), 1); assert.equal(l.zeile(z.id).ort, SPAETER); assert.equal(t.rette(am + 61000), 0);
});
test('Leer getippte Zeilen liegen im Papierkorb, Menüzeichen nicht', async () => {
  const { l, t, ids } = await auf([['Wichtiger Satz', 'text'], ['', 'text']]), leer = l.von(T)[1].id, korb = () => l.zeilen().filter((z) => z.geloescht).map((z) => z.text);
  t.schreib(ids['Wichtiger Satz'], 'Wich', 4); t.schreib(ids['Wichtiger Satz'], '', 0); t.festige(ids['Wichtiger Satz']); assert.deepEqual(korb(), ['Wichtiger Satz']);
  t.schreib(leer, '/über', 5); t.schreib(leer, '', 0); t.festige(leer); assert.deepEqual(korb(), ['Wichtiger Satz']);
});
test('Zwei Seiten verweisen aufeinander', async () => {
  const { l, t } = await auf(), a = t.neueSeite('A'), b = t.neueSeite('B'); assert.ok(t.ordneEin(b.id, a.id)); assert.ok(t.ordneEin(a.id, b.id)); assert.equal(t.ordneEin(a.id, a.id), false); assert.equal(t.ordneEin(b.id, a.id), false);
  const m = seitenbaum(l.zeilen(), l.seiten()); assert.deepEqual(m.alleEltern(a.id), [b.id]); assert.deepEqual(m.alleEltern(b.id), [a.id]);
});
test('Einfügen in die leere Zeile ist ein Schritt, auch auf einem langsamen Gerät', async () => {
  let ms = 0; const l = await oeffneLager({ uhr: () => ms, platte: { async lies() { return []; }, async lege() {} } }), t = macheTaten(l, { jetzt: () => T });
  l.tue((x) => x.neueZeile({ id: 'neu', ort: T, art: 'aufgabe', rang: 1 }), { buendel: 't:neu' }); ms = 9000; t.fuegeEin('neu', 0, 0, 'a\nb', { dazu: true }); assert.equal(l.von(T).length, 2); l.zurueck(); assert.equal(l.von(T).length, 0);
});
/** Zwei Bereiche A (a1, a2, a3) und B (b1, mit Überschrift und Notiz), dazu C ohne Unterseiten. */
async function baumAuf() {
  const { l, t } = await auf(), s = {}; for (const n of ['A', 'B', 'C', 'a1', 'a2', 'a3', 'b1']) s[n] = t.neueSeite(n).id;
  const zeile = (ort, text, art, einzug = 0, ziel) => l.tue((x) => x.neueZeile({ ort: s[ort], text, art, einzug, rang: x.platz(s[ort]), ...(ziel ? { ziel: s[ziel] } : {}) }));
  zeile('A', 'a1', 'seite', 0, 'a1'); zeile('A', 'zu a1', 'text', 1); zeile('A', 'a2', 'seite', 0, 'a2'); zeile('A', 'a3', 'seite', 0, 'a3'); zeile('B', 'Kopf', 'unter'); zeile('B', 'b1', 'seite', 0, 'b1'); zeile('B', 'Notiz', 'text');
  const b = () => seitenbaum(l.zeilen(), l.seiten()), n = (ids) => ids.map((i) => l.seite(i).titel).join(' ');
  return { l, t, s, baum: () => `${n(b().wurzeln)} | A: ${n(b().kinder(s.A))} | B: ${n(b().kinder(s.B))}`, text: (o) => l.von(s[o]).map((z) => '>'.repeat(z.einzug) + z.text).join(', ') };
}
test('Seitenliste: unter derselben Seite umsortieren, Eingerücktes geht mit', async () => {
  const { t, s, baum, text, l } = await baumAuf(); assert.equal(baum(), 'A B C | A: a1 a2 a3 | B: b1');
  t.ordneSeite(s.a1, { von: s.A, unter: s.A, nach: s.a3 }); assert.equal(text('A'), 'a2, a3, a1, >zu a1'); l.zurueck(); assert.equal(text('A'), 'a1, >zu a1, a2, a3');
  t.ordneSeite(s.a3, { von: s.A, unter: s.A, nach: null }); assert.equal(text('A'), 'a3, a1, >zu a1, a2');
  t.ordneSeite(s.a2, { von: s.A, unter: s.A, nach: s.a3 }); assert.equal(text('A'), 'a3, a2, a1, >zu a1');
});
test('Seitenliste: in eine andere Seite, an die gewählte Stelle, ein Schritt', async () => {
  const { t, s, baum, text, l } = await baumAuf();
  t.ordneSeite(s.a1, { von: s.A, unter: s.B, nach: null }); assert.equal(text('B'), 'Kopf, a1, >zu a1, b1, Notiz'); assert.equal(text('A'), 'a2, a3'); l.zurueck(); assert.equal(baum(), 'A B C | A: a1 a2 a3 | B: b1');
  t.ordneSeite(s.a2, { von: s.A, unter: s.B, nach: s.b1 }); assert.equal(text('B'), 'Kopf, b1, a2, Notiz');
  t.ordneSeite(s.C, { unter: s.B }); assert.equal(baum(), 'A B | A: a1 a3 | B: b1 a2 C');
  t.ordneSeite(s.a3, { von: s.A, unter: s.a1 }); assert.equal(baum(), 'A B | A: a1 | B: b1 a2 C'); assert.equal(text('a1'), 'a3');
});
test('Seitenliste: ganz nach oben, zwischen die anderen', async () => {
  const { t, s, baum, l } = await baumAuf(), raenge = [l.seite(s.a2).rang, l.seite(s.B).rang];
  t.ordneSeite(s.a2, { von: s.A, nach: s.A }); assert.equal(baum(), 'A a2 B C | A: a1 a3 | B: b1'); l.zurueck(); assert.equal(baum(), 'A B C | A: a1 a2 a3 | B: b1');
  assert.deepEqual([l.seite(s.a2).rang, l.seite(s.B).rang], raenge); // ein Schritt, nicht zwei
  t.ordneSeite(s.C, { nach: null }); assert.equal(baum(), 'C A B | A: a1 a2 a3 | B: b1');
});
test('Seitenliste: steht sie dort schon, bleibt es bei einer; nie in sich selbst', async () => {
  const { t, s, baum } = await baumAuf(); t.ordneEin(s.a1, s.B);
  t.ordneSeite(s.a1, { von: s.A, unter: s.B, nach: null }); assert.equal(baum(), 'A B C | A: a2 a3 | B: a1 b1');
  assert.equal(t.ordneSeite(s.B, { unter: s.B }), false); assert.equal(t.ordneSeite(s.B, { unter: s.b1 }), false); assert.equal(baum(), 'A B C | A: a2 a3 | B: a1 b1');
});
const blatt = (l, o = T) => l.von(o).map((z) => ({ id: z.id, roh: alsBlattzeile(z, o, (id) => l.seite(id)?.titel) }));
test('Ganze Seite als Text: unverändert heißt unverändert', async () => {
  const { l, t } = await auf([['Orte', 'titel'], ['Zelt', 'aufgabe', 0, { fertig: T }], ['Heringe', 'aufgabe', 1], ['ganz tief', 'liste', 2], ['', 'text'], ['# kein Titel', 'text'], ['', 'strich'], ['Klein', 'unter'], ['zwei', 'text', 2]]);
  const vor = JSON.stringify(l.zeilen()), b = blatt(l), r = t.schreibBlatt(T, b, b.map((x) => x.roh).join('\n'));
  assert.equal(r.anders, 0); assert.equal(JSON.stringify(l.zeilen()), vor); assert.deepEqual(r.basis, b); assert.equal(b[3].roh, '\t\t- ganz tief');
});
test('Ganze Seite als Text: ändern, umstellen, löschen, dazuschreiben', async () => {
  const S = 's1', { l, t, ids, bild } = await auf([], S); l.tue((x) => x.neueSeite({ id: S, titel: 'Reise' }));
  for (const [text, art, mehr] of [['Zelt', 'aufgabe', { tag: '2027-01-05' }], ['Kocher', 'aufgabe', {}], ['Karte', 'text', { ziel: 's2' }], ['Seil', 'liste', {}]]) ids[text] = l.tue((x) => x.neueZeile({ ort: S, text, art, rang: x.platz(S), ...mehr })).id;
  const r = t.schreibBlatt(S, blatt(l, S), '# Packen\n- [x] Kocher\n- [ ] Zelt mit Heringen\nKarte\n\t- [ ] Lampe\n\n');
  assert.deepEqual(bild(S), ['#Packen', 'xKocher', 'oZelt mit Heringen', 'Karte', '>oLampe']);
  assert.equal(l.zeile(ids.Zelt).tag, '2027-01-05'); assert.equal(l.zeile(ids.Zelt).text, 'Zelt mit Heringen'); assert.equal(l.zeile(ids.Karte).ziel, 's2');
  l.zurueck(); assert.deepEqual(bild(S), ['oZelt', 'oKocher', 'Karte', '-Seil']);
});
test('Ganze Seite als Text: alles auf einmal zu Notizen, alles weg, Fremdes bleibt', async () => {
  const { l, t, ids, bild } = await auf([['a'], ['b'], ['c']]); let r = t.schreibBlatt(T, blatt(l), 'a\nb\nc'); assert.deepEqual(bild(), ['a', 'b', 'c']); assert.ok(ids.a === l.von(T)[0].id && ids.c === l.von(T)[2].id);
  l.tue((x) => x.neueZeile({ ort: T, text: 'vom Handy', rang: x.platz(T, ids.a) })); r = t.schreibBlatt(T, r.basis, 'a\nb'); assert.deepEqual(bild(), ['a', 'vom Handy', 'b']);
  r = t.schreibBlatt(T, r.basis, '- [ ] \n'); assert.deepEqual(bild(), ['vom Handy']); r = t.schreibBlatt(T, r.basis, '- [ ] neu'); assert.equal(bild().filter((x) => x === 'oneu').length, 1);
});
test('Ganze Seite als Text: Seiten in Klammern', async () => {
  const { l, t, bild } = await auf(); l.tue((x) => { x.neueSeite({ id: 'p1', titel: 'Berge' }); x.neueSeite({ id: 'p2', titel: 'Meer' }); x.neueZeile({ ort: T, art: 'seite', ziel: 'p1', text: 'Berge', rang: 1 }); });
  let r = t.schreibBlatt(T, blatt(l), '[[Hohe Berge]]'); assert.equal(l.seite('p1').titel, 'Hohe Berge'); assert.equal(l.von(T)[0].ziel, 'p1'); assert.equal(l.seiten().length, 2);
  r = t.schreibBlatt(T, r.basis, '[[meer]]'); assert.equal(l.von(T)[0].ziel, 'p2'); assert.equal(l.seite('p1').titel, 'Hohe Berge');
  t.schreibBlatt(T, r.basis, 'Meer'); assert.deepEqual(bild(), ['Meer']); assert.equal(l.von(T)[0].ziel, undefined);
});
test('Ganze Seite als Text: zufällig umgebaut kommt immer genau das heraus', async () => {
  let s = 7; const w = (n) => (s = (s * 48271) % 2147483647) % n;
  for (let q = 0; q < 300; q++) {
    const { l, t } = await auf(Array.from({ length: w(9) }, (_, i) => [`z${w(5)}${i % 2 ? ' lang' : ''}`, ['aufgabe', 'text', 'liste'][w(3)]])); let b = blatt(l);
    for (let k = 0; k < 3; k++) { const x = b.map((y) => y.roh); for (let m = w(5); m >= 0; m--) { const i = w(x.length + 1); [() => x.splice(i, 1), () => x.splice(i, 0, `neu${w(9)}`), () => { if (x[i]) x[i] += '!'; }, () => x.splice(w(x.length + 1), 0, ...x.splice(i, 1))][w(4)](); } b = t.schreibBlatt(T, b, x.join('\n')).basis; assert.deepEqual(blatt(l).map((y) => y.roh), x); assert.deepEqual(blatt(l).map((y) => y.id), b.filter((y) => !y.weg).map((y) => y.id)); b = b.filter((y) => !y.weg); }
  }
});
test('Ganze Seite als Text: ausgeschnitten, zwischendurch gesichert, wieder eingesetzt; ein Schritt zurück', async () => {
  const { l, t, ids, bild } = await auf([['a', 'aufgabe', 0, { jaehrlich: true }], ['b'], ['c']]), o = { zwischen: true, sitzung: 1 };
  let r = t.schreibBlatt(T, blatt(l), '- [ ] b\n- [ ] c', o); assert.deepEqual(bild(), ['ob', 'oc']); r = t.schreibBlatt(T, r.basis, '- [ ] b\n- [ ] c\n- [ ] a\n[[Halb]]', o);
  assert.deepEqual(bild(), ['ob', 'oc', 'oa']); assert.equal(l.von(T)[2].id, ids.a); assert.equal(l.von(T)[2].jaehrlich, true); assert.equal(l.seiten().length, 0);
  r = t.schreibBlatt(T, r.basis, '- [ ] b\n- [ ] c\n- [ ] a\n[[Halb fertig]]', { sitzung: 1 }); assert.deepEqual(bild(), ['ob', 'oc', 'oa', '@Halb fertig']);
  l.zurueck(); assert.deepEqual(bild(), ['oa', 'ob', 'oc']); assert.equal(l.seiten().filter((s) => !s.geloescht).length, 0);
});
test('Training aus Duo hakt „Sport“ oder „Training“ an dem Tag ab, nur wenn es genau so heißt', async () => {
  const fuer = async (zeilen, tag = T) => { const x = await auf(zeilen); x.hat = x.t.trainiert(tag); return x; };
  for (const name of ['Sport', 'sport', ' Training ', 'Sport!', 'Sport 💪']) { const x = await fuer([[name]]); assert.ok(x.hat, name); assert.equal(x.l.zeile(x.ids[name]).fertig, T); }
  for (const name of ['Sportschuhe kaufen', 'Training mit Tom planen', 'Transport', 'Sport und Training']) assert.deepEqual((await fuer([[name]])).bild(), [`o${name}`]);
  assert.deepEqual((await fuer([['Sport', 'text']])).bild(), ['Sport']); assert.deepEqual((await fuer([['Sport']], '2026-12-29')).bild(), ['oSport']);
  const zwei = await fuer([['Sport'], ['Training']]); assert.deepEqual(zwei.bild(), ['xSport', 'oTraining'], 'ein Training, ein Haken'); zwei.t.trainiert(T); assert.deepEqual(zwei.bild(), ['xSport', 'xTraining']); assert.equal(zwei.t.trainiert(T), false);
});
test('Training aus Duo: auch eine Aufgabe auf einer Seite, die für den Tag vorgesehen ist, und „Rückgängig“ bleibt beim eigenen Schritt', async () => {
  const x = await auf([['Sport', 'aufgabe', 0, { ort: 'seite1', tag: T }]]); const vor = x.l.letzterSchritt(); assert.ok(x.t.trainiert(T)); assert.deepEqual(x.bild('seite1'), ['xSport']); assert.equal(x.l.letzterSchritt(), vor);
});
test('Training aus Duo: Die Aufgabe kommt erst kurz danach vom anderen Gerät', async () => {
  const x = await auf([['Milch']]); x.t.beiTraining(T, 60); const d = { id: 'neu1', ort: T, art: 'aufgabe', text: 'Sport', einzug: 0, fertig: null, rang: 9000, am: Date.now(), g: 'iph:1' };
  x.l.uebernimm([{ k: 'z:neu1', d }], { vomServer: true }); await new Promise((r) => setTimeout(r, 10)); assert.deepEqual(x.bild(), ['oMilch', 'xSport']);
  const y = await auf([['Milch']]); y.t.beiTraining(T, 15); await new Promise((r) => setTimeout(r, 40)); y.l.uebernimm([{ k: 'z:neu1', d }], { vomServer: true }); await new Promise((r) => setTimeout(r, 10)); assert.deepEqual(y.bild(), ['oMilch', 'oSport'], 'viel später nicht mehr');
});
test('Jeden Tag: abhaken gilt nur heute, ausblenden gilt für alle', async () => {
  let tag = T; const l = await oeffneLager({ platte: { async lies() { return []; }, async lege() {} } }), t = macheTaten(l, { jetzt: () => tag }), bild = () => t.taeglich().map((z) => [z.text, t.heuteErledigt(z)]);
  t.neuTaeglich('  '); assert.deepEqual(bild(), []); const a = t.neuTaeglich(' Shake mit Kreatin '); t.neuTaeglich('Lesen'); assert.deepEqual(bild(), [['Shake mit Kreatin', false], ['Lesen', false]]);
  t.hakeTaeglich(a.id); assert.deepEqual(bild(), [['Shake mit Kreatin', true], ['Lesen', false]]); t.hakeTaeglich(a.id); assert.equal(bild()[0][1], false); t.hakeTaeglich(a.id);
  tag = '2026-12-31'; assert.equal(bild()[0][1], false); assert.equal(offenVonVorher(l.zeilen(), tag).length, 0);
  assert.equal(t.taeglichAn(), true); t.zeigeTaeglich(false); assert.equal(t.taeglichAn(), false); assert.equal(bild().length, 2); t.zeigeTaeglich(true); assert.equal(t.taeglichAn(), true);
  t.zeigeTaeglich(false); t.neuTaeglich('Dehnen'); assert.equal(t.taeglichAn(), true);
  t.benenneTaeglich(a.id, 'Shake'); assert.equal(bild()[0][0], 'Shake'); t.benenneTaeglich(a.id, ' '); assert.deepEqual(bild().map((x) => x[0]), ['Lesen', 'Dehnen']);
  assert.equal(t.holeZeile(a.id), 'taeglich'); assert.equal(bild().length, 3); assert.equal(t.rette(), 0);
});

test('Gewohnheiten: der Verlauf bleibt, Nachtragen, Ziel, Duo setzt Training', async () => {
  let tag = '2027-01-01'; const l = await oeffneLager({ platte: { async lies() { return []; }, async lege() {} } }), t = macheTaten(l, { jetzt: () => tag }), { getaneTage } = await import('../site/kern.js'), tage = (z) => getaneTage(l.zeile(z.id));
  const a = t.neuTaeglich('Shake'), b = t.neuTaeglich('Training'); l.tue((x) => x.zeile(a.id, { fertig: '2026-12-31' })); // so hat die vorige Fassung abgehakt
  t.hakeTaeglich(a.id); assert.deepEqual(tage(a), ['2026-12-31', '2027-01-01'], 'der alte Haken geht nicht verloren'); assert.equal(l.zeile(a.id).fertig, '2027-01-01', 'die vorige Fassung sieht ihn auch');
  t.hakeTaeglich(a.id); assert.deepEqual(tage(a), ['2026-12-31']); t.hakeTaeglich(a.id); tag = '2027-01-02'; assert.equal(t.heuteErledigt(l.zeile(a.id)), false); t.hakeTaeglich(a.id); assert.deepEqual(tage(a), ['2026-12-31', '2027-01-01', '2027-01-02']);
  t.hakeTaeglich(a.id, '2026-12-30'); assert.deepEqual(tage(a)[0], '2026-12-30'); assert.equal(l.zeile(a.id).fertig, '2027-01-02'); t.hakeTaeglich(a.id, '2026-12-31'); assert.deepEqual(tage(a), ['2026-12-30', '2027-01-01', '2027-01-02']);
  t.hakeTaeglich(a.id, '2027-01-03'); assert.equal(tage(a).length, 3, 'morgen geht noch nicht');
  t.setzeZiel(b.id, 3); assert.equal(l.zeile(b.id).proWoche, 3); t.setzeZiel(b.id, 0); assert.equal(l.zeile(b.id).proWoche, 1); t.setzeZiel(b.id, 7); assert.equal(l.zeile(b.id).proWoche, undefined);
  assert.equal(t.trainiert('2027-01-01'), false, 'nur die Gewohnheit, keine Aufgabe'); assert.deepEqual([tage(b), tage(a).length], [['2027-01-01'], 3]); t.trainiert('2027-01-01'); assert.deepEqual(tage(b), ['2027-01-01'], 'zweimal gemeldet bleibt es ein Tag');
});

test('Gewohnheiten: zwei Geräte haken verschiedene Tage ab, beide bleiben', async () => {
  const neu = () => oeffneLager({ platte: { async lies() { return []; }, async lege() {} } }), iph = await neu(), mac = await neu(), { getaneTage } = await import('../site/kern.js'), T1 = '2027-01-01', T2 = '2027-01-02';
  const a = macheTaten(iph, { jetzt: () => T1 }).neuTaeglich('Laufen'), d0 = { ...iph.zeile(a.id) }, k = `z:${a.id}`; mac.uebernimm([{ k, d: d0 }], { vomServer: true });
  await new Promise((r) => setTimeout(r, 3)); macheTaten(iph, { jetzt: () => T1 }).hakeTaeglich(a.id); await new Promise((r) => setTimeout(r, 3)); macheTaten(mac, { jetzt: () => T2 }).hakeTaeglich(a.id);
  mac.uebernimm([{ k, d: { ...iph.zeile(a.id) } }], { vomServer: true }); assert.deepEqual(getaneTage(mac.zeile(a.id)), [T1, T2]);
});
