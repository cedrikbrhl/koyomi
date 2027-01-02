// Koyomi, Speicher: hält alle Zeilen und Seiten im Arbeitsspeicher, sichert jede Änderung sofort auf dem Gerät und merkt sich, was der Abgleich noch senden muss.
// Zwei Wege aufs Gerät: eine Sofortnotiz (localStorage, gleichzeitig mit dem Tastendruck) und die Datenbank (IndexedDB, kurz danach).
// Beendet das iPhone die App dazwischen, holt der nächste Start die Sofortnotiz nach.
import { ARTEN, istTag, kennung, lebt, zeilenVon, rangZwischen } from './kern.js';

const NOTIZ = 'tagein-notiz-', GERAET = 'tagein-geraet', BUENDEL_PAUSE = 1200, BUENDEL_DAUER = 6000, PAPIERKORB = 30 * 864e5;
const gleich = (a, b) => a === b || (a == null && b == null);
const selbe = (a, b) => gleich(a, b) || JSON.stringify(a ?? null) === JSON.stringify(b ?? null);
/** Welches Gerät hat genau diesen Stand geschrieben? Die Zeit hängt mit daran: Ändert eine ältere Fassung der App die Zeile, passt sie nicht mehr. */
const schreiber = (d) => (d?.g?.endsWith(`:${d.am}`) ? d.g.slice(0, d.g.lastIndexOf(':')) : null);
/** Journal: Diese Zeilen legt jedes Gerät mit derselben Kennung an, vielleicht bevor es die vom anderen kennt. Dann wird Feld für Feld zusammengelegt, sonst wären die Werte des anderen weg. */
const GEMEINSAM = /^(journal|frage-)/;
/** Darf dieses Paket den Stand auf dem Server ersetzen? Nur, wenn es ihn kennt. Sonst muss erst zusammengeführt werden. */
export function ueberholt({ d, basis }, da) {
  if (!da || da.am === d.am || da.am === basis?.am) return false;
  if (schreiber(da) && schreiber(da) === schreiber(d)) return da.am > d.am;
  return basis || GEMEINSAM.test(d.id) ? true : da.am > d.am;
}
const ZUSAMMEN = [['ort', 'rang', 'einzug'], ['art', 'ziel', 'auch', 'bild', 'breite', 'hoehe'], ['geloescht', 'leer']];
/** Zwei Geräte haben dieselbe Zeile geändert. Jede Änderung zählt, gemessen am letzten gemeinsamen Stand. Haben beide am selben Feld geschrieben, gilt das Neuere; `rest` ist der Text, der dabei sonst verloren ginge. */
export function fuehreZusammen(basis, hier, dort) {
  if (hier.leer || dort.leer) return { d: hier.leer ? dort : hier, rest: '' };
  const neuer = hier.am > dort.am, d = { ...dort }, schrift = 'titel' in dort || 'titel' in hier ? 'titel' : 'text'; let rest = '';
  const nimm = (f) => { if (hier[f] === undefined) delete d[f]; else d[f] = hier[f]; }, anders = (x, fs) => fs.some((f) => !selbe(x[f], basis[f]));
  const einzeln = [...new Set([...Object.keys(hier), ...Object.keys(dort)])].filter((f) => !['am', 'g', 'id', schrift].includes(f) && !ZUSAMMEN.some((l) => l.includes(f))).map((f) => [f]);
  for (const fs of [...ZUSAMMEN, ...einzeln]) {
    if (!anders(hier, fs)) continue;
    const umzug = fs[0] === 'ort' ? !selbe(hier.ort, basis.ort) - !selbe(dort.ort, basis.ort) : 0; // Umziehen wiegt mehr als Umsortieren
    if (!anders(dort, fs) || umzug > 0 || (umzug === 0 && neuer)) fs.forEach(nimm);
  }
  const a = hier[schrift] || '', b = dort[schrift] || '', hierNeu = anders(hier, [schrift]), dortNeu = anders(dort, [schrift]);
  if (hierNeu && !dortNeu) nimm(schrift);
  else if (hierNeu && a !== b) { if (a.includes(b)) nimm(schrift); else if (!b.includes(a)) { if (neuer) nimm(schrift); rest = neuer ? b : a; } }
  // Wer noch hineinschreibt, während das andere Gerät löscht, behält seinen Text
  if (d.geloescht && !basis.geloescht && ((hierNeu && !hier.geloescht && a.trim()) || (dortNeu && !dort.geloescht && b.trim()))) delete d.geloescht;
  return { d, rest: schrift === 'text' ? rest : '' };
}

/** Die Kennung gehört dem Gerät, nicht dem Fenster. Hätten zwei Fenster einer App oder zwei Starts verschiedene, hielten sie sich gegenseitig für fremde Geräte und verdoppelten beim Tippen Zeilen. */
function eigeneKennung(notiz) {
  try { if (!notiz.getItem(GERAET)) notiz.setItem(GERAET, kennung()); return notiz.getItem(GERAET) || kennung(); } catch { return kennung(); }
}
/** @param platte {lies(): Promise<[]>, lege([]): Promise} @param notiz wie localStorage @param kanal wie BroadcastChannel, für weitere Fenster @param geraet Kennung dieses Geräts */
export async function oeffneLager({ platte, notiz = null, kanal = null, jetzt = Date.now, geraet = eigeneKennung(notiz) }) {
  const dinge = { z: new Map(), s: new Map() }, offen = new Set(), basis = new Map(), hoerer = new Set(); // basis: der letzte Stand, den auch der Server kennt, solange hier etwas Neues wartet
  const meineNotiz = NOTIZ + kennung();
  let letzte = 0, listeZ = null, listeS = null, vergangen = [], kommend = [], gesichert = true, ungesichert = new Map(), zuletzt = Promise.resolve();
  const uhr = () => (letzte = Math.max(jetzt(), letzte + 1));
  const schluessel = (art, id) => `${art}:${id}`;
  const lege = (art, d) => { dinge[art].set(d.id, d); letzte = Math.max(letzte, d.am || 0); if (art === 'z') listeZ = null; else listeS = null; };

  const stempel = (d, am) => Object.assign(d, { am, g: `${geraet}:${am}` });
  /** Merkt vor, was gesendet werden muss, und worauf es aufbaut. */
  const warte = (k, vorher) => { if (!offen.has(k) && vorher) basis.set(k, vorher); offen.add(k); };
  const erledigt = (k) => { basis.delete(k); return offen.delete(k); };

  for (const { k, d, offen: o, basis: b } of await platte.lies()) { lege(k[0], d); if (o) { offen.add(k); if (b) basis.set(k, b); } }
  const nachzuholen = [];
  if (notiz) {
    for (const name of Object.keys(notiz).filter((n) => n.startsWith(NOTIZ))) {
      try {
        for (const e of JSON.parse(notiz.getItem(name))) { const alt = dinge[e.k[0]].get(e.d.id); if (!alt || e.d.am > alt.am) { lege(e.k[0], e.d); if (e.offen !== false) { offen.add(e.k); if (e.basis) basis.set(e.k, e.basis); } nachzuholen.push(e.k); } }
      } catch { /* beschädigte Notiz: Die Datenbank hat den Rest */ }
    }
  }

  const melde = (was) => { for (const fn of hoerer) fn(was); };
  const paket = (k) => ({ k, d: dinge[k[0]].get(k.slice(2)), offen: offen.has(k), ...(offen.has(k) && basis.has(k) ? { basis: basis.get(k) } : {}) });
  function sichere(ks) {
    for (const k of ks) ungesichert.set(k, paket(k));
    try { notiz?.setItem(meineNotiz, JSON.stringify([...ungesichert.values()])); } catch { /* voll: Die Datenbank läuft trotzdem */ }
    const teil = [...ungesichert.values()];
    return zuletzt = platte.lege(teil).then(() => {
      for (const p of teil) if (ungesichert.get(p.k) === p) ungesichert.delete(p.k);
      if (!gesichert) { gesichert = true; melde({ art: 'gesichert' }); }
      try { if (ungesichert.size) notiz?.setItem(meineNotiz, JSON.stringify([...ungesichert.values()])); else notiz?.removeItem(meineNotiz); } catch { /* wie oben */ }
    }, () => { gesichert = false; melde({ art: 'gesichert' }); });
  }
  function fertig(ks, was) {
    const p = sichere(ks);
    kanal?.postMessage(ks.map(paket));
    melde(was);
    return p;
  }
  if (nachzuholen.length) await sichere(nachzuholen);
  if (notiz) for (const n of Object.keys(notiz).filter((x) => x.startsWith(NOTIZ) && x !== meineNotiz)) if (gesichert) notiz.removeItem(n);

  /** Änderungen von außen (anderes Fenster, anderes Gerät). Wartet hier selbst etwas, wird zusammengeführt, sonst gilt der neuere Stand. */
  function uebernimm(pakete, { vomServer = false } = {}) {
    const neu = [], reste = [];
    for (const { k, d, offen: o, basis: b } of pakete) {
      const alt = dinge[k[0]].get(d.id), war = basis.get(k) ?? (offen.has(k) && GEMEINSAM.test(d.id) ? {} : undefined);
      if (vomServer && alt && offen.has(k) && alt.am !== d.am) {
        if (war?.am === d.am) continue; // kenne ich schon
        const meins = schreiber(d) === geraet;
        if (d.am < alt.am && (meins || !war)) { basis.set(k, d); continue; } // mein eigenes Echo, inzwischen habe ich weitergeschrieben
        if (war && !meins) {
          const { d: m, rest } = fuehreZusammen(war, alt, d); letzte = Math.max(letzte, d.am);
          if (Object.keys({ ...m, ...d }).every((f) => f === 'am' || f === 'g' || selbe(m[f], d[f]))) { erledigt(k); lege(k[0], d); } else { basis.set(k, d); lege(k[0], stempel({ ...m }, uhr())); }
          if (rest.trim()) reste.push([dinge[k[0]].get(d.id), rest, Math.min(alt.am, d.am)]);
          neu.push(k); continue;
        }
      }
      if (alt && alt.am >= d.am) { if (alt.am === d.am && !vomServer && !o && erledigt(k)) neu.push(k); continue; }
      erledigt(k); lege(k[0], d); if (!vomServer && o) { offen.add(k); if (b) basis.set(k, b); }
      neu.push(k);
    }
    for (const [z, text, am] of reste) { // die unterlegene Fassung kommt direkt darunter. Feste Kennung, damit zwei Fenster nicht zwei daraus machen
      const id = `${z.id}-${am.toString(36)}`, k = schluessel('z', id); if (dinge.z.has(id)) continue; const l = zeilenVon([...dinge.z.values()], z.ort), n = l[l.findIndex((x) => x.id === z.id) + 1];
      lege('z', stempel({ id, ort: z.ort, art: ['seite', 'strich', 'bild'].includes(z.art) ? 'text' : z.art, text, einzug: z.einzug || 0, fertig: null, rang: rangZwischen(z.rang, n?.rang) ?? z.rang }, uhr())); offen.add(k); neu.push(k);
    }
    if (neu.length) { if (vomServer) fertig(neu, { art: 'fremd', doppelt: reste.length }); else melde({ art: 'fremd' }); }
    return neu.length;
  }
  if (kanal) kanal.onmessage = (e) => uebernimm(e.data);

  const lager = {
    zeilen: () => (listeZ ??= [...dinge.z.values()]),
    seiten: () => (listeS ??= [...dinge.s.values()]),
    zeile: (id) => dinge.z.get(id), seite: (id) => dinge.s.get(id),
    von: (ort) => zeilenVon(lager.zeilen(), ort),
    beobachte(fn) { hoerer.add(fn); return () => hoerer.delete(fn); },
    get gesichert() { return gesichert; },
    gespeichert: () => zuletzt,

    /** Ein Arbeitsschritt, der als Ganzes rückgängig zu machen ist. `buendel` fasst Tippen zusammen, `dazu` gehört unabhängig von der Uhr zum Schritt davor, `fokus` {vor, nach} führt den Cursor zurück. */
    tue(fn, { buendel = null, fokus = null, still = false, uralt = false, dazu = false } = {}) {
      const vorher = new Map(), am = uralt ? 1 : uhr();
      const merke = (art, id) => { const k = schluessel(art, id); if (!vorher.has(k)) vorher.set(k, dinge[art].get(id) ?? null); return k; };
      const setze = (art, id, felder) => { const alt = dinge[art].get(id); if (!alt || Object.keys(felder).every((f) => gleich(alt[f], felder[f]))) return alt; merke(art, id); const d = stempel({ ...alt, ...felder }, am); for (const f in d) if (d[f] === undefined) delete d[f]; lege(art, d); return d; };
      const t = {
        neueZeile(felder) { const d = stempel({ id: kennung(), art: 'text', text: '', einzug: 0, fertig: null, ...felder }, am); merke('z', d.id); lege('z', d); return d; },
        neueSeite(felder) { const d = stempel({ id: kennung(), titel: '', zeichen: '', rang: 1024, ...felder }, am); merke('s', d.id); lege('s', d); return d; },
        zeile: (id, felder) => setze('z', id, felder), seite: (id, felder) => setze('s', id, felder),
        loesche(id) { setze('z', id, { geloescht: am }); }, loescheSeite(id) { setze('s', id, { geloescht: am }); },
        /** Rang für eine Zeile hinter `nachId` (null: ganz oben, undefined: ganz unten). Zählt neu durch, wenn es eng wird. */
        platz(ort, nachId, ohne = []) {
          const l = () => zeilenVon([...dinge.z.values()], ort).filter((z) => !ohne.includes(z.id));
          let liste = l(); const i = nachId === undefined ? liste.length - 1 : nachId === null ? -1 : liste.findIndex((z) => z.id === nachId);
          let r = rangZwischen(liste[i]?.rang, liste[i + 1]?.rang);
          if (r == null) { liste.forEach((z, n) => setze('z', z.id, { rang: (n + 1) * 1024 })); liste = l(); r = rangZwischen(liste[i]?.rang, liste[i + 1]?.rang); }
          return r;
        },
      };
      const ergebnis = fn(t);
      if (!vorher.size) return ergebnis;
      const ks = [...vorher.keys()];
      for (const k of ks) warte(k, vorher.get(k));
      if (!still) {
        const schritt = { vorher, nachher: new Map(ks.map((k) => [k, dinge[k[0]].get(k.slice(2))])), buendel, fokus, seit: am, bis: am }, oben = vergangen.at(-1);
        if (buendel && oben?.buendel === buendel && (dazu || (am - oben.bis < BUENDEL_PAUSE && am - oben.seit < BUENDEL_DAUER))) {
          for (const [k, v] of vorher) if (!oben.vorher.has(k)) oben.vorher.set(k, v);
          for (const [k, v] of schritt.nachher) oben.nachher.set(k, v);
          oben.bis = am; if (fokus?.nach && oben.fokus) oben.fokus.nach = fokus.nach;
        } else { vergangen.push(schritt); if (vergangen.length > 200) vergangen.shift(); }
        kommend = [];
      }
      fertig(ks, { art: 'eigen', buendel });
      return ergebnis;
    },
    kannZurueck: () => vergangen.length > 0, kannVor: () => kommend.length > 0,
    zurueck() { return spiele(vergangen, kommend, 'nachher', 'vorher', 'vor'); },
    /** Nimmt genau diesen einen Schritt zurück, auch wenn danach schon anderes geschah. */
    nimm(schritt) {
      const i = vergangen.lastIndexOf(schritt); if (i < 0) return null; if (i === vergangen.length - 1) return this.zurueck();
      vergangen.splice(i, 1); return spiele([schritt], [], 'nachher', 'vorher', 'vor', true);
    },
    vor() { return spiele(kommend, vergangen, 'vorher', 'nachher', 'nach'); },
    letzterSchritt: () => vergangen.at(-1) ?? null,

    /* für den Abgleich */
    ungesendet: () => [...offen].map(paket),
    gesendet(pakete) { const ks = []; for (const { k, d } of pakete) if (offen.has(k)) { if (dinge[k[0]].get(d.id)?.am === d.am) erledigt(k); else basis.set(k, d); ks.push(k); } if (ks.length) { sichere(ks); kanal?.postMessage(ks.map(paket)); } },
    uebernimm,
    /** Beim ersten Anmelden auf einem Gerät geht alles einmal raus. */
    allesNeuSenden() { const ks = [...[...dinge.z.keys()].map((i) => `z:${i}`), ...[...dinge.s.keys()].map((i) => `s:${i}`)]; ks.forEach((k) => offen.add(k)); if (ks.length) sichere(ks); },

    papierkorb: () => ({ seiten: lager.seiten().filter((s) => s.geloescht && !s.leer).sort((a, b) => b.geloescht - a.geloescht), zeilen: lager.zeilen().filter((z) => z.geloescht && z.text.trim() && !z.leer).sort((a, b) => b.geloescht - a.geloescht) }),
    /** Nach 30 Tagen bleibt nur ein leerer Grabstein, damit andere Geräte vom Löschen erfahren. */
    /** Leert, was länger als 30 Tage im Papierkorb liegt. Gibt zurück, welche Bilder jetzt keine Zeile mehr braucht. */
    raeumeAuf() {
      const alt = jetzt() - PAPIERKORB, weg = (d) => d.geloescht && d.geloescht < alt && !d.leer;
      if (!lager.zeilen().some(weg) && !lager.seiten().some(weg)) return []; const bilder = new Set(lager.zeilen().filter((z) => weg(z) && z.bild).map((z) => z.bild));
      lager.tue((t) => { for (const z of lager.zeilen()) if (weg(z)) t.zeile(z.id, { text: '', ort: '', leer: true, ...(z.bild ? { bild: undefined } : {}) }); for (const s of lager.seiten()) if (weg(s)) t.seite(s.id, { titel: '', leer: true }); }, { still: true });
      const noch = lager.bilder(); return [...bilder].filter((x) => !noch.has(x));
    },
    /** Die Kennungen aller Bilder, die noch in einer Zeile stehen, auch im Papierkorb. */
    bilder: () => new Set(lager.zeilen().filter((z) => z.bild && !z.leer).map((z) => z.bild)),
    sicherung: () => ({ app: 'tagein', fassung: 1, am: new Date(jetzt()).toISOString(), zeilen: lager.zeilen(), seiten: lager.seiten() }),
    /** Spielt eine Sicherung ein: Neueres auf dem Gerät bleibt, Fehlendes und inzwischen Gelöschtes kommt zurück. */
    spieleEin(s) {
      if (s?.app !== 'tagein' || !Array.isArray(s.zeilen) || !Array.isArray(s.seiten)) throw new Error('Das ist keine Sicherung von Koyomi.');
      const ok = (d) => d && typeof d.id === 'string' && Number.isFinite(d.am);
      const p = [...s.zeilen.filter((d) => ok(d) && typeof d.text === 'string' && typeof d.ort === 'string').map((d) => ({ k: `z:${d.id}`, d: saubereZeile(d) })), ...s.seiten.filter(ok).map((d) => ({ k: `s:${d.id}`, d: { ...d, titel: String(d.titel ?? ''), zeichen: String(d.zeichen ?? ''), rang: Number.isFinite(d.rang) ? d.rang : 0 } }))];
      const da = ({ k, d }) => dinge[k[0]].get(d.id), vor = p.filter((x) => !da(x) || da(x).am < x.d.am), zurueck = p.filter((x) => da(x)?.geloescht && !x.d.geloescht && !vor.includes(x));
      for (const { k, d } of vor) { warte(k, da({ k, d })); lege(k[0], d); }
      if (vor.length) fertig(vor.map((x) => x.k), { art: 'fremd' });
      if (zurueck.length) lager.tue((t) => { for (const { k, d } of zurueck) { const { id, am, g, ...felder } = d; t[k[0] === 'z' ? 'zeile' : 'seite'](id, { ...felder, geloescht: undefined, leer: undefined }); } });
      return vor.length + zurueck.length;
    },
  };

  function spiele(aus, nach, ist, soll, fokus, schonend = false) {
    const schritt = aus.pop();
    if (!schritt) return null;
    const am = uhr(), ks = [];
    for (const [k, ziel] of schritt[soll]) {
      const art = k[0], id = k.slice(2), da = dinge[art].get(id), war = schritt[ist].get(k);
      if (!da) continue;
      let neu;
      if (!ziel) neu = { ...da, geloescht: am }; // gab es vorher nicht
      else if (!war) { neu = { ...da }; delete neu.geloescht; } // kommt durch Wiederholen zurück
      else {
        // nur die Felder zurückdrehen, die dieser Schritt geändert hat. Was inzwischen von woanders kam, bleibt.
        neu = { ...da };
        for (const f of new Set([...Object.keys(ziel), ...Object.keys(war)])) if (f !== 'am' && f !== 'g' && !gleich(ziel[f], war[f]) && !((schonend || f === 'text' || f === 'titel') && !gleich(da[f], war[f]))) { if (ziel[f] === undefined) delete neu[f]; else neu[f] = ziel[f]; }
        if (neu.geloescht && !ziel.geloescht && !war.geloescht && neu.text?.trim()) delete neu.geloescht; // geleert und beim Verlassen weggeräumt: kommt mit seinem Text zurück
        if (neu.art === 'seite' && !neu.ziel) neu.art = 'text';
      }
      warte(k, da); lege(art, stempel(neu, am)); ks.push(k);
    }
    nach.push(schritt);
    if (ks.length) fertig(ks, { art: 'zurueck' });
    return schritt.fokus?.[fokus] ?? { id: null };
  }
  return lager;
}

/** Aus einer Datei kann alles Mögliche kommen. Was nicht passt, bleibt weg, der Text bleibt. */
function saubereZeile(d) {
  const z = { ...d, art: ARTEN.includes(d.art) ? d.art : 'text', einzug: Math.max(0, Math.min(2, Math.trunc(d.einzug) || 0)), rang: Number.isFinite(d.rang) ? d.rang : 0, fertig: istTag(d.fertig) ? d.fertig : null };
  for (const f of ['tag', 'von']) if (f in z && !istTag(z[f])) delete z[f];
  if ('war' in z) z.war = Array.isArray(z.war) ? z.war.filter(istTag) : undefined; if ('auch' in z) z.auch = Array.isArray(z.auch) ? z.auch.filter((x) => typeof x === 'string') : undefined;
  if ('ziel' in z && typeof z.ziel !== 'string') delete z.ziel; if ('geboren' in z && !Number.isInteger(z.geboren)) delete z.geboren; if (z.art === 'seite' && !z.ziel) z.art = 'text';
  if ('bild' in z && typeof z.bild !== 'string') delete z.bild; for (const f of ['breite', 'hoehe']) if (f in z && !(Number.isFinite(z[f]) && z[f] > 0)) delete z[f]; if (z.art === 'bild' && !z.bild && !z.leer) z.art = 'text';
  for (const f in z) if (z[f] === undefined) delete z[f]; return z;
}
/** Die Datenbank im Browser. */
export function idbPlatte(name = 'tagein') {
  let db = null;
  const oeffne = () => (db ??= new Promise((ja, nein) => {
    const a = indexedDB.open(name, 1);
    a.onupgradeneeded = () => a.result.createObjectStore('dinge', { keyPath: 'k' });
    a.onsuccess = () => { a.result.onclose = () => { db = null; }; a.result.onversionchange = () => { a.result.close(); db = null; }; ja(a.result); };
    a.onerror = () => { db = null; nein(a.error); }; setTimeout(() => nein(new Error('Datenbank antwortet nicht')), 8000); // Safari lässt das Öffnen nach langem Hintergrund manchmal hängen
  }));
  const mit = async (modus, fn, nochmal = true) => {
    try { const d = await oeffne(); return await new Promise((ja, nein) => { const t = d.transaction('dinge', modus), r = fn(t.objectStore('dinge')); t.oncomplete = () => ja(r?.result); t.onerror = t.onabort = () => nein(t.error); }); }
    catch (e) { db = null; if (nochmal) return mit(modus, fn, false); throw e; } // Safari verliert die Verbindung im Hintergrund, ein zweiter Versuch öffnet neu
  };
  return { lies: () => mit('readonly', (s) => s.getAll()), lege: (pakete) => mit('readwrite', (s) => { for (const p of pakete) s.put(p); }) };
}
export { lebt };
