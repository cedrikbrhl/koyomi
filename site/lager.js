// Koyomi, Speicher: hält alle Zeilen und Seiten im Arbeitsspeicher, sichert jede Änderung sofort auf dem Gerät und merkt sich, was der Abgleich noch senden muss.
// Zwei Wege aufs Gerät: eine Sofortnotiz (localStorage, gleichzeitig mit dem Tastendruck) und die Datenbank (IndexedDB, kurz danach).
// Beendet das iPhone die App dazwischen, holt der nächste Start die Sofortnotiz nach.
import { kennung, lebt, zeilenVon, rangZwischen } from './kern.js';

const NOTIZ = 'tagein-notiz-', BUENDEL_PAUSE = 1200, BUENDEL_DAUER = 6000, PAPIERKORB = 30 * 864e5;
const gleich = (a, b) => a === b || (a == null && b == null);

/** @param platte {lies(): Promise<[]>, lege([]): Promise} @param notiz wie localStorage @param kanal wie BroadcastChannel, für weitere Fenster */
export async function oeffneLager({ platte, notiz = null, kanal = null, jetzt = Date.now }) {
  const dinge = { z: new Map(), s: new Map() }, offen = new Set(), hoerer = new Set();
  const meineNotiz = NOTIZ + kennung();
  let letzte = 0, listeZ = null, listeS = null, vergangen = [], kommend = [], gesichert = true, ungesichert = new Map(), zuletzt = Promise.resolve();
  const uhr = () => (letzte = Math.max(jetzt(), letzte + 1));
  const schluessel = (art, id) => `${art}:${id}`;
  const lege = (art, d) => { dinge[art].set(d.id, d); letzte = Math.max(letzte, d.am || 0); if (art === 'z') listeZ = null; else listeS = null; };

  for (const { k, d, offen: o } of await platte.lies()) { lege(k[0], d); if (o) offen.add(k); }
  const nachzuholen = [];
  if (notiz) {
    for (const name of Object.keys(notiz).filter((n) => n.startsWith(NOTIZ))) {
      try {
        for (const e of JSON.parse(notiz.getItem(name))) { const alt = dinge[e.k[0]].get(e.d.id); if (!alt || e.d.am > alt.am) { lege(e.k[0], e.d); offen.add(e.k); nachzuholen.push(e.k); } }
      } catch { /* beschädigte Notiz: Die Datenbank hat den Rest */ }
    }
  }

  const melde = (was) => { for (const fn of hoerer) fn(was); };
  const paket = (k) => ({ k, d: dinge[k[0]].get(k.slice(2)), offen: offen.has(k) });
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

  /** Änderungen von außen (anderes Fenster, anderes Gerät). Der neuere Stand gewinnt, je Zeile. */
  function uebernimm(pakete, { vomServer = false } = {}) {
    const neu = [];
    for (const { k, d, offen: o } of pakete) {
      const alt = dinge[k[0]].get(d.id);
      if (alt && alt.am >= d.am) { if (alt.am === d.am && !vomServer && !o && offen.delete(k)) neu.push(k); continue; }
      lege(k[0], d); if (!vomServer && o) offen.add(k); else offen.delete(k);
      neu.push(k);
    }
    if (neu.length) { if (vomServer) fertig(neu, { art: 'fremd' }); else melde({ art: 'fremd' }); }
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

    /** Ein Arbeitsschritt, der als Ganzes rückgängig zu machen ist. `buendel` fasst Tippen zusammen, `fokus` {vor, nach} führt den Cursor zurück. */
    tue(fn, { buendel = null, fokus = null, still = false } = {}) {
      const vorher = new Map(), am = uhr();
      const merke = (art, id) => { const k = schluessel(art, id); if (!vorher.has(k)) vorher.set(k, dinge[art].get(id) ?? null); return k; };
      const setze = (art, id, felder) => { const alt = dinge[art].get(id); if (!alt || Object.keys(felder).every((f) => gleich(alt[f], felder[f]))) return alt; merke(art, id); const d = { ...alt, ...felder, am }; for (const f in d) if (d[f] === undefined) delete d[f]; lege(art, d); return d; };
      const t = {
        neueZeile(felder) { const d = { id: kennung(), art: 'text', text: '', einzug: 0, fertig: null, ...felder, am }; merke('z', d.id); lege('z', d); return d; },
        neueSeite(felder) { const d = { id: kennung(), titel: '', zeichen: '', rang: 1024, ...felder, am }; merke('s', d.id); lege('s', d); return d; },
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
      for (const k of ks) offen.add(k);
      if (!still) {
        const schritt = { vorher, nachher: new Map(ks.map((k) => [k, dinge[k[0]].get(k.slice(2))])), buendel, fokus, seit: am, bis: am }, oben = vergangen.at(-1);
        if (buendel && oben?.buendel === buendel && am - oben.bis < BUENDEL_PAUSE && am - oben.seit < BUENDEL_DAUER) {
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
    vor() { return spiele(kommend, vergangen, 'vorher', 'nachher', 'nach'); },
    letzterSchritt: () => vergangen.at(-1) ?? null,

    /* für den Abgleich */
    ungesendet: () => [...offen].map(paket),
    gesendet(pakete) { const ks = []; for (const { k, d } of pakete) if (dinge[k[0]].get(d.id)?.am === d.am && offen.delete(k)) ks.push(k); if (ks.length) { sichere(ks); kanal?.postMessage(ks.map(paket)); } },
    uebernimm,
    /** Beim ersten Anmelden auf einem Gerät geht alles einmal raus. */
    allesNeuSenden() { const ks = [...[...dinge.z.keys()].map((i) => `z:${i}`), ...[...dinge.s.keys()].map((i) => `s:${i}`)]; ks.forEach((k) => offen.add(k)); if (ks.length) sichere(ks); },

    papierkorb: () => ({ seiten: lager.seiten().filter((s) => s.geloescht && !s.leer).sort((a, b) => b.geloescht - a.geloescht), zeilen: lager.zeilen().filter((z) => z.geloescht && z.text.trim() && !z.leer).sort((a, b) => b.geloescht - a.geloescht) }),
    /** Nach 30 Tagen bleibt nur ein leerer Grabstein, damit andere Geräte vom Löschen erfahren. */
    raeumeAuf() {
      const alt = jetzt() - PAPIERKORB, weg = (d) => d.geloescht && d.geloescht < alt && !d.leer;
      if (!lager.zeilen().some(weg) && !lager.seiten().some(weg)) return;
      lager.tue((t) => { for (const z of lager.zeilen()) if (weg(z)) t.zeile(z.id, { text: '', ort: '', leer: true }); for (const s of lager.seiten()) if (weg(s)) t.seite(s.id, { titel: '', leer: true }); }, { still: true });
    },
    sicherung: () => ({ app: 'tagein', fassung: 1, am: new Date(jetzt()).toISOString(), zeilen: lager.zeilen(), seiten: lager.seiten() }),
    /** Spielt eine Sicherung ein: Neueres auf dem Gerät bleibt, Fehlendes kommt dazu. */
    spieleEin(s) {
      if (s?.app !== 'tagein' || !Array.isArray(s.zeilen) || !Array.isArray(s.seiten)) throw new Error('Das ist keine Sicherung von Koyomi.');
      const ok = (d) => d && typeof d.id === 'string' && typeof d.am === 'number';
      const p = [...s.zeilen.filter((d) => ok(d) && typeof d.text === 'string').map((d) => ({ k: `z:${d.id}`, d, offen: true })), ...s.seiten.filter(ok).map((d) => ({ k: `s:${d.id}`, d, offen: true }))];
      const vor = p.filter(({ k, d }) => { const a = dinge[k[0]].get(d.id); return !a || a.am < d.am; });
      for (const { k, d } of vor) { lege(k[0], d); offen.add(k); }
      if (vor.length) fertig(vor.map((x) => x.k), { art: 'fremd' });
      return vor.length;
    },
  };

  function spiele(aus, nach, ist, soll, fokus) {
    const schritt = aus.pop();
    if (!schritt) return null;
    const am = uhr(), ks = [];
    for (const [k, ziel] of schritt[soll]) {
      const art = k[0], id = k.slice(2), da = dinge[art].get(id), war = schritt[ist].get(k);
      if (!da) continue;
      let neu;
      if (!ziel) neu = { ...da, geloescht: am, am }; // gab es vorher nicht
      else if (!war) { neu = { ...da, am }; delete neu.geloescht; } // kommt durch Wiederholen zurück
      else {
        // nur die Felder zurückdrehen, die dieser Schritt geändert hat. Was inzwischen von woanders kam, bleibt.
        neu = { ...da, am };
        for (const f of new Set([...Object.keys(ziel), ...Object.keys(war)])) if (f !== 'am' && !gleich(ziel[f], war[f])) { if (ziel[f] === undefined) delete neu[f]; else neu[f] = ziel[f]; }
      }
      lege(art, neu); offen.add(k); ks.push(k);
    }
    nach.push(schritt);
    if (ks.length) fertig(ks, { art: 'zurueck' });
    return schritt.fokus?.[fokus] ?? { id: null };
  }
  return lager;
}

/** Die Datenbank im Browser. */
export function idbPlatte(name = 'tagein') {
  let db = null;
  const oeffne = () => (db ??= new Promise((ja, nein) => {
    const a = indexedDB.open(name, 1);
    a.onupgradeneeded = () => a.result.createObjectStore('dinge', { keyPath: 'k' });
    a.onsuccess = () => { a.result.onclose = () => { db = null; }; a.result.onversionchange = () => { a.result.close(); db = null; }; ja(a.result); };
    a.onerror = () => { db = null; nein(a.error); };
  }));
  const mit = async (modus, fn, nochmal = true) => {
    try { const d = await oeffne(); return await new Promise((ja, nein) => { const t = d.transaction('dinge', modus), r = fn(t.objectStore('dinge')); t.oncomplete = () => ja(r?.result); t.onerror = t.onabort = () => nein(t.error); }); }
    catch (e) { db = null; if (nochmal) return mit(modus, fn, false); throw e; } // Safari verliert die Verbindung im Hintergrund, ein zweiter Versuch öffnet neu
  };
  return { lies: () => mit('readonly', (s) => s.getAll()), lege: (pakete) => mit('readwrite', (s) => { for (const p of pakete) s.put(p); }) };
}
export { lebt };
