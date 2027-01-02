// Koyomi, Editor: jede Zeile ein eigenes Textfeld. Zeichnet nur, was sich geändert hat, damit Cursor und Tastatur stehen bleiben.
import { ahne, marke, zeichen } from './zeichen.js';
import { nurBilder, waehleBilder, zeigeGross } from './bilder.js';
import { alsBlattzeile, ordnung, TAGE, datumText, leseEingabe, ziele, SPAETER, istFertig, istTag, jahrVon, kennung, lebt, link, naehe, plus, seitenwahl, wochentag, glatt, tagWort } from './kern.js';
import { GROB, RUHIG, el, gleitend, ohneFokus, schliesse, schwebendes, umschalt, unterkante, ziehe, zeigeKalender, zeigeMenue } from './teile.js';

const HAKEN = '<svg viewBox="0 0 22 22" aria-hidden="true"><path d="M6.400 11.400l3.100 3.100 6-6.700"/></svg>';
const APFEL = /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent);
export const befehl = (e) => (APFEL ? e.metaKey && !e.ctrlKey : e.ctrlKey);

export function macheEditor({ wurzel, roller, lager, taten, heute, voll, hinweis, geheZu, neuDarin, beiFokus, rueckgaengig, nachOben = () => false, zeigeTag = () => {}, bilder }) {
  let ort = null, oben = [], eigene = [], leerText = '', kopfArt = 'text', phantom = null, oberes = null, trenn = null, menue = null, wandlung = null, weich = false, frisch = new Set(), abbruch = null, ebenZu = false, eingesetzt = null, nachPos = null;
  const els = new Map(), tag = () => (istTag(ort) ? ort : null);
  /* Leere Zeilen, die nur zum Hineinschreiben da sind: `phantom` am Ende, auf einem Tag dazu `oberes` unter den Aufgaben. `trenn` ist die Zeile, unter der es steht. */
  const leerzeile = (id) => (id && (id === phantom?.id ? phantom : id === oberes?.id ? oberes : null));
  const z = (id) => leerzeile(id) || lager.zeile(id);
  const feld = (id) => els.get(id)?.ta, folge = () => [...wurzel.children].map((e) => e.dataset.id);
  const idVon = (e) => e.target.closest?.('.z')?.dataset.id;

  /* ---------- Zeichnen ---------- */
  function neueZeile(id) {
    const ta = el('textarea', { rows: 1, autocapitalize: 'sentences', enterkeyhint: 'enter', spellcheck: GROB.matches ? 'true' : 'false' }), verweis = el('div.verweis', { 'aria-hidden': 'true', hidden: true }), tx = el('div.tx', {}, verweis, ta);
    const k = el('button.k', { role: 'checkbox', html: HAKEN, tabindex: '-1' }), wann = el('span.wann'), griff = el('button.griff', { html: zeichen('griff'), tabindex: '-1', 'aria-label': 'Verschieben oder Menü' }), tilge = el('button.tilge', { html: zeichen('korb'), tabindex: '-1', 'aria-label': 'Löschen', title: 'Löschen' });
    const e = el('div.z', { 'data-id': id }, griff, k, tx, wann, tilge), o = { e, ta, tx, k, wann, griff, verweis }; els.set(id, o); return o;
  }
  const titelVon = (d) => (d.art === 'seite' ? lager.seite(d.ziel)?.titel || (lebt(lager.seite(d.ziel)) ? 'Ohne Titel' : d.text) : d.text), fest = (d) => ['seite', 'strich', 'bild'].includes(d?.art);
  function fuelle(o, d, fremd) {
    const text = titelVon(d), zu = ziele(d).map((x) => lager.seite(x)).filter(lebt), zur = d.art === 'seite' ? zu[0] : null, ks = d.art === 'seite' ? zur?.zeichen || ahne(text) : '';
    if (o.ks !== ks) { o.ks = ks; o.k.innerHTML = ks ? marke(ks) : HAKEN; o.k.setAttribute('role', ks ? 'link' : 'checkbox'); }
    const ph = !!leerzeile(d.id), fertig = d.art === 'aufgabe' && istFertig(d, tag());
    const klasse = `z ${d.art}${d.einzug ? ` e${d.einzug}` : ''}${fertig ? ' fertig' : ''}${ph ? ' phantom' : ''}${fremd ? ' fremd' : ''}${ph && !oberes && !eigene.length && !oben.length ? ' erste' : ''}${ph && oberes ? ' stelle' : ''}`;
    const extra = ['neu', 'zieht', 'aktiv', 'gemeint'].filter((x) => o.e.classList.contains(x)).join(' '); if (o.klasse !== klasse) { o.e.className = `${klasse} ${extra}`.trim(); o.klasse = klasse; }
    if (o.ta.value !== text) o.ta.value = text; o.tx.dataset.t = o.ta.value; unterstreiche(o, text, d.art === 'seite' || d.art === 'bild' ? [] : zu.filter((s) => s.id !== ort && s.titel.trim()));
    o.ta.readOnly = fest(d); o.ta.placeholder = ph ? (!oberes ? leerText : d === oberes ? 'Neue Aufgabe' : 'Neue Notiz') : { titel: 'Überschrift', unter: 'Zwischenüberschrift' }[d.art] || '';
    o.ta.setAttribute('aria-label', { aufgabe: 'Aufgabe', text: 'Notiz', titel: 'Überschrift', unter: 'Zwischenüberschrift', liste: 'Listenpunkt', seite: `Seite ${text}, öffnen`, strich: 'Trennlinie', bild: 'Bild' }[d.art]); bildIn(o, d);
    if (ks) o.k.removeAttribute('aria-checked'); else o.k.setAttribute('aria-checked', String(fertig)); o.k.setAttribute('aria-label', ks ? `${text} öffnen` : `Erledigt: ${d.text || 'leere Aufgabe'}`);
    const seite = fremd && !istTag(d.ort) ? lager.seite(d.ort) : null, url = link(d.text), w = [];
    if (seite || (fremd && d.ort === SPAETER)) w.push(['seite', seite?.titel || 'Seite', '']); else if (d.tag) w.push(['tag', naehe(d.tag, heute()), 'kalender']);
    if (d.jaehrlich) w.push(['jaehrlich', 'Jedes Jahr', '']); else if (d.von && jahrVon(d.von) !== jahrVon(ort || '0')) w.push(['von', `Aus ${jahrVon(d.von)}`, '']);
    if (d.art !== 'seite') for (const s of zu) if (s.id !== ort) w.push(['ziel', glatt(d.text).includes(glatt(s.titel)) ? '' : s.titel || 'Ohne Titel', s.zeichen || ahne(s.titel), s.id, s.titel || 'Ohne Titel']);
    if (url) w.push(['link', '', 'offen']);
    const an = angebot(d, fremd); o.e.classList.toggle('frisch', frisch.has(d.id)); if (an) w.push(['angebot', naehe(an.tag, heute()), 'rechts']);
    const wie = JSON.stringify([w, url]); if (o.wie !== wie) { o.wie = wie; o.wann.replaceChildren(...w.map(([was, text, bild, zielId, zielName]) => el(`button.${was}`, { 'data-was': was, 'data-ziel': zielId || null, tabindex: '-1', 'aria-label': was === 'link' ? 'Link öffnen' : was === 'ziel' ? `Seite ${zielName} öffnen` : text }, text, bild ? el('i', { html: zeichen(bild) }) : null))); }
  }
  /** Der Platz des Bildes steht schon fest, bevor es geladen ist: So springt darunter nichts. */
  function bildIn(o, d) {
    if (d.art !== 'bild') { if (o.foto) { o.foto.remove(); o.foto = null; } return; }
    if (o.foto?.dataset.bild === d.bild) return; o.foto?.remove(); const b = d.breite || 4, h = d.hoehe || 3;
    o.foto = el('div.foto', { 'aria-hidden': 'true', style: `--b:${d.breite || 1200}px;--v:${(b / h).toFixed(4)}` }); o.tx.append(o.foto); bilder.zeige(o.foto, d.bild);
  }
  const gross = (id) => zeigeGross(bilder.adresse(z(id).bild), () => { if (!GROB.matches && lager.zeile(id)) fokussiere(id, 0); });
  /** Legt Bilddateien unter `nachId` ab, ohne Angabe ganz unten. */
  async function fuegeBilder(dateien, nachId) {
    const wo = ort, l = [...dateien].filter((d) => d.type.startsWith('image/') || /\.(hei[cf]|jpe?g|png|webp|gif|avif)$/i.test(d.name)); if (!l.length) { hinweis('Hier lassen sich nur Bilder einfügen'); return; }
    let nach = lager.zeile(nachId) ? nachId : undefined, schief = 0;
    for (const datei of l) try { const b = await bilder.nimm(datei); nach = taten.neuesBild(wo, lager.zeile(nach) ? nach : undefined, b).id; } catch { schief++; }
    if (schief) hinweis(l.length > 1 ? `${schief} von ${l.length} Bildern ließen sich nicht einfügen` : 'Dieses Bild lässt sich nicht einfügen'); if (!lager.zeile(nach) || ort !== wo || nach === nachId) return;
    if (GROB.matches) els.get(nach)?.e.scrollIntoView({ block: 'nearest', behavior: RUHIG.matches ? 'auto' : 'smooth' }); else fokussiere(nach, 0);
  }
  const waehleBild = (id) => { if (GROB.matches) document.activeElement?.blur?.(); waehleBilder((l) => fuegeBilder(l, id)); }; // ohne Fokus stünde die Leiste der Tastatur sonst allein im Bild
  /** Namen verlinkter Seiten sind im Text unterstrichen. Eine Lage hinter dem Textfeld zeichnet den Strich, denn im Feld selbst geht das nicht. */
  function unterstreiche(o, text, l) {
    const klein = text.toLowerCase(), stellen = []; for (const s of l) { const n = s.titel.trim().toLowerCase(); for (let i = klein.indexOf(n); i >= 0; i = klein.indexOf(n, i + n.length)) stellen.push([i, i + n.length, s.id]); }
    const wie = stellen.length ? JSON.stringify([text, stellen]) : ''; if (o.vw === wie || (!o.vw && !wie)) return; o.vw = wie; o.verweis.hidden = !wie; if (!wie) { o.verweis.replaceChildren(); return; }
    const teile = []; let da = 0; for (const [a, b, id] of stellen.sort((x, y) => x[0] - y[0] || y[1] - x[1])) if (a >= da) { teile.push(text.slice(da, a), el('u', { 'data-ziel': id }, text.slice(a, b))); da = b; }
    o.verweis.replaceChildren(...teile, `${text.slice(da)}\u200b`);
  }
  /** Welcher Seitenname steht unter dem Finger? Nur in Zeilen, in denen man gerade nicht schreibt. */
  function nameBei(e, x, y, luft = 0) {
    if (e.target.tagName !== 'TEXTAREA' || document.activeElement === e.target) return null; const o = els.get(idVon(e)); if (!o?.vw) return null;
    for (const u of o.verweis.children) for (const r of u.getClientRects()) if (x >= r.left - luft && x <= r.right + luft && y >= r.top - luft && y <= r.bottom + luft) return u; return null;
  }
  const verweisBei = (...a) => nameBei(...a)?.dataset.ziel ?? null;
  /** Endet eine Aufgabe auf „morgen“ oder „am 12. März“, bietet die Zeile den Tag an. Sie zieht nie von selbst um. */
  function angebot(d, fremd) {
    if (fremd || leerzeile(d.id) || d.art !== 'aufgabe' || d.fertig || d.tag || d.jaehrlich) return null;
    const g = leseEingabe(d.text, heute()); return g.tag && g.tag !== ort ? g : null;
  }
  /** Auf einer Seite bleibt die Aufgabe stehen und bekommt nur einen Tag, sonst zieht sie um. */
  const verschoben = (t) => (istTag(ort) || ort === SPAETER ? `Auf ${tagWort(t, heute())} verschoben` : `Eingetragen für ${tagWort(t, heute())}`);
  function nimmAn(id) {
    const g = angebot(lager.zeile(id)); if (!g) return false; const weiter = istTag(ort) || ort === SPAETER ? nachbar(id, 1) : id; taten.aufTag(id, g.tag, g.text);
    if (weiter !== id) hinweis(verschoben(g.tag), { name: 'Rückgängig', tut: rueckgaengig }); fokussiere(weiter); return true;
  }
  /* Verschwindet die Zeile mit dem Cursor, meldet der Browser mitten im Zeichnen den verlorenen Fokus, und das kann wieder zeichnen wollen. Dann lieber gleich danach noch einmal. */
  let malt = false, nochmal = false;
  function zeichne() { if (malt) { nochmal = true; return; } malt = true; try { do { nochmal = false; male(); } while (nochmal); } finally { malt = false; } }
  function male() {
    if (!ort) return;
    const leer = !eigene.length && !oben.length;
    if (!phantom || lager.zeile(phantom.id)) phantom = null; if (!istTag(ort) || (oberes && lager.zeile(oberes.id))) oberes = null;
    const weiter = istTag(ort) ? 'text' : leer ? kopfArt : ort === SPAETER ? 'aufgabe' : 'text';
    phantom ??= { id: kennung(), ort, art: weiter, text: '', einzug: 0, fertig: null };
    if (document.activeElement !== feld(phantom.id)) phantom.art = weiter;
    /* Ein Tag hat zwei Bereiche: oben die Aufgaben, unter der Linie die Notizen. Jeder endet mit einer Zeile, die sagt, was dort hinkommt. */
    if (istTag(ort)) { oberes ??= { id: kennung(), ort, art: 'aufgabe', text: '', einzug: 0, fertig: null }; trenn = ordnung(eigene).nach; } else trenn = null;
    const ab = oberes ? eigene.findIndex((d) => d.id === trenn) + 1 : eigene.length;
    const liste = ganz ? oben.map((d) => [d, true]) : [...oben.map((d) => [d, true]), ...eigene.slice(0, ab).map((d) => [d, false]), ...(oberes ? [[oberes, false]] : []), ...eigene.slice(ab).map((d) => [d, false]), [phantom, false]], bleibt = new Set(liste.map(([d]) => d.id));
    for (const [id, o] of els) if (!bleibt.has(id)) { els.delete(id); o.e.remove(); }
    const da = document.activeElement?.closest?.('.z'), hier = da?.parentElement === wurzel ? da : null; // Die Zeile mit dem Cursor bleibt im Dokument, wo sie ist. Umgehängt verlöre sie Fokus und Tastatur.
    liste.forEach(([d, fremd], i) => {
      const o = els.get(d.id) || neueZeile(d.id); fuelle(o, d, fremd);
      if (o.e === hier) while (wurzel.children[i] !== hier) wurzel.append(wurzel.children[i]);
      else if (wurzel.children[i] !== o.e) wurzel.insertBefore(o.e, wurzel.children[i] || null);
    });
  }

  /* ---------- Alles auf einmal ---------- */
  /* Sonst ist jede Zeile ein eigenes Feld, und darüber hinaus lässt sich nichts markieren. Hier stehen alle in einem. Zurück bleibt nur, was sich geändert hat; Tage und Verknüpfungen behält jede Zeile. */
  let ganz = null;
  function oeffneGanz() {
    if (ganz || !ort) return; if (menue) schliesse('weg'); const war = aktiv(); if (war && !leerzeile(war)) taten.festige(war); for (const x of [...leere, war]) if (x && !leerzeile(x)) taten.raeume(x); leere.clear();
    const l = lager.von(ort), ta = el('textarea', { rows: 1, autocapitalize: 'sentences', spellcheck: GROB.matches ? 'true' : 'false', 'aria-label': 'Alle Zeilen als Text' }), tx = el('div.tx.ganz', {}, ta);
    let nr = 0; const g = { ta, tx, uhr: 0, sitzung: kennung(), basis: l.map((d) => ({ id: d.id, roh: alsBlattzeile(d, tag(), (id) => lager.seite(id)?.titel, d.art === 'bild' ? ++nr : 1) })) }; ta.value = tx.dataset.t = g.stand = g.basis.map((b) => b.roh).join('\n'); wurzel.append(tx);
    ta.addEventListener('focus', () => beiFokus('ganz')); ta.addEventListener('blur', () => { if (document.activeElement !== ta) schliesseGanz(); else sichereGanz(); }); // wechselt man nur das Fenster, behält das Feld den Fokus
    ta.addEventListener('input', () => { tx.dataset.t = ta.value; clearTimeout(g.uhr); g.uhr = setTimeout(sichereGanz, 1200); zeigeGanz(); }); ta.addEventListener('keydown', tasteGanz);
    ta.focus({ preventScroll: true }); ganz = g; zeichne(); ta.setSelectionRange(0, ta.value.length);
  }
  function sichereGanz(zwischen = true) {
    const g = ganz; if (!g) return; clearTimeout(g.uhr); const text = g.ta.value; if (text === g.stand && zwischen) return; if (text === g.stand && !g.halb) return;
    g.stand = text; g.halb = zwischen; g.basis = taten.schreibBlatt(ort, g.basis, text, { zwischen, sitzung: g.sitzung }).basis;
  }
  function schliesseGanz() {
    const g = ganz; if (!g || g.zu) return; g.zu = true; sichereGanz(false); ganz = null; g.tx.remove(); zeichne(); beiFokus(null);
    const n = g.basis.filter((b) => b.weg && !lebt(lager.zeile(b.id))).length; if (n) hinweis(n === 1 ? 'Eine Zeile gelöscht' : `${n} Zeilen gelöscht`, { name: 'Rückgängig', tut: rueckgaengig });
  }
  /** Hält die Schreibstelle im Blick. Das Feld selbst ist oft höher als der Bildschirm. */
  function zeigeGanz() {
    const { ta } = ganz || {}; if (!ta || ta.selectionStart !== ta.selectionEnd) return; const m = messe(ta), y = ta.getBoundingClientRect().top + m.bei(ta.selectionEnd).y; m.weg();
    const o = roller.getBoundingClientRect().top + 60, u = unterkante(roller) - (GROB.matches ? 44 : 70); if (y + 28 > u) roller.scrollTop += y + 28 - u; else if (y < o) roller.scrollTop -= o - y;
  }
  const fuegeGanz = (ab, bis, text) => { const { ta } = ganz; ta.setSelectionRange(ab, bis); if (!(text ? document.execCommand('insertText', false, text) : ab === bis || document.execCommand('delete'))) { ta.setRangeText(text, ab, bis, 'end'); ta.dispatchEvent(new InputEvent('input', { bubbles: true })); } }; // über den Browser, damit ⌘Z es kennt
  /** Ändert jede markierte Zeile für sich. */
  function jeZeile(fn) {
    const { ta } = ganz, v = ta.value, a = ta.selectionStart, b = ta.selectionEnd, ab = v.lastIndexOf('\n', a - 1) + 1, e = v.indexOf('\n', b > a && v[b - 1] === '\n' ? b - 1 : b), bis = e < 0 ? v.length : e, alt = v.slice(ab, bis), neu = fn(alt.split('\n')).join('\n'); if (neu === alt) return;
    fuegeGanz(ab, bis, neu); if (a === b) { const p = Math.max(ab, a + neu.length - alt.length); ta.setSelectionRange(p, p); } else ta.setSelectionRange(ab, ab + neu.length);
  }
  const ZEILE = /^(\t*)(- \[[ xX]?\] ?|[-*+•] )?(.*)$/, rueckeGanz = (um) => jeZeile((l) => l.map((x) => (um > 0 ? (x.trim() && !/^(\t\t|#|---)/.test(x) ? `\t${x}` : x) : x.replace(/^(\t| {1,4})/, ''))));
  const artGanz = () => jeZeile((l) => { const geht = (x) => x.trim() && !/^(#|---|\s*\[\[)/.test(x), auf = l.some((x) => geht(x) && !/^\t*- \[/.test(x)); return l.map((x) => (geht(x) ? x.replace(ZEILE, (_, t, m, r) => `${t}${auf ? (m?.includes('[') ? m : '- [ ] ') : ''}${r}`) : x)); });
  const hakeGanz = () => jeZeile((l) => { const auf = l.some((x) => /^\t*- \[ ?\]/.test(x)); return l.map((x) => x.replace(/^(\t*- )\[[ xX]?\]/, `$1[${auf ? 'x' : ' '}]`)); });
  function tasteGanz(e) {
    if (e.isComposing || e.keyCode === 229) return; const { ta } = ganz, tue = (fn) => { e.preventDefault(); e.stopPropagation(); fn(); };
    if (e.key === 'Escape') return tue(() => ta.blur()); if (e.key === 'Tab' && !e.altKey) return tue(() => rueckeGanz(e.shiftKey ? -1 : 1)); if (e.key === 'Enter' && befehl(e)) return tue(hakeGanz);
    if (e.key !== 'Enter' || e.shiftKey || e.altKey || ta.selectionStart !== ta.selectionEnd) return;
    const p = ta.selectionStart, ab = ta.value.lastIndexOf('\n', p - 1) + 1, e1 = ta.value.indexOf('\n', p), [, t, m = '', r] = ta.value.slice(ab, e1 < 0 ? undefined : e1).match(ZEILE); if ((!t && !m) || p - ab < t.length + m.length) return;
    tue(() => { if (!r.trim()) fuegeGanz(ab, t && m ? ab + 1 : p, ''); else fuegeGanz(p, p, `\n${t}${m.includes('[') ? '- [ ] ' : m}`); if (!r.trim() && t && m) { const q = p - 1; ta.setSelectionRange(q, q); } });
  }

  /** Rücken durch `tut` Zeilen auf oder zu, gleiten sie. */
  const rueckt = (tut) => gleitend(() => [...wurzel.children], tut);
  /** Wo darf diese Zeile liegen? Aufgaben bei den Aufgaben, Notizen bei den Notizen. Woanders rutschte sie gleich wieder weg. */
  function platzFuer(id) {
    if (!istTag(ort)) return () => true; const block = taten.anhang(id), weg = new Set(block.map((d) => d.id)), rest = eigene.filter((d) => !weg.has(d.id));
    const gilt = (e) => { const i = e ? rest.findIndex((d) => d.id === e.dataset.id) + 1 : 0; return !ordnung([...rest.slice(0, i), ...block, ...rest.slice(i)]).um.length; };
    return ordnung(rest).um.length ? () => true : gilt;
  }

  /* ---------- Fokus ---------- */
  function zeigeFeld(ta) {
    const r = ta.getBoundingClientRect(), a = roller.getBoundingClientRect(), eng = Math.min(1, a.height / 420), o = a.top + 70 * eng, u = unterkante(roller) - (GROB.matches ? 70 : 90) * eng;
    if (r.bottom > u) roller.scrollTop += r.bottom - u; else if (r.top < o) roller.scrollTop -= o - r.top;
  }
  /* iOS baut die Tastatur um, sobald ein anderes Feld den Fokus bekommt, und verschluckt dabei schnell Getipptes. Deshalb bleibt dort das Feld unter dem Cursor dasselbe und wird zur neuen Zeile. */
  function tausche(alt, neu) {
    const a = els.get(alt), b = els.get(neu); if (!a || !b || a.ta.readOnly || b.ta.readOnly) return false;
    els.set(alt, b); els.set(neu, a); a.e.dataset.id = neu; b.e.dataset.id = alt; zeichne(); b.e.classList.remove('aktiv'); a.e.classList.add('aktiv');
    if (!leerzeile(alt) && !menue) { taten.festige(alt); raeume(alt); } beiFokus(neu); return true;
  }
  function fokussiere(id, pos = null) {
    let ta = feld(id); if (!ta) return false; const da = document.activeElement;
    if (GROB.matches && da !== ta && da?.tagName === 'TEXTAREA' && wurzel.contains(da) && tausche(idVon({ target: da }), id)) ta = da;
    if (document.activeElement !== ta) ta.focus({ preventScroll: true });
    const p = pos == null ? ta.value.length : Math.min(pos, ta.value.length); if (!ta.readOnly) ta.setSelectionRange(p, p); zeigeFeld(ta); return true;
  }
  /* Leere Kreise bleiben nur, solange man dort schreibt. `leere` sind die beim Schreiben entstandenen; die Lücken einer Vorlage gehören nicht dazu. Während eines Klicks wartet das Aufräumen, sonst rutschte das Ziel unter dem Zeiger weg. */
  const leere = new Set(); let gedrueckt = false;
  addEventListener('pointerdown', () => { gedrueckt = true; }, true); for (const n of ['pointerup', 'pointercancel']) addEventListener(n, () => { gedrueckt = false; }, true);
  const aktiv = () => { const a = document.activeElement; return a?.closest?.('.z') && wurzel.contains(a) ? idVon({ target: a }) : null; };
  function raeume(id) {
    setTimeout(() => {
      if (gedrueckt) { for (const n of ['pointerup', 'pointercancel']) addEventListener(n, () => raeume(id), { once: true }); return; }
      const da = aktiv(); if (menue || da === id) return; if (istTag(ort) || ort === SPAETER || frisch.has(id)) leere.add(id);
      for (const x of da ? [id] : [...leere]) if (leere.delete(x)) taten.raeume(x);
    });
  }
  /** Enter: Was dabei leer entsteht, wird gemerkt. */
  function teile(id, pos, mehr = {}) { const vor = new Set(lager.von(ort).map((d) => d.id)), r = taten.teile(id, pos, { ...mehr, ort }); for (const d of lager.von(ort)) if (!vor.has(d.id) && !d.text) leere.add(d.id); return r; }
  const dann = (r) => { if (r?.id) fokussiere(r.id, r.pos); };
  const nachbar = (id, um) => { const f = folge(), i = f.indexOf(id) + um; return f[i] ?? null; };
  /** Macht aus der leeren Endzeile eine echte, sobald sie gebraucht wird. */
  function echt(id) { const p = leerzeile(id); if (!p) return; const nach = p === oberes ? trenn : undefined; lager.tue((t) => t.neueZeile({ id, ort, art: p.art, text: '', einzug: 0, rang: t.platz(ort, nach) }), { buendel: `t:${id}` }); }

  /* Wo steht der Cursor auf dem Bildschirm? Ein unsichtbarer Zwilling des Feldes misst es. */
  function messe(ta) {
    const s = getComputedStyle(ta), m = el('div.mess'); m.style.cssText = `font:${s.font};letter-spacing:${s.letterSpacing};line-height:${s.lineHeight};width:${ta.clientWidth}px`; m.textContent = `${ta.value}\u200b`; wurzel.append(m);
    const n = m.firstChild, r = document.createRange(), b = m.getBoundingClientRect(), bei = (i) => { r.setStart(n, i); r.setEnd(n, i); const q = r.getClientRects(), k = q[q.length - 1] || b; return { x: k.left - b.left, y: k.top - b.top }; };
    return { bei, weg: () => m.remove() };
  }
  function senkrecht(id, um) {
    const ta = feld(id), m = messe(ta), hier = m.bei(ta.selectionStart), rand = m.bei(um < 0 ? 0 : ta.value.length); m.weg();
    if (Math.abs(hier.y - rand.y) > 4) return false;
    const n = nachbar(id, um); if (!n) return um < 0 && nachOben();
    const nt = feld(n), mm = messe(nt), l = nt.value.length, zeile = mm.bei(um < 0 ? l : 0).y; let best = um < 0 ? l : 0, d = Infinity;
    for (let i = um < 0 ? l : 0; i >= 0 && i <= l; i += um < 0 ? -1 : 1) { const q = mm.bei(i); if (Math.abs(q.y - zeile) > 4) break; if (Math.abs(q.x - hier.x) < d) { d = Math.abs(q.x - hier.x); best = i; } }
    mm.weg(); fokussiere(n, best); return true;
  }

  /* ---------- Menüs ---------- */
  function legeAuf(ids, t) {
    const erste = lager.zeile([ids].flat()[0]), jedes = erste?.jaehrlich && erste.ort !== t; rueckt(() => taten.aufTag(ids, t));
    if (jedes) hinweis(`Kommt jetzt jedes Jahr am ${datumText(t)} wieder`, { name: 'Rückgängig', tut: rueckgaengig }); else if (t !== ort) hinweis(verschoben(t), { name: 'Rückgängig', tut: rueckgaengig });
  }
  /** An den Rand gezogen: rechts der nächste Tag, links der vorige. Von „Später“ und von Seiten aus geht es rechts mit heute los. */
  function randtage(id) {
    const d = z(id); if (!istTag(ort) && ort !== SPAETER && d.art !== 'aufgabe') return null; // auf einer Seite bekommen nur Aufgaben einen Tag
    const von = istTag(ort) ? ort : d.tag || null;
    return { schritt: (t, um) => (t || von ? plus(t || von, um) : um > 0 ? heute() : null), wort: (t) => naehe(t, heute()).replace(/ \d{4}$/, ''), genau: (t) => { const w = TAGE[wochentag(t)], j = jahrVon(t) === jahrVon(heute()) ? '' : ` ${jahrVon(t)}`, n = naehe(t, heute()); return n === w ? `${datumText(t)}${j}` : /^\d/.test(n) ? `${w}${j}` : `${w}, ${datumText(t)}${j}`; }, zeig: zeigeTag, ab: (t) => legeAuf(id, t) };
  }
  /** `tippt`: aus der Leiste über der Tastatur. Das Menü steht dann über ihr und lässt sie offen, sonst spränge es beim Zugehen unter dem Finger weg. */
  function wann(ids, bei, nachher = () => {}, tippt = false) {
    if (tippt && menue) { schliesse('esc'); return; }
    const h = heute(), erste = lager.zeile([ids].flat()[0]), sa = (6 - wochentag(h) + 7) % 7, auf = (t) => () => { legeAuf(ids, t); nachher(t); };
    const eintraege = [
      { name: 'Heute', bild: 'heute', tut: auf(h) }, { name: 'Morgen', bild: 'rechts', kurz: 'mo di mi do fr sa so'.split(' ')[(wochentag(plus(h, 1)) + 6) % 7].replace(/^./, (c) => c.toUpperCase()), tut: auf(plus(h, 1)) },
      sa > 1 && { name: 'Am Wochenende', bild: 'pflanze', kurz: 'Sa', tut: auf(plus(h, sa)) }, { name: 'Nächste Woche', bild: 'koffer', kurz: 'Mo', tut: auf(plus(h, (8 - wochentag(h)) % 7 || 7)) },
      { name: 'Anderer Tag …', bild: 'kalender', tut: () => { const da = tippt ? els.get(ids)?.tx || bei : bei; const zeig = () => zeigeKalender({ bei: da, tag: erste?.tag || (istTag(erste?.ort) ? erste.ort : h), voll, waehle: (t) => auf(t)() }); if (tippt) setTimeout(zeig, 350); else zeig(); } },
      null, erste?.tag ? { name: 'Ohne Tag', bild: 'weg', tut: () => { taten.ohneTag(erste.id); nachher(null); hinweis(istTag(ort) || ort === SPAETER ? `Steht nur noch auf „${lager.seite(erste.ort)?.titel || 'Ohne Titel'}“` : 'Tag entfernt', { name: 'Rückgängig', tut: rueckgaengig }); } } : { name: 'Später', bild: 'spaeter', tut: () => { taten.spaeter(ids); nachher(null); hinweis('Nach „Später“ verschoben', { name: 'Rückgängig', tut: rueckgaengig }); } },
    ].filter((x) => x !== false).filter((x) => !(x && x.name === 'Später' && erste?.ort === SPAETER));
    if (!tippt) { zeigeMenue({ bei, titel: 'Wann?', eintraege }); return; }
    menue = zeigeMenue({ bei, titel: 'Wann?', fremd: true, zu: () => { menue = null; }, eintraege: eintraege.map((x) => x && { ...x, tut: () => { document.activeElement?.blur?.(); x.tut(); } }) });
  }
  const seiten = () => lager.seiten().filter((s) => lebt(s) && !s.vorlage).sort((a, b) => a.rang - b.rang);
  const eintrag = (s) => ({ name: s.titel || 'Ohne Titel', bild: s.zeichen || ahne(s.titel), kurz: lage(s) });
  /** Gibt es zwei Seiten mit demselben Namen, steht dabei, wo sie liegen. */
  function lage(s) { const l = seiten(); if (!l.some((x) => x.id !== s.id && glatt(x.titel) === glatt(s.titel))) return ''; const o = lager.zeilen().find((q) => lebt(q) && q.art === 'seite' && q.ziel === s.id && !istTag(q.ort) && lebt(lager.seite(q.ort))); return o ? lager.seite(o.ort).titel : 'ganz oben'; }
  /** Alle Seiten zur Wahl: oben Vorschläge, darunter das Alphabet, und ganz oben eine neue. */
  function waehleSeite(id, bei, titel, l, nimm, neu) {
    const w = seitenwahl(l, lager.zeilen(), z(id)?.text), e = (s) => ({ ...eintrag(s), id: s.id, tut: () => nimm(s) }), kurz = l.length <= 8 || !w.vorschlag.length;
    zeigeMenue({ bei, suche: true, titel, neu, eintraege: kurz ? w.alle.map(e) : [{ kopf: 'Vorschläge' }, ...w.vorschlag.map(e), { kopf: 'Alle Seiten' }, ...w.alle.map(e)] });
  }
  const zurueckgehen = { name: 'Rückgängig', tut: rueckgaengig };
  /** Die Zeile bleibt hier und führt zusätzlich zu einer Seite. */
  function verlinke(id, bei) {
    const da = ziele(z(id)), sag = (s) => hinweis(`Mit „${s.titel || 'Ohne Titel'}“ verlinkt`, zurueckgehen);
    waehleSeite(id, bei, 'Welche Seite?', seiten().filter((s) => s.id !== z(id)?.ort && !da.includes(s.id)), (s) => { taten.merkeSeite(id, s.id); sag(s); }, (name) => sag(taten.merkeNeueSeite(id, name)));
  }
  function wohin(id, bei) {
    const sag = (s) => { const t = lager.zeile(id)?.tag; hinweis(`Auf „${s.titel || 'Ohne Titel'}“ gelegt${t ? `, bleibt am ${datumText(t)}` : ''}`, zurueckgehen); };
    waehleSeite(id, bei, 'Auf welche Seite?', seiten().filter((s) => s.id !== z(id)?.ort && !(z(id)?.art === 'seite' && z(id).ziel === s.id)), (s) => { taten.aufSeite(id, s.id); sag(s); }, (name) => sag(taten.aufNeueSeite(id, name)));
  }
  /** Aus der Zeile wird eine Seite. Eine leere Zeile öffnet die neue Seite gleich am Titel. */
  function eigeneSeite(id) {
    const leer = !z(id).text.trim(), s = taten.alsSeite(id); if (leer) neuDarin(s.id); else { hinweis(`„${s.titel.slice(0, 40)}“ ist jetzt eine Seite`, { name: 'Öffnen', tut: () => geheZu(s.id) }); if (nachbar(id, 1) && !GROB.matches) fokussiere(nachbar(id, 1), 0); }
  }
  const arten = (id, mitFokus) => [['aufgabe', 'Aufgabe', '[]', 'aufgabe'], ['text', 'Notiz', '', 'text'], ['titel', 'Überschrift', '#', 'titel'], ['unter', 'Zwischenüberschrift', '##', 'unter'], ['liste', 'Liste', '-', 'liste'], ['strich', 'Trennlinie', '---', 'strich']].map(([art, name, kurz, bild]) => ({ name, bild, kurz: GROB.matches ? '' : kurz, art, an: !mitFokus && z(id)?.art === art, tut: () => { echt(id); if (art === 'strich' && z(id).text) { const r = taten.teile(id, z(id).text.length); taten.art(r.id, 'strich'); id = r.id; } else rueckt(() => taten.art(id, art)); if (art === 'strich' && nachbar(id, 1) === phantom?.id) fokussiere(phantom.id); else if (mitFokus) fokussiere(id, nachPos); } }));
  const mitSeite = (id, mitFokus, bei) => [mitFokus && { name: 'Seite verlinken', bild: 'at', kurz: GROB.matches ? '' : '@', tut: () => { const ta = feld(id), p = ta.selectionStart; ta.focus({ preventScroll: true }); ta.setSelectionRange(nachPos ?? p, nachPos ?? p); setzeZeichen(id, ta, '@'); } }, !mitFokus && z(id)?.art !== 'seite' && { name: 'Mit Seite verlinken …', bild: 'at', tut: () => verlinke(id, bei) }, { name: (mitFokus ? feld(id).value.replace(/(^|\s)\/[\p{L} ]{0,18}$/u, '') : z(id)?.text || '').trim() ? 'In eine Seite verwandeln' : 'Neue Seite', bild: 'blatt', tut: () => { echt(id); eigeneSeite(id); } }, ...(z(id)?.art === 'seite' ? [] : ziele(z(id)).map((x) => ({ name: `Link zu „${(lager.seite(x)?.titel || 'Ohne Titel').slice(0, 24)}“ entfernen`, bild: 'weg', tut: () => loeseLink(id, x) })))].filter(Boolean);
  const loeseLink = (id, x) => { taten.loese(id, x); hinweis('Link entfernt', { name: 'Rückgängig', tut: rueckgaengig }); }, zuZiel = (id, x) => geheZu(x, z(id)?.ort === x && x !== ort ? { id } : undefined);
  /** Lange auf einen verlinkten Namen oder sein Zeichen gedrückt. Der Name selbst bleibt beim Entfernen stehen. */
  function linkMenue(id, bei) {
    const x = bei.dataset.ziel; zeigeMenue({ bei, titel: 'Link', eintraege: [{ name: `„${(lager.seite(x)?.titel || 'Ohne Titel').slice(0, 24)}“ öffnen`, bild: 'offen', tut: () => zuZiel(id, x) }, { name: 'Link entfernen', bild: 'weg', tut: () => loeseLink(id, x) }, null, { name: 'Mehr zur Zeile …', bild: 'mehr', tut: () => zeilenMenue(id, bei) }] });
  }
  const einsetzen = (id, v) => { echt(id); const r = taten.setzeEin(id, v.id); if (r.seite) neuDarin(r.seite); else fokussiere(r.id, r.pos); };
  const mitVorlage = (id, bei, einzeln) => (einzeln ? taten.vorlagen().map((v) => ({ name: v.titel, bild: v.zeichen || ahne(v.titel), kurz: 'Vorlage', tut: () => einsetzen(id, v) })) : [{ name: 'Vorlage …', bild: 'blatt', tut: () => zeigeMenue({ bei: bei(), titel: 'Vorlage', eintraege: taten.vorlagen().map((v) => ({ name: v.titel, bild: v.zeichen || ahne(v.titel), kurz: v.fuer === 'seite' ? 'Seite' : '', tut: () => einsetzen(id, v) })) }) }]);
  const wege = (id, bei) => [
    { name: 'Wann …', bild: 'kalender', kurz: APFEL && !GROB.matches ? '⌘D' : '', tut: () => { echt(id); wann(id, bei()); } }, { name: 'Auf eine Seite legen …', bild: 'rechts', tut: () => { echt(id); wohin(id, bei()); } },
    istTag(z(id)?.ort) && { name: 'Jedes Jahr', bild: 'neu', an: !!z(id)?.jaehrlich, tut: () => { echt(id); hinweis(taten.jaehrlich(id) ? `Kommt jetzt jedes Jahr am ${datumText(z(id).ort)} wieder` : 'Kommt nicht mehr jedes Jahr wieder', { name: 'Rückgängig', tut: rueckgaengig }); } },
    { name: 'In einem Jahr', bild: 'rechts', tut: () => { echt(id); const t = taten.inEinemJahr(id); hinweis(verschoben(t), { name: 'Rückgängig', tut: rueckgaengig }); } },
  ].filter(Boolean);
  function loesche(id) { const davor = nachbar(id, -1), offenbar = document.activeElement === feld(id); if (offenbar && davor) fokussiere(davor); if (leerzeile(id)) return; rueckt(() => taten.loesche(id)); if (offenbar && !davor) fokussiere(folge()[0], 0); hinweis('Gelöscht', { name: 'Rückgängig', tut: rueckgaengig }); }
  /** Der Papierkorb an der Zeile und über der Tastatur: ein Tipp, dann ist Ruhe. Die Tastatur geht zu, damit ein zweiter Tipp nicht die nächste Zeile trifft. */
  function tilge(id) { const d = lager.zeile(id); if (!d) return; if (document.activeElement === feld(id)) document.activeElement.blur(); if (lebt(lager.zeile(id))) rueckt(() => taten.loesche(id)); /* erst verlassen: Safari meldet es nicht, wenn die Zeile einfach verschwindet, und die Leiste bliebe stehen */ hinweis(d.art === 'seite' ? 'Entfernt. Die Seite selbst bleibt.' : 'Gelöscht', { name: 'Rückgängig', tut: rueckgaengig }); }
  function zeilenMenue(id, bei) {
    if (leerzeile(id)) return;
    if (z(id).art === 'bild') { zeigeMenue({ bei, titel: 'Bild', eintraege: [{ name: 'Groß ansehen', bild: 'foto', tut: () => gross(id) }, { name: istTag(ort) ? 'Auf eine Seite legen …' : 'Auf andere Seite legen …', bild: 'rechts', tut: () => wohin(id, bei) }, null, { name: 'Löschen', bild: 'korb', schlimm: true, tut: () => loesche(id) }] }); return; }
    if (z(id).art === 'seite') { zeigeMenue({ bei, titel: 'Seite', eintraege: [{ name: 'Öffnen', bild: 'offen', tut: () => oeffne(id) }, { name: 'Auf andere Seite legen …', bild: 'rechts', tut: () => wohin(id, bei) }, { name: 'In Notiz verwandeln', bild: 'text', tut: () => { taten.art(id, 'text'); taten.loese(id); } }, null, { name: 'Hier entfernen', bild: 'weg', tut: () => { taten.loesche(id); hinweis('Entfernt. Die Seite selbst bleibt.', { name: 'Rückgängig', tut: rueckgaengig }); } }] }); return; }
    zeigeMenue({ bei, titel: 'Zeile', eintraege: [...(z(id).art === 'strich' ? [] : [...arten(id).filter((a) => a.art !== 'strich').map((a) => ({ ...a, kachel: true, kurz: '' })), null]), ...wege(id, () => bei), null, ...(z(id).art === 'strich' ? [] : [...mitSeite(id, false, bei), null]), { name: 'Löschen', bild: 'korb', schlimm: true, tut: () => loesche(id) }] });
  }

  /** Der Knopf mit den drei Punkten über der Tastatur: alles, was sonst „/“ und der Kreis können. Der Text bleibt unberührt, die Tastatur offen. */
  function schreibMenue(id, bei) {
    if (menue) { schliesse('esc'); return; } if (fest(z(id))) { zeilenMenue(id, bei); return; }
    const ta = feld(id), stelle = () => els.get(id).tx, leer = !z(id).text.trim(), hat = (n) => (x) => x.name.startsWith(n); nachPos = ta.selectionStart; const w = wege(id, stelle), v = mitVorlage(id, stelle);
    const eintraege = [...arten(id, true).map((a) => ({ ...a, kachel: true, kurz: '', an: false })), null, ...(eigene.length > 1 ? [{ name: 'Alles auswählen', bild: 'alles', tut: oeffneGanz }] : []), { name: 'Bild einfügen', bild: 'foto', tut: () => waehleBild(id) }, ...(leer ? [] : w.filter(hat('Auf eine'))), ...mitSeite(id, true).slice(1), ...v, ...(leer ? [] : w.filter((x) => /Jahr/.test(x.name))), ...(leerzeile(id) ? [] : [null, ...[['Nach oben', 'hoch', -1], ['Nach unten', 'runter', 1]].map(([name, bild, um]) => ({ name, bild, bleibt: true, tut: () => { const p = feld(id).selectionStart; taten.hebe(id, um); fokussiere(id, p); } })), null, { name: 'Löschen', bild: 'korb', schlimm: true, tut: () => loesche(id) }])];
    menue = zeigeMenue({ bei, fremd: true, rechts: true, titel: 'Mehr', zu: () => { menue = null; }, eintraege, wieder: () => zeigeMenue({ bei: stelle(), titel: 'Mehr', eintraege, davor: feld(id) }) });
  }
  /** Setzt „@“ an die Schreibstelle und merkt sich, wie es vorher war. Wer abbricht, bekommt genau das zurück. */
  function setzeZeichen(id, ta, was) {
    const pos = ta.selectionStart, roh = ta.value, mitten = was === '@' && /^[\p{L}\d]/u.test(roh.slice(pos)) ? roh.slice(0, pos).match(/[\p{L}\d]*$/u)[0].length : 0, an = pos - mitten; // mitten im Wort: das ganze Wort ist gemeint
    const luecke = an && !/\s$/.test(roh.slice(0, an)) ? ' ' : ''; ta.setRangeText(`${luecke}${was}`, an, an, 'end'); ta.setSelectionRange(an + luecke.length + was.length, an + luecke.length + was.length);
    abbruch = null; eingesetzt = { id, ab: an + luecke.length, roh, pos, mit: ta.value }; ta.dispatchEvent(new InputEvent('input', { bubbles: true })); if (!menue) nimmZurueck();
  }
  function nimmZurueck() { const x = eingesetzt; eingesetzt = null; const ta = x && feld(x.id); if (!ta || ta.value !== x.mit) return; taten.schreib(x.id, x.roh, x.pos); ta.setSelectionRange(x.pos, x.pos); }
  const zugemacht = (id, ab) => (w) => { menue = null; if (w !== 'esc' && w !== 'daneben') return; if (w === 'daneben') { ebenZu = true; setTimeout(() => addEventListener('pointerdown', () => { ebenZu = false; }, { capture: true, once: true })); } abbruch = { id, ab }; if (eingesetzt) nimmZurueck(); };

  const oeffne = (id) => { const d = z(id); if (lebt(lager.seite(d?.ziel))) geheZu(d.ziel); else hinweis('Diese Seite gibt es nicht mehr'); };

  /* „/“ öffnet das Menü an der Schreibstelle, Weitertippen filtert. „@“ sucht eine Seite. */
  function schraeg(id) {
    const ta = feld(id), vor = ta.value.slice(0, ta.selectionStart), at = vor.match(/(^|\s)@(|[\p{L}\d\p{Extended_Pictographic}][^@\n]{0,34})$/u), m = at || vor.match(/(^|\s)\/([\p{L} ]{0,18})$/u);
    if (!m || fest(z(id))) { if (menue) { menue = null; schliesse('leer'); } abbruch = null; return; }
    const ab = ta.selectionStart - m[2].length - 1, da = eingesetzt?.id === id && eingesetzt.ab === ab ? eingesetzt : null; if (abbruch?.id === id && abbruch.ab === ab) return; abbruch = null; if (!da) eingesetzt = null; // wer „/“ oder „@“ mit Escape abgebrochen hat, meint das Zeichen selbst
    const frage = glatt(m[2].trim());
    const stelle = () => { const mm = messe(ta), p = mm.bei(Math.min(ab, ta.value.length)), r = ta.getBoundingClientRect(); mm.weg(); return { left: r.left + p.x, right: r.left + p.x, top: r.top + p.y, bottom: r.top + p.y + 26 }; };
    const putze = (x) => x && { ...x, tut: () => { menue = null; let a = ta.value.slice(0, ab); const b = ta.value.slice(ab + 1 + frageLang()); if (/\s$/.test(a) && (!b || /^\s/.test(b))) a = a.slice(0, -1); echt(id); taten.schreib(id, a + b, a.length); zeichne(); nachPos = a.length; x.tut(); } };
    const frageLang = () => ta.value.slice(ab + 1).match(/^[\p{L} ]{0,18}/u)[0].slice(0, Math.max(0, ta.selectionStart - ab - 1)).length;
    if (at) {
      /* „@“ vor einem Namen, der schon dasteht: Der Name dahinter ist die Frage, und die Wahl ersetzt ihn. */
      const nach = ta.value.slice(ta.selectionStart), wort = !m[2] && nach.match(/^[\p{L}\d][\p{L}\d-]*/u)?.[0], offen = seiten().filter((s) => s.id !== ort && s.titel), sw = seitenwahl(offen, lager.zeilen(), m[2] ? '' : ta.value, 1e3), alle = [...new Set([...sw.vorschlag, ...sw.alle])];
      const deckt = (s) => { const n = s.titel.trim(); return nach.toLowerCase().startsWith(n.toLowerCase()) && !/^[\p{L}\d]/u.test(nach.slice(n.length)) ? n.length : wort.length; }, dahinter = wort ? alle.filter((s) => glatt(s.titel).startsWith(glatt(wort))).sort((a, b) => deckt(b) - deckt(a) || (glatt(b.titel) === glatt(wort)) - (glatt(a.titel) === glatt(wort))) : [];
      const treffer = (dahinter.length ? dahinter : alle.filter((s) => glatt(s.titel).includes(frage)).sort((a, b) => glatt(b.titel).startsWith(frage) - glatt(a.titel).startsWith(frage))).slice(0, 7), roh = m[2].trim(), schon = seiten().some((s) => glatt(s.titel) === frage), worte = roh.split(/\s+/).length;
      const nimm = (hole, dazu = 0) => () => { menue = null; eingesetzt = null; const rest = ta.value.slice(ab + 1 + m[2].length + dazu), t = ta.value.slice(0, ab) + (/^[\p{L}\d]/u.test(rest) ? ' ' : '') + rest; echt(id); fokussiere(id, taten.verknuepfe(id, t, hole(), ab)); };
      const l = [...treffer.map((s) => ({ ...eintrag(s), tut: nimm(() => s.id, dahinter.length ? deckt(s) : 0) })), roh && !schon && worte < 6 && { name: `Neue Seite „${roh}“`, bild: 'plus', leise: worte > 1 || /\s$/.test(m[2]), tut: nimm(() => taten.seiteNamens(roh).id) }, !roh && !treffer.length && { name: 'Namen der Seite tippen', bild: 'plus', leise: true, tut: () => { menue = null; eingesetzt = null; } }].filter(Boolean);
      if (!l.length) { if (menue) { menue = null; schliesse('leer'); } } else if (menue) menue.fuelle(l); else menue = zeigeMenue({ bei: stelle(), eintraege: l, fremd: true, titel: 'Seite verlinken', zu: zugemacht(id, ab) });
      return;
    }
    const roh = [...arten(id, true), null, ...mitSeite(id, true), { name: 'Bild einfügen', bild: 'foto', tut: () => waehleBild(id) }, ...mitVorlage(id, stelle, !!frage), null, ...wege(id, stelle), ...(leerzeile(id) || !(ta.value.slice(0, ab) + ta.value.slice(ab + 1 + m[2].length)).trim() ? [] : [null, { name: 'Löschen', bild: 'korb', schlimm: true, tut: () => loesche(id) }])], alle = roh.map(putze), liste = frage ? alle.filter((x) => x && glatt(x.art === 'text' ? `${x.name} Text` : x.name).split(/\s+/).some((w) => w.startsWith(frage)) || (x && glatt(x.name).startsWith(frage))) : alle;
    if (!liste.length) { if (menue) { menue = null; schliesse('leer'); } return; }
    if (menue) { menue.fuelle(liste); return; }
    menue = zeigeMenue({ bei: stelle(), eintraege: liste, fremd: true, titel: 'Einfügen', zu: zugemacht(id, ab), wieder: () => zeigeMenue({ bei: stelle(), titel: 'Einfügen', eintraege: roh, davor: feld(id) }) });
  }

  /* ---------- Tippen ---------- */
  wurzel.addEventListener('input', (e) => {
    const id = idVon(e); if (!id) return; const ta = e.target, o = els.get(id); frisch.add(id); let t = ta.value, pos = ta.selectionStart; o.tx.dataset.t = t; wandlung = null; echt(id);
    if (t.includes('\n')) { const alt = lager.zeile(id).text, i = t.indexOf('\n'); if (t.trim().includes('\n')) { ta.value = alt; taten.schreib(id, '', 0); dann(taten.fuegeEin(id, 0, 0, t)); } else { ta.value = t.replace(/\n/g, ''); taten.schreib(id, ta.value, i); dann(teile(id, i)); } return; }
    if (!e.isComposing && e.inputType?.startsWith('insert')) {
      const d = lager.zeile(id), m = t.slice(0, pos).match(/^(\[[ xX]?\]|\+|-|\*|#{1,3}) $/), art = m && ({ '-': 'liste', '*': 'liste', '+': 'aufgabe' }[m[1]] || ({ '#': 'titel', '##': 'unter', '###': 'unter' }[m[1]] || 'aufgabe'));
      if (art && d.art !== art && (!['titel', 'unter'].includes(d.art) || m[1][0] === '#')) { const rest = t.slice(pos); wandlung = { id, text: t, art: d.art, pos }; lager.tue((x) => x.zeile(id, { text: rest, art, ...(art === 'titel' || art === 'unter' ? { einzug: 0 } : {}), fertig: /x/i.test(m[1]) ? (istTag(ort) ? ort : heute()) : null })); fokussiere(id, 0); return; }
      if (d.art === 'aufgabe' && pos === t.length && /\S\s*>>$/.test(t)) { // „>>“ wie auf Papier: auf den nächsten Tag
        const h = heute(), ziel = istTag(ort) && ort >= h ? plus(ort, 1) : istTag(ort) ? h : plus(h, 1), text = t.replace(/\s*>>$/, ''), weiter = istTag(ort) || ort === SPAETER ? nachbar(id, 1) : id;
        taten.schreib(id, text, text.length); taten.aufTag(id, ziel); hinweis(verschoben(ziel), { name: 'Rückgängig', tut: rueckgaengig }); if (weiter) fokussiere(weiter); return;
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
    e.preventDefault(); if (menue?.gewaehlt) { menue.waehle(); return; } if (menue) { menue = null; schliesse('leer'); }
    const ta = e.target; if (id === oberes?.id) { fokussiere(phantom.id); return; } // Enter ohne Text: fertig mit Aufgaben, weiter zu den Notizen
    if (oberes && id === trenn && !weich && z(id).art === 'aufgabe' && z(id).text && !z(id).einzug && ta.selectionStart === ta.value.length) { taten.festige(id); fokussiere(oberes.id); return; } // unter der letzten Aufgabe wartet die nächste Zeile schon
    if (id === phantom?.id) { if (phantom.art === 'aufgabe' && !eigene.length) return; echt(id); }
    taten.festige(id); if (fest(lager.zeile(id))) { dann(teile(id, ta.value.length)); return; }
    dann(teile(id, ta.selectionStart, { bis: ta.selectionEnd, weich }));
  });
  /* Geht die Tastatur zu, geht auch das Menü über dem Text zu, und ein selbst gesetztes „@“ verschwindet wieder. */
  wurzel.addEventListener('focusout', (e) => { if (!menue || e.target.tagName !== 'TEXTAREA') return; const m = menue; setTimeout(() => { if (menue === m && document.hasFocus() && !wurzel.contains(document.activeElement)) schliesse('esc'); }, 60); });
  wurzel.addEventListener('paste', (e) => {
    if (idVon(e) && nurBilder(e.clipboardData)) { e.preventDefault(); e.stopPropagation(); fuegeBilder(e.clipboardData.files, idVon(e)); return; }
    const id = idVon(e), t = e.clipboardData?.getData('text/plain'); if (!id || !t || !(t.trim().includes('\n') || (!e.target.value && /^\s*(#{1,3} |\[[ xX]?\] |[-*+•] )\S/.test(t)))) return;
    e.preventDefault(); const dazu = !!leerzeile(id); echt(id); dann(taten.fuegeEin(id, e.target.selectionStart, e.target.selectionEnd, t, { dazu }));
  });
  wurzel.addEventListener('keydown', (e) => {
    const id = idVon(e); if (!id || e.target.tagName !== 'TEXTAREA') return; weich = umschalt(e);
    if (e.isComposing || e.keyCode === 229) return; if (menue?.taste(e)) return;
    const ta = e.target, a = ta.selectionStart, b = ta.selectionEnd, cmd = befehl(e), d = z(id), tue = (fn) => { e.preventDefault(); e.stopPropagation(); fn(); };
    if (e.key === 'Enter' && cmd) return tue(() => { if (d.art === 'seite') oeffne(id); else if (d.art === 'aufgabe' && d.text) hake(id); });
    if (e.key === 'Enter' && ta.readOnly) return tue(() => dann(teile(id, d.text.length)));
    if (e.key === 'Tab' && !e.altKey) return tue(() => { if (!e.shiftKey && a === ta.value.length && !leerzeile(id) && nimmAn(id)) return; if (!leerzeile(id)) { taten.ruecke(id, e.shiftKey ? -1 : 1); fokussiere(id, a); } });
    if ((e.key === 'ArrowUp' || e.key === 'ArrowDown') && e.altKey && cmd) return tue(() => { taten.hebe(id, e.key === 'ArrowUp' ? -1 : 1); fokussiere(id, a); });
    if (e.key === 'ArrowUp' && !cmd && !e.altKey && !e.shiftKey) { if (senkrecht(id, -1)) e.preventDefault(); return; }
    if (e.key === 'ArrowDown' && !cmd && !e.altKey && !e.shiftKey) { if (senkrecht(id, 1)) e.preventDefault(); return; }
    if (e.key === 'ArrowLeft' && !cmd && !e.altKey && !e.shiftKey && (ta.readOnly || (a === 0 && b === 0))) { const n = nachbar(id, -1); if (n) tue(() => fokussiere(n)); return; }
    if (e.key === 'ArrowRight' && !cmd && !e.altKey && !e.shiftKey && (ta.readOnly || a === ta.value.length)) { const n = nachbar(id, 1); if (n) tue(() => fokussiere(n, 0)); return; }
    if (e.key === 'Backspace' && e.shiftKey && cmd) return tue(() => loesche(id));
    if (e.key === 'Backspace' && wandlung?.id === id && a === 0 && b === 0) return tue(() => { const w = wandlung; wandlung = null; lager.tue((t) => t.zeile(id, { text: w.text, art: w.art })); fokussiere(id, w.pos); });
    if (e.key === 'Backspace' && (ta.readOnly || (a === 0 && b === 0)) && !e.altKey) return tue(() => {
      let davor = nachbar(id, -1); if (davor && davor === oberes?.id) davor = nachbar(davor, -1); // „Neue Aufgabe“ ist kein Text, mit dem man verbinden könnte
      if (id === oberes?.id) { if (davor) fokussiere(davor); return; }
      if (id === phantom?.id) { if (phantom.art !== 'text') { phantom.art = 'text'; zeichne(); } else if (davor) fokussiere(davor); return; }
      if (ta.readOnly) { if (davor) fokussiere(davor); taten.loesche(id); if (d.art === 'seite') hinweis('Entfernt. Die Seite selbst bleibt.', { name: 'Rückgängig', tut: rueckgaengig }); else if (d.art === 'bild') hinweis('Gelöscht', { name: 'Rückgängig', tut: rueckgaengig }); return; }
      if (davor && !d.einzug && d.art === 'text') fokussiere(davor); // erst den Fokus umsetzen, dann die Zeile entfernen: So bleibt die Tastatur offen
      const r = taten.zurueck(id, davor); if (r) dann(r); else fokussiere(folge()[0], 0);
    });
    if (e.key === 'Delete' && ta.readOnly) return tue(() => { const n = nachbar(id, 1); if (n) fokussiere(n, 0); taten.loesche(id); if (d.art === 'bild') hinweis('Gelöscht', { name: 'Rückgängig', tut: rueckgaengig }); });
    if (e.key === ' ' && d.art === 'bild') return tue(() => gross(id));
    if (e.key === 'Delete' && a === ta.value.length && a === b) { const n = nachbar(id, 1); if (n && !leerzeile(n)) tue(() => { if (['seite', 'bild'].includes(lager.zeile(n).art)) fokussiere(n); else if (taten.ziehHeran(id, n)) fokussiere(id, a); }); return; }
    if (e.key.toLowerCase() === 'a' && cmd && !e.shiftKey && (ta.readOnly || (a === 0 && b === ta.value.length))) return tue(oeffneGanz); // die Zeile ist schon markiert: jetzt alles
    if (e.key.toLowerCase() === 'd' && cmd && !e.shiftKey) return tue(() => { if (!leerzeile(id) && !fest(d)) wann(id, els.get(id).tx); });
    if (e.key === 'Escape') { if (schwebendes()) return tue(() => schliesse('esc')); ta.blur(); }
  });

  /* ---------- Zeigen und Tippen mit Finger oder Maus ---------- */
  function hake(id) { const d = lager.zeile(id); if (!d) return; const an = taten.hake(id, tag()); if (an && navigator.vibrate) navigator.vibrate(8); return an; }
  wurzel.addEventListener('click', (e) => {
    const id = idVon(e); if (!id) return; if (geradeGezogen && (gemeint || e.target.closest('.ziel'))) { gemeint = null; geradeGezogen = false; return; } if (gemeint) { const s = gemeint; gemeint = null; if (e.target.tagName === 'TEXTAREA') { geheZu(s); return; } }
    if (e.target.closest('.k')) { if (leerzeile(id)) fokussiere(id); else if (geradeGezogen) return; else if (z(id).art === 'seite') oeffne(id); else hake(id); return; }
    if (e.target.closest('.tilge')) { tilge(id); return; }
    if (z(id)?.art === 'seite' && e.target.closest('.tx')) { oeffne(id); return; }
    if (e.target.closest('.foto')) { if (!geradeGezogen) gross(id); return; }
    const was = e.target.closest('[data-was]')?.dataset.was, d = lager.zeile(id);
    if (was === 'ziel') { if (schwebendes()) schliesse('daneben'); else zuZiel(id, e.target.closest('[data-ziel]').dataset.ziel); } else if (was === 'link') window.open(link(d.text), '_blank', 'noopener'); else if (was === 'seite') geheZu(d.ort, { id }); else if (was === 'angebot') nimmAn(id); else if (was === 'tag') wann(id, e.target.closest('[data-was]')); else if (was === 'von') geheZu(d.von); else if (was === 'jaehrlich') zeilenMenue(id, e.target.closest('[data-was]'));
  });
  wurzel.addEventListener('mousedown', (e) => { if (e.target.closest('.angebot,.tilge') || (e.target.closest('.k') && document.activeElement?.tagName === 'TEXTAREA')) e.preventDefault(); }); // sonst verlöre die Zeile den Fokus: Das Angebot wäre weg, und auf dem iPhone ginge die Tastatur zu
  /* Ein unterstrichener Seitenname im Text öffnet die Seite, solange man in der Zeile nicht schreibt. */
  let gemeint = null, tipp = null;
  wurzel.addEventListener('mousedown', (e) => { gemeint = !e.button && !e.shiftKey ? verweisBei(e, e.clientX, e.clientY) : null; if (gemeint) e.preventDefault(); });
  wurzel.addEventListener('touchstart', (e) => { const t = e.touches[0]; tipp = e.touches.length === 1 ? { x: t.clientX, y: t.clientY, seit: e.timeStamp } : null; }, { passive: true });
  wurzel.addEventListener('touchend', (e) => { const t = e.changedTouches[0]; if (!tipp || e.defaultPrevented || e.timeStamp - tipp.seit > 400 || Math.hypot(t.clientX - tipp.x, t.clientY - tipp.y) > 9) return; const s = verweisBei(e, t.clientX, t.clientY, 5); if (s) { e.preventDefault(); geheZu(s); } }, { passive: false });
  wurzel.addEventListener('mousemove', (e) => { if (e.target.tagName === 'TEXTAREA' && !e.target.readOnly) e.target.style.cursor = verweisBei(e, e.clientX, e.clientY) ? 'pointer' : ''; });
  let geradeGezogen = false;
  wurzel.addEventListener('pointerdown', (e) => {
    const id = idVon(e), griff = e.target.closest('.griff'), k = e.target.closest('.k'), maus = e.pointerType === 'mouse', name = e.target.closest('.ziel') || nameBei(e, e.clientX, e.clientY, maus ? 0 : 5), flaeche = !maus && !e.target.closest('.wann button') && document.activeElement !== feld(id); geradeGezogen = false; // Am Handy zählt die ganze Zeile: gedrückt halten, dann ziehen. In der Zeile, in der man schreibt, markiert der Finger wie gewohnt Text.
    if (k && document.activeElement?.tagName === 'TEXTAREA') e.preventDefault(); // Abhaken lässt Cursor und Tastatur, wo sie sind
    if (!id || leerzeile(id) || e.button || !(griff || k || flaeche || name)) return;
    if (griff) e.preventDefault();
    const o = els.get(id), fremd = o.e.classList.contains('fremd'), x0 = e.clientX, y0 = e.clientY; let los = false, uhr = 0;
    const beginne = (x) => { los = true; geradeGezogen = true; ende(); ziehe({ e: x, element: o.e, mit: taten.anhang(id).map((q) => els.get(q.id)?.e).filter(Boolean), liste: () => (fremd ? [] : [...wurzel.children].filter((q) => !q.matches('.fremd,.phantom'))), roller, quer: fremd, gilt: platzFuer(id), rand: randtage(id), ab: (n) => { if (!fremd) taten.setze(id, n?.dataset.id ?? null); } }); };
    const zug = (x) => { const weit = Math.hypot(x.clientX - x0, x.clientY - y0); if (griff || (k && maus) ? weit > 4 : !maus && gehalten && weit > 6) beginne(x); else if (!griff && !gehalten && weit > 8) ende(); };
    let gehalten = false; const halt = (x) => { if (gehalten) x.preventDefault(); }, los1 = (x) => { if (gehalten && x.cancelable) x.preventDefault(); for (const w of [window, e.target]) { w.removeEventListener('touchend', los1, true); w.removeEventListener('touchcancel', los1, true); } if (gehalten) setTimeout(() => { o.ta.readOnly = fest(z(id)); }, 350); }; // sonst ginge nach dem Halten die Tastatur auf
    if (!maus) for (const w of [window, e.target]) { w.addEventListener('touchend', los1, { capture: true, passive: false }); w.addEventListener('touchcancel', los1, true); } // auch an der Zeile selbst: Zieht sie beim Loslassen auf einen anderen Tag, kommt das Ende nur noch bei ihr an, und der nächste Tipp ginge verloren
    if (!griff && (!maus || name)) uhr = setTimeout(() => { gehalten = true; geradeGezogen = true; if (!maus && document.activeElement !== o.ta) o.ta.readOnly = true; o.e.classList.add('gemeint'); }, 380); // schreibgeschützt markiert iOS beim Halten keinen Text
    const hoch = () => { ende(); if (!los && (griff || gehalten)) if (name?.isConnected) linkMenue(id, name); else zeilenMenue(id, griff || k || o.k.offsetParent && o.k || o.tx); };
    const ende = () => { clearTimeout(uhr); o.e.classList.remove('gemeint'); removeEventListener('pointermove', zug); removeEventListener('pointerup', hoch); removeEventListener('pointercancel', ende); removeEventListener('touchmove', halt); };
    addEventListener('pointermove', zug); addEventListener('pointerup', hoch); addEventListener('pointercancel', ende); addEventListener('touchmove', halt, { passive: false });
  });
  /* Rechtsklick in eine Zeile, in der man nicht schreibt: Das Feld bekäme sonst schon beim Drücken den Fokus, und statt des Zeilenmenüs käme das des Browsers. */
  wurzel.addEventListener('mousedown', (e) => { if ((e.button === 2 || (e.button === 0 && e.ctrlKey && APFEL)) && e.target.tagName === 'TEXTAREA' && document.activeElement !== e.target) e.preventDefault(); });
  wurzel.addEventListener('contextmenu', (e) => { const id = idVon(e); if (!id || GROB.matches && e.target.tagName === 'TEXTAREA') return; if (e.target.tagName === 'TEXTAREA' && document.activeElement === e.target) return; e.preventDefault(); const name = e.target.closest('.ziel') || nameBei(e, e.clientX, e.clientY); if (!GROB.matches) if (name) linkMenue(id, name); else zeilenMenue(id, { left: e.clientX, right: e.clientX, top: e.clientY, bottom: e.clientY }); });
  wurzel.addEventListener('focusin', (e) => { const id = idVon(e); if (id && e.target.tagName === 'TEXTAREA') { els.get(id).e.classList.add('aktiv'); beiFokus(id); } });
  wurzel.addEventListener('focusout', (e) => { const id = idVon(e); els.get(id)?.e.classList.remove('aktiv'); if (id && !leerzeile(id) && !menue) { taten.festige(id); raeume(id); } setTimeout(() => { if (!wurzel.contains(document.activeElement)) beiFokus(null); }); });

  return {
    zeige({ ort: o, oben: a, eigene: b, leer, art = 'text' }) {
      if (o !== ort) { schliesseGanz(); if (ort) { const alt = ort; ort = null; leere.forEach((id) => taten.raeume(id)); taten.fegeEnde(alt); } leere.clear(); ort = o; phantom = null; oberes = null; wandlung = null; frisch.clear(); if (menue) schliesse('weg'); }
      oben = a; eigene = b; leerText = leer; kopfArt = art; zeichne();
    },
    fuegeBilder, waehleBild, fokussiere, wann, zeilenMenue, hake, fokusEnde: () => fokussiere(phantom.id), /** Losgetippt ohne Klick: Auf einem Tag, der mit Aufgaben endet oder heute noch leer ist, wird es eine Aufgabe. */ fokusWeiter: () => fokussiere(oberes && (eigene.length ? eigene.at(-1).art === 'aufgabe' : kopfArt === 'aufgabe') ? oberes.id : phantom.id), get aktiv() { return ganz ? 'ganz' : aktiv(); }, ganz: oeffneGanz, sichere: () => sichereGanz(), get imGanzen() { return !!ganz; }, zeigeGanz,
    /** Knöpfe über der iPhone-Tastatur. */
    leiste() {
      const mit = (fn, alle) => () => { if (ganz) { alle?.(); return; } const id = document.activeElement?.closest?.('.z')?.dataset.id; if (id) fn(id, feld(id)); };
      const k = (bild, titel, fn, alle) => ohneFokus(el(`button${alle ? '' : '.zeilig'}`, { html: zeichen(bild), 'aria-label': titel, onclick: mit(fn, alle) }));
      return ohneFokus(el('div.tasten', { role: 'toolbar', 'aria-label': 'Schreiben' },
        k('aufgabe', 'Aufgabe oder Notiz', (id, ta) => { const p = ta.selectionStart; if (oberes && leerzeile(id)) { fokussiere(id === oberes.id ? phantom.id : oberes.id); return; } if (id === phantom?.id) { phantom.art = phantom.art === 'aufgabe' ? 'text' : 'aufgabe'; zeichne(); } else taten.art(id, z(id).art === 'aufgabe' ? 'text' : 'aufgabe'); fokussiere(id, p); }, artGanz),
        k('rein', 'Ein- oder ausrücken', (id, ta) => { const p = ta.selectionStart; if (!taten.ruecke(id, 1)) taten.ruecke(id, -2); fokussiere(id, p); }, () => { const v = ganz.ta.value; rueckeGanz(1); if (ganz.ta.value === v) { rueckeGanz(-1); rueckeGanz(-1); } }), // geht es nicht tiefer, geht es zurück an den Rand
        k('kalender', 'Wann?', (id) => { if (!z(id).text) hinweis('Schreib zuerst etwas auf'); else if (!fest(z(id))) wann(id, document.querySelector('.tasten'), undefined, true); }), k('at', 'Seite verlinken', (id, ta) => { if (menue) schliesse('esc'); else if (ebenZu) ebenZu = false; else if (!ta.readOnly) setzeZeichen(id, ta, '@'); }), k('mehr', 'Mehr', (id) => schreibMenue(id, document.querySelector('.tasten'))), k('korb', 'Löschen', (id) => { if (menue) schliesse('esc'); tilge(id); }),
        k('zurueck', 'Rückgängig', () => rueckgaengig(), () => document.execCommand('undo')), ohneFokus(el('button.fertigKnopf', { onclick: () => document.activeElement.blur() }, 'Fertig'))));
    },
  };
}
