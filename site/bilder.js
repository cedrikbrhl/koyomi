// Koyomi, Bilder: liegen getrennt vom Text. Jedes wird vorher verkleinert, zuerst auf dem Gerät gesichert und dann einzeln übertragen.
// Geholt wird ein Bild erst, wenn es gleich zu sehen ist. In der Zeile stehen nur seine Kennung und sein Maß.
import { kennung } from './kern.js';

export const HOECHSTENS = 300 * 1024;
const STUFEN = [[2000, .8], [2000, .68], [1600, .7], [1600, .58], [1280, .58], [1024, .54], [800, .5], [600, .45]], TYP = 'image/jpeg', TAG = 864e5;

/** Macht aus einer Bilddatei ein JPEG von höchstens 300 KB. Ort und Kameradaten aus der Datei bleiben dabei zurück. */
export async function verkleinere(datei) {
  const adresse = URL.createObjectURL(datei), img = new Image();
  try {
    img.src = adresse; await img.decode(); const b = img.naturalWidth, h = img.naturalHeight; if (!b || !h) throw new Error('leer');
    const c = document.createElement('canvas'), x = c.getContext('2d'); let kante = 0;
    for (const [lang, guete] of STUFEN) {
      if (lang !== kante) { kante = lang; const f = Math.min(1, lang / Math.max(b, h)); c.width = Math.max(1, Math.round(b * f)); c.height = Math.max(1, Math.round(h * f)); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.imageSmoothingQuality = 'high'; x.drawImage(img, 0, 0, c.width, c.height); }
      const fertig = await new Promise((ja) => c.toBlob(ja, TYP, guete)); if (fertig && fertig.type === TYP && fertig.size <= HOECHSTENS) { const r = { b: await fertig.arrayBuffer(), breite: c.width, hoehe: c.height }; c.width = c.height = 0; return r; }
    }
    throw new Error('zu groß');
  } finally { URL.revokeObjectURL(adresse); }
}

const frist = (p, ms = 45e3) => { let uhr; return Promise.race([p, new Promise((_, nein) => { uhr = setTimeout(() => nein(new Error('dauert zu lange')), ms); })]).finally(() => clearTimeout(uhr)); };

/** @param platte {hole(id), lege(d), weg(id), offene(): Kennungen, alle(): Kennungen} @param klein verkleinert eine Datei */
export function macheBilder({ platte, klein = verkleinere, beiStatus = () => {}, jetzt = Date.now, pause = 60e3 }) {
  const adressen = new Map(), laeuft = new Map(), fehlende = new Set();
  let leitung = null, lauf = null, nochmal = false, wartet = 0, sendeUhr = 0, suchUhr = 0, suchPause = 4e3, waechter = null;

  /* ---------- Übertragen ---------- */
  const zaehle = (n) => { if (n !== wartet) { wartet = n; beiStatus(); } };
  /** Immer nur ein Durchgang. Kommt währenddessen etwas dazu, hängt er noch einen an. */
  function sende() { if (!leitung) return Promise.resolve(); if (lauf) { nochmal = true; return lauf; } return (lauf = durchgang().finally(() => { lauf = null; })); }
  async function durchgang() {
    clearTimeout(sendeUhr); let l = leitung, schief = false;
    try {
      do {
        nochmal = false; l = leitung; const ids = await platte.offene(); zaehle(ids.length);
        for (const id of ids) {
          if (leitung !== l) break; const d = await platte.hole(id); if (!d?.offen) continue;
          try { if (d.weg) { await frist(l.loesche(id)); await platte.weg(id); } else { await frist(l.lege(id, d.b)); const da = await platte.hole(id); if (da && !da.weg) await platte.lege({ ...da, offen: 0 }); } } catch { schief = true; }
        }
      } while (leitung && (nochmal || leitung !== l));
      zaehle((await platte.offene()).length);
    } catch { schief = true; }
    if (schief && leitung) sendeUhr = setTimeout(sende, pause);
  }

  /* ---------- Holen und Zeigen ---------- */
  function adresse(id) {
    if (adressen.has(id)) return Promise.resolve(adressen.get(id)); if (laeuft.has(id)) return laeuft.get(id);
    const p = (async () => {
      let d = await platte.hole(id).catch(() => null);
      if (!d?.b && leitung) { const b = await frist(leitung.hole(id)).catch(() => null); if (b) { d = { id, b, offen: 0, am: jetzt() }; platte.lege(d).catch(() => {}); } }
      if (!d?.b) return null; const u = URL.createObjectURL(new Blob([d.b], { type: TYP })); adressen.set(id, u); return u;
    })().finally(() => laeuft.delete(id)); laeuft.set(id, p); return p;
  }
  function setze(kasten, u) { const img = kasten.querySelector('img') || kasten.appendChild(document.createElement('img')); img.alt = ''; img.draggable = false; img.decoding = 'async'; if (img.src !== u) img.src = u; kasten.classList.remove('fehlt'); fehlende.delete(kasten); }
  async function lade(kasten) { const id = kasten.dataset.bild, u = await adresse(id); if (kasten.dataset.bild !== id) return; if (u) setze(kasten, u); else { kasten.classList.add('fehlt'); fehlende.add(kasten); sucheBald(); } }
  /** Das andere Gerät hat die Zeile schon geschickt, das Bild ist noch unterwegs: später noch einmal nachsehen. */
  function sucheBald() { clearTimeout(suchUhr); for (const k of fehlende) if (!k.isConnected) fehlende.delete(k); if (!fehlende.size || !leitung) return; suchUhr = setTimeout(() => { suchPause = Math.min(suchPause * 1.6, pause); suche(); }, suchPause); }
  const suche = () => { if (!document.hidden) for (const k of [...fehlende]) if (k.isConnected) lade(k); else fehlende.delete(k); };

  return {
    /** Nimmt eine Datei an und gibt zurück, was in der Zeile steht. Erst wenn es sicher auf dem Gerät liegt. */
    async nimm(datei) { const { b, breite, hoehe } = await klein(datei), id = kennung(); await platte.lege({ id, b, offen: 1, am: jetzt() }); sende(); return { bild: id, breite, hoehe }; },
    /** Zeigt ein Bild in `kasten`, sobald es in die Nähe des Bildschirms kommt. */
    zeige(kasten, id) {
      kasten.dataset.bild = id; if (adressen.has(id)) { setze(kasten, adressen.get(id)); return; }
      waechter ??= new IntersectionObserver((l) => { for (const e of l) if (e.isIntersecting) { waechter.unobserve(e.target); lade(e.target); } }, { rootMargin: '500px 0px' }); waechter.observe(kasten);
    },
    adresse,
    /** `neu`: Dieses Gerät gleicht zum ersten Mal mit dem Konto ab, also geht alles einmal raus. */
    async verbinde(l, neu = false) {
      leitung = l; clearTimeout(sendeUhr); clearTimeout(suchUhr); if (!l) return;
      if (neu) for (const id of await platte.alle().catch(() => [])) { const d = await platte.hole(id); if (d?.b && !d.offen) await platte.lege({ ...d, offen: 1 }); }
      suche(); await sende();
    },
    wecke() { suchPause = 4e3; suche(); return sende(); },
    /** Endgültig weg, auch auf dem Server. Klappt das gerade nicht, merkt es sich das Gerät. */
    async entferne(ids) { for (const id of ids) { const u = adressen.get(id); if (u) { URL.revokeObjectURL(u); adressen.delete(id); } await platte.lege({ id, weg: true, offen: 1, am: jetzt() }); } if (ids.length) await sende(); },
    /** Was ein anderes Gerät endgültig gelöscht hat, liegt hier noch als Abschrift. */
    async fege(gebraucht) { if (!gebraucht.size) return; for (const id of await platte.alle()) if (!gebraucht.has(id)) { const d = await platte.hole(id); if (d && !d.offen && jetzt() - d.am > TAG) await platte.weg(id); } },
    get wartet() { return wartet; },
  };
}

/** Eine eigene Datenbank neben der für den Text. */
export function bilderPlatte(name = 'koyomi-bilder') {
  let db = null;
  const oeffne = () => (db ??= new Promise((ja, nein) => {
    const a = indexedDB.open(name, 1);
    a.onupgradeneeded = () => a.result.createObjectStore('bilder', { keyPath: 'id' }).createIndex('offen', 'offen');
    a.onsuccess = () => { a.result.onclose = () => { db = null; }; a.result.onversionchange = () => { a.result.close(); db = null; }; ja(a.result); };
    a.onerror = () => { db = null; nein(a.error); }; setTimeout(() => nein(new Error('Datenbank antwortet nicht')), 8000);
  }));
  const mit = async (modus, fn, nochmal = true) => {
    try { const d = await oeffne(); return await new Promise((ja, nein) => { const t = d.transaction('bilder', modus), r = fn(t.objectStore('bilder')); t.oncomplete = () => ja(r?.result); t.onerror = t.onabort = () => nein(t.error); }); }
    catch (e) { db = null; if (nochmal) return mit(modus, fn, false); throw e; } // wie in lager.js: Safari verliert die Verbindung im Hintergrund
  };
  return { hole: (id) => mit('readonly', (s) => s.get(id)), lege: (d) => mit('readwrite', (s) => { s.put(d); }), weg: (id) => mit('readwrite', (s) => { s.delete(id); }), offene: () => mit('readonly', (s) => s.index('offen').getAllKeys(1)), alle: () => mit('readonly', (s) => s.getAllKeys()) };
}

/* ---------- Auswählen und Ansehen ---------- */
let offen = null, waehlt = false;
/** Gerade wird ein Bild gewählt oder groß angesehen: kein Neuladen, keine Tasten für die Liste dahinter. */
export const beschaeftigt = () => waehlt || !!offen;
/** Ein kopierter Text kann ein Bild von sich selbst dabeihaben (Pages, Word), dann zählt der Text. Ein kopiertes Bild bringt manchmal seinen Dateinamen oder seine Adresse mit, dann zählt das Bild. */
export const nurBilder = (d) => { const l = d ? [...d.files] : []; return l.some((f) => f.type.startsWith('image/')) && d.getData('text/plain').split(/\r?\n/).map((t) => t.trim()).every((t) => !t || /^(https?|file|data|blob):\S+$/.test(t) || l.some((f) => t === f.name || t.endsWith(`/${f.name}`))); };
/** Das iPhone fragt bei diesem Feld selbst: Mediathek, Foto aufnehmen oder Datei. Muss direkt aus dem Antippen heraus laufen. */
export function waehleBilder(tut) {
  const f = document.createElement('input'); f.type = 'file'; f.accept = 'image/*'; f.multiple = true; f.hidden = true; waehlt = true;
  const zu = () => { waehlt = false; f.remove(); }; f.onchange = () => { const l = [...f.files]; zu(); if (l.length) tut(l); }; f.oncancel = zu; document.body.append(f); f.click();
}

/** Ein Bild über dem ganzen Fenster. Zwei Finger oder Doppeltippen vergrößern, Antippen oder Herunterziehen schließt. */
export function zeigeGross(laden, danach = () => {}) {
  offen?.(); document.activeElement?.blur?.();
  const g = document.createElement('div'), img = document.createElement('img'), x = document.createElement('button'), finger = new Map(); let s = 1, dx = 0, dy = 0, start = null, bewegt = false, tipp = 0, zuletzt = 0;
  g.className = 'gross'; g.setAttribute('role', 'dialog'); g.setAttribute('aria-modal', 'true'); g.setAttribute('aria-label', 'Bild'); img.alt = 'Bild'; img.draggable = false; x.className = 'grosszu'; x.setAttribute('aria-label', 'Schließen'); x.innerHTML = '<svg viewBox="0 0 18 18" aria-hidden="true"><path d="M4.500 4.500l9 9m0-9l-9 9"/></svg>'; g.append(img, x);
  const male = (weich) => { img.style.transition = weich ? '' : 'none'; img.style.transform = `translate(${dx}px,${dy}px) scale(${s})`; g.style.setProperty('--da', s > 1 ? 1 : Math.max(.3, 1 - Math.abs(dy) / 400)); };
  const grenze = () => { const mx = Math.max(0, (img.offsetWidth * s - g.clientWidth) / 2), my = Math.max(0, (img.offsetHeight * s - g.clientHeight) / 2); dx = Math.max(-mx, Math.min(mx, dx)); dy = Math.max(-my, Math.min(my, dy)); };
  const zoome = (n, px, py) => { n = Math.max(1, Math.min(6, n)); const r = g.getBoundingClientRect(), mx = px - r.left - r.width / 2, my = py - r.top - r.height / 2; dx = mx - (mx - dx) * n / s; dy = my - (my - dy) * n / s; s = n; };
  const mitte = () => { const [a, b = a] = [...finger.values()]; return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, weit: Math.hypot(a.x - b.x, a.y - b.y) }; };
  const zu = () => { if (offen !== zu) return; offen = null; clearTimeout(tipp); removeEventListener('keydown', taste, true); g.classList.add('weg'); setTimeout(() => g.remove(), 200); danach(); };
  const taste = (e) => { e.stopPropagation(); if (['Escape', ' ', 'Enter', 'Backspace'].includes(e.key)) { e.preventDefault(); zu(); } else if (e.key === 'Tab') { e.preventDefault(); x.focus(); } };
  g.addEventListener('pointerdown', (e) => { if (x.contains(e.target) || e.button) return; try { g.setPointerCapture(e.pointerId); } catch { /* schon wieder weg */ } finger.set(e.pointerId, { x: e.clientX, y: e.clientY }); if (finger.size === 1) bewegt = false; else bewegt = true; start = mitte(); });
  g.addEventListener('pointermove', (e) => {
    if (!finger.has(e.pointerId)) return; finger.set(e.pointerId, { x: e.clientX, y: e.clientY }); const m = mitte(); if (!bewegt && Math.hypot(m.x - start.x, m.y - start.y) < 8) return; bewegt = true;
    if (finger.size > 1) { zoome(s * m.weit / (start.weit || m.weit), m.x, m.y); dx += m.x - start.x; dy += m.y - start.y; } else if (s > 1) { dx += m.x - start.x; dy += m.y - start.y; } else dy += m.y - start.y; start = m; if (s > 1) grenze(); male();
  });
  const los = (e) => {
    if (!finger.delete(e.pointerId)) return; if (finger.size) { start = mitte(); return; }
    if (bewegt) { if (s === 1 && Math.abs(dy) > 90) { zu(); return; } if (s === 1) dx = dy = 0; grenze(); male(true); return; } if (e.type === 'pointercancel') return;
    const jetzt = Date.now(); clearTimeout(tipp); if (jetzt - zuletzt < 300) { zuletzt = 0; if (s > 1) { s = 1; dx = dy = 0; } else { zoome(2.5, e.clientX, e.clientY); grenze(); } male(true); } else { zuletzt = jetzt; if (s === 1 || e.target === g) tipp = setTimeout(zu, 300); }
  };
  g.addEventListener('pointerup', los); g.addEventListener('pointercancel', los); g.addEventListener('wheel', (e) => { e.preventDefault(); if (e.ctrlKey) zoome(s * Math.exp(-e.deltaY / 120), e.clientX, e.clientY); else if (s > 1) { dx -= e.deltaX; dy -= e.deltaY; } grenze(); male(); }, { passive: false });
  x.onclick = zu; offen = zu; addEventListener('keydown', taste, true); document.body.append(g); x.focus({ preventScroll: true });
  laden.then((u) => { if (u) img.src = u; else { const p = document.createElement('p'); p.textContent = 'Das Bild ist auf diesem Gerät noch nicht angekommen.'; img.replaceWith(p); } });
  return zu;
}
