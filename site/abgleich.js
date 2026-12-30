// Koyomi, Abgleich zwischen Geräten. Kennt Firebase nicht, nur ein „Tor“:
//   tor.lausche(marke, melde(pakete, neueMarke), fehler(code)) → beenden()   meldet alles, was sich seit der Marke auf dem Server geändert hat
//   tor.schreibe(pakete) → Promise(Pakete)                                    legt Zeilen und Seiten ab und gibt zurück, was der Server inzwischen Neueres hat
// Reihenfolge: erst hören, dann senden. Was beide geändert haben, führt der Speicher zusammen (lager.uebernimm).
const JE_BUENDEL = 40, ZUGLEICH = 4; // Beim ersten Mal sind es Tausende: in Bündeln, und nicht alles auf einmal
export function starteAbgleich({ lager, tor, marke = null, merkeMarke = () => {}, beiStatus = () => {}, beiGehoert = () => {}, pause = 700, nochmal = 8000 }) {
  let gehoert = false, jemals = false, uhr = 0, hoerUhr = 0, versuche = 0, laeuft = new Map(), buendel = 0, ende = false, status = '', beenden = null;
  const setze = (s) => { if (s !== status && !ende) { status = s; beiStatus(s); } };
  const stelle = (ms) => { if (ende || uhr) return; uhr = setTimeout(sende, ms); uhr.unref?.(); };
  function sende() {
    clearTimeout(uhr); uhr = 0;
    if (ende || !gehoert) return;
    const offen = lager.ungesendet();
    if (!offen.length) return setze('aktuell');
    setze('sendet');
    const frei = offen.filter((p) => laeuft.get(p.k) !== p.d.am); // der Rest ist in genau diesem Stand schon unterwegs
    for (let i = 0; i < frei.length && buendel < ZUGLEICH; i += JE_BUENDEL) {
      const teil = frei.slice(i, i + JE_BUENDEL), weg = () => { buendel--; for (const p of teil) if (laeuft.get(p.k) === p.d.am) laeuft.delete(p.k); };
      buendel++; for (const p of teil) laeuft.set(p.k, p.d.am);
      tor.schreibe(teil).then((neueres = []) => {
        weg(); if (ende) return; const alt = new Set(neueres.map((p) => p.k)); lager.gesendet(teil.filter((p) => !alt.has(p.k))); if (neueres.length) lager.uebernimm(neueres, { vomServer: true });
        if (lager.ungesendet().length) stelle(neueres.length ? pause : 0); else if (gehoert) setze('aktuell');
      }, () => { weg(); setze('stockt'); stelle(nochmal); });
    }
  }
  function horche() {
    clearTimeout(hoerUhr); hoerUhr = 0; beenden?.(); if (ende) return;
    beenden = tor.lausche(marke, (pakete, neueMarke) => {
      if (ende) return; versuche = 0;
      lager.uebernimm(pakete, { vomServer: true });
      if (neueMarke != null) { marke = neueMarke; lager.gespeichert().then(() => { if (lager.gesichert && !ende) merkeMarke(neueMarke); }); } // erst merken, wenn es wirklich auf dem Gerät liegt
      gehoert = true; if (!jemals) { jemals = true; beiGehoert(); } sende();
    }, (code) => { // Die Leitung ist weg und kommt nicht von selbst wieder
      if (ende) return; gehoert = false; if (code === 'verweigert') { setze('verweigert'); return; }
      setze('stockt'); hoerUhr = setTimeout(horche, nochmal * 2 ** Math.min(versuche++, 5)); hoerUhr.unref?.();
    });
  }
  const hoeren = lager.beobachte((was) => { if (was.art !== 'gesichert') stelle(pause); });
  horche();
  return { sende, /** Zurück in der App oder wieder am Netz. */ wecke() { if (hoerUhr) { versuche = 0; horche(); } else sende(); }, beende() { ende = true; clearTimeout(uhr); clearTimeout(hoerUhr); hoeren(); beenden?.(); }, get status() { return status; } };
}
