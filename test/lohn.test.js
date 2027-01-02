import test from 'node:test';
import assert from 'node:assert/strict';
import { oeffneLager } from '../site/lager.js';
import { macheTaten } from '../site/taten.js';
import { tagFeld } from '../site/kern.js';
import { nachzuholen, rund, standVon, stufe } from '../site/lohn.js';
const T = '2026-12-30'; // ein Mittwoch, die Woche beginnt am 28.
const auf = async () => {
  const l = await oeffneLager({ platte: { async lies() { return []; }, async lege() {} } }), t = macheTaten(l, { jetzt: () => T });
  const stand = () => standVon(l.zeilen(), t.taeglichAn() ? t.taeglich() : [], T), nach = (tut) => { const vor = stand(); tut(); return stufe(vor, stand()); };
  const aufgabe = (text, ort = T) => l.tue((x) => x.neueZeile({ ort, art: 'aufgabe', text, rang: x.platz(ort) })).id;
  const gewohnheit = (text, ziel, tage = []) => { const z = t.neuTaeglich(text); t.setzeZiel(z.id, ziel); for (const d of tage) t.hakeTaeglich(z.id, d); return z.id; };
  return { l, t, stand, nach, aufgabe, gewohnheit };
};
test('Tag: erst die letzte von mindestens zwei Aufgaben zählt', async () => {
  const { t, nach, aufgabe } = await auf(), a = aufgabe('Brot'), b = aufgabe('Paket');
  assert.equal(nach(() => t.hake(a, T)), null); assert.deepEqual(nach(() => t.hake(b, T)), { was: 'tag' }); assert.equal(nach(() => t.hake(b, T)), null, 'Zurücknehmen bleibt still');
});
test('Tag: eine einzige Aufgabe, Löschen und Verschieben lösen nichts aus', async () => {
  const { t, nach, aufgabe } = await auf(), a = aufgabe('Brot'); assert.equal(nach(() => t.hake(a, T)), null);
  const b = aufgabe('Paket'); t.hake(aufgabe('Rad'), T); assert.equal(nach(() => t.loesche(b)), null);
  const c = aufgabe('Post'); assert.equal(nach(() => t.holeNach([c], '2026-12-31')), null);
});
test('Woche: der Haken, der das Ziel erreicht. Danach nicht noch einmal', async () => {
  const { t, nach, gewohnheit } = await auf(), g = gewohnheit('Training', 2, ['2026-12-28']); gewohnheit('Laufen', 2);
  assert.deepEqual(nach(() => t.hakeTaeglich(g, T)), { was: 'woche', id: g }); assert.equal(nach(() => t.hakeTaeglich(g, '2026-12-29')), null, 'mehr als das Ziel'); 
});
test('Woche: ein kleineres Ziel ist keine Leistung, eine fremde Woche auch nicht', async () => {
  const { t, nach, gewohnheit } = await auf(), g = gewohnheit('Training', 2, ['2026-12-28', '2026-12-21']);
  assert.equal(nach(() => t.setzeZiel(g, 1)), null); t.setzeZiel(g, 2); assert.equal(nach(() => t.hakeTaeglich(g, '2026-12-22')), null);
});
test('Alle: erst das letzte Ziel, und nur bei mehreren Gewohnheiten', async () => {
  const { t, nach, gewohnheit } = await auf(), g = gewohnheit('Training', 1); assert.equal(nach(() => t.hakeTaeglich(g, T)).was, 'woche');
  const h = gewohnheit('Laufen', 1); assert.deepEqual(nach(() => t.hakeTaeglich(h, T)), { was: 'alle', id: h });
});
test('Ausgeblendete Gewohnheiten schweigen', async () => {
  const { t, nach, gewohnheit } = await auf(), g = gewohnheit('Training', 1); t.zeigeTaeglich(false); assert.equal(nach(() => t.hakeTaeglich(g, T)), null);
});
test('Nachholen: nur was Duo zuletzt gemeldet hat, und je Woche einmal', async () => {
  const { l, t, gewohnheit } = await auf(), g = gewohnheit('Training', 2, ['2026-12-28']), hol = (m) => nachzuholen(t.taeglich(), T, m);
  assert.equal(hol([]), null); l.tue((x) => x.zeile(g, { [tagFeld('2026-12-29')]: 2 })); assert.equal(hol([]), g); assert.equal(hol([g]), null);
  t.hakeTaeglich(g, T); assert.equal(hol([]), null, 'zuletzt selbst abgehakt: die Freude war schon da');
});
test('Runde Zahlen', () => { assert.deepEqual([1, 9, 10, 11, 25, 50, 75, 100, 150, 200, 1000].filter(rund), [10, 25, 50, 100, 200, 1000]); });
