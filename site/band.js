// Koyomi, Zeitband: jeder Tag eine Scheibe in seiner Jahresfarbe. Satt heißt „da steht etwas“, blass heißt leer.
// Der gewählte Tag ist breit, trägt seine Zahl und füllt sich mit jedem Haken. Ziehen blättert durch die Tage.
import { MONATE, TAGE, abstand, datumText, farbe, heute, jahrVon, plus, tagImMonat, tagNr, wochentag } from './kern.js';

const NULL = '2000-01-01', nr = (t) => abstand(NULL, t), tagVon = (n) => plus(NULL, n);
const LUPE = [36, 13, 10.5, 8.5, 7, 6, 5.2, 4.6, 4.1, 3.7, 3.4, 3.1, 2.9], RING = 2.8;
const HELL = { sl: .735, sc: .13, ll: .9, lc: .03, pl: .735, tl: .27, tc: .06 }, DUNKEL = { sl: .7, sc: .115, ll: .34, lc: .035, pl: .505, tl: .94, tc: .018 };
const ruhig = matchMedia('(prefers-reduced-motion: reduce)'), nacht = matchMedia('(prefers-color-scheme: dark)');

export function macheBand(canvas, { istVoll, stand, beiTag, beiLos = () => {} }) {
  const g = canvas.getContext('2d');
  let art = 'ring', hb = 40, breit = 44, W = 0, H = 0, tag = heute(), p = nr(tag), ziel = p, lauf = 0, zuletzt = 0, zieht = null, pegel = stand(tag), pegelV = 0, pegelTag = tag, farben = null;
  const neueFarben = () => { const x = nacht.matches ? DUNKEL : HELL; farben = Array.from({ length: 368 }, (_, n) => { const { h, c } = farbe(n), s = x.sc * (.35 + .65 * c), f = (l, k) => `oklch(${l} ${k.toFixed(4)} ${h.toFixed(1)})`; return { voll: f(x.sl, s), leer: f(x.ll, x.lc), grund: f(x.ll, x.lc * 1.6), pegel: f(x.pl, s), tinte: f(x.tl, x.tc * c) }; }); };
  neueFarben(); nacht.addEventListener('change', () => { neueFarben(); male(); });

  /* Breite von der Mitte bis zum Abstand u (in Tagen). Innen die Lupe, außen gleich schmale Scheiben. */
  const kante = []; const lupe = () => { kante.length = 0; let s = breit / 2; kante.push(s); for (let i = 1; i < LUPE.length; i++) kante.push(s += LUPE[i]); };
  lupe();
  const ENDE = LUPE.length - .5;
  const weite = (u, rest) => { const a = Math.abs(u); let w; if (a <= .5) w = a * breit; else if (a >= ENDE) w = kante.at(-1) + (a - ENDE) * rest; else { const i = Math.floor(a - .5), t = a - .5 - i; w = kante[i] + (kante[i + 1] - kante[i]) * t; } return u < 0 ? -w : w; };
  function lage() {
    if (art === 'ring') return { x: (n) => W / 2 + weite(n - p, RING), von: Math.floor(p - 12 - W / 2 / RING), bis: Math.ceil(p + 12 + W / 2 / RING) };
    const jahr = jahrVon(tagVon(Math.round(p))), von = nr(`${jahr}-01-01`), bis = nr(`${jahr}-12-31`), a = von - .5 - p, b = bis + .5 - p;
    const innen = weite(Math.min(b, ENDE), 0) - weite(Math.max(a, -ENDE), 0), aussen = Math.max(0, b - ENDE) + Math.max(0, -ENDE - a), rest = (W - innen) / aussen, links = weite(a, rest);
    return { x: (n) => weite(n - p, rest) - links, von, bis };
  }
  function male() {
    if (!W) return;
    const dpr = devicePixelRatio || 1; g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, H);
    const { x, von, bis } = lage(), heuteNr = nr(heute()), jahrlang = art === 'jahr';
    let t = tagVon(von);
    for (let n = von; n <= bis; n++, t = plus(t, 1)) {
      const l = x(n - .5), w = x(n + .5) - l; if (l + w < 0 || l > W) continue;
      const e = Math.max(0, 1 - Math.abs(n - p)), luecke = w > 5 ? 1.6 : w > 3 ? 1.1 : .7, ww = w - luecke, y = 6 - 6 * e, h = hb - 6 + 12 * e, f = farben[tagNr(t)], voll = istVoll(t);
      g.beginPath(); g.roundRect(l + luecke / 2, y, ww, h, Math.min(ww / 2, 3.5 + 5.5 * e));
      if (!e) { g.fillStyle = voll ? f.voll : f.leer; g.fill(); }
      else {
        const s = t === pegelTag ? pegel : stand(t), hoehe = voll ? 1 - (1 - s) * e : s * e;
        g.save(); g.clip(); g.fillStyle = f.grund; g.fillRect(l, y, w, h); g.fillStyle = f.pegel; g.fillRect(l, y + h * (1 - hoehe), w, h * 1.4); g.restore();
        if (w > 20) { g.globalAlpha = Math.max(0, e * 2 - 1); g.fillStyle = f.tinte; g.font = `700 ${breit > 40 ? 17 : 15}px "Tagein Display", system-ui`; g.textAlign = 'center'; g.textBaseline = 'alphabetic'; g.fillText(tagImMonat(t), l + w / 2, y + h / 2 + (breit > 40 ? 6 : 5.4)); g.globalAlpha = 1; }
      }
      if (n === heuteNr && e < .5) { g.beginPath(); g.arc(l + w / 2, hb + 4.5, 1.9, 0, 7); g.fillStyle = f.tinte; g.fill(); } // Punkt: hier ist heute
    }
    if (jahrlang) {
      const jahr = jahrVon(tagVon(Math.round(p))), schrift = getComputedStyle(canvas); g.font = `500 13px "Tagein Text", system-ui`; g.textAlign = 'left'; g.textBaseline = 'alphabetic'; g.fillStyle = schrift.color;
      MONATE.forEach((m, i) => g.fillText(m.length > 5 ? m.slice(0, 3) : m, x(nr(`${jahr}-${String(i + 1).padStart(2, '0')}-01`) - .5), hb + 26));
    }
  }
  const starte = () => { if (!lauf) { zuletzt = performance.now(); lauf = requestAnimationFrame(schritt); } };
  function schritt(jetzt) {
    const dt = Math.max(0, Math.min(40, jetzt - zuletzt)); zuletzt = jetzt;
    if (!zieht) { p += (ziel - p) * (1 - Math.exp(-dt / 75)); if (Math.abs(ziel - p) < .004) p = ziel; }
    const s = stand(tag); for (let i = 0; i < 4; i++) { pegelV += ((s - pegel) * 190 - pegelV * 17) * dt / 4000; pegel += pegelV * dt / 4000; }
    if (Math.abs(s - pegel) < .002 && Math.abs(pegelV) < .01) { pegel = s; pegelV = 0; }
    male(); lauf = p !== ziel || pegel !== s || zieht ? requestAnimationFrame(schritt) : 0;
  }
  const melde = (t, wie) => { if (t === tag) return; tag = t; pegelTag = t; pegel = stand(t); pegelV = 0; sage(); beiTag(t, wie); };
  const sage = () => { canvas.setAttribute('aria-valuenow', tagNr(tag)); canvas.setAttribute('aria-valuetext', `${TAGE[wochentag(tag)]}, ${datumText(tag)} ${jahrVon(tag)}`); };
  const band = {
    setze(t, { sofort = false } = {}) {
      if (zieht) return;
      const neu = nr(t), anderesJahr = art === 'jahr' && jahrVon(t) !== jahrVon(tagVon(Math.round(p)));
      if (t !== tag) { tag = t; pegelTag = t; pegel = stand(t); pegelV = 0; sage(); }
      ziel = neu; if (sofort || ruhig.matches || anderesJahr) p = neu; else if (Math.abs(p - neu) > 60) p = neu - 60 * Math.sign(neu - p);
      starte();
    },
    /** Während eines Wischens über das Blatt läuft das Band mit. */
    neige(um) { if (!zieht) { p = nr(tag) + um; male(); } },
    neu() { if (ruhig.matches) pegel = stand(tag); starte(); },
    form(neueArt, hoehe, mitte) { art = neueArt; hb = hoehe; breit = mitte; lupe(); miss(); },
  };
  function miss() { const r = canvas.getBoundingClientRect(); if (!r.width) { W = 0; return; } W = canvas.clientWidth; H = hb + (art === 'jahr' ? 32 : 8); canvas.style.height = `${H}px`; const dpr = devicePixelRatio || 1; canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr); male(); }
  new ResizeObserver(() => { if (canvas.clientWidth !== W) miss(); }).observe(canvas);
  document.fonts?.ready.then(male);

  const scheibe = (px) => { const { x, von, bis } = lage(); for (let n = von; n <= bis; n++) if (px < x(n + .5)) return n; return bis; };
  canvas.addEventListener('pointerdown', (e) => {
    if (e.button) return; canvas.setPointerCapture(e.pointerId);
    const px = e.clientX - canvas.getBoundingClientRect().left; zieht = { x0: px, x: px, zeit: e.timeStamp, v: 0, p0: p, da: scheibe(px), los: false };
    if (art === 'jahr') { zieht.p0 = zieht.da; zieht.sprung = true; } starte();
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!zieht) return; const px = e.clientX - canvas.getBoundingClientRect().left, dx = px - zieht.x0;
    if (!zieht.los && Math.abs(dx) < 4) return; zieht.los = true;
    const dt = Math.max(1, e.timeStamp - zieht.zeit); zieht.v = zieht.v * .6 + (-(px - zieht.x) / 11 / dt) * .4; zieht.x = px; zieht.zeit = e.timeStamp;
    if (art === 'ring') p = zieht.p0 - dx / 11;
    else { const j = jahrVon(tag), a = nr(`${j}-01-01`), b = nr(`${j}-12-31`); p = Math.min(b, Math.max(a, zieht.p0 + dx * (b - a) / W)); }
    ziel = p; melde(tagVon(Math.round(p)), 'zieht');
  });
  const los = (e) => {
    if (!zieht) return; const z = zieht; zieht = null;
    const n = !z.los ? z.da : art === 'ring' && e.timeStamp - z.zeit < 60 ? Math.round(p + z.v * 170) : Math.round(p);
    ziel = n; if (ruhig.matches) p = n; melde(tagVon(n), z.los ? 'zieht' : 'tipp'); beiLos(tag, z.los); starte();
  };
  canvas.addEventListener('pointerup', los); canvas.addEventListener('pointercancel', los);
  canvas.addEventListener('wheel', (e) => { if (Math.abs(e.deltaX) < Math.abs(e.deltaY) || art !== 'ring') return; e.preventDefault(); rad += e.deltaX; const n = Math.trunc(rad / 22); if (n) { rad -= n * 22; const t = plus(tag, n); ziel = nr(t); melde(t, 'zieht'); starte(); } }, { passive: false });
  let rad = 0;
  canvas.addEventListener('keydown', (e) => {
    if (e.altKey || e.metaKey || e.ctrlKey) return;
    const um = { ArrowLeft: -1, ArrowRight: 1, ArrowDown: -1, ArrowUp: 1, PageUp: -30, PageDown: 30 }[e.key], t = um ? plus(tag, um) : e.key === 'Home' ? heute() : null;
    if (t) { e.preventDefault(); band.setze(t); beiTag(t, 'taste'); }
  });
  for (const [k, v] of Object.entries({ role: 'slider', tabindex: 0, 'aria-label': 'Tag wählen', 'aria-valuemin': 1, 'aria-valuemax': 366 })) canvas.setAttribute(k, v);
  sage();
  return band;
}
