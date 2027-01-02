// Koyomi, Taten: alles, was man mit Zeilen und Seiten tun kann. Kennt den Speicher, aber keinen Bildschirm.
import { MITGEBRACHT, zeilenAus } from './vorlagen.js';
import { JOURNAL, macheJournal } from './journal.js';
import { SPAETER, TAEGLICH, faellig, getan, tagFeld, leseBlattzeile, zuordnung, glatt, heute, imJahr, istFertig, istKopf, istTag, jahrVon, tagesblatt, leseText, mitAnhang, ordnung, seitenbaum, zeilenVon, ziele, lebt } from './kern.js';

export function macheTaten(lager, { jetzt = heute } = {}) {
  const anhang = (id) => { const z = lager.zeile(id); return z ? mitAnhang(lager.von(z.ort), id) : []; };
  const aufSeite = (z) => !istTag(z.ort) && z.ort !== SPAETER;
  const fokus = (id, pos, nachId = id, nachPos = pos) => ({ vor: { id, pos }, nach: { id: nachId, pos: nachPos } });
  /** Bringt eine Zeile samt Eingerücktem woandershin und stellt sie dort hinten an. */
  function bringe(t, id, ort, felder = {}) {
    const teile = anhang(id), basis = teile[0]?.einzug || 0;
    const spur = (z) => { const l = istTag(ort) ? (z.war || []).filter((x) => x < ort) : z.war || []; if (z.art === 'aufgabe' && !z.fertig && z.text.trim() && istTag(z.ort) && istTag(ort) && z.ort <= jetzt() && z.ort < ort && !l.includes(z.ort)) l.push(z.ort); return l.length ? l : undefined; };
    teile.forEach((z, i) => t.zeile(z.id, { ort, war: spur(z), rang: t.platz(ort), einzug: (z.einzug || 0) - basis, ruht: undefined, tag: istTag(ort) || ort === SPAETER ? undefined : z.tag ?? (!i && istTag(z.ort) && z.ort > jetzt() && z.art === 'aufgabe' && !z.fertig ? z.ort : undefined), ...(i ? {} : { von: undefined, ...felder }) }));
  }

  const mitZielen = (l) => ({ ziel: l[0], auch: l.length > 1 ? l.slice(1) : undefined });
  /** Zwei Zeilen werden eine: Verknüpfungen und Termin der zweiten kommen mit. */
  const vereint = (d, z) => ({ text: d.text + z.text, ...(z.ziel ? mitZielen([...new Set([...ziele(d), ...ziele(z)])]) : {}), ...(z.tag && !d.tag ? { tag: z.tag } : {}), ...(z.jaehrlich && !d.jaehrlich ? { jaehrlich: true, ...(z.geboren ? { geboren: z.geboren } : {}) } : {}) });
  /** In einem Text steht der alte Name einer Seite, als ganzes Wort. */
  const namen = (alt) => new RegExp(`(?<![\\p{L}\\p{N}])${alt.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![\\p{L}\\p{N}])`, 'gu');
  /** Der längste Text einer Zeile, seit man in ihr schreibt. Wird sie leergemacht, kommt er in den Papierkorb. */
  const spitze = new Map();
  /** Wer den Namen einer verlinkten Seite aus der Zeile löscht, löst damit den Link. Kommt der Name beim selben Schreiben wieder (vertippt, Autokorrektur), kommt auch der Link wieder. Links, deren Name nie im Text stand, bleiben. */
  const geloest = new Map();
  function linksNach(id, alt, neu) {
    const z = lager.zeile(id), da = ziele(z), frueher = geloest.get(id) || []; if (!z || z.art === 'seite' || (!da.length && !frueher.length)) return {};
    const steht = (x, text) => { const n = glatt(lager.seite(x)?.titel?.trim() || ''); return !!n && glatt(text).includes(n); };
    const weg = da.filter((x) => steht(x, alt) && !steht(x, neu)), wieder = frueher.filter((x) => !da.includes(x) && lebt(lager.seite(x)) && steht(x, neu)), rest = neu.trim() ? [...da.filter((x) => !weg.includes(x)), ...wieder] : [];
    if (weg.length || wieder.length) geloest.set(id, [...frueher.filter((x) => !wieder.includes(x) && !weg.includes(x)), ...weg]); return rest.join() === da.join() ? {} : mitZielen(rest);
  }
  const hinten = () => Math.max(0, ...lager.seiten().filter(lebt).map((s) => s.rang)) + 1024;
  const reiheSeite = (t, id, nachId) => { const l = lager.seiten().filter((s) => lebt(s) && s.id !== id).sort((a, b) => a.rang - b.rang || (a.id < b.id ? -1 : 1)); l.splice(l.findIndex((s) => s.id === nachId) + 1, 0, lager.seite(id)); l.forEach((s, n) => t.seite(s.id, { rang: (n + 1) * 1024 })); };
  /** Eine Seite nach ihrem Titel. Gibt es sie noch nicht, entsteht sie. */
  const seiteNamens = (t, titel) => lager.seiten().find((s) => lebt(s) && !s.vorlage && glatt(s.titel) === glatt(titel)) || t.neueSeite({ titel, rang: hinten() });
  /** Nach einer Überschrift geht es so weiter wie im Abschnitt davor. */
  function nachKopf(z) {
    const l = lager.von(z.ort), i = l.findIndex((x) => x.id === z.id), j = l.slice(0, i).findLastIndex((x) => x.art === z.art), n = j < 0 ? null : l[j + 1];
    return n && n.id !== z.id && !istKopf(n) ? (['liste', 'aufgabe'].includes(n.art) ? n.art : 'text') : istTag(z.ort) || z.ort === SPAETER ? 'aufgabe' : 'text';
  }
  /** Eigene Fassungen vor den mitgebrachten, danach selbst angelegte. */
  const vonSeite = (s) => ({ id: s.id, titel: s.titel || 'Ohne Titel', zeichen: s.zeichen, fuer: s.vorlage, unter: s.unter, eigen: true });
  const vorlagen = () => [...MITGEBRACHT.map((v) => (lebt(lager.seite(v.id)) ? vonSeite(lager.seite(v.id)) : v)), ...lager.seiten().filter((s) => lebt(s) && s.vorlage && !MITGEBRACHT.some((v) => v.id === s.id)).sort((a, b) => a.rang - b.rang).map(vonSeite)];
  const vorlage = (id) => vorlagen().find((v) => v.id === id);
  const vorlagenZeilen = (v) => (v.eigen ? lager.von(v.id).filter((z) => z.art !== 'bild').map(({ art, text, einzug, ziel }) => ({ art, text, einzug, ...(ziel ? { ziel } : {}) })) : zeilenAus(v));
  function fuelle(t, id, v, schonDa = false) {
    let start = null; for (const x of vorlagenZeilen(v)) { const z = t.neueZeile({ ...x, ort: id, rang: t.platz(id) }); if (!start && !istKopf(z) && z.art !== 'strich' && z.art !== 'bild') start = z; }
    t.seite(id, { aus: v.id, ...(lager.seite(id).zeichen || !v.zeichen ? {} : { zeichen: v.zeichen }) });
    if (v.unter && !schonDa && !lager.zeilen().some((z) => lebt(z) && z.art === 'seite' && z.ziel === id && aufSeite(z))) { const u = seiteNamens(t, v.unter); if (u.id !== id) t.neueZeile({ ort: u.id, art: 'seite', ziel: id, text: lager.seite(id).titel, rang: t.platz(u.id) }); }
    return start ? { id: start.id, pos: start.text.length } : null;
  }
  return {
    anhang,
    hake(id, tag) {
      const z = lager.zeile(id); if (!z) return false;
      const ist = istFertig(z, tag), neu = ist ? null : z.jaehrlich && tag ? tag : jetzt();
      lager.tue((t) => t.zeile(id, { fertig: neu }));
      return !ist;
    },
    /** Duo meldet ein Training: Steht an dem Tag eine offene Aufgabe „Sport“ oder „Training“, ist sie erledigt. Nur genau diese Worte, und je Training nur eine (01.01.2027). Eine Gewohnheit oder Frage im Journal, die so heißt, bekommt ihren Punkt. */
    trainiert(tag) {
      const heisstSo = (x) => ['sport', 'training'].includes(glatt(x.text).replace(/[^a-z0-9]+/g, ' ').trim()), g = [...lager.von(TAEGLICH), ...lager.von(JOURNAL)].filter((x) => heisstSo(x) && !getan(x, tag));
      if (g.length) lager.tue((t) => g.forEach((x) => t.zeile(x.id, { [tagFeld(tag)]: 2 })), { still: true }); // 2: kam von Duo
      const b = tagesblatt(lager.zeilen(), tag), z = [...b.eigene, ...b.vonSeiten].find((x) => x.art === 'aufgabe' && !x.fertig && !x.jaehrlich && heisstSo(x));
      if (z) lager.tue((t) => t.zeile(z.id, { fertig: tag }), { still: true }); return !!z;
    },
    /** Ein Gerät, das gerade aufwacht, bekommt die Meldung vielleicht vor der Aufgabe. Dann wartet es kurz auf sie. */
    beiTraining(tag, frist = 30000) {
      if (this.trainiert(tag)) return; let uhr = 0; const aus = lager.beobachte((was) => { if (was.art === 'fremd') setTimeout(() => { if (uhr && this.trainiert(tag)) ende(); }); }), ende = () => { clearTimeout(uhr); uhr = 0; aus(); };
      uhr = setTimeout(ende, frist); uhr.unref?.();
    },
    /** Mehrere kurz nacheinander abgehakt: ein Schritt, „Rückgängig“ nimmt sie gemeinsam zurück. */
    hakeAlle(l) { lager.tue((t) => { for (const [id, tag] of l) { const z = lager.zeile(id); if (z) t.zeile(id, { fertig: istFertig(z, tag) ? null : z.jaehrlich && tag ? tag : jetzt() }); } }); },
    /** Auf einen Tag legen. Auf einer Seite bleibt die Zeile stehen und zeigt sich zusätzlich an diesem Tag. */
    aufTag(ids, tag, text) {
      lager.tue((t) => { if (text) t.zeile(ids, { text }); for (const id of [ids].flat()) { const z = lager.zeile(id); if (!z) continue; if (aufSeite(z)) t.zeile(id, { tag, art: 'aufgabe' }); else if (z.ort !== tag) bringe(t, id, tag); else t.zeile(id, { ruht: undefined }); } });
    },
    /** Liegengebliebenes auf einen Tag holen. Was jedes Jahr kommt, behält sein Datum: Es ist für dieses Mal erledigt, und eine Abschrift liegt auf dem neuen Tag. */
    holeNach(ids, tag) {
      const alle = [ids].flat().map((id) => lager.zeile(id)).filter(Boolean), jaehrlich = alle.filter((z) => z.jaehrlich && istTag(z.ort)), rest = alle.filter((z) => !jaehrlich.includes(z));
      lager.tue((t) => {
        for (const z of jaehrlich) { t.zeile(z.id, { fertig: faellig(z, jetzt()) ?? jetzt() }); t.neueZeile({ ort: tag, art: 'aufgabe', text: z.text, ...(z.ziel ? { ziel: z.ziel } : {}), ...(z.auch ? { auch: z.auch } : {}), rang: t.platz(tag) }); }
        for (const z of rest) if (aufSeite(z)) t.zeile(z.id, { tag, art: 'aufgabe' }); else if (z.ort !== tag) bringe(t, z.id, tag); else t.zeile(z.id, { ruht: undefined });
      });
    },
    /** Eine Seite steht wieder ganz oben, nicht mehr unter `bisher`. */
    nachOben(id, bisher) { const z = lager.von(bisher).find((x) => x.art === 'seite' && x.ziel === id); if (z) lager.tue((t) => t.loesche(z.id)); },
    /** Vergangenes bleibt auf seinem Tag stehen und ruht. Heutiges und Künftiges zieht nach „Später“ um. */
    spaeter(ids) {
      lager.tue((t) => { for (const id of [ids].flat()) { const z = lager.zeile(id); if (!z) continue; if (aufSeite(z)) t.zeile(id, { tag: undefined }); else if (istTag(z.ort) && z.ort < jetzt() && !z.jaehrlich) t.zeile(id, { ruht: true }); else bringe(t, id, SPAETER, { jaehrlich: undefined }); } });
    },
    ohneTag(id) { lager.tue((t) => t.zeile(id, { tag: undefined })); },
    aufSeite(id, seite) { lager.tue((t) => bringe(t, id, seite, { jaehrlich: undefined })); },
    /** Eine neue Seite, und die Zeile liegt darauf. */
    aufNeueSeite(id, titel = '') { return lager.tue((t) => { const s = t.neueSeite({ titel, rang: hinten() }); bringe(t, id, s.id, { jaehrlich: undefined }); return s; }); },
    /** Seite mit diesem Namen anlegen und die Zeile damit verlinken, in einem Schritt zum Zurücknehmen. */
    merkeNeueSeite(id, titel) { return lager.tue((t) => { const s = seiteNamens(t, titel); t.zeile(id, mitZielen([...new Set([...ziele(lager.zeile(id)).filter((x) => lebt(lager.seite(x))), s.id])])); return s; }); },
    /** Die Zeile bleibt, wo sie ist, und merkt sich die Seite. */
    merkeSeite(id, seite) { const l = [...new Set([...ziele(lager.zeile(id)).filter((x) => lebt(lager.seite(x))), seite])]; lager.tue((t) => t.zeile(id, mitZielen(l))); },
    jaehrlich(id) { const z = lager.zeile(id); lager.tue((t) => t.zeile(id, { jaehrlich: z.jaehrlich ? undefined : true })); return !z.jaehrlich; },
    inEinemJahr(id) {
      const z = lager.zeile(id), ab = istTag(z.ort) ? z.ort : z.tag || jetzt(), ziel = imJahr(ab, Math.max(jahrVon(ab), jahrVon(jetzt())) + 1);
      lager.tue((t) => { if (aufSeite(z)) t.zeile(id, { tag: ziel }); else bringe(t, id, ziel, { von: ab, fertig: null }); });
      return ziel;
    },
    loesche(id) { lager.tue((t) => anhang(id).forEach((z) => t.loesche(z.id)), { fokus: fokus(id, 0) }); },
    art(id, art) {
      const z = lager.zeile(id); if (!z || z.art === 'bild') return;
      lager.tue((t) => t.zeile(id, { art, ...(art === 'titel' || art === 'unter' || art === 'strich' ? { einzug: 0 } : {}), ...(art === 'aufgabe' ? {} : { fertig: null }), ...(art === 'strich' ? { text: '' } : {}), ...(z.art === 'seite' && lebt(lager.seite(z.ziel)) ? { text: lager.seite(z.ziel).titel } : {}) }));
    },
    ruecke(id, um) {
      const z = lager.zeile(id); if (!z || istKopf(z) || z.art === 'strich') return false;
      const liste = lager.von(z.ort), i = liste.findIndex((x) => x.id === id), davor = liste[i - 1];
      const ziel = Math.max(0, Math.min(2, z.einzug + um, um > 0 ? (davor && !istKopf(davor) && davor.art !== 'strich' ? davor.einzug + 1 : 0) : 2));
      if (ziel === z.einzug) return false;
      const d = ziel - z.einzug;
      lager.tue((t) => anhang(id).forEach((x) => t.zeile(x.id, { einzug: Math.max(0, Math.min(2, x.einzug + d)) })));
      return true;
    },
    /** Eine Zeile samt Anhang um einen Platz nach oben (-1) oder unten (1). */
    hebe(id, um) {
      const z = lager.zeile(id); if (!z) return;
      const liste = lager.von(z.ort), block = anhang(id), i = liste.findIndex((x) => x.id === id), davor = liste[i - 1], danach = liste[i + block.length];
      if (um < 0 ? !davor : !danach) return;
      let nach;
      if (um < 0) { let j = i - 1; while (j > 0 && liste[j].einzug > z.einzug) j--; nach = liste[j - 1]?.id ?? null; } else nach = mitAnhang(liste, danach.id).at(-1).id;
      this.setze(id, nach);
    },
    /** Legt eine Zeile samt Anhang hinter `nachId` ab (null: ganz oben). */
    setze(id, nachId) {
      const z = lager.zeile(id), block = anhang(id), ohne = block.map((x) => x.id);
      if (ohne.includes(nachId)) return;
      lager.tue((t) => {
        const davor = nachId && lager.zeile(nachId), ein = Math.min(z.einzug, davor && !istKopf(davor) && davor.art !== 'strich' ? davor.einzug + 1 : 0), d = ein - z.einzug;
        let nach = nachId;
        for (const x of block) { t.zeile(x.id, { rang: t.platz(z.ort, nach, ohne.slice(ohne.indexOf(x.id))), einzug: Math.max(0, x.einzug + d) }); nach = x.id; }
      });
    },

    /* ---------- Schreiben ---------- */
    schreib(id, text, pos) { const alt = lager.zeile(id)?.text || ''; if (alt.length > (spitze.get(id) || '').length) spitze.set(id, alt); const links = linksNach(id, alt, text); lager.tue((t) => t.zeile(id, { text, ...links }), { buendel: (lager.zeile(id)?.text.length ?? 0) - text.length > 1 ? `t:${id}:weg` : `t:${id}`, fokus: { vor: { id, pos: null }, nach: { id, pos } } }); },
    /** Enter. Gibt zurück, wo der Cursor danach steht. */
    teile(id, pos, { bis = pos, weich = false, ort = null } = {}) {
      const z = lager.zeile(id), a = z.text.slice(0, pos), b = z.text.slice(bis), fremd = ort != null && z.ort !== ort;
      const wohin = fremd ? ort : z.ort;
      if (z.art === 'bild') return lager.tue((t) => ({ id: t.neueZeile({ ort: wohin, art: 'text', einzug: fremd ? 0 : z.einzug, rang: t.platz(wohin, fremd ? null : id) }).id, pos: 0 }), { fokus: { vor: { id, pos }, nach: { id, pos } } });
      if (!z.text && !weich && !fremd && z.art !== 'seite') {
        if (z.einzug) { this.ruecke(id, -1); return { id, pos: 0 }; }
        if (z.art !== 'text') { this.art(id, 'text'); return { id, pos: 0 }; }
      }
      return lager.tue((t) => {
        if (!a && b && !weich) { // Enter ganz am Anfang schafft Platz darüber
          const l = lager.von(wohin), i = l.findIndex((x) => x.id === id);
          t.neueZeile({ ort: wohin, art: istKopf(z) || z.art === 'seite' ? 'text' : z.art, einzug: fremd ? 0 : z.einzug, rang: t.platz(wohin, fremd ? null : l[i - 1]?.id ?? null) });
          return { id, pos: 0 };
        }
        const kinder = !fremd && anhang(id).length > 1, tiefer = weich || (kinder && !b);
        const mit = b && !fremd && z.art !== 'seite' ? ziele(z).filter((s) => { const n = glatt(lager.seite(s)?.titel || ''); return n && glatt(b).includes(n) && !glatt(a).includes(n); }) : []; // Verknüpfungen gehen mit dem Teil, in dem der Name steht
        if (pos !== bis || b) t.zeile(id, { text: a, ...(mit.length ? mitZielen(ziele(z).filter((s) => !mit.includes(s))) : {}) });
        const n = t.neueZeile({ ort: wohin, art: weich || z.art === 'seite' ? 'text' : istKopf(z) ? nachKopf(z) : z.art, text: b, einzug: fremd ? 0 : Math.min(2, z.einzug + (tiefer ? 1 : 0)), fertig: b && z.art === 'aufgabe' ? z.fertig : null, ...(mit.length ? { ziel: mit[0], ...(mit.length > 1 ? { auch: mit.slice(1) } : {}) } : {}), rang: t.platz(wohin, fremd ? null : id) });
        return { id: n.id, pos: 0 };
      }, { fokus: { vor: { id, pos }, nach: { id, pos } } });
    },
    /** Rücktaste am Zeilenanfang. */
    zurueck(id, davorId) {
      const z = lager.zeile(id);
      if (z.einzug) { this.ruecke(id, -1); return { id, pos: 0 }; }
      if (z.art !== 'text') { this.art(id, 'text'); return { id, pos: 0 }; }
      const d = davorId && lager.zeile(davorId);
      if (!d || d.ort !== z.ort) { if (!z.text && !d?.jaehrlich) { lager.tue((t) => t.loesche(id), { fokus: fokus(id, 0) }); return d ? { id: d.id, pos: d.text.length } : null; } return { id, pos: 0 }; }
      if (d.art === 'seite' || d.art === 'bild') { if (!z.text) lager.tue((t) => t.loesche(id), { fokus: fokus(id, 0, d.id, 0) }); return z.text ? { id, pos: 0 } : { id: d.id, pos: 0 }; }
      if (d.art === 'strich') { lager.tue((t) => t.loesche(d.id), { fokus: fokus(id, 0) }); return { id, pos: 0 }; }
      const naht = d.text.length;
      lager.tue((t) => { t.zeile(d.id, vereint(d, z)); t.loesche(id); }, { fokus: fokus(id, 0, d.id, naht) });
      return { id: d.id, pos: naht };
    },
    /** Entf am Zeilenende: Die nächste Zeile kommt heran. Nur, wenn beide am selben Ort liegen. */
    ziehHeran(id, naechste) {
      const d = lager.zeile(id), z = lager.zeile(naechste); if (!d || !z || d.ort !== z.ort) return false;
      if (z.art === 'strich') lager.tue((t) => t.loesche(naechste)); else if (z.art === 'seite' || z.art === 'bild') return false; else lager.tue((t) => { t.zeile(id, vereint(d, z)); t.loesche(naechste); }, { fokus: fokus(id, d.text.length) });
      return true;
    },
    /** Mehrzeiliges einfügen. */
    fuegeEin(id, von, bis, text, { dazu = false } = {}) {
      const z = lager.zeile(id), bau = /^\s*(#{1,3} |\[[ x]?\] |[-*+•] |-{3})/m.test(text), neu = leseText(text, !bau && (z.art === 'aufgabe' || z.art === 'liste') ? z.art : 'text').filter((x, i, l) => x.text || x.art === 'strich' || (l[i - 1]?.text && l[i - 1].art === 'text' && l.slice(i).find((y) => y.text)?.art === 'text')); // eine Leerzeile zwischen Absätzen bleibt
      if (!neu.length) return { id, pos: von };
      return lager.tue((t) => {
        const a = z.text.slice(0, von), b = z.text.slice(bis), erste = neu[0]; let nach = id, letzter;
        const fertig = (x) => (x.fertig ? (istTag(z.ort) ? z.ort : jetzt()) : null);
        for (const x of neu) if (x.art === 'seite') x.ziel = seiteNamens(t, x.text).id;
        if (a.trim()) t.zeile(id, { text: a + erste.text }); else t.zeile(id, { art: erste.art, ...(erste.ziel ? { ziel: erste.ziel } : {}), text: erste.text, einzug: Math.min(2, z.einzug + erste.einzug), fertig: fertig(erste) });
        letzter = lager.zeile(id);
        for (const x of neu.slice(1)) { letzter = t.neueZeile({ ort: z.ort, art: x.art, text: x.text, ...(x.ziel ? { ziel: x.ziel } : {}), einzug: Math.min(2, z.einzug + x.einzug), fertig: fertig(x), rang: t.platz(z.ort, nach) }); nach = letzter.id; }
        if (b && (letzter.art === 'seite' || letzter.art === 'strich')) { const r = t.neueZeile({ ort: z.ort, art: 'text', text: b.trimStart(), einzug: z.einzug, rang: t.platz(z.ort, letzter.id) }); return { id: r.id, pos: 0 }; }
        const pos = letzter.text.length; if (b) t.zeile(letzter.id, { text: letzter.text + b });
        return { id: letzter.id, pos };
      }, { fokus: fokus(id, von), buendel: z.text ? null : `t:${id}`, dazu });
    },
    /** Die ganze Seite kam als ein Text zurück. `basis`: Zeilen mit Kennung, wie sie dem Text zugrunde lagen. Es ändert sich nur, was darin anders ist. Was inzwischen ein anderes Gerät schrieb, bleibt. */
    schreibBlatt(ort, basis, text, { zwischen = false, sitzung = '' } = {}) {
      const zeilen = text.replace(/\r\n?/g, '\n').split('\n'); while (zeilen.length && !zeilen.at(-1).trim()) zeilen.pop();
      const alt = basis.filter((b) => !b.weg), tot = basis.filter((b) => b.weg), zu = zuordnung(alt.map((b) => b.roh), zeilen), da = (id) => { const z = id && lager.zeile(id); return lebt(z) && z.ort === ort ? z : null; }, neu = [];
      /* Die längste Folge, die schon richtig herum steht, bleibt liegen. Nur der Rest wandert. */
      const kette = [], vor = new Map(); zu.forEach((i, j) => { if (i < 0) return; let k = 0; while (k < kette.length && zu[kette[k]] < i) k++; vor.set(j, kette[k - 1]); kette[k] = j; }); const fest = new Set(); for (let j = kette.at(-1); j !== undefined; j = vor.get(j)) fest.add(j);
      const fort = alt.filter((b, i) => !zu.includes(i)); let anders = fort.length;
      lager.tue((t) => {
        for (const b of fort) if (da(b.id)) { t.loesche(b.id); tot.push({ ...b, weg: true }); } let davor = null, tiefe = -1;
        zeilen.forEach((roh, j) => {
          let b = alt[zu[j]], z = da(b?.id), liegt = fest.has(j);
          if (!b && roh.trim()) { const k = tot.findIndex((q) => q.roh === roh); if (k >= 0) { b = tot.splice(k, 1)[0]; t.zeile(b.id, { geloescht: undefined }); z = da(b.id); } } // ausgeschnitten und woanders wieder eingesetzt: dieselbe Zeile
          const x = leseBlattzeile(roh), gleich = !!z && b.roh === roh, w = gleich ? null : z ? leseBlattzeile(b.roh) : {};
          if (x.art === 'bild' && z?.art !== 'bild') { const v = basis.find((q) => q.id && q.roh === roh), q = v && lager.zeile(v.id); Object.assign(x, q?.bild ? { bild: q.bild, breite: q.breite, hoehe: q.hoehe } : { art: 'text', text: roh.trim() }); } // dieselbe Zeile zweimal eingesetzt: das Bild steht dann zweimal da
          if (zwischen && w && (['seite', 'bild'].includes(x.art) || ['seite', 'bild'].includes(w.art))) { if (z) { neu.push(b); davor = z.id; } return; } // halb getippte Seitennamen warten bis zum Schluss
          if (w && !x.text && (x.art === 'aufgabe' || x.art === 'liste')) { if (z) { t.loesche(z.id); tot.push({ ...b, weg: true }); anders++; } neu.push({ id: null, roh }); return; }
          const einzug = Math.max(0, Math.min(x.einzug, tiefe + 1)), f = {}; let id = z?.id;
          if (w) {
            anders++; if (x.art !== w.art) f.art = x.art; if (x.text !== w.text) f.text = x.text; if (x.einzug !== w.einzug) f.einzug = einzug; if (x.bild) Object.assign(f, { bild: x.bild, breite: x.breite, hoehe: x.hoehe }); else if (w.art === 'bild' && x.art !== 'bild') f.bild = f.breite = f.hoehe = undefined;
            if (x.fertig !== w.fertig) f.fertig = x.fertig ? (istTag(ort) ? ort : jetzt()) : null;
            if (x.art === 'seite' && (f.art || f.text)) { // ein neuer Name in den Klammern: Gibt es die Seite, führt die Zeile dorthin, sonst heißt die alte jetzt so
              const s = lager.seiten().find((q) => lebt(q) && !q.vorlage && glatt(q.titel) === glatt(x.text)), war = z?.art === 'seite' && lager.seite(z.ziel);
              if (!s && lebt(war)) t.seite(war.id, { titel: x.text }); else { f.ziel = (s || seiteNamens(t, x.text)).id; f.auch = undefined; }
            } else if (z && (z.art === 'seite' ? f.art : !x.text)) { f.ziel = undefined; f.auch = undefined; } else if (z && f.text !== undefined && z.art !== 'seite') Object.assign(f, linksNach(id, w.text, x.text));
          }
          if (z) { if (!liegt) { f.rang = t.platz(ort, davor, [id]); anders++; } if (Object.keys(f).length) t.zeile(id, f); }
          else id = t.neueZeile({ ort, ...f, einzug, fertig: f.fertig ?? null, rang: t.platz(ort, davor) }).id;
          davor = id; tiefe = ['titel', 'unter', 'strich'].includes(x.art) ? -1 : gleich ? z.einzug || 0 : einzug; neu.push({ id, roh });
        });
      }, { buendel: `blatt:${ort}:${sitzung}`, dazu: true }); if (!zwischen) geloest.clear();
      return { basis: [...neu, ...tot], anders };
    },
    /** Ein Bild als eigene Zeile. Im Text steht „Bild“: So finden es die Suche und der Papierkorb, und ältere Fassungen halten die Zeile nicht für leer. */
    neuesBild(ort, nachId, { bild, breite, hoehe }) {
      const l = lager.von(ort), z = l.find((x) => x.id === nachId); let nach = z?.id;
      if (istTag(ort)) { // an einem Tag gehören Bilder zu den Notizen, auch wenn man gerade bei den Aufgaben stand
        const e = l.findIndex((x) => istKopf(x) || x.art === 'strich'), oben = e < 0 ? l : l.slice(0, e), i = oben.indexOf(z); let j = i; while (j > 0 && oben[j].einzug) j--;
        if (i >= 0 && (oben[j].art === 'aufgabe' || oben[j].jaehrlich)) nach = oben.at(-1).id;
      }
      return lager.tue((t) => { const n = t.neueZeile({ ort, art: 'bild', text: 'Bild', bild, breite, hoehe, rang: t.platz(ort, nach) }); if (z && z.id === nach && z.art === 'text' && !z.text.trim() && !z.ziel) t.loesche(z.id); return n; });
    },
    /** Aus dem Eingabefeld. An einem Tag stellt sich eine Aufgabe zu den Aufgaben, sonst kommt sie ans Ende. */
    lege({ text, ort, tag, zu = [], art = 'aufgabe' }) {
      const [x] = leseText(text, art); if (!x || !(x.text || x.art === 'strich')) return null;
      const seite = ort && !istTag(ort) && ort !== SPAETER, wohin = seite ? ort : tag || ort;
      return lager.tue((t) => {
        const l = lager.von(wohin), amTag = istTag(wohin) && x.art === 'aufgabe', o = amTag && ordnung(l);
        return t.neueZeile({ ort: wohin, art: x.art, text: x.text, ...(x.art === 'seite' ? { ziel: seiteNamens(t, x.text).id } : zu.length ? { ziel: zu[0], ...(zu.length > 1 ? { auch: zu.slice(1) } : {}) } : {}), fertig: x.fertig ? jetzt() : null, ...(seite && tag ? { tag } : {}), rang: t.platz(wohin, o ? o.um.at(-1) ?? o.nach : undefined) });
      });
    },
    /** Rückt die Aufgaben eines Tages zusammen. Nur was unter einer Notiz steht, zieht um. */
    ordneTag(tag) {
      const { nach, um, weg } = ordnung(lager.von(tag)); if (!um.length && !weg.length) return false; let davor = nach;
      lager.tue((t) => { weg.forEach((id) => t.loesche(id)); um.forEach((id, i) => { t.zeile(id, { rang: t.platz(tag, davor, um.slice(i)) }); davor = id; }); }, { still: true }); return true;
    },
    /** Eine Aufgabe oder ein Listenpunkt ohne Inhalt geht wieder, ohne eigenen Schritt fürs Rückgängigmachen. */
    raeume(id) { const z = lager.zeile(id); if (!lebt(z) || !['aufgabe', 'liste'].includes(z.art) || z.text.trim() || z.tag || z.ziel || anhang(id).length > 1) return false; lager.tue((t) => t.loesche(id), { still: true }); return true; },
    /** Beim Verlassen: leere Zeilen am Ende verschwinden wieder. */
    fegeEnde(ort, ausser = null) {
      const weg = []; for (const z of lager.von(ort).reverse()) { if (z.art === 'strich' || z.art === 'seite' || z.text.trim() || z.id === ausser) break; weg.push(z.id); }
      if (weg.length) lager.tue((t) => weg.forEach((id) => t.loesche(id)), { still: true });
    },

    /* ---------- Seiten ---------- */
    neueSeite(titel = '', zeichen = '') { return lager.tue((t) => t.neueSeite({ titel, zeichen, rang: hinten() })); },
    seiteNamens(titel) { return lager.tue((t) => seiteNamens(t, titel)); },
    /** Eine Seite heißt jetzt anders: Wo sie im Text verlinkt ist, zieht der Name nach. */
    benenneNach(id, alt, neu) {
      if (!alt.trim() || !neu.trim() || alt === neu) return 0; const muster = namen(alt.trim()), l = lager.zeilen().filter((z) => lebt(z) && z.art !== 'seite' && ziele(z).includes(id) && z.text.search(muster) >= 0);
      if (l.length) lager.tue((t) => l.forEach((z) => t.zeile(z.id, { text: z.text.replace(muster, () => neu.trim()) })), { buendel: `titel:${id}` }); return l.length;
    },
    /** Lebende Zeilen, deren Seite schon länger gelöscht ist (ein anderes Gerät schrieb noch hinein), wären unsichtbar. Sie kommen nach „Später“. */
    rette(jetztMs = Date.now()) {
      const l = lager.zeilen().filter((z) => { if (!lebt(z) || istTag(z.ort) || z.ort === SPAETER || !z.text.trim() || z.art === 'seite') return false; const s = lager.seite(z.ort); return s?.geloescht && !s.vorlage && jetztMs - s.geloescht > 6e4; });
      if (l.length) lager.tue((t) => l.forEach((z) => t.zeile(z.id, { ort: SPAETER, einzug: 0, tag: undefined, rang: t.platz(SPAETER) })), { still: true }); return l.length;
    },
    /** Macht aus einer Zeile eine eigene Seite. Eingerücktes zieht mit hinein, an der Stelle bleibt der Weg dorthin. */
    alsSeite(id) {
      const z = lager.zeile(id), unter = anhang(id).slice(1);
      return lager.tue((t) => {
        const s = t.neueSeite({ titel: z.text.trim(), rang: hinten() });
        t.zeile(id, { art: 'seite', ziel: s.id, auch: undefined, fertig: null, tag: undefined, jaehrlich: undefined, von: undefined, ruht: undefined });
        for (const x of unter) t.zeile(x.id, { ort: s.id, rang: t.platz(s.id), einzug: Math.max(0, x.einzug - z.einzug - 1), tag: undefined });
        return s;
      }, { fokus: fokus(id, z.text.length) });
    },
    /** @Seite: Der Titel steht im Text, und die Zeile merkt sich, dass es um diese Seite geht. Gibt die Stelle dahinter zurück. */
    verknuepfe(id, text, ziel, pos) { const titel = lager.seite(ziel).titel || 'Ohne Titel'; const da = ziele(lager.zeile(id)).filter((x) => lebt(lager.seite(x))), alle = [...new Set([...da, ziel])]; lager.tue((t) => t.zeile(id, { ziel: alle[0], auch: alle.length > 1 ? alle.slice(1) : undefined, text: text.slice(0, pos) + titel + text.slice(pos) }), { fokus: fokus(id, pos) }); return pos + titel.length; },
    /** Steht in einer Zeile nichts als der Titel ihrer Seite, wird sie zum Weg dorthin. Erst beim Verlassen, damit man „Mara kommt um acht“ schreiben kann. */
    festige(id) { const z = lager.zeile(id), war = spitze.get(id); spitze.delete(id); geloest.delete(id); if (z && !z.text.trim() && !['strich', 'seite', 'bild'].includes(z.art) && war?.trim().length > 2 && !/^\s*[/@#[+*-]/.test(war)) lager.tue((t) => t.neueZeile({ ort: z.ort, art: z.art, text: war, rang: z.rang, geloescht: Date.now() }), { still: true }); const s = z?.ziel && lager.seite(z.ziel); if (!lebt(z) || !lebt(s) || z.auch?.length || !['text', 'liste'].includes(z.art) || z.ort === s.id || z.text.trim() !== s.titel) return false; lager.tue((t) => t.zeile(id, { art: 'seite' }), { still: true }); return true; },
    loese(id, welche = null) { const rest = welche ? ziele(lager.zeile(id)).filter((x) => x !== welche) : []; lager.tue((t) => t.zeile(id, { ziel: rest[0], auch: rest.length > 1 ? rest.slice(1) : undefined })); },
    ordneEin(id, unter) { if (id === unter || lager.von(unter).some((z) => z.art === 'seite' && z.ziel === id)) return false; lager.tue((t) => t.neueZeile({ ort: unter, art: 'seite', ziel: id, text: lager.seite(id).titel, rang: t.platz(unter) })); return true; },
    /** Eine Seite zieht um: Ihre Zeile verlässt die alte Seite und steht auf der neuen. Stand sie dort schon, bleibt es bei einer. */
    zieheUm(id, unter, bisher = null) {
      const zeile = (ort) => lager.von(ort).find((z) => z.art === 'seite' && z.ziel === id), alt = bisher && zeile(bisher); if (id === unter) return;
      if (!alt) { this.ordneEin(id, unter); return; }
      lager.tue((t) => { if (zeile(unter)) t.loesche(alt.id); else bringe(t, alt.id, unter); });
    },
    loescheSeite(id) { lager.tue((t) => { zeilenVon(lager.zeilen(), id).forEach((z) => t.loesche(z.id)); lager.zeilen().filter((z) => lebt(z) && z.art === 'seite' && z.ziel === id).forEach((z) => t.loesche(z.id)); t.loescheSeite(id); }); },
    holeSeite(id) { const am = lager.seite(id).geloescht; lager.tue((t) => { t.seite(id, { geloescht: undefined }); for (const z of lager.zeilen()) if ((z.ort === id || (z.art === 'seite' && z.ziel === id)) && z.geloescht === am) t.zeile(z.id, { geloescht: undefined }); }); },
    /** Zurück aus dem Papierkorb. Gibt es die Seite nicht mehr, kommt die Zeile nach „Später“. */
    holeZeile(id) { const z = lager.zeile(id); if (z.art === 'seite' && lager.seite(z.ziel)?.geloescht) this.holeSeite(z.ziel); const da = istTag(z.ort) || z.ort === SPAETER || z.ort === TAEGLICH || z.ort === JOURNAL || lebt(lager.seite(z.ort)); lager.tue((t) => t.zeile(id, { geloescht: undefined, ...(da ? {} : { ort: SPAETER }) })); return da ? z.ort : SPAETER; },

    journal: macheJournal(lager, { jetzt }),

    /* ---------- Gewohnheiten ---------- */
    taeglich: () => lager.von(TAEGLICH),
    /** Ausgeblendet wird immer alles zusammen, damit es auf jedem Gerät gleich ist. */
    taeglichAn: () => lager.von(TAEGLICH).some((z) => !z.ruht),
    heuteErledigt: (z) => getan(z, jetzt()),
    /** An- oder abhaken, auch nachträglich. Ein Haken aus der ersten Fassung steht nur in `fertig`; er zieht dabei in sein eigenes Feld um. */
    hakeTaeglich(id, tag = jetzt()) {
      const z = lager.zeile(id); if (!lebt(z) || tag > jetzt()) return; const war = getan(z, tag), alt = istTag(z.fertig) && z.fertig !== tag ? { [tagFeld(z.fertig)]: 1 } : {};
      lager.tue((t) => t.zeile(id, { ...alt, [tagFeld(tag)]: war ? undefined : 1, ...(war ? (z.fertig === tag ? { fertig: null } : {}) : tag === jetzt() ? { fertig: tag } : {}) }));
    },
    setzeZiel(id, n) { lager.tue((t) => t.zeile(id, { proWoche: n >= 7 ? undefined : Math.max(1, n) })); },
    zeigeTaeglich(an) { lager.tue((t) => lager.von(TAEGLICH).forEach((z) => t.zeile(z.id, { ruht: an ? undefined : true }))); },
    neuTaeglich(text) { text = text.trim(); if (!text) return null; return lager.tue((t) => { lager.von(TAEGLICH).forEach((z) => { if (z.ruht) t.zeile(z.id, { ruht: undefined }); }); return t.neueZeile({ ort: TAEGLICH, art: 'aufgabe', text, rang: t.platz(TAEGLICH) }); }); },
    benenneTaeglich(id, text) { text = text.trim(); const z = lager.zeile(id); if (!lebt(z) || z.text === text) return; lager.tue((t) => (text ? t.zeile(id, { text }) : t.loesche(id))); },

    /* ---------- Vorlagen ---------- */
    vorlagen,
    /** Zum Bearbeiten: Die mitgebrachte Fassung wird eine eigene Seite. Feste Kennungen, damit zwei Geräte nicht zwei daraus machen. */
    oeffneVorlage(id) {
      if (lebt(lager.seite(id))) return id; const v = MITGEBRACHT.find((x) => x.id === id);
      lager.tue((t) => { t.neueSeite({ id, titel: v.titel, zeichen: v.zeichen, rang: 0, vorlage: v.fuer, ...(v.unter ? { unter: v.unter } : {}) }); zeilenAus(v).forEach((z, i) => t.neueZeile({ ...z, id: `${id}-${i}`, ort: id, rang: (i + 1) * 1024 })); }, { still: true, uralt: !lager.seite(id) }); // uralt: Wer nur nachsieht, überschreibt nicht, was ein anderes Gerät daran geändert hat
      return id;
    },
    /** Füllt eine leere Seite und stellt sie unter ihre Sammelseite. Gibt die Zeile zurück, an der es losgeht. */
    fuelleAus(seite, vorlageId) { return lager.tue((t) => fuelle(t, seite, vorlage(vorlageId))); },
    /** Mit „/“: Eine Tagesvorlage kommt an diese Stelle. Aus einer Seitenvorlage wird eine neue Seite, und die Zeile führt dorthin. */
    setzeEin(id, vorlageId) {
      const v = vorlage(vorlageId), z = lager.zeile(id);
      if (v.fuer === 'seite') return lager.tue((t) => {
        const titel = z.text.trim(), s = t.neueSeite({ titel, rang: hinten() });
        t.zeile(id, { art: 'seite', ziel: s.id, auch: undefined, text: titel, fertig: null, tag: undefined, jaehrlich: undefined, von: undefined, ruht: undefined }); fuelle(t, s.id, v, !istTag(z.ort) && z.ort !== SPAETER);
        return { seite: s.id };
      }, { fokus: fokus(id, z.text.length) });
      return lager.tue((t) => {
        let nach = id, start = null; const l = vorlagenZeilen(v), voll = z.text.trim();
        l.forEach((x, i) => { if (!i && !voll) { t.zeile(id, { ...x, fertig: null }); start = id; } else { nach = t.neueZeile({ ...x, ort: z.ort, rang: t.platz(z.ort, nach) }).id; start ??= nach; } });
        return { id: start, pos: lager.zeile(start).text.length };
      }, { fokus: fokus(id, z.text.length) });
    },
    alsVorlage(id) {
      const s = lager.seite(id), ueber = lager.zeilen().find((z) => lebt(z) && z.art === 'seite' && z.ziel === id && lebt(lager.seite(z.ort)));
      return lager.tue((t) => { const n = t.neueSeite({ titel: s.titel || 'Vorlage', zeichen: s.zeichen, rang: hinten(), vorlage: 'seite', ...(ueber ? { unter: lager.seite(ueber.ort).titel } : {}) }); for (const z of lager.von(id)) if (z.art !== 'bild') t.neueZeile({ ort: n.id, art: z.art, text: z.text, einzug: z.einzug, rang: z.rang, ...(z.art === 'seite' ? { ziel: z.ziel } : {}) }); return n; });
    },
    neueVorlage() { return lager.tue((t) => t.neueSeite({ titel: '', rang: hinten(), vorlage: 'seite' })); },
    mitgebracht: (id) => MITGEBRACHT.some((v) => v.id === id),
    fuerTage(id) { const an = lager.seite(id).vorlage !== 'tag'; lager.tue((t) => t.seite(id, { vorlage: an ? 'tag' : 'seite' })); return an; },
    /** „Treffen eintragen“ auf der Seite eines Menschen: heute, mit ihm verknüpft. */
    treffen(seite) {
      const s = lager.seite(seite), v = vorlage('vorlage-treffen'), tag = jetzt();
      return lager.tue((t) => { let erste = null, ziel = null; for (const x of vorlagenZeilen(v)) { const z = t.neueZeile({ ...x, ort: tag, rang: t.platz(tag), ...(erste ? {} : { text: `${x.text.trimEnd()} ${s.titel}`, ziel: seite }) }); if (erste && !ziel && !x.text) ziel = z; erste ??= z; } ziel ??= erste; return { id: ziel.id, pos: ziel.text.length }; });
    },
    /** Eine Packliste für die nächste Reise: alle Haken wieder weg. */
    ohneHaken(ort) { lager.tue((t) => { for (const z of lager.von(ort)) if (z.art === 'aufgabe' && z.fertig) t.zeile(z.id, { fertig: null }); }); },
    seiteNach(id, nachId) { lager.tue((t) => reiheSeite(t, id, nachId)); },
    /** In der Seitenliste gezogen: aus `von` nach `unter` (null: ganz oben) und dort hinter die Seite `nach` (null: als erste, weggelassen: als letzte). */
    ordneSeite(id, { von = null, unter = null, nach }) {
      const baum = seitenbaum(lager.zeilen(), lager.seiten()), drunter = new Set([id]); for (const x of drunter) baum.kinder(x).forEach((k) => drunter.add(k)); if (drunter.has(unter)) return false;
      const zeile = (ort, ziel) => (ort ? lager.von(ort).find((z) => z.art === 'seite' && z.ziel === ziel) : null), alt = zeile(von, id), da = zeile(unter, id), block = anhang((da || alt)?.id), ohne = block.map((z) => z.id);
      if (!unter) { lager.tue((t) => { if (alt) t.loesche(alt.id); reiheSeite(t, id, nach === undefined ? baum.wurzeln.filter((x) => x !== id).at(-1) ?? null : nach); }); return true; }
      /* Auf der Seite können zwischen den Unterseiten Überschriften und Text stehen. Die erste kommt vor die bisher erste, jede andere hinter ihre Vorgängerin und deren Eingerücktes. */
      const l = lager.von(unter).filter((z) => !ohne.includes(z.id)), i = nach === undefined ? -1 : l.findIndex((z) => z.art === 'seite' && (nach === null || z.ziel === nach)); let j = i;
      if (i >= 0 && nach !== null) while (l[j + 1] && l[j + 1].art !== 'seite' && l[j + 1].einzug > l[i].einzug) j++;
      const hinter = i < 0 ? undefined : nach === null ? l[i - 1]?.id ?? null : l[j].id, ein = i < 0 ? 0 : l[i].einzug, basis = block[0]?.einzug || 0;
      lager.tue((t) => {
        if (alt && da && alt !== da) t.loesche(alt.id);
        if (!block.length) { t.neueZeile({ ort: unter, art: 'seite', ziel: id, text: lager.seite(id).titel, einzug: ein, rang: t.platz(unter, hinter) }); return; }
        let davor = hinter; block.forEach((z, n) => { t.zeile(z.id, { ort: unter, rang: t.platz(unter, davor, ohne.slice(n)), einzug: Math.min(2, Math.max(0, z.einzug - basis + ein)) }); davor = z.id; });
      });
      return true;
    },
  };
}
