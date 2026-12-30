// Koyomi, Editor: jede Zeile ein eigenes Textfeld. Zeichnet nur, was sich geändert hat, damit Cursor und Tastatur stehen bleiben.
import { ahne, zeichen } from './zeichen.js';
import { leseEingabe, leseGeburtstag, ziele, SPAETER, istFertig, istTag, jahrVon, kennung, lebt, link, naehe, plus, wochentag, glatt } from './kern.js';
import { GROB, el, ohneFokus, schliesse, schwebendes, ziehe, zeigeKalender, zeigeMenue } from './teile.js';

const HAKEN = '<svg viewBox="0 0 22 22" aria-hidden="true"><path d="M6.400 11.400l3.100 3.100 6-6.700"/></svg>';
const APFEL = /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent);
export const befehl = (e) => (APFEL ? e.metaKey && !e.ctrlKey : e.ctrlKey);

export function macheEditor({ wurzel, roller, lager, taten, heute, voll, hinweis, geheZu, neuDarin, beiFokus, rueckgaengig }) {
  let ort = null, oben = [], eigene = [], leerText = '', kopfArt = 'text', phantom = null, menue = null, wandlung = null, weich = false;
  const els = new Map(), tag = () => (istTag(ort) ? ort : null);
  const z = (id) => (id === phantom?.id ? phantom : lager.zeile(id));
  const feld = (id) => els.get(id)?.ta, folge = () => [...wurzel.children].map((e) => e.dataset.id);
  const idVon = (e) => e.target.closest?.('.z')?.dataset.id;

  /* ---------- Zeichnen ---------- */
  function neueZeile(id) {
    const ta = el('textarea', { rows: 1, autocapitalize: 'sentences', enterkeyhint: 'enter', spellcheck: GROB.matches ? 'true' : 'false' }), tx = el('div.tx', {}, ta);
    const k = el('button.k', { role: 'checkbox', html: HAKEN, tabindex: '-1' }), wann = el('span.wann'), griff = el('button.griff', { html: zeichen('griff'), tabindex: '-1', 'aria-label': 'Verschieben oder Menü' });
    const e = el('div.z', { 'data-id': id }, griff, k, tx, wann), o = { e, ta, tx, k, wann, griff }; els.set(id, o); return o;
  }
  const titelVon = (d) => (d.art === 'seite' ? lager.seite(d.ziel)?.titel || (lebt(lager.seite(d.ziel)) ? 'Ohne Titel' : d.text) : d.text), fest = (d) => d?.art === 'seite' || d?.art === 'strich';
  function fuelle(o, d, fremd) {
    const text = titelVon(d), zu = ziele(d).map((x) => lager.seite(x)).filter(lebt), zur = d.art === 'seite' ? zu[0] : null, ks = d.art === 'seite' ? zur?.zeichen || ahne(text) : '';
    if (o.ks !== ks) { o.ks = ks; o.k.innerHTML = ks ? zeichen(ks) : HAKEN; o.k.setAttribute('role', ks ? 'link' : 'checkbox'); }
    const ph = d === phantom, fertig = d.art === 'aufgabe' && istFertig(d, tag());
    const klasse = `z ${d.art}${d.einzug ? ` e${d.einzug}` : ''}${fertig ? ' fertig' : ''}${ph ? ' phantom' : ''}${fremd ? ' fremd' : ''}${ph && !eigene.length && !oben.length ? ' erste' : ''}`;
    for (const x of ['neu', 'zieht']) if (o.e.classList.contains(x)) o.e.classList.toggle(x, true);
    const extra = ['neu', 'zieht'].filter((x) => o.e.classList.contains(x)).join(' '); if (o.klasse !== klasse) { o.e.className = `${klasse} ${extra}`.trim(); o.klasse = klasse; }
    if (o.ta.value !== text) o.ta.value = text; o.tx.dataset.t = o.ta.value;
    o.ta.readOnly = fest(d); o.ta.placeholder = ph ? leerText : { titel: 'Überschrift', unter: 'Zwischenüberschrift' }[d.art] || '';
    o.ta.setAttribute('aria-label', { aufgabe: 'Aufgabe', text: 'Text', titel: 'Überschrift', unter: 'Zwischenüberschrift', liste: 'Listenpunkt', seite: `Seite ${text}, öffnen`, strich: 'Trennlinie' }[d.art]);
    if (ks) o.k.removeAttribute('aria-checked'); else o.k.setAttribute('aria-checked', String(fertig)); o.k.setAttribute('aria-label', ks ? `${text} öffnen` : `Erledigt: ${d.text || 'leere Aufgabe'}`);
    const seite = fremd && !istTag(d.ort) ? lager.seite(d.ort) : null, url = link(d.text), w = [];
    if (seite || (fremd && d.ort === SPAETER)) w.push(['seite', seite?.titel || 'Seite', '']); else if (d.tag) w.push(['tag', naehe(d.tag, heute()), 'kalender']);
    if (d.jaehrlich) w.push(['jaehrlich', d.geboren && istTag(ort) && jahrVon(ort) > d.geboren ? `wird ${jahrVon(ort) - d.geboren}` : 'Jedes Jahr', '']); else if (d.von && jahrVon(d.von) !== jahrVon(ort || '0')) w.push(['von', `Aus ${jahrVon(d.von)}`, '']);
    if (d.art !== 'seite') for (const s of zu) if (s.id !== ort) w.push(['ziel', glatt(d.text).includes(glatt(s.titel)) ? '' : s.titel || 'Ohne Titel', s.zeichen || ahne(s.titel), s.id, s.titel || 'Ohne Titel']);
    if (url) w.push(['link', '', 'offen']);
    if (geburtstag(d)) w.push(['geburtstag', 'Jedes Jahr', 'heute']);
    const an = angebot(d, fremd); if (an) w.push(['angebot', naehe(an.tag, heute()), 'rechts']);
    const wie = JSON.stringify([w, url]); if (o.wie !== wie) { o.wie = wie; o.wann.replaceChildren(...w.map(([was, text, bild, zielId, zielName]) => el(`button.${was}`, { 'data-was': was, 'data-ziel': zielId || null, tabindex: '-1', 'aria-label': was === 'link' ? 'Link öffnen' : was === 'ziel' ? `Seite ${zielName} öffnen` : text }, text, bild ? el('i', { html: zeichen(bild) }) : null))); }
  }
  /** Endet eine Aufgabe auf „morgen“ oder „am 12. März“, bietet die Zeile den Tag an. Sie zieht nie von selbst um. */
  function angebot(d, fremd) {
    if (fremd || d === phantom || d.art !== 'aufgabe' || d.fertig || d.tag || d.jaehrlich) return null;
    const g = leseEingabe(d.text, heute()); return g.tag && g.tag !== ort ? g : null;
  }
  /** „Geburtstag: 14. März 1994“ auf der Seite eines Menschen: auf Wunsch jedes Jahr am Tag selbst. */
  function geburtstag(d) {
    if (d === phantom || d.ort !== ort || istTag(ort) || ort === SPAETER || !/^geburtstag/i.test(d.text) || !lager.seite(ort)?.titel || lager.seite(ort).vorlage || taten.hatGeburtstag(ort)) return null;
    return leseGeburtstag(d.text, heute());
  }
  function nimmAn(id) {
    const g = angebot(lager.zeile(id)); if (!g) return false; const weiter = istTag(ort) || ort === SPAETER ? nachbar(id, 1) : id; taten.aufTag(id, g.tag, g.text);
    if (weiter !== id) hinweis(`Liegt auf ${naehe(g.tag, heute()).replace(/^(Heute|Morgen)$/, (x) => x.toLowerCase())}`, { name: 'Rückgängig', tut: rueckgaengig }); fokussiere(weiter); return true;
  }
  function zeichne() {
    if (!ort) return;
    const leer = !eigene.length && !oben.length;
    if (!phantom || lebt(lager.zeile(phantom.id)) || lager.zeile(phantom.id)) phantom = null;
    phantom ??= { id: kennung(), ort, art: leer ? kopfArt : ort === SPAETER ? 'aufgabe' : 'text', text: '', einzug: 0, fertig: null };
    if (document.activeElement !== feld(phantom.id)) phantom.art = leer ? kopfArt : ort === SPAETER ? 'aufgabe' : 'text';
    const liste = [...oben.map((d) => [d, true]), ...eigene.map((d) => [d, false]), [phantom, false]], bleibt = new Set(liste.map(([d]) => d.id));
    for (const [id, o] of els) if (!bleibt.has(id)) { o.e.remove(); els.delete(id); }
    const da = document.activeElement?.closest?.('.z'), hier = da?.parentElement === wurzel ? da : null; // Die Zeile mit dem Cursor bleibt im Dokument, wo sie ist. Umgehängt verlöre sie Fokus und Tastatur.
    liste.forEach(([d, fremd], i) => {
      const o = els.get(d.id) || neueZeile(d.id); fuelle(o, d, fremd);
      if (o.e === hier) while (wurzel.children[i] !== hier) wurzel.append(wurzel.children[i]);
      else if (wurzel.children[i] !== o.e) wurzel.insertBefore(o.e, wurzel.children[i] || null);
    });
  }

  /* ---------- Fokus ---------- */
  function zeigeFeld(ta) {
    const r = ta.getBoundingClientRect(), a = roller.getBoundingClientRect(), o = a.top + 70, u = a.bottom - (GROB.matches ? 70 : 90);
    if (r.bottom > u) roller.scrollTop += r.bottom - u; else if (r.top < o) roller.scrollTop -= o - r.top;
  }
  /* iOS baut die Tastatur um, sobald ein anderes Feld den Fokus bekommt, und verschluckt dabei schnell Getipptes. Deshalb bleibt dort das Feld unter dem Cursor dasselbe und wird zur neuen Zeile. */
  function tausche(alt, neu) {
    const a = els.get(alt), b = els.get(neu); if (!a || !b || a.ta.readOnly || b.ta.readOnly) return false;
    els.set(alt, b); els.set(neu, a); a.e.dataset.id = neu; b.e.dataset.id = alt; zeichne(); b.e.classList.remove('aktiv'); a.e.classList.add('aktiv');
    if (alt !== phantom?.id && !menue) taten.festige(alt); beiFokus(neu); return true;
  }
  function fokussiere(id, pos = null) {
    let ta = feld(id); if (!ta) return false; const da = document.activeElement;
    if (GROB.matches && da !== ta && da?.tagName === 'TEXTAREA' && wurzel.contains(da) && tausche(idVon({ target: da }), id)) ta = da;
    if (document.activeElement !== ta) ta.focus({ preventScroll: true });
    const p = pos == null ? ta.value.length : Math.min(pos, ta.value.length); if (!ta.readOnly) ta.setSelectionRange(p, p); zeigeFeld(ta); return true;
  }
  const dann = (r) => { if (r?.id) fokussiere(r.id, r.pos); };
  const nachbar = (id, um) => { const f = folge(), i = f.indexOf(id) + um; return f[i] ?? null; };
  /** Macht aus der leeren Endzeile eine echte, sobald sie gebraucht wird. */
  function echt(id) { if (id !== phantom?.id) return; const p = phantom; lager.tue((t) => t.neueZeile({ id, ort, art: p.art, text: '', einzug: 0, rang: t.platz(ort) }), { buendel: `t:${id}` }); }

  /* Wo steht der Cursor auf dem Bildschirm? Ein unsichtbarer Zwilling des Feldes misst es. */
  function messe(ta) {
    const s = getComputedStyle(ta), m = el('div.mess'); m.style.cssText = `font:${s.font};letter-spacing:${s.letterSpacing};line-height:${s.lineHeight};width:${ta.clientWidth}px`; m.textContent = `${ta.value}\u200b`; wurzel.append(m);
    const n = m.firstChild, r = document.createRange(), b = m.getBoundingClientRect(), bei = (i) => { r.setStart(n, i); r.setEnd(n, i); const q = r.getClientRects(), k = q[q.length - 1] || b; return { x: k.left - b.left, y: k.top - b.top }; };
    return { bei, weg: () => m.remove() };
  }
  function senkrecht(id, um) {
    const ta = feld(id), m = messe(ta), hier = m.bei(ta.selectionStart), rand = m.bei(um < 0 ? 0 : ta.value.length); m.weg();
    if (Math.abs(hier.y - rand.y) > 4) return false;
    const n = nachbar(id, um); if (!n) return false;
    const nt = feld(n), mm = messe(nt), l = nt.value.length, zeile = mm.bei(um < 0 ? l : 0).y; let best = um < 0 ? l : 0, d = Infinity;
    for (let i = um < 0 ? l : 0; i >= 0 && i <= l; i += um < 0 ? -1 : 1) { const q = mm.bei(i); if (Math.abs(q.y - zeile) > 4) break; if (Math.abs(q.x - hier.x) < d) { d = Math.abs(q.x - hier.x); best = i; } }
    mm.weg(); fokussiere(n, best); return true;
  }

  /* ---------- Menüs ---------- */
  function wann(ids, bei, nachher = () => {}) {
    const h = heute(), erste = lager.zeile([ids].flat()[0]), sa = (6 - wochentag(h) + 7) % 7, auf = (t) => () => { taten.aufTag(ids, t); nachher(t); if (t !== ort) hinweis(`Liegt jetzt auf ${naehe(t, h) === 'Heute' ? 'heute' : naehe(t, h) === 'Morgen' ? 'morgen' : naehe(t, h)}`, { name: 'Rückgängig', tut: rueckgaengig }); };
    zeigeMenue({ bei, titel: 'Wann?', eintraege: [
      { name: 'Heute', bild: 'heute', tut: auf(h) }, { name: 'Morgen', bild: 'rechts', kurz: 'mo di mi do fr sa so'.split(' ')[(wochentag(plus(h, 1)) + 6) % 7].replace(/^./, (c) => c.toUpperCase()), tut: auf(plus(h, 1)) },
      sa > 1 && { name: 'Am Wochenende', bild: 'pflanze', kurz: 'Sa', tut: auf(plus(h, sa)) }, { name: 'Nächste Woche', bild: 'koffer', kurz: 'Mo', tut: auf(plus(h, (8 - wochentag(h)) % 7 || 7)) },
      { name: 'Anderer Tag …', bild: 'kalender', tut: () => zeigeKalender({ bei, tag: erste?.tag || (istTag(erste?.ort) ? erste.ort : h), voll, waehle: (t) => auf(t)() }) },
      null, erste?.tag ? { name: 'Ohne Tag', bild: 'weg', tut: () => taten.ohneTag(erste.id) } : { name: 'Später', bild: 'spaeter', tut: () => { taten.spaeter(ids); nachher(null); hinweis('Liegt jetzt unter Später', { name: 'Rückgängig', tut: rueckgaengig }); } },
    ].filter((x) => x !== false).filter((x) => !(x && x.name === 'Später' && erste?.ort === SPAETER)) });
  }
  const seiten = () => lager.seiten().filter((s) => lebt(s) && !s.vorlage).sort((a, b) => a.rang - b.rang);
  function wohin(id, bei) {
    const l = seiten().filter((s) => s.id !== z(id)?.ort);
    zeigeMenue({ bei, suche: true, titel: 'Auf welche Seite?', eintraege: [...l.map((s) => ({ name: s.titel || 'Ohne Titel', bild: s.zeichen || ahne(s.titel), tut: () => { taten.aufSeite(id, s.id); hinweis(`Liegt jetzt auf „${s.titel || 'Ohne Titel'}“`, { name: 'Rückgängig', tut: rueckgaengig }); } })), l.length ? null : false, { name: 'Neue Seite', bild: 'plus', tut: () => eigeneSeite(id) }].filter((x) => x !== false) });
  }
  /** Aus der Zeile wird eine Seite. Eine leere Zeile öffnet die neue Seite gleich am Titel. */
  function eigeneSeite(id) {
    const leer = !z(id).text.trim(), s = taten.alsSeite(id); if (leer) neuDarin(s.id); else { hinweis(`„${s.titel.slice(0, 40)}“ ist jetzt eine Seite`, { name: 'Öffnen', tut: () => geheZu(s.id) }); if (nachbar(id, 1)) fokussiere(nachbar(id, 1), 0); }
  }
  const arten = (id, mitFokus) => [['aufgabe', 'Aufgabe', '[]', 'aufgabe'], ['text', 'Text', '', 'text'], ['titel', 'Überschrift', '#', 'titel'], ['unter', 'Zwischenüberschrift', '##', 'unter'], ['liste', 'Liste', '-', 'liste'], ['strich', 'Trennlinie', '---', 'strich']].map(([art, name, kurz, bild]) => ({ name, bild, kurz: GROB.matches ? '' : kurz, art, an: !mitFokus && z(id)?.art === art, tut: () => { echt(id); if (art === 'strich' && z(id).text) { const r = taten.teile(id, z(id).text.length); taten.art(r.id, 'strich'); id = r.id; } else taten.art(id, art); if (art === 'strich' && nachbar(id, 1) === phantom?.id) fokussiere(phantom.id); else if (mitFokus) fokussiere(id); } }));
  const mitSeite = (id, mitFokus) => [mitFokus && { name: 'Seite verlinken', bild: 'at', kurz: GROB.matches ? '' : '@', tut: () => { const ta = feld(id), p = ta.selectionStart; ta.focus({ preventScroll: true }); ta.setRangeText(`${p && !/\s$/.test(ta.value.slice(0, p)) ? ' ' : ''}@`, p, p, 'end'); ta.dispatchEvent(new InputEvent('input', { bubbles: true })); } }, { name: (mitFokus ? feld(id).value.replace(/(^|\s)\/[\p{L} ]{0,18}$/u, '') : z(id)?.text || '').trim() ? 'Eigene Seite daraus' : 'Neue Seite', bild: 'blatt', tut: () => { echt(id); eigeneSeite(id); } }, ...(z(id)?.art === 'seite' ? [] : ziele(z(id)).map((x, i, l) => ({ name: l.length > 1 ? `„${lager.seite(x)?.titel || 'Ohne Titel'}“ lösen` : 'Verknüpfung lösen', bild: 'weg', tut: () => taten.loese(id, x) })))].filter(Boolean);
  const einsetzen = (id, v) => { echt(id); const r = taten.setzeEin(id, v.id); if (r.seite) neuDarin(r.seite); else fokussiere(r.id, r.pos); };
  const mitVorlage = (id, bei, einzeln) => (einzeln ? taten.vorlagen().map((v) => ({ name: v.titel, bild: v.zeichen || ahne(v.titel), kurz: 'Vorlage', tut: () => einsetzen(id, v) })) : [{ name: 'Vorlage …', bild: 'blatt', tut: () => zeigeMenue({ bei: bei(), titel: 'Vorlage', eintraege: taten.vorlagen().map((v) => ({ name: v.titel, bild: v.zeichen || ahne(v.titel), kurz: v.fuer === 'seite' ? 'Seite' : '', tut: () => einsetzen(id, v) })) }) }]);
  const wege = (id, bei) => [
    { name: 'Wann …', bild: 'kalender', kurz: APFEL && !GROB.matches ? '⌘D' : '', tut: () => { echt(id); wann(id, bei()); } }, { name: 'Auf eine Seite legen …', bild: 'rechts', tut: () => { echt(id); wohin(id, bei()); } },
    istTag(z(id)?.ort) && { name: 'Jedes Jahr', bild: 'heute', an: !!z(id)?.jaehrlich, tut: () => { echt(id); hinweis(taten.jaehrlich(id) ? 'Kommt jetzt jedes Jahr an diesem Tag wieder' : 'Kommt nicht mehr jedes Jahr wieder'); } },
    { name: 'In einem Jahr', bild: 'rechts', tut: () => { echt(id); const t = taten.inEinemJahr(id); hinweis(`Liegt jetzt auf ${naehe(t, heute())}`, { name: 'Rückgängig', tut: rueckgaengig }); } },
  ].filter(Boolean);
  function loesche(id) { const davor = nachbar(id, -1), offenbar = document.activeElement === feld(id); if (offenbar && davor) fokussiere(davor); if (id === phantom?.id) return; taten.loesche(id); hinweis('Gelöscht', { name: 'Rückgängig', tut: rueckgaengig }); }
  function zeilenMenue(id, bei) {
    if (id === phantom?.id) return;
    const o = els.get(id); o.e.classList.add('gemeint');
    if (z(id).art === 'seite') { zeigeMenue({ bei, titel: 'Seite', zu: () => o.e.classList.remove('gemeint'), eintraege: [{ name: 'Öffnen', bild: 'offen', tut: () => oeffne(id) }, { name: 'Auf eine Seite legen …', bild: 'rechts', tut: () => wohin(id, bei) }, { name: 'In Text verwandeln', bild: 'text', tut: () => { taten.art(id, 'text'); taten.loese(id); } }, null, { name: 'Hier entfernen', bild: 'weg', tut: () => { taten.loesche(id); hinweis('Entfernt. Die Seite selbst bleibt.', { name: 'Rückgängig', tut: rueckgaengig }); } }] }); return; }
    zeigeMenue({ bei, titel: 'Zeile', zu: () => o.e.classList.remove('gemeint'), eintraege: [...wege(id, () => bei), null, ...arten(id).filter((a) => a.art !== 'strich' && z(id).art !== 'strich'), null, ...(z(id).art === 'strich' ? [] : [...mitSeite(id), null]), { name: 'Löschen', bild: 'korb', schlimm: true, tut: () => loesche(id) }] });
  }

  const oeffne = (id) => { const d = z(id); if (lebt(lager.seite(d?.ziel))) geheZu(d.ziel); else hinweis('Diese Seite gibt es nicht mehr'); };

  /* „/“ öffnet das Menü an der Schreibstelle, Weitertippen filtert. „@“ sucht eine Seite. */
  function schraeg(id) {
    const ta = feld(id), vor = ta.value.slice(0, ta.selectionStart), at = vor.match(/(^|\s)@(|\p{L}[^@\n]{0,28}|\d[^@\n]{0,28})$/u), m = at || vor.match(/(^|\s)\/([\p{L} ]{0,18})$/u);
    if (!m || fest(z(id))) { if (menue) { menue = null; schliesse('leer'); } return; }
    const ab = ta.selectionStart - m[2].length - 1, frage = glatt(m[2].trim());
    const stelle = () => { const mm = messe(ta), p = mm.bei(Math.min(ab, ta.value.length)), r = ta.getBoundingClientRect(); mm.weg(); return { left: r.left + p.x, right: r.left + p.x, top: r.top + p.y, bottom: r.top + p.y + 26 }; };
    const putze = (x) => x && { ...x, tut: () => { menue = null; const t = ta.value.slice(0, ab).replace(/\s$/, '') + ta.value.slice(ab + 1 + m[2].length); echt(id); taten.schreib(id, t, ab); zeichne(); x.tut(); } };
    if (at) {
      const treffer = seiten().filter((s) => s.id !== ort && s.titel && glatt(s.titel).includes(frage)).sort((a, b) => glatt(b.titel).startsWith(frage) - glatt(a.titel).startsWith(frage)).slice(0, 7), roh = m[2].trim();
      const nimm = (hole) => () => { menue = null; const t = ta.value.slice(0, ab) + ta.value.slice(ab + 1 + m[2].length); echt(id); fokussiere(id, taten.verknuepfe(id, t, hole(), ab)); };
      const l = [...treffer.map((s) => ({ name: s.titel, bild: s.zeichen || ahne(s.titel), tut: nimm(() => s.id) })), roh && !/\s/.test(m[2]) && !treffer.some((s) => glatt(s.titel) === frage) && { name: `Neue Seite „${roh}“`, bild: 'plus', tut: nimm(() => taten.seiteNamens(roh).id) }].filter(Boolean);
      if (!l.length) { if (menue) { menue = null; schliesse('leer'); } } else if (menue) menue.fuelle(l); else menue = zeigeMenue({ bei: stelle(), eintraege: l, fremd: true, titel: 'Seite verlinken', zu: () => { menue = null; } });
      return;
    }
    const alle = [...arten(id, true), null, ...mitSeite(id, true), ...mitVorlage(id, stelle, !!frage), null, ...wege(id, stelle)].map(putze), liste = frage ? alle.filter((x) => x && glatt(x.name).split(/\s+/).some((w) => w.startsWith(frage)) || (x && glatt(x.name).startsWith(frage))) : alle;
    if (!liste.length) { if (menue) { menue = null; schliesse('leer'); } return; }
    if (menue) { menue.fuelle(liste); return; }
    menue = zeigeMenue({ bei: stelle(), eintraege: liste, fremd: true, titel: 'Einfügen', zu: () => { menue = null; } });
  }

  /* ---------- Tippen ---------- */
  wurzel.addEventListener('input', (e) => {
    const id = idVon(e); if (!id) return; const ta = e.target, o = els.get(id); let t = ta.value, pos = ta.selectionStart; o.tx.dataset.t = t; wandlung = null; echt(id);
    if (t.includes('\n')) { const alt = lager.zeile(id).text, i = t.indexOf('\n'); if (t.trim().includes('\n')) { ta.value = alt; taten.schreib(id, '', 0); dann(taten.fuegeEin(id, 0, 0, t)); } else { ta.value = t.replace(/\n/g, ''); taten.schreib(id, ta.value, i); dann(taten.teile(id, i, { ort })); } return; }
    if (!e.isComposing && e.inputType?.startsWith('insert')) {
      const d = lager.zeile(id), m = t.slice(0, pos).match(/^(\[ ?\]|\+|-|\*|#{1,3}) $/), art = m && ({ '-': 'liste', '*': 'liste', '+': 'aufgabe' }[m[1]] || ({ '#': 'titel', '##': 'unter', '###': 'unter' }[m[1]] || 'aufgabe'));
      if (art && d.art !== art && d.art !== 'titel' && d.art !== 'unter') { const rest = t.slice(pos); wandlung = { id, text: t, art: d.art, pos }; lager.tue((x) => x.zeile(id, { text: rest, art, ...(art === 'titel' || art === 'unter' ? { einzug: 0 } : {}), ...(art === 'aufgabe' ? {} : { fertig: null }) })); fokussiere(id, 0); return; }
      if (d.art === 'aufgabe' && pos === t.length && /\S\s*>>$/.test(t)) { // „>>“ wie auf Papier: auf den nächsten Tag
        const h = heute(), ziel = istTag(ort) && ort >= h ? plus(ort, 1) : istTag(ort) ? h : plus(h, 1), text = t.replace(/\s*>>$/, ''), weiter = istTag(ort) || ort === SPAETER ? nachbar(id, 1) : id;
        taten.schreib(id, text, text.length); taten.aufTag(id, ziel); hinweis(`Liegt auf ${naehe(ziel, h).replace(/^(Heute|Morgen)$/, (x) => x.toLowerCase())}`, { name: 'Rückgängig', tut: rueckgaengig }); if (weiter) fokussiere(weiter); return;
      }
      if (/^(---|—-|–-)$/.test(t)) { taten.art(id, 'strich'); const n = nachbar(id, 1); if (n) fokussiere(n, 0); return; }
    }
    taten.schreib(id, t, pos); schraeg(id); if (GROB.matches) requestAnimationFrame(() => document.activeElement === ta && zeigeFeld(ta));
  });
  wurzel.addEventListener('compositionend', (e) => { const id = idVon(e); if (id) schraeg(id); });
  wurzel.addEventListener('beforeinput', (e) => {
    const id = idVon(e); if (!id) return;
    if (e.inputType === 'historyUndo' || e.inputType === 'historyRedo') { e.preventDefault(); rueckgaengig(e.inputType === 'historyRedo'); return; }
    if (e.inputType !== 'insertLineBreak' && e.inputType !== 'insertParagraph') return;
    e.preventDefault(); if (menue) { menue.waehle(); return; }
    const ta = e.target; if (id === phantom?.id) { if (phantom.art === 'aufgabe' && !eigene.length) return; echt(id); }
    taten.festige(id); if (fest(lager.zeile(id))) { dann(taten.teile(id, ta.value.length, { ort })); return; }
    dann(taten.teile(id, ta.selectionStart, { bis: ta.selectionEnd, weich, ort }));
  });
  wurzel.addEventListener('paste', (e) => {
    const id = idVon(e), t = e.clipboardData?.getData('text/plain'); if (!id || !t || !t.trim().includes('\n')) return;
    e.preventDefault(); echt(id); dann(taten.fuegeEin(id, e.target.selectionStart, e.target.selectionEnd, t));
  });
  wurzel.addEventListener('keydown', (e) => {
    const id = idVon(e); if (!id || e.target.tagName !== 'TEXTAREA') return; weich = e.shiftKey;
    if (e.isComposing || e.keyCode === 229) return; if (menue?.taste(e)) return;
    const ta = e.target, a = ta.selectionStart, b = ta.selectionEnd, cmd = befehl(e), d = z(id), tue = (fn) => { e.preventDefault(); e.stopPropagation(); fn(); };
    if (e.key === 'Enter' && cmd) return tue(() => { if (d.art === 'seite') oeffne(id); else if (d.art === 'aufgabe' && d.text) hake(id); });
    if (e.key === 'Enter' && ta.readOnly) return tue(() => dann(taten.teile(id, d.text.length, { ort })));
    if (e.key === 'Tab' && !e.altKey) return tue(() => { if (!e.shiftKey && a === ta.value.length && id !== phantom?.id && nimmAn(id)) return; if (id !== phantom?.id) { taten.ruecke(id, e.shiftKey ? -1 : 1); fokussiere(id, a); } });
    if ((e.key === 'ArrowUp' || e.key === 'ArrowDown') && e.altKey && cmd) return tue(() => { taten.hebe(id, e.key === 'ArrowUp' ? -1 : 1); fokussiere(id, a); });
    if (e.key === 'ArrowUp' && !cmd && !e.altKey && !e.shiftKey) { if (senkrecht(id, -1)) e.preventDefault(); return; }
    if (e.key === 'ArrowDown' && !cmd && !e.altKey && !e.shiftKey) { if (senkrecht(id, 1)) e.preventDefault(); return; }
    if (e.key === 'ArrowLeft' && !cmd && !e.altKey && !e.shiftKey && (ta.readOnly || (a === 0 && b === 0))) { const n = nachbar(id, -1); if (n) tue(() => fokussiere(n)); return; }
    if (e.key === 'ArrowRight' && !cmd && !e.altKey && !e.shiftKey && (ta.readOnly || a === ta.value.length)) { const n = nachbar(id, 1); if (n) tue(() => fokussiere(n, 0)); return; }
    if (e.key === 'Backspace' && e.shiftKey && cmd) return tue(() => loesche(id));
    if (e.key === 'Backspace' && wandlung?.id === id && a === 0 && b === 0) return tue(() => { const w = wandlung; wandlung = null; lager.tue((t) => t.zeile(id, { text: w.text, art: w.art })); fokussiere(id, w.pos); });
    if (e.key === 'Backspace' && (ta.readOnly || (a === 0 && b === 0)) && !e.altKey) return tue(() => {
      const davor = nachbar(id, -1);
      if (id === phantom?.id) { if (phantom.art !== 'text') { phantom.art = 'text'; zeichne(); } else if (davor) fokussiere(davor); return; }
      if (ta.readOnly) { if (davor) fokussiere(davor); taten.loesche(id); if (d.art === 'seite') hinweis('Entfernt. Die Seite selbst bleibt.', { name: 'Rückgängig', tut: rueckgaengig }); return; }
      if (davor && !d.einzug && d.art === 'text') fokussiere(davor); // erst den Fokus umsetzen, dann die Zeile entfernen: So bleibt die Tastatur offen
      dann(taten.zurueck(id, davor));
    });
    if (e.key === 'Delete' && ta.readOnly) return tue(() => { const n = nachbar(id, 1); if (n) fokussiere(n, 0); taten.loesche(id); });
    if (e.key === 'Delete' && a === ta.value.length && a === b) { const n = nachbar(id, 1); if (n && n !== phantom?.id && !els.get(n).e.classList.contains('fremd')) tue(() => { const x = lager.zeile(n); if (x.art === 'strich') taten.loesche(n); else if (x.art === 'seite') fokussiere(n); else { lager.tue((t) => { t.zeile(id, { text: d.text + x.text }); t.loesche(n); }); fokussiere(id, a); } }); return; }
    if (e.key.toLowerCase() === 'd' && cmd && !e.shiftKey) return tue(() => { if (id !== phantom?.id && !fest(d)) wann(id, els.get(id).tx); });
    if (e.key === 'Escape') { if (schwebendes()) return tue(() => schliesse('esc')); ta.blur(); }
  });

  /* ---------- Zeigen und Tippen mit Finger oder Maus ---------- */
  function hake(id) { const d = lager.zeile(id); if (!d) return; const an = taten.hake(id, tag()); if (an && navigator.vibrate) navigator.vibrate(8); return an; }
  wurzel.addEventListener('click', (e) => {
    const id = idVon(e); if (!id) return;
    if (e.target.closest('.k')) { if (id === phantom?.id) fokussiere(id); else if (geradeGezogen) return; else if (z(id).art === 'seite') oeffne(id); else hake(id); return; }
    if (z(id)?.art === 'seite' && e.target.closest('.tx')) { oeffne(id); return; }
    const was = e.target.closest('[data-was]')?.dataset.was, d = lager.zeile(id);
    if (was === 'ziel') geheZu(e.target.closest('[data-ziel]').dataset.ziel); else if (was === 'geburtstag') { taten.geburtstag(ort, geburtstag(d)); hinweis('Steht jetzt jedes Jahr an diesem Tag', { name: 'Rückgängig', tut: rueckgaengig }); } else if (was === 'link') window.open(link(d.text), '_blank', 'noopener'); else if (was === 'seite') geheZu(d.ort, { id }); else if (was === 'angebot') nimmAn(id); else if (was === 'tag') wann(id, e.target.closest('[data-was]')); else if (was === 'von') geheZu(d.von); else if (was === 'jaehrlich') zeilenMenue(id, e.target.closest('[data-was]'));
  });
  wurzel.addEventListener('mousedown', (e) => { if (e.target.closest('.angebot') || (e.target.closest('.k') && document.activeElement?.tagName === 'TEXTAREA')) e.preventDefault(); }); // sonst verlöre die Zeile den Fokus: Das Angebot wäre weg, und auf dem iPhone ginge die Tastatur zu
  let geradeGezogen = false;
  wurzel.addEventListener('pointerdown', (e) => {
    const id = idVon(e), griff = e.target.closest('.griff'), k = e.target.closest('.k'); geradeGezogen = false;
    if (k && document.activeElement?.tagName === 'TEXTAREA') e.preventDefault(); // Abhaken lässt Cursor und Tastatur, wo sie sind
    if (!id || id === phantom?.id || e.button || !(griff || (k && e.pointerType !== 'mouse'))) return;
    if (griff) e.preventDefault();
    const o = els.get(id), fremd = o.e.classList.contains('fremd'), x0 = e.clientX, y0 = e.clientY; let los = false, uhr = 0;
    const beginne = (x) => { los = true; geradeGezogen = true; ende(); if (fremd) return; ziehe({ e: x, element: o.e, mit: taten.anhang(id).map((q) => els.get(q.id)?.e).filter(Boolean), liste: () => [...wurzel.children].filter((q) => !q.matches('.fremd,.phantom')), roller, ab: (n) => taten.setze(id, n?.dataset.id ?? null) }); };
    const zug = (x) => { const weit = Math.hypot(x.clientX - x0, x.clientY - y0); if (griff ? weit > 4 : gehalten && weit > 6) beginne(x); else if (!griff && !gehalten && weit > 8) ende(); };
    let gehalten = false; const halt = (x) => { if (gehalten) x.preventDefault(); };
    if (!griff) uhr = setTimeout(() => { gehalten = true; geradeGezogen = true; o.e.classList.add('gemeint'); }, 380);
    const hoch = () => { ende(); if (!los && (griff || gehalten)) zeilenMenue(id, griff || k); };
    const ende = () => { clearTimeout(uhr); o.e.classList.remove('gemeint'); removeEventListener('pointermove', zug); removeEventListener('pointerup', hoch); removeEventListener('pointercancel', ende); removeEventListener('touchmove', halt); };
    addEventListener('pointermove', zug); addEventListener('pointerup', hoch); addEventListener('pointercancel', ende); addEventListener('touchmove', halt, { passive: false });
  });
  wurzel.addEventListener('contextmenu', (e) => { const id = idVon(e); if (!id || GROB.matches && e.target.tagName === 'TEXTAREA') return; if (e.target.tagName === 'TEXTAREA' && (e.target.selectionStart !== e.target.selectionEnd || document.activeElement === e.target)) return; e.preventDefault(); if (!GROB.matches) zeilenMenue(id, { left: e.clientX, right: e.clientX, top: e.clientY, bottom: e.clientY }); });
  wurzel.addEventListener('focusin', (e) => { const id = idVon(e); if (id && e.target.tagName === 'TEXTAREA') { els.get(id).e.classList.add('aktiv'); beiFokus(id); } });
  wurzel.addEventListener('focusout', (e) => { const id = idVon(e); els.get(id)?.e.classList.remove('aktiv'); if (id && id !== phantom?.id && !menue) taten.festige(id); setTimeout(() => { if (!wurzel.contains(document.activeElement)) beiFokus(null); }); });

  return {
    zeige({ ort: o, oben: a, eigene: b, leer, art = 'text' }) {
      if (o !== ort) { if (ort) { const alt = ort; ort = null; taten.fegeEnde(alt); } ort = o; phantom = null; wandlung = null; if (menue) schliesse('weg'); }
      oben = a; eigene = b; leerText = leer; kopfArt = art; zeichne();
    },
    fokussiere, wann, zeilenMenue, hake, fokusEnde: () => fokussiere(phantom.id), get aktiv() { return document.activeElement?.closest?.('.z') && wurzel.contains(document.activeElement) ? idVon({ target: document.activeElement }) : null; },
    /** Knöpfe über der iPhone-Tastatur. */
    leiste() {
      const mit = (fn) => () => { const id = document.activeElement?.closest?.('.z')?.dataset.id; if (id) fn(id, feld(id)); };
      const k = (bild, titel, fn) => ohneFokus(el('button', { html: zeichen(bild), 'aria-label': titel, onclick: mit(fn) }));
      return ohneFokus(el('div.tasten', { role: 'toolbar', 'aria-label': 'Schreiben' },
        k('aufgabe', 'Aufgabe oder Text', (id, ta) => { const p = ta.selectionStart; if (id === phantom?.id) { phantom.art = phantom.art === 'aufgabe' ? 'text' : 'aufgabe'; zeichne(); } else taten.art(id, z(id).art === 'aufgabe' ? 'text' : 'aufgabe'); fokussiere(id, p); }),
        k('raus', 'Ausrücken', (id, ta) => { const p = ta.selectionStart; taten.ruecke(id, -1); fokussiere(id, p); }), k('rein', 'Einrücken', (id, ta) => { const p = ta.selectionStart; taten.ruecke(id, 1); fokussiere(id, p); }),
        k('kalender', 'Wann?', (id) => { if (z(id).text && z(id).art !== 'seite') wann(id, els.get(id).tx); }), k('at', 'Seite verlinken', (id, ta) => { const p = ta.selectionStart; ta.setRangeText(`${p && !/\s$/.test(ta.value.slice(0, p)) ? ' ' : ''}@`, p, ta.selectionEnd, 'end'); ta.dispatchEvent(new InputEvent('input', { bubbles: true })); }), k('schraeg', 'Mehr', (id, ta) => { const p = ta.selectionStart; ta.setRangeText(`${p && !/\s$/.test(ta.value.slice(0, p)) ? ' ' : ''}/`, p, ta.selectionEnd, 'end'); ta.dispatchEvent(new InputEvent('input', { bubbles: true })); }),
        k('zurueck', 'Rückgängig', () => rueckgaengig()), ohneFokus(el('button.fertigKnopf', { onclick: () => document.activeElement.blur() }, 'Fertig'))));
    },
  };
}
