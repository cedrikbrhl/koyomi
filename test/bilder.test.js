import test from 'node:test';
import assert from 'node:assert/strict';
import { macheBilder } from '../site/bilder.js';
import { oeffneLager } from '../site/lager.js';
import { macheTaten } from '../site/taten.js';
import { alsBlattzeile, leseBlattzeile, alsText } from '../site/kern.js';

globalThis.document ??= { hidden: false };
const platte = () => { const m = new Map(); return { m, hole: async (id) => m.get(id), lege: async (d) => { m.set(d.id, d); }, weg: async (id) => { m.delete(id); }, offene: async () => [...m.values()].filter((d) => d.offen).map((d) => d.id), alle: async () => [...m.keys()] }; };
const wolke = () => { const m = new Map(); return { m, aus: false, async lege(id, b) { if (this.aus) throw Error('aus'); m.set(id, b); }, async hole(id) { if (this.aus) throw Error('aus'); return m.get(id) || null; }, async loesche(id) { if (this.aus) throw Error('aus'); m.delete(id); } }; };
const klein = async (d) => ({ b: new Uint8Array(d).buffer, breite: 40, hoehe: 30 });

test('ein Bild liegt zuerst auf dem Gerät und geht raus, sobald Verbindung da ist', async () => {
  const p = platte(), w = wolke(), b = macheBilder({ platte: p, klein, pause: 1e6 }); const r = await b.nimm([1, 2]);
  assert.deepEqual([r.breite, r.hoehe], [40, 30]); assert.equal(p.m.get(r.bild).offen, 1);
  w.aus = true; await b.verbinde(w); assert.equal(w.m.size, 0); assert.equal(b.wartet, 1); assert.equal(p.m.get(r.bild).offen, 1);
  w.aus = false; await b.wecke(); assert.equal(w.m.size, 1); assert.equal(p.m.get(r.bild).offen, 0); assert.equal(b.wartet, 0); await b.verbinde(null);
});
test('ein anderes Gerät holt ein Bild einmal und behält es', async () => {
  const w = wolke(), p = platte(), b = macheBilder({ platte: p, klein }); w.m.set('x', new Uint8Array([5]).buffer); await b.verbinde(w);
  const u = await b.adresse('x'); assert.match(u, /^blob:/); assert.equal(await b.adresse('x'), u); await new Promise((r) => setTimeout(r)); assert.ok(p.m.get('x').b); assert.equal(await b.adresse('fehlt'), null); await b.verbinde(null);
});
test('Löschen merkt sich das Gerät, bis der Server es weiß', async () => {
  const w = wolke(), p = platte(), b = macheBilder({ platte: p, klein, pause: 1e6 }); await b.verbinde(w); const { bild } = await b.nimm([1]); await b.wecke(); assert.equal(w.m.size, 1);
  w.aus = true; await b.entferne([bild]); assert.equal(w.m.size, 1); assert.equal(p.m.get(bild).weg, true); w.aus = false; await b.wecke(); assert.equal(w.m.size, 0); assert.equal(p.m.size, 0); await b.verbinde(null);
});
test('bei einem neuen Konto geht alles noch einmal raus', async () => {
  const p = platte(), a = wolke(), n = wolke(), b = macheBilder({ platte: p, klein }); await b.verbinde(a); await b.nimm([1]); await b.wecke(); await b.verbinde(n, true); assert.equal(n.m.size, 1); await b.verbinde(null);
});
test('Abschriften ohne Zeile verschwinden erst nach einem Tag, und nie, solange sie noch raus müssen', async () => {
  let uhr = 1e12; const p = platte(), b = macheBilder({ platte: p, klein, jetzt: () => uhr }); p.m.set('a', { id: 'a', b: 1, offen: 0, am: uhr }); p.m.set('b', { id: 'b', b: 1, offen: 1, am: uhr }); p.m.set('c', { id: 'c', b: 1, offen: 0, am: uhr });
  await b.fege(new Set(['c'])); assert.equal(p.m.size, 3); uhr += 2 * 864e5; await b.fege(new Set()); assert.equal(p.m.size, 3); await b.fege(new Set(['c'])); assert.deepEqual([...p.m.keys()], ['b', 'c']);
});

const neu = async (uhr = { t: Date.UTC(2026, 11, 30, 12) }) => { const l = await oeffneLager({ platte: { async lies() { return []; }, async lege() {} }, jetzt: () => uhr.t }); return { l, t: macheTaten(l, { jetzt: () => '2026-12-30' }), uhr }; };
const B = { bild: 'b1', breite: 40, hoehe: 30 };
test('an einem Tag kommt ein Bild zu den Notizen, auf einer Seite dahin, wo man steht', async () => {
  const { l, t } = await neu(), a = t.lege({ text: 'eins', ort: '2026-12-30' }), n = t.lege({ text: 'Notiz', ort: '2026-12-30', art: 'text' });
  t.neuesBild('2026-12-30', a.id, B); assert.deepEqual(l.von('2026-12-30').map((z) => z.text), ['eins', 'Notiz', 'Bild']); t.neuesBild('2026-12-30', n.id, { ...B, bild: 'b2' }); assert.deepEqual(l.von('2026-12-30').map((z) => z.bild), [undefined, undefined, 'b2', 'b1']);
});
test('eine leere Notiz macht dem Bild Platz, und Rückgängig holt alles zurück', async () => {
  const { l, t } = await neu(), s = l.tue((x) => x.neueSeite({ titel: 'S', rang: 1 })), z = l.tue((x) => x.neueZeile({ ort: s.id, art: 'text', text: '', rang: 1 }));
  t.neuesBild(s.id, z.id, B); assert.deepEqual(l.von(s.id).map((q) => q.art), ['bild']); l.zurueck(); assert.deepEqual(l.von(s.id).map((q) => q.art), ['text']);
});
test('Enter, Rücktaste und Entf lassen das Bild heil', async () => {
  const { l, t } = await neu(), s = l.tue((x) => x.neueSeite({ titel: 'S', rang: 1 })), b = t.neuesBild(s.id, undefined, B), r = t.teile(b.id, 4), n = l.zeile(r.id);
  assert.deepEqual([n.art, n.text, n.bild], ['text', '', undefined]); t.schreib(n.id, 'danach', 6); t.zurueck(n.id, b.id); assert.equal(l.zeile(b.id).text, 'Bild'); assert.equal(l.zeile(n.id).text, 'danach');
  const o = l.tue((x) => x.neueZeile({ ort: s.id, art: 'text', text: 'davor', rang: -5 })); assert.equal(t.ziehHeran(o.id, b.id), false); t.art(b.id, 'aufgabe'); assert.equal(l.zeile(b.id).art, 'bild');
});
test('im ganzen Text: umstellen, verdoppeln, löschen', async () => {
  const { l, t } = await neu(), s = l.tue((x) => x.neueSeite({ titel: 'S', rang: 1 })); t.neuesBild(s.id, undefined, B); t.neuesBild(s.id, undefined, { ...B, bild: 'b2' }); l.tue((x) => x.neueZeile({ ort: s.id, art: 'text', text: 'Text', rang: 1e6 }));
  let i = 0; const basis = () => { i = 0; return l.von(s.id).map((z) => ({ id: z.id, roh: alsBlattzeile(z, null, () => null, z.art === 'bild' ? ++i : 1) })); }, tue = (x) => t.schreibBlatt(s.id, basis(), x), sind = () => l.von(s.id).map((z) => z.bild || z.text);
  assert.deepEqual(basis().map((b) => b.roh), ['[Bild 1]', '[Bild 2]', 'Text']); tue('[Bild 2]\nText\n[Bild 1]'); assert.deepEqual(sind(), ['b2', 'Text', 'b1']);
  tue('[Bild 1]\nText\n[Bild 2]\n[Bild 1]'); assert.deepEqual(sind(), ['b2', 'Text', 'b1', 'b2']); tue('Text\n[Bild 9]'); assert.deepEqual(sind(), ['Text', 'b1']); tue('Text'); t.schreibBlatt(s.id, basis(), 'Text\n[Bild 9]'); assert.deepEqual(sind(), ['Text', '[Bild 9]']); assert.equal(l.von(s.id)[1].art, 'text'); // Nummer verschrieben: das Bild bleibt. Gab es nie eins: nur Text assert.equal(leseBlattzeile('siehe [Bild 1]').art, 'text');
  assert.equal(alsText([{ art: 'bild', text: 'Bild', bild: 'x', einzug: 0 }]), '[Bild]');
});
test('nach 30 Tagen im Papierkorb wird ein Bild frei, außer es steht noch woanders', async () => {
  const { l, t, uhr } = await neu(), s = l.tue((x) => x.neueSeite({ titel: 'S', rang: 1 })), a = t.neuesBild(s.id, undefined, B), b = t.neuesBild(s.id, undefined, B), c = t.neuesBild(s.id, undefined, { ...B, bild: 'b2' });
  t.loesche(a.id); t.loesche(c.id); assert.equal(l.papierkorb().zeilen.length, 2); assert.deepEqual([...l.bilder()].sort(), ['b1', 'b2']); uhr.t += 31 * 864e5; assert.deepEqual(l.raeumeAuf(), ['b2']); assert.deepEqual([...l.bilder()], ['b1']); assert.deepEqual(l.raeumeAuf(), []); assert.equal(l.zeile(b.id).bild, 'b1');
});
