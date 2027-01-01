import test from 'node:test';
import assert from 'node:assert/strict';
import { neuerZugang, starteBriefkasten, zeilenAus } from '../site/briefkasten.js';

const Z = '2026-12-30T21:15:00+01:00', brief = (text, art = 'aufgabe', zeit = Z) => ({ text, art, zeit }), leer = () => [];
const z = (id, rang, art = 'text') => ({ id, ort: '2026-12-30', art, text: id, einzug: 0, fertig: null, rang });

test('Der Zugang ist lang und jedes Mal anders', () => { const a = neuerZugang(), b = neuerZugang(); assert.match(a, /^[a-z2-9]{40}$/); assert.notEqual(a, b); });
test('Eine Aufgabe landet an dem Tag, an dem sie aufgeschrieben wurde', () => {
  const [{ k, d }] = zeilenAus('abc', brief(' Milch '), leer, 1000);
  assert.equal(k, `z:${d.id}`); assert.deepEqual([d.ort, d.art, d.text, d.fertig, d.am], ['2026-12-30', 'aufgabe', 'Milch', null, 1000]);
});
test('„morgen“ zählt ab dem Aufschreiben, nicht ab dem Abholen', () => { const [{ d }] = zeilenAus('a', brief('Lampe kaufen morgen'), leer, 1); assert.deepEqual([d.ort, d.text], ['2026-12-31', 'Lampe kaufen']); });
test('Eine Notiz bleibt eine Notiz', () => assert.equal(zeilenAus('a', brief('Schöner Abend', 'text'), leer, 1)[0].d.art, 'text'));
test('Mehrere Zeilen werden mehrere Einträge, Leeres fällt weg', () => { const l = zeilenAus('a', brief('Brot\n\nKäse'), leer, 1); assert.deepEqual(l.map((x) => x.d.text), ['Brot', 'Käse']); assert.ok(l[0].d.rang < l[1].d.rang); assert.notEqual(l[0].k, l[1].k); });
test('Eine Aufgabe stellt sich zu den Aufgaben, eine Notiz ans Ende', () => {
  const von = () => [z('auf', 1024, 'aufgabe'), z('notiz', 2048)];
  const r = (art) => zeilenAus('a', brief('x', art), von, 1)[0].d.rang; assert.ok(r('aufgabe') > 1024 && r('aufgabe') < 2048); assert.ok(r('text') > 2048);
});
test('Kaputte Angaben machen nichts kaputt', () => {
  const [{ d }] = zeilenAus('a', { text: '[[Seite]]', art: 'quatsch', zeit: 'gestern' }, leer, 1); assert.match(d.ort, /^\d{4}-\d\d-\d\d$/); assert.equal(d.art, 'text'); assert.equal(d.text, 'Seite');
  assert.deepEqual(zeilenAus('a', { text: '---', art: 'text', zeit: Z }, leer, 1).map((x) => [x.d.art, x.d.text]), [['text', '---']]);
});

const fachAus = (briefe, kaputt = () => false) => { const f = { da: new Map(briefe), ablage: [], melde: null, lausche: (m) => { f.melde = m; m({ zugaenge: ['zug'], briefe: [...f.da].map(([id, b]) => ({ zugang: 'zug', id, zeit: b.zeit })) }); return () => { f.zu = true; }; }, nimm: async (zugang, id, mache) => { if (kaputt()) throw new Error('unavailable'); const b = f.da.get(id); if (!b) return; f.ablage.push(...mache(b)); f.da.delete(id); } }; return f; };
const ruhe = (ms = 20) => new Promise((r) => setTimeout(r, ms));
test('Leert der Reihe nach, das Ältere zuerst', async () => {
  const f = fachAus([['b', brief('zwei', 'text', '2026-12-30T21:16:00+01:00')], ['a', brief('eins', 'text')]]), k = starteBriefkasten({ fach: f, von: leer }); await ruhe();
  assert.deepEqual(f.ablage.map((x) => x.d.text), ['eins', 'zwei']); assert.ok(f.ablage[0].d.rang < f.ablage[1].d.rang); assert.equal(k.zugang, 'zug'); k.beende(); assert.ok(f.zu);
});
test('Klappt es nicht, versucht er es noch einmal', async () => { let n = 0; const f = fachAus([['a', brief('eins')]], () => n++ < 2), k = starteBriefkasten({ fach: f, von: leer, nochmal: 5 }); await ruhe(80); assert.equal(f.ablage.length, 1); k.beende(); });
test('Sagt Bescheid, was er abgelegt hat, aber nur, wenn er es selbst war', async () => {
  const l = [], f = fachAus([['duo-1', brief('Trainiert: Einheit A', 'text')]]), k = starteBriefkasten({ fach: f, von: leer, beiAbgelegt: (...x) => l.push(x) }); await ruhe(); assert.deepEqual(l, [['duo-1', '2026-12-30']]);
  f.melde({ briefe: [{ zugang: 'zug', id: 'duo-2', zeit: Z }] }); await ruhe(); assert.equal(l.length, 1, 'den hat schon ein anderes Gerät geholt'); k.beende();
});
