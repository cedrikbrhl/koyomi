// Koyomi, Abgleich zwischen Geräten. Kennt Firebase nicht, nur ein „Tor“:
//   tor.lausche(marke, melde(pakete, neueMarke), fehler(code)) → beenden()   meldet alles, was sich seit der Marke auf dem Server geändert hat
//   tor.schreibe(pakete) → Promise(Kennungen)                                 legt Zeilen und Seiten ab und nennt die, von denen der Server Neueres hat
// Reihenfolge: erst hören, dann senden. Sonst überschriebe ein lange ausgeschaltetes Gerät Neueres.
const JE_BUENDEL = 40, ZUGLEICH = 4; // Beim ersten Mal sind es Tausende: in Bündeln, und nicht alles auf einmal
export function starteAbgleich({ lager, tor, marke = null, merkeMarke = () => {}, beiStatus = () => {}, pause = 700, nochmal = 8000 }) {
  let gehoert = false, uhr = 0, laeuft = new Map(), buendel = 0, ende = false, status = '';
  const setze = (s) => { if (s !== status) { status = s; beiStatus(s); } };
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
      tor.schreibe(teil).then((veraltet = []) => { weg(); lager.gesendet(teil.filter((p) => !veraltet.includes(p.k))); if (lager.ungesendet().length) stelle(veraltet.length ? nochmal : 0); else setze('aktuell'); },
        () => { weg(); setze('stockt'); stelle(nochmal); });
    }
  }
  const beenden = tor.lausche(marke, (pakete, neueMarke) => {
    if (ende) return;
    lager.uebernimm(pakete, { vomServer: true });
    if (neueMarke != null) merkeMarke(neueMarke);
    gehoert = true; sende();
  }, (code) => { if (!ende) setze(code === 'verweigert' ? 'verweigert' : 'stockt'); });
  const hoeren = lager.beobachte((was) => { if (was.art !== 'gesichert') stelle(pause); });
  return { sende, beende() { ende = true; clearTimeout(uhr); hoeren(); beenden(); }, get status() { return status; } };
}
