// Koyomi, Fassung: merkt, wenn eine neue Fassung veröffentlicht wurde. `dienst` ist navigator.serviceWorker.
// Er lädt sie im Hintergrund ganz und übernimmt dann. `neu()` heißt: einmal neu laden, und sie ist da.
export function wacheFassung({ dienst, neu, jetzt = Date.now, pause = 60e3, geduld = 20e3 }) {
  let hatte = !!dienst.controller, da = false, zuletzt = jetzt();
  dienst.addEventListener('controllerchange', () => { if (hatte) { da = true; neu(); } hatte = true; }); // beim allerersten Öffnen ist die gezeigte Fassung schon die neueste
  const bereit = dienst.register('sw.js').catch(() => null);
  async function frage() {
    const reg = await bereit; if (da) return 'neu'; if (!reg) return 'fehler';
    try { await reg.update(); } catch { return 'fehler'; }
    const kommt = reg.installing || reg.waiting; if (!kommt) return da ? 'neu' : 'aktuell';
    return new Promise((fertig) => { const pruefe = () => { if (kommt.state === 'activated') fertig('neu'); else if (kommt.state === 'redundant') fertig('fehler'); }; kommt.addEventListener('statechange', pruefe); pruefe(); });
  }
  /** 'neu', 'aktuell' oder 'fehler'. Wartet, bis eine gefundene Fassung ganz geladen ist, aber nicht ewig. */
  const suche = () => { zuletzt = jetzt(); let uhr; return Promise.race([frage(), new Promise((r) => { uhr = setTimeout(() => r('fehler'), geduld); })]).finally(() => clearTimeout(uhr)); };
  return { suche, sucheBald: () => { if (jetzt() - zuletzt >= pause) suche(); } };
}
