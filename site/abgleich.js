// Tagein, Abgleich zwischen Geräten. Kennt Firebase nicht, nur ein „Tor“:
//   tor.lausche(marke, melde(pakete, neueMarke), fehler(code)) → beenden()   meldet alles, was sich seit der Marke auf dem Server geändert hat
//   tor.schreibe(paket) → Promise                                            legt eine Zeile oder Seite ab; „veraltet“ heißt, der Server hat Neueres
// Reihenfolge: erst hören, dann senden. Sonst überschriebe ein lange ausgeschaltetes Gerät Neueres.
export function starteAbgleich({ lager, tor, marke = null, merkeMarke = () => {}, beiStatus = () => {}, pause = 700, nochmal = 8000 }) {
  let gehoert = false, uhr = 0, laeuft = new Map(), ende = false, status = '';
  const setze = (s) => { if (s !== status) { status = s; beiStatus(s); } };
  const stelle = (ms) => { if (ende || uhr) return; uhr = setTimeout(sende, ms); uhr.unref?.(); };
  function sende() {
    clearTimeout(uhr); uhr = 0;
    if (ende || !gehoert) return;
    const offen = lager.ungesendet();
    if (!offen.length) return setze('aktuell');
    setze('sendet');
    for (const p of offen) {
      if (laeuft.get(p.k) === p.d.am) continue; // genau dieser Stand ist schon unterwegs
      laeuft.set(p.k, p.d.am);
      const weg = () => { if (laeuft.get(p.k) === p.d.am) laeuft.delete(p.k); };
      tor.schreibe(p).then(() => { weg(); lager.gesendet([p]); if (!lager.ungesendet().length) setze('aktuell'); },
        (e) => { weg(); if (e?.code === 'veraltet') return; setze('stockt'); stelle(nochmal); });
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
