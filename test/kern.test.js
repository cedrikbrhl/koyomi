import test from 'node:test';
import assert from 'node:assert/strict';
import * as K from '../site/kern.js';
const AB = '2026-12-30'; // ein Mittwoch
let n = 0;
const z = (ort, text, mehr = {}) => ({ id: `z${++n}`, ort, art: 'aufgabe', text, einzug: 0, rang: n, fertig: null, am: n, ...mehr });

test('Datum: rechnen über Monat, Jahr, Schalttag', () => {
  assert.equal(K.plus('2026-12-31', 1), '2027-01-01'); assert.equal(K.plus('2026-03-28', 2), '2026-03-30');
  assert.equal(K.abstand('2026-12-30', '2027-01-02'), 3); assert.equal(K.wochentag(AB), 3);
  assert.equal(K.imJahr('2024-02-29', 2025), '2025-02-28'); assert.equal(K.istTag('2026-02-30'), false);
});
test('Tagesnummer ist jedes Jahr gleich', () => {
  assert.equal(K.tagNr('2025-03-01'), K.tagNr('2024-03-01')); assert.equal(K.tagNr('2026-01-01'), 1); assert.equal(K.tagNr('2026-12-31'), 366);
});
test('Farbe: überall gültig, ohne Sprung am Jahreswechsel', () => {
  for (let d = 1; d <= 366; d++) { const f = K.farbe(d); assert.ok(f.h >= 0 && f.h < 360 && f.c > 0, `Tag ${d}`); }
  assert.ok(Math.abs(K.farbe(366).h - K.farbe(1).h) < 4);
});
test('Nähe', () => { for (const [t, s] of [[AB, 'Heute'], ['2026-12-31', 'Morgen'], ['2026-12-29', 'Gestern'], ['2027-01-02', 'Samstag'], ['2027-05-12', '12. Mai 2027'], ['2026-03-01', '1. März']]) assert.equal(K.naehe(t, AB), s); });

test('Datumssprache: einzelne Ausdrücke', () => {
  for (const [a, t] of [['heute', AB], ['morgen', '2026-12-31'], ['übermorgen', '2027-01-01'], ['fr', '2027-01-01'], ['Mittwoch', '2027-01-06'], ['am Samstag', '2027-01-02'], ['in 3 Tagen', '2027-01-02'], ['in zwei Wochen', '2027-01-13'], ['in einem Monat', '2027-01-30'], ['in 2 Monaten', '2027-02-28'],
    ['12.3.', '2027-03-12'], ['31.12.', '2026-12-31'], ['12.3.28', '2028-03-12'], ['12. März', '2027-03-12'], ['1. Mai 2030', '2030-05-01'], ['29.2.', '2028-02-29'], ['quatsch', null], ['31.2.', null], ['in einem Jahr', '2027-12-30']]) assert.equal(K.deuteTag(a, AB), t, a);
});
test('Datumssprache: in der Eingabe', () => {
  for (const [e, text, tag] of [
    ['Mama anrufen morgen', 'Mama anrufen', '2026-12-31'], ['morgen Mama anrufen', 'Mama anrufen', '2026-12-31'], ['Objektiv abholen am Freitag', 'Objektiv abholen', '2027-01-01'], ['Fr: Müll raus', 'Müll raus', '2027-01-01'],
    ['Reifen wechseln 12.3.', 'Reifen wechseln', '2027-03-12'], ['Steuer in 2 Wochen', 'Steuer', '2027-01-13'], ['Wandern So', 'Wandern', '2027-01-03'],
    ['Abgabe bis Freitag', 'Abgabe bis Freitag', null], ['Laufen am Morgen', 'Laufen am Morgen', null], ['Guten Morgen', 'Guten Morgen', null], ['so machen wir das', 'so machen wir das', null], ['das geht so', 'das geht so', null], ['do it yourself lesen', 'do it yourself lesen', null],
    ['morgen', 'morgen', null], ['Freitag', 'Freitag', null], ['Plan für morgen', 'Plan für morgen', null], ['Version 2.4 testen', 'Version 2.4 testen', null], ['', '', null]]) {
    const r = K.leseEingabe(e, AB); assert.equal(r.text, text, e); assert.equal(r.tag, tag, e);
  }
});

test('Datumssprache: mit Uhrzeit, Tageszeit und Satzzeichen, und mitten im Satz', () => {
  for (const [e, text, tag] of [
    ['Zahnarzt Freitag 14 Uhr', 'Zahnarzt 14 Uhr', '2027-01-01'], ['Zahnarzt am Freitag um 14:30', 'Zahnarzt um 14:30', '2027-01-01'], ['Zahnarzt morgen um 10', 'Zahnarzt um 10', '2026-12-31'], ['Essen am 12.3. um 15 Uhr', 'Essen um 15 Uhr', '2027-03-12'], ['Kurs Samstag 14-16 Uhr', 'Kurs 14-16 Uhr', '2027-01-02'],
    ['Kino morgen Abend', 'Kino abends', '2026-12-31'], ['morgen Abend Wäsche', 'Abends Wäsche', '2026-12-31'], ['heute Abend Wäsche', 'Abends Wäsche', '2026-12-30'], ['Brot, Milch morgen', 'Brot, Milch', '2026-12-31'], ['Mama anrufen morgen früh', 'Mama anrufen früh', '2026-12-31'], ['Laufen Freitag morgen', 'Laufen morgens', '2027-01-01'], ['Kino morgen Abend 20 Uhr', 'Kino abends 20 Uhr', '2026-12-31'], ['Freitag 14 Uhr Zahnarzt', '14 Uhr Zahnarzt', '2027-01-01'], ['Do 14 Uhr Zahnarzt', '14 Uhr Zahnarzt', '2026-12-31'],
    ['Tom anrufen Samstag!', 'Tom anrufen', '2027-01-02'], ['Müll morgen.', 'Müll', '2026-12-31'], ['Termin Donnerstag, 7. Januar', 'Termin', '2027-01-07'], ['Termin am Do 7.1. 18 Uhr', 'Termin 18 Uhr', '2027-01-07'],
    ['Flug buchen nächste Woche', 'Flug buchen', '2027-01-04'], ['Keller am Wochenende', 'Keller', '2027-01-02'], ['Mama Freitag anrufen', 'Mama anrufen', '2027-01-01'], ['Auto in 14 Tagen abholen', 'Auto abholen', '2027-01-13'], ['Oma morgen vom Bahnhof abholen', 'Oma vom Bahnhof abholen', '2026-12-31'],
    ...['Fr Müller anrufen', 'Di Lorenzo schauen', 'Do it yourself', 'Version 1.2.', 'Zimmer 5 Mai', 'Fotos letzten Freitag', 'Der Freitag', 'Abgabe bis Freitag 14 Uhr', 'Rezept für Samstag suchen', 'Flug Montag in einer Woche', 'Notiz zum Morgen'].map((t) => [t, t, null])]) {
    const r = K.leseEingabe(e, AB); assert.equal(r.text, text, e); assert.equal(r.tag, tag, e);
  }
});
test('Nichts Offenes fällt aus dem Blick: Seitenaufgaben und Jährliches', () => {
  const alle = [z('seite', 'Seite alt', { tag: '2026-12-01' }), z('2026-12-02', 'Tag alt'), z('2025-12-28', 'Reifen', { jaehrlich: true }), z('2025-12-27', 'getan', { jaehrlich: true, fertig: '2026-12-27' }), z('2020-12-28', 'Gedenktag', { jaehrlich: true, art: 'text' }), z('2027-12-29', 'kommt erst', { jaehrlich: true })];
  assert.deepEqual(K.offenVonVorher(alle, AB).map((x) => x.text), ['Reifen']); assert.equal(K.faellig(alle[2], AB), '2026-12-28'); assert.equal(K.faellig(alle[2], '2027-01-03'), '2026-12-28');
  assert.deepEqual(K.liegenGeblieben(alle, AB).map((x) => x.text), ['Tag alt', 'Seite alt']);
});
test('Offenes: nur Aufgaben der letzten 14 Tage, Seitenaufgaben mit Tag eingeschlossen', () => {
  const alle = [z('2026-12-29', 'gestern'), z('2026-12-29', 'erledigt', { fertig: '2026-12-29' }), z('2026-12-10', 'alt'), z('2026-12-28', 'ruht', { ruht: true }), z('2026-12-29', 'Text', { art: 'text' }), z('seite', 'von Seite', { tag: '2026-12-28' }), z(AB, 'heute'), z('2026-12-29', '  '), z('2026-12-29', 'weg', { geloescht: 1 }), z('2026-12-29', 'jedes Jahr', { jaehrlich: true })];
  assert.deepEqual(K.offenVonVorher(alle, AB).map((x) => x.text), ['von Seite', 'gestern', 'jedes Jahr']);
  assert.deepEqual(K.liegenGeblieben(alle, AB).map((x) => x.text), ['ruht', 'alt']);
});
test('Rückblick: nur derselbe Tag früherer Jahre, neuestes zuerst', () => {
  const alle = [z('2025-12-30', 'a'), z('2023-12-30', 'c'), z('2025-12-29', 'x'), z('2026-11-30', 'Monat'), z('2026-12-23', 'Woche')];
  assert.deepEqual(K.rueckblick(alle, AB).map((r) => r.titel), ['2025', '2023']); assert.deepEqual(K.rueckblick(alle.slice(2), AB), []); assert.deepEqual(K.rueckblick([], AB), []);
});
test('Jedes Jahr: erscheint wieder und ist dann wieder offen', () => {
  const g = z('2025-12-30', 'Geburtstag', { jaehrlich: true, fertig: '2025-12-30' });
  assert.equal(K.tagesblatt([g], AB).wieder.length, 1); assert.equal(K.istFertig(g, AB), false); assert.equal(K.istFertig(g, '2025-12-30'), true);
  assert.deepEqual(K.fortschritt([g], AB), { offen: 1, fertig: 0, gesamt: 1 }); assert.deepEqual(K.rueckblick([g], AB), []);
  assert.equal(K.tagesblatt([g], '2024-12-30').wieder.length, 0);
});
test('Anhang: Eingerücktes gehört dazu', () => {
  const l = [z(AB, 'a'), z(AB, 'b', { einzug: 1 }), z(AB, 'c', { einzug: 2 }), z(AB, 'd')];
  assert.deepEqual(K.mitAnhang(l, l[0].id).map((x) => x.text), ['a', 'b', 'c']); assert.deepEqual(K.mitAnhang(l, l[3].id).map((x) => x.text), ['d']);
});
test('Rang: zwischen Nachbarn, meldet zu enge Lücken', () => { assert.equal(K.rangZwischen(1, 2), 1.5); assert.equal(K.rangZwischen(null, null), 1024); assert.equal(K.rangZwischen(1, 1), null); });
test('Suche: Umlaute, mehrere Wörter, Datum, keine Zeilen gelöschter Seiten', () => {
  const s = [{ id: 's', titel: 'Küche', am: 1 }, { id: 't', titel: 'weg', am: 1, geloescht: 1 }], alle = [z('s', 'Müller anrufen'), z('t', 'Müller tot')];
  assert.equal(K.suche(alle, s, 'mueller', AB).zeilen.length, 1); assert.equal(K.suche(alle, s, 'kuche', AB).seiten.length, 0); assert.equal(K.suche(alle, s, 'kueche', AB).seiten.length, 1);
  assert.equal(K.suche(alle, s, 'anrufen müll', AB).zeilen.length, 1); assert.equal(K.suche(alle, s, '12.3.', AB).tag, '2027-03-12');
});
test('Einfügen: Markdown, Apple Notes, Einzug, Leerzeilen am Ende', () => {
  const r = K.leseText('# Titel\n- [ ] offen\n- [x] fertig\n  - Unterpunkt\n☐ Kästchen\n---\nNormal\n\n');
  assert.deepEqual(r.map((x) => [x.art, x.text, x.einzug, x.fertig]), [['titel', 'Titel', 0, false], ['aufgabe', 'offen', 0, false], ['aufgabe', 'fertig', 0, true], ['liste', 'Unterpunkt', 1, false], ['aufgabe', 'Kästchen', 0, false], ['strich', '', 0, false], ['text', 'Normal', 0, false]]);
});
test('Ausgeben und wieder einlesen ergibt dasselbe', () => {
  const l = [z(AB, 'a'), z(AB, 'b', { einzug: 1, fertig: AB }), z(AB, 'Punkt', { art: 'liste' }), z(AB, 'Kopf', { art: 'titel' }), z(AB, 'Satz.', { art: 'text' })];
  assert.deepEqual(K.leseText(K.alsText(l, AB)).map((x) => [x.art, x.text, x.einzug, x.fertig]), l.map((x) => [x.art, x.text, x.einzug, !!x.fertig]));
  assert.match(K.allesAlsText(l, []), /# Mittwoch, 30\. Dezember 2026/);
});
test('Link: ohne Satzzeichen am Ende', () => { assert.equal(K.link('siehe https://a.de/b?c=1.'), 'https://a.de/b?c=1'); assert.equal(K.link('nichts'), null); });
test('Seitenbaum: oben, unten, im Kreis, doppelt', () => {
  const s = ['home', 'freunde', 'mara', 'kreis1', 'kreis2', 'weg'].map((id, i) => ({ id, titel: id, rang: i, am: 1, ...(id === 'weg' ? { geloescht: 1 } : {}) }));
  let r = 0; const v = (ort, ziel) => ({ id: `v${++r}`, ort, ziel, art: 'seite', text: '', einzug: 0, rang: r });
  const b = K.seitenbaum([v('home', 'freunde'), v('freunde', 'home'), v('freunde', 'mara'), v('freunde', 'mara'), v('home', 'mara'), v('kreis1', 'kreis2'), v('kreis2', 'kreis1'), v('home', 'weg')], s);
  assert.deepEqual(b.wurzeln, ['home', 'kreis1']); assert.deepEqual(b.kinder('freunde'), ['home', 'mara']); assert.deepEqual(b.eltern('home'), []); assert.deepEqual(b.eltern('mara'), ['freunde', 'home']); assert.deepEqual(b.eltern('kreis2'), ['kreis1']);
});
test('Erwähnt: Tage neueste zuerst, mit Eingerücktem', () => {
  const alle = [z('2026-11-04', 'Kaffee mit Mara', { art: 'text', ziel: 'm' }), z('2026-11-04', 'neue Wohnung', { art: 'liste', einzug: 1 }), z('2026-11-04', 'anderes', { art: 'text' }), z('2026-12-01', 'Mara', { art: 'seite', ziel: 'm' }), z('2026-12-01', 'hat Zeit im Mai', { art: 'liste', einzug: 1 }), z('m', 'selbst', { art: 'text', ziel: 'm' }), z('f', 'Mara', { art: 'seite', ziel: 'm' })];
  assert.deepEqual(K.erwaehnt(alle, 'm').map((x) => [x.ort, x.zeilen.map((y) => `${y.einzug}${y.text}`)]), [['2026-12-01', ['0hat Zeit im Mai']], ['2026-11-04', ['0Kaffee mit Mara', '1neue Wohnung']]]);
});
test('Zwischenüberschrift und Seite überstehen Aus- und Einfuhr', () => {
  const t = K.alsText([z(AB, 'Daten', { art: 'titel' }), z(AB, 'Geburtstag', { art: 'unter' }), z(AB, 'alt', { art: 'seite', ziel: 'm' })], AB, () => 'Mara');
  assert.equal(t, '## Daten\n### Geburtstag\n- [[Mara]]'); assert.deepEqual(K.leseText(t).map((x) => [x.art, x.text]), [['titel', 'Daten'], ['unter', 'Geburtstag'], ['seite', 'Mara']]);
});
test('Geburtstage von früher bleiben gespeichert, zeigen sich aber nirgends', () => {
  const g = z('1994-01-02', 'Mara hat Geburtstag', { art: 'text', jaehrlich: true, ziel: 'm', geboren: 1994 }), eigen = z('2025-01-02', 'Mara hat Geburtstag', { art: 'text', jaehrlich: true }), l = [g];
  assert.equal(K.istGeburtstag(g), true); assert.equal(K.istGeburtstag(eigen), false);
  for (const t of ['1994-01-02', '2027-01-02']) { const b = K.tagesblatt(l, t); assert.deepEqual([b.eigene.length, b.wieder.length], [0, 0]); }
  assert.equal(K.volleTage(l).size, 0); assert.equal(K.erwaehnt(l, 'm').length, 0); assert.equal(K.suche(l, [], 'Geburtstag', AB).zeilen.length, 0); assert.equal(K.tagesblatt([eigen], '2027-01-02').wieder.length, 1);
});
test('Vorlagen stehen weder im Seitenbaum noch in der Suche', () => {
  const s = [{ id: 'a', titel: 'Reise', rang: 1, am: 1 }, { id: 'v', titel: 'Reise', rang: 2, am: 1, vorlage: 'seite' }];
  assert.deepEqual(K.seitenbaum([], s).wurzeln, ['a']);
});
test('Jährliches vom 29. Februar steht in anderen Jahren am 28.', () => {
  const l = [{ id: 'x', ort: '2024-02-29', art: 'text', text: 'Mara', jaehrlich: true, einzug: 0, rang: 1, fertig: null }];
  assert.equal(K.tagesblatt(l, '2027-02-28').wieder.length, 1); assert.equal(K.tagesblatt(l, '2028-02-28').wieder.length, 0); assert.equal(K.tagesblatt(l, '2028-02-29').wieder.length, 1);
});

test('Weg zur Seite: der kürzeste, der genauere gleich darunter, oder der, über den man kam', () => {
  const s = ['projekte', 'apps', 'kauyo', 'home', 'a', 'b'].map((id, i) => ({ id, titel: id, rang: i, am: 1 })); let r = 0; const v = (ort, ziel) => ({ id: `v${++r}`, ort, ziel, art: 'seite', text: '', einzug: 0, rang: r });
  const b = K.seitenbaum([v('projekte', 'apps'), v('projekte', 'kauyo'), v('apps', 'kauyo'), v('home', 'kauyo'), v('a', 'b'), v('b', 'a')], s);
  assert.deepEqual(K.wegZu(b, 'kauyo'), ['projekte', 'apps']); assert.deepEqual(K.wegZu(b, 'kauyo', 'home'), ['home']); assert.deepEqual(K.wegZu(b, 'kauyo', 'projekte'), ['projekte']); assert.deepEqual(K.wegZu(b, 'projekte'), []); assert.deepEqual(K.wegZu(b, 'b'), ['a']); assert.deepEqual(K.wegZu(b, 'a'), []);
  const q = K.seitenbaum([v('home', 'a'), v('a', 'b'), v('b', 'kauyo'), v('home', 'kauyo')], s); assert.deepEqual(K.wegZu(q, 'kauyo'), ['home']); assert.deepEqual(K.wegZu(q, 'kauyo', 'b'), ['home', 'a', 'b']);
  assert.deepEqual(K.baumListe(b).map((x) => `${x.tiefe}${x.id}`), ['0projekte', '1apps', '2kauyo', '0home', '0a', '1b']);
});
test('Am Tag stehen Aufgaben zusammen', () => {
  const lies = (w) => w.map((x, i) => ({ id: `${i}`, ort: '2026-12-30', rang: i, einzug: x.startsWith('>') ? 1 : 0, art: /^>?o/.test(x) ? 'aufgabe' : x[0] === '#' ? 'titel' : x === '~' ? 'strich' : 'text', text: x.replace(/^>?o?/, '') })), o = (...w) => K.ordnung(lies(w));
  assert.deepEqual(o('oa', '', 'n', '', 'ob'), { nach: '0', um: ['4'], weg: ['1'] });
  assert.deepEqual(o('n', 'oa', '>x', 'ob'), { nach: null, um: ['1', '2', '3'], weg: [] });
  assert.deepEqual(o('oa', 'n', '', 'ob', '', 'm'), { nach: '0', um: ['3'], weg: ['4'] });
  for (const w of [['oa', 'ob', 'n', '', '', 'm'], ['n', '', 'm'], ['#T', 'n', 'oa'], ['n', '~', 'oa'], ['Mitbringen:', 'oa', 'ob'], ['n', '>oa'], []]) assert.deepEqual([o(...w).um, o(...w).weg], [[], []], w.join());
});
test('Jeden Tag: zählt nirgends als Aufgabe und steht im Text', () => {
  const { TAEGLICH, offenVonVorher, liegenGeblieben, fortschritt, volleTage, suche, allesAlsText } = K;
  const z = { id: 'k', ort: TAEGLICH, art: 'aufgabe', text: 'Shake mit Kreatin', einzug: 0, rang: 1, fertig: null, am: 1 }, alle = [z];
  assert.equal(offenVonVorher(alle, '2026-12-30').length, 0); assert.equal(liegenGeblieben(alle, '2026-12-30').length, 0); assert.equal(fortschritt(alle, '2026-12-30').gesamt, 0); assert.equal(volleTage(alle).size, 0);
  assert.deepEqual(suche(alle, [], 'kreatin', '2026-12-30').zeilen, []); assert.match(allesAlsText(alle, []), /# Gewohnheiten\n\n.*Shake mit Kreatin/);
});

test('Gewohnheiten: Woche ab Montag, Ziel je Woche, der alte Haken zählt mit', () => {
  const { wocheVon, getan, wochenstand, getaneTage } = K;
  assert.deepEqual(wocheVon('2027-01-01'), ['2026-12-28', '2026-12-29', '2026-12-30', '2026-12-31', '2027-01-01', '2027-01-02', '2027-01-03']);
  assert.equal(wocheVon('2026-12-28')[0], '2026-12-28'); assert.equal(wocheVon('2027-01-03')[0], '2026-12-28');
  const z = { ort: K.TAEGLICH, art: 'aufgabe', text: 'Laufen', proWoche: 2, an20261229: 1, an20261220: 1, fertig: '2026-12-31' };
  assert.equal(getan(z, '2026-12-29'), true); assert.equal(getan(z, '2026-12-31'), true); assert.equal(getan(z, '2026-12-30'), false);
  assert.deepEqual(getaneTage(z), ['2026-12-20', '2026-12-29', '2026-12-31']);
  const s = wochenstand(z, '2027-01-01'); assert.deepEqual([s.n, s.ziel, s.gut, s.tage.map((t) => +t.an).join('')], [2, 2, true, '0101000']);
  assert.deepEqual([wochenstand({ ...z, proWoche: undefined }, '2027-01-01').ziel, wochenstand({ ...z, proWoche: 99 }, '2027-01-01').ziel, wochenstand({ ...z, proWoche: 3 }, '2027-01-01').gut], [7, 7, false]);
});

test('Seitenauswahl: Passendes, zuletzt Benutztes, dann das Alphabet', () => {
  const s = (id, titel) => ({ id, titel, rang: 1 }), seiten = [s('r', 'Reisen'), s('m', 'Menschen'), s('o', 'Österreich'), s('h', 'Holland 2027'), s('b', 'Bücher'), s('l', 'Listen')];
  const zeilen = [z(AB, 'Zug buchen', { ziel: 'r', am: 500 }), z('m', 'Oskar', { am: 900 }), z(AB, 'weg', { ziel: 'b', am: 999, geloescht: 1 }), z('l', 'Reisen', { art: 'seite', ziel: 'o', am: 950 })];
  const w = K.seitenwahl(seiten, zeilen, 'Holland suchen', 3);
  assert.deepEqual(w.vorschlag.map((x) => x.id), ['h', 'l', 'm']); // „Österreich“ nur eingeordnet, „Bücher“ nur gelöscht: zählt nicht
  assert.deepEqual(w.alle.map((x) => x.titel), ['Bücher', 'Holland 2027', 'Listen', 'Menschen', 'Österreich', 'Reisen']);
  assert.deepEqual(K.seitenwahl(seiten, [], 'Buch in der Liste', 3).vorschlag, []);
});
