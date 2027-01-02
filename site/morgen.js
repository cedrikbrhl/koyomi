// Koyomi, Journal im Blatt: die Morgen-Abfrage, die Liste der Fragen, eine einzelne Frage und der Rückblick „Was dir guttut“. Was gespeichert und gerechnet wird, steht in journal.js.
import { HOECHSTENS, WORTE, antwort, fragesatz, gehoertZu, rueckblick } from './journal.js';
import { TAEGLICH, TAGE, abstand, datumText, glatt, lebt, plus, wochenstand, wochentag, wochenziel } from './kern.js';
import { el } from './teile.js';
import { zeichen } from './zeichen.js';

/** Der Mond nimmt ab, die Sonne geht auf: Bei Vollmond schläft man schlecht, bei schmaler Sichel sehr gut. Je höher die Sonne, desto besser ging es. Das Wort daneben sagt es genau. */
const svg = (innen) => `<svg viewBox="0 0 34 34" aria-hidden="true">${innen}</svg>`, kreis = (k, cy = 17, r = 14) => `<circle class="${k}" cx="17" cy="${cy}" r="${r}"/>`; let nr = 0;
const mond = (n) => svg((n === 1 ? kreis('v') : `<path class="v" d="M17 3A14 14 0 0 0 17 31A${[7, .01, 7, 10.5][n - 2]} 14 0 0 ${n === 2 ? 0 : 1} 17 3z"/>`) + kreis('l'));
const sonnen = (n) => { const cy = [32, 29, 26, 20.5, 17][n - 1], id = `so${nr++}`, p = (a, r) => `${(17 + r * Math.cos(a)).toFixed(1)} ${(cy + r * Math.sin(a)).toFixed(1)}`, strahlen = n < 5 ? '' : `<path class="l" d="${Array.from({ length: 9 }, (_, i) => Math.PI * (1 + i / 8)).map((a) => `M${p(a, 13)}L${p(a, 16)}`).join('')}"/>`;
  return svg(`<clipPath id="${id}"><rect x="-4" y="-6" width="42" height="33"/></clipPath><g clip-path="url(#${id})">${kreis('v', cy, 9.5)}${kreis('l', cy, 9.5)}${strahlen}</g><path class="l" d="M4 27.3h26"/>`); };
const WAS = { s: { frage: 'Wie hast du geschlafen?', name: 'Schlaf', bild: mond }, b: { frage: 'Wie ging es dir?', name: 'Befinden', bild: sonnen } };
const titel = (text, rechts) => el('div.jt', {}, el('h3', {}, text), rechts);

/** h: was das Blatt bereitstellt (koerper, karte, reihe, zurueck, knopf, halte, blatt(), zu(), macheRing, teil, ringNr, heute(), jetzt als Zeit, hinweis, zurueckTat, zielText). */
export function macheMorgen({ lager, taten, h }) {
  const J = taten.journal, { koerper } = h, auf = (sicht, mehr = {}) => { Object.assign(h.blatt(), mehr, { sicht }); h.blatt().zeichne(); };
  /* ---------- Morgens ---------- */
  function morgen() {
    J.richteEin(); const b = h.blatt(), heute = h.heute(), tag = b.tag ?? heute, gestern = plus(tag, -1), st = new Date().getHours(), gruss = st < 11 ? 'Guten Morgen' : st < 18 ? 'Guten Tag' : 'Guten Abend';
    const stufen = Object.entries(WAS).map(([was, { frage, bild }]) => { const t = gehoertZu(was, tag), wort = el('em', { 'aria-live': 'polite' }), l = WORTE.map((w, i) => el('button', { role: 'radio', 'aria-label': w, html: bild(i + 1), onclick: () => { J.werte(was, t, i + 1); stand(); } }));
      l.forEach((e, i) => e.addEventListener('keydown', (x) => { const um = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[x.key]; if (!um) return; x.preventDefault(); x.stopPropagation(); const n = Math.min(4, Math.max(0, i + um)); if (J.wert(was, t) !== n + 1) J.werte(was, t, n + 1); stand(); l[n].focus(); }));
      return { was, wort, l, t, e: el('div.fr', {}, el('div.kopfz', {}, el('b', {}, frage), wort), el('div.stu', { role: 'radiogroup', 'aria-label': frage }, ...l)) }; });
    const fragen = J.fragen().map((z) => { const k = [['Nein', 0], ['Ja', 1]].map(([t, w]) => el('button', { 'aria-label': `${t}: ${z.text}`, onclick: () => { J.antworte(z.id, gestern, w); stand(); } }, t)), duo = el('small', { hidden: true }, 'aus Duo'); return { id: z.id, k, duo, e: el('div.ja', { role: 'group', 'aria-label': fragesatz(z.text) }, el('span', {}, z.text, duo), el('div.wahl', {}, ...k)) }; });
    const rest = el('button.still', { onclick: () => { J.restNein(gestern); stand(); } }, 'Rest: Nein');
    const stand = () => { for (const { was, wort, l, t } of stufen) { const w = J.wert(was, t); wort.textContent = w ? WORTE[w - 1] : ''; l.forEach((e, i) => { e.setAttribute('aria-checked', String(i + 1 === w)); e.tabIndex = (w ? i + 1 === w : !i) ? 0 : -1; }); }
      let leer = 0; for (const { id, k, duo } of fragen) { const z = lager.zeile(id); if (!lebt(z)) continue; const w = antwort(z, gestern); if (w === null) leer++; k.forEach((e, i) => e.setAttribute('aria-pressed', String(i === w))); duo.hidden = !J.ausDuo(z, gestern); } rest.style.visibility = leer ? '' : 'hidden'; };
    koerper.replaceChildren(h.zurueck(tag === heute ? gruss : datumText(tag), b.vonMorgen ?? null), h.karte(stufen[0].e), titel(`${tag === heute ? 'Gestern' : 'Am Tag davor'}, ${TAGE[wochentag(gestern)]}`, rest),
      h.karte(stufen[1].e, ...fragen.map((x) => x.e), h.reihe('regler', 'Fragen anpassen', '', () => auf('fragen', { vonFragen: 'morgen' }), '.geh')), el('button.fertigj', { onclick: () => { J.schliesseAb(tag); const neu = tag === heute ? J.neues() : null; if (!neu) { weiter(b); return; } J.merkeNeues(neu); auf('neues', { neu, vonMorgen: b.vonMorgen }); } }, 'Fertig')); stand(); b.stand = stand;
  }
  /* ---------- Was gefragt wird ---------- */
  function fragen() {
    J.richteEin(); const b = h.blatt(), liste = el('div'), feld = el('input', { type: 'text', placeholder: 'Suchen oder selbst schreiben', 'aria-label': 'Suchen oder selbst schreiben', autocomplete: 'off', enterkeyhint: 'done', maxlength: 60, oninput: () => h.halte(male), onkeydown: (x) => { if (x.key === 'Enter' && !x.isComposing && feld.value.trim()) { x.preventDefault(); dazu(feld.value); } } });
    const danach = () => { if (h.blatt()?.sicht === 'fragen') h.halte(male); }, sag = (text) => h.hinweis(text, { ...h.zurueckTat, danach });
    const dazu = (text) => { if (J.fragen().length >= HOECHSTENS) { h.hinweis(`Höchstens ${HOECHSTENS}, sonst dauert es morgens zu lang. Nimm erst eine heraus.`, null, 5000); return; } if (J.fragen().some((z) => glatt(z.text) === glatt(text.trim()))) { feld.value = ''; danach(); return; } if (J.fuegeHinzu(text)) { feld.value = ''; danach(); } };
    const zeile = (text, plusZ, tut, innen) => el('div.li', {}, h.knopf(plusZ ? 'plus' : 'minus', `${plusZ ? 'Hinzufügen' : 'Herausnehmen'}: ${text}`, tut, plusZ ? 'pm.p' : 'pm.m'), innen);
    const neu = (text, wie = text) => zeile(text, true, () => dazu(text), el('button.lt', { tabindex: '-1', 'aria-hidden': 'true', onclick: () => dazu(text) }, wie));
    function male() {
      const q = feld.value.trim(), da = J.fragen(), g = J.vorschlaege(q), gibt = [...da.map((z) => z.text), ...g.flatMap((x) => x.texte)].some((t) => glatt(t) === glatt(q)), l = q ? da.filter((z) => glatt(z.text).includes(glatt(q))) : da;
      liste.replaceChildren(...[q && !gibt && h.karte(neu(q, `„${q}“ fragen`)),
        l.length || !q ? [titel('Danach frage ich', el('em', {}, `${da.length} von ${HOECHSTENS}`)), l.length ? h.karte(...l.map((z) => zeile(z.text, false, () => { J.nimmHeraus(z.id); danach(); sag('Herausgenommen'); }, el('button.lt', { onclick: () => auf('eintrag', { id: z.id }) }, z.text, z.ort === TAEGLICH ? ring(z) : null, el('i.pfeil', { html: zeichen('rechts') }))))) : el('p.nichts', {}, 'Noch nichts ausgewählt.')] : null,
        ...g.map((x) => [titel(x.name), h.karte(...x.texte.map((t) => neu(t)))]),
        !q && J.an() && b.vonFragen === 'einstellungen' && h.karte(h.reihe('sonne', J.offen() ? 'Wie war gestern?' : 'Heute ändern', '', () => auf('morgen', { tag: h.heute(), vonMorgen: 'einstellungen' }), '.geh'), h.reihe('herz', 'Was dir guttut', '', () => auf('guttut', { vonGut: 'fragen' }), '.geh')), // ohne Gewohnheiten gibt es den Ring nicht, der sonst dorthin führt
        !q && h.karte(h.reihe(J.an() ? 'verborgen' : 'sonne', J.an() ? 'Journal ausblenden' : 'Journal wieder einblenden', '', () => { J.zeige(!J.an()); danach(); }))].flat().filter(Boolean));
    }
    const ring = (z) => { const r = h.macheRing(8.6); r.setze(h.teil(wochenstand(z, h.heute())), h.ringNr(z.id)); return r.e; };
    koerper.replaceChildren(h.zurueck('Fragen', b.vonFragen ?? 'morgen'), el('label.suchf', {}, el('i', { html: zeichen('suche') }), feld), liste); male();
  }
  /* ---------- Eine Frage ---------- */
  function eintrag() {
    const b = h.blatt(), id = b.id, z = () => lager.zeile(id); if (!lebt(z())) { b.sicht = 'fragen'; fragen(); return; }
    const schalter = (name, klein, an, tut) => { const e = el('button.li.hoch', { role: 'switch', 'aria-checked': String(an()), onclick: () => { tut(!an()); stand(); } }, el('span', {}, name, el('small', {}, klein)), el('i.schalt')); return { e, stand: () => e.setAttribute('aria-checked', String(an())) }; };
    const ringt = () => z().ort === TAEGLICH, wort = el('span', { 'aria-live': 'polite' }), weniger = h.knopf('minus', 'Seltener', () => ziel(-1)), mehr = h.knopf('plus', 'Öfter', () => ziel(1)), zeile = el('div.zielzeile', {}, el('b', {}, 'Ziel'), weniger, wort, mehr);
    const ziel = (um) => { taten.setzeZiel(id, Math.min(7, Math.max(1, wochenziel(z()) + um))); stand(); };
    const frage = schalter('Morgens fragen', fragesatz(z().text), () => !!z().frage, (an) => { if (!J.setzeFrage(id, an)) h.hinweis(`Höchstens ${HOECHSTENS}. Nimm erst eine heraus.`, null, 5000); }), ring = schalter('Ziel mit Ring', 'Zählt in deinen Gewohnheiten', ringt, (an) => J.setzeRing(id, an));
    const stand = () => { if (!lebt(z())) return; frage.stand(); ring.stand(); zeile.hidden = !ringt(); const n = wochenziel(z()); wort.textContent = h.zielText(n); weniger.disabled = n <= 1; mehr.disabled = n >= 7; };
    koerper.replaceChildren(h.zurueck(z().text, 'fragen'), h.karte(frage.e, ring.e, zeile), h.karte(el('button.li.weg', { onclick: () => { J.entferne(id); auf('fragen'); h.hinweis('Entfernt', { ...h.zurueckTat, danach: () => { if (h.blatt()?.sicht === 'fragen') h.blatt().zeichne(); } }); } }, 'Entfernen')), el('p.fuszn', {}, 'Was du schon eingetragen hast, bleibt erhalten.')); stand();
  }
  /* ---------- Was dir guttut ---------- */
  const stufe = (d) => Math.abs(d).toFixed(1).replace('.', ',');
  function satz(x, was) {
    const wie = x.diff > 0 ? 'besser' : 'schlechter', tage = ` ${x.ja} von ${x.tage} Tagen.`; if (Math.abs(x.diff) < .1) return `Bisher kein Unterschied.${tage}`;
    return `${was === 's' ? 'Danach war dein Schlaf' : 'An solchen Tagen ging es dir'} im Schnitt etwa ${stufe(x.diff)} ${stufe(x.diff) === '1,0' ? 'Stufe' : 'Stufen'} ${wie}.${tage}`;
  }
  const balken = (x, was) => { const i = el('i'), w = Math.min(48, Math.max(2, Math.abs(x.diff) * 32)); i.style.cssText = x.diff > 0 ? `left:50%;width:${w}%;--bf:var(--r2)` : `right:50%;width:${w}%;--bf:var(--r1)`; return el('div.befund', {}, el('b', {}, x.z.text), el('div.mitte', { 'aria-hidden': 'true' }, i), el('p', {}, satz(x, was))); };
  /** Nach „Fertig“, einmal: Etwas ist zum ersten Mal deutlich geworden. */
  function neues() {
    const b = h.blatt(), { was, x } = b.neu; koerper.replaceChildren(h.zurueck('Neu aufgefallen', b.vonMorgen ?? null), h.karte(balken(x, was)), el('p.fuszn', {}, 'Zeigt, was zusammen vorkommt. Woran es liegt, weißt du besser.'), el('button.fertigj', { onclick: () => weiter(b) }, 'Fertig'));
  }
  const weiter = (b) => { if (b.vonMorgen) auf(b.vonMorgen); else h.zu(); };
  function guttut() {
    const b = h.blatt(), liste = el('div'), wahl = Object.entries(WAS).map(([was, { name }]) => el('button', { role: 'tab', onclick: () => { b.was = was; h.halte(male); } }, name));
    function male() {
      const was = b.was ?? 's', r = rueckblick(lager.zeilen(), J.fragen(), was, h.heute()), von = (s) => r.filter((x) => x.s === s); wahl.forEach((e, i) => e.setAttribute('aria-selected', String(Object.keys(WAS)[i] === was)));
      const teil = (name, l, art, klasse = '') => (l.length ? [titel(name), el(`div.karte${klasse}`, {}, ...l.map(art))] : []);
      liste.replaceChildren(...teil('Deutlich', von('auffaellig'), (x) => balken(x, was)), ...teil('Bisher, kann Zufall sein', von('unklar'), (x) => balken(x, was), '.bis'), ...teil('Sammelt noch', von('sammelt'), (x) => el('div.ja', {}, el('span', {}, x.z.text, el('small', {}, x.fehlt)))), r.length ? '' : el('p.nichts', {}, 'Noch keine Fragen ausgewählt.'), el('p.fuszn', {}, 'Zeigt, was zusammen vorkommt. Woran es liegt, weißt du besser.'));
    }
    koerper.replaceChildren(h.zurueck('Was dir guttut', b.vonGut ?? 'ringe'), el('div.segm', { role: 'tablist' }, ...wahl), liste); male();
  }
  const zumMorgen = (text) => h.reihe('sonne', text, '', () => auf('morgen', { tag: h.heute(), vonMorgen: 'ringe' }), '.geh');
  /** Im Blatt der Gewohnheiten ganz oben, solange gestern noch offen ist. */
  const frage = () => (J.offen() ? [h.karte(zumMorgen('Wie war gestern?'))] : []);
  /** Im Blatt der Gewohnheiten: die letzten 14 Tage. Ein Tag öffnet sich zum Nachtragen. */
  function wieEsGing() {
    if (!J.an()) return [];
    const heute = h.heute(), tage = Array.from({ length: 14 }, (_, i) => plus(heute, i - 13)), wert = (was, t) => J.wert(was, gehoertZu(was, t)), sag = (was, t) => { const w = wert(was, t); return `${was === 'b' ? 'Befinden am Tag davor' : 'Schlaf'} ${w ? WORTE[w - 1] : 'keine Angabe'}`; };
    const verlauf = tage.some((t) => wert('s', t) || wert('b', t)) ? el('div.vl', {}, el('div', {}, ...Object.values(WAS).map((w) => el('span', {}, w.name))), ...tage.map((t) => el('button', { 'aria-label': `${datumText(t)}: ${sag('s', t)}, ${sag('b', t)}`, onclick: () => auf('morgen', { tag: t, vonMorgen: 'ringe' }) }, ...Object.keys(WAS).map((was) => { const w = wert(was, t), i = el(`i${w ? '' : '.k'}`); if (w) { i.style.height = `${w * 20}%`; i.style.setProperty('--w', `var(--w${w})`); } return el('span', {}, i); })))) : null;
    return [titel('Wie es dir ging'), h.karte(verlauf, J.offen() ? null : zumMorgen('Heute ändern'), h.reihe('herz', 'Was dir guttut', '', () => auf('guttut', { vonGut: 'ringe' }), '.geh'))];
  }
  return { sichten: { morgen, fragen, eintrag, guttut, neues }, wieEsGing, frage };
}
export const MORGEN_SICHTEN = ['morgen', 'fragen', 'eintrag', 'guttut', 'neues'];
