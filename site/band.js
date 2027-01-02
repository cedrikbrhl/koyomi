// Koyomi, Zeitband: eine Glaskapsel mit einem feinen Strich je Tag. Lang und in der Jahresfarbe heißt „da steht etwas“, kurz und blass heißt leer.
// Der gewählte Tag ist rund und trägt seine Zahl. Ziehen blättert durch die Tage.
// Auf dem Weg in die Mitte wächst der Strich weich zur Scheibe.
import { MONATE, TAGE, abstand, datumText, farbe, heute, jahrVon, plus, tagImMonat, tagNr, wochentag } from './kern.js';

const NULL = '2000-01-01', nr = (t) => abstand(NULL, t), tagVon = (n) => plus(NULL, n);
const LUPE = [36, 13, 10.5, 8.5, 7, 6, 5.2, 4.6, 4.1, 3.7, 3.4, 3.1, 2.9], FEIN = [44, 13, 11, 11, 11, 11, 11, 11, 11, 11, 11, 11, 11], RING = 11, LUFT = 12; // LUFT: Abstand des Jahres zum runden Rand
const HELL = { sl: .735, sc: .13, ll: .9, lc: .03, tl: .27, tc: .06 }, DUNKEL = { sl: .7, sc: .115, ll: .34, lc: .035, tl: .94, tc: .018 }; // tl: Zahl auf dem gewählten Tag
const ruhig = matchMedia('(prefers-reduced-motion: reduce)'), nacht = matchMedia('(prefers-color-scheme: dark)');

export function macheBand(canvas, { istVoll, beiTag, beiLos = () => {}, beiMitte = () => {} }) {
  const g = canvas.getContext('2d');
  let art = 'ring', hb = 40, breit = 44, W = 0, H = 0, tag = heute(), p = nr(tag), ziel = p, lauf = 0, zuletzt = 0, zieht = null, farben = null, zeit = 75;
  let namen = []; // wo am Jahresband welcher Monat steht
  let klang = null; // was gerade nachklingt, siehe lohn.js
  let heim = false, M = 0; // heim: Am Telefon und im kleinen Fenster führt ein Tipp auf die Mitte zu heute. M: Mitte der Leiste, auch wenn rechts kein Knopf steht
  const neueFarben = () => { const x = nacht.matches ? DUNKEL : HELL; farben = Array.from({ length: 368 }, (_, n) => { const { h, c } = farbe(n), s = x.sc * (.35 + .65 * c), f = (l, k) => `oklch(${l} ${k.toFixed(4)} ${h.toFixed(1)})`; return { voll: f(x.sl, s), leer: f(x.ll, x.lc), grund: f(x.ll, x.lc * 1.6), strich: f(nacht.matches ? .5 : .8, x.lc * .9), tinte: f(x.tl, x.tc * c) }; }); };
  neueFarben(); nacht.addEventListener('change', () => { neueFarben(); male(); });

  /* Breite von der Mitte bis zum Abstand u (in Tagen). Im Jahr innen die Lupe, außen gleich schmale Striche. In der kurzen Leiste liegen alle gleich weit auseinander, so läuft sie genau mit dem Finger. */
  const kante = []; const lupe = () => { kante.length = 0; let s = breit / 2; kante.push(s); for (let i = 1; i < LUPE.length; i++) kante.push(s += (art === 'ring' ? FEIN : LUPE)[i]); };
  lupe();
  const ENDE = LUPE.length - .5;
  const weite = (u, rest) => { const a = Math.abs(u); let w; if (a <= .5) w = a * breit; else if (a >= ENDE) w = kante.at(-1) + (a - ENDE) * rest; else { const i = Math.floor(a - .5), t = a - .5 - i; w = kante[i] + (kante[i + 1] - kante[i]) * t; } return u < 0 ? -w : w; };
  function lage() {
    if (art === 'ring') return { x: (n) => M + weite(n - p, RING), von: Math.floor(p - 12 - M / RING), bis: Math.ceil(p + 12 + (W - M) / RING) };
    const jahr = jahrVon(tagVon(Math.round(p))), von = nr(`${jahr}-01-01`), bis = nr(`${jahr}-12-31`), B = W - 2 * LUFT, a = von - .5 - p, b = bis + .5 - p;
    const innen = weite(Math.min(b, ENDE), 0) - weite(Math.max(a, -ENDE), 0), aussen = Math.max(0, b - ENDE) + Math.max(0, -ENDE - a), rest = (B - innen) / aussen, links = weite(a, rest);
    return { x: (n) => LUFT + weite(n - p, rest) - links, von, bis };
  }
  /** Wie weit sich ein Strich gerade hebt und wie stark er gefärbt ist. Genannte Tage kommen nacheinander, sonst läuft eine Welle von der Mitte nach außen. */
  function nachklang(n, px, mitte, jetzt) {
    const nr = klang.tage ? klang.tage.indexOf(n) : 0; if (nr < 0) return null;
    const t = jetzt - klang.start - (klang.tage ? nr * klang.versatz : Math.min(1, Math.abs(px - mitte) / (W / 2)) * klang.dauer); if (t <= 0) return null;
    return { hub: ruhig.matches ? 0 : klang.kraft * Math.exp(-t / 330) * Math.sin(Math.PI * t / 230), farbe: Math.min(1, t / 120) * Math.max(0, 1 - Math.max(0, t - klang.halt) / 600) };
  }
  function male() {
    if (!W) return;
    const dpr = devicePixelRatio || 1; g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, H);
    const { x, von, bis } = lage(), heuteNr = nr(heute()), jahrlang = art === 'jahr', cy = hb / 2 + 4, LINSE = hb - 4, jetzt = performance.now(), mitteX = klang && x(p);
    let t = tagVon(von);
    for (let n = von; n <= bis; n++, t = plus(t, 1)) {
      const l = x(n - .5), w = x(n + .5) - l; if (l + w < 0 || l > W) continue;
      const e = Math.max(0, 1 - Math.abs(n - p)), rund = e * e * (3 - 2 * e), f = farben[tagNr(t)], voll = istVoll(t), nah = Math.exp(-Math.max(0, Math.abs(n - p) - 1) / 4), mitte = l + w / 2;
      const nk = klang && nachklang(n, mitte, mitteX, jetzt), hub = nk?.hub ?? 0, ton = nk?.farbe ?? 0;
      const strich = Math.min(3, w - Math.min(1.2, w * .4)) + ton * .6 * (w > 5), hoch = hb * (voll ? .45 : .225) * Math.max(.35, 1 + hub * (voll ? 1 : 1.5)), bb = strich + (Math.max(LINSE, breit - 4) * (1 + .1 * hub) - strich) * rund, h = hoch + (LINSE * (1 + .14 * hub) - hoch) * rund, y = cy - h / 2, form = () => { g.beginPath(); g.roundRect(mitte - bb / 2, y, bb, h, Math.min(bb, h) / 2); };
      if (rund < .99) { form(); g.globalAlpha = (voll ? 1 : .75) * (jahrlang ? .6 + .4 * nah : 1); g.fillStyle = voll ? f.voll : f.strich; if (ton < 1) { const a = g.globalAlpha; g.globalAlpha = a * (1 - ton); g.fill(); g.globalAlpha = a; } if (ton) { g.globalAlpha = ton; g.fillStyle = klang.farbe; g.fill(); } g.globalAlpha = 1; }
      if (e) {
        form(); g.globalAlpha = 1 - (1 - rund) ** 3; g.fillStyle = f.grund; g.fill(); g.globalAlpha = 1; // hell, bevor der Strich breit wird: sonst blitzt beim Wischen eine dunkle Fläche auf
        if (ton) { g.globalAlpha = ton * rund * (nacht.matches ? .4 : .7); g.fillStyle = klang.farbe; g.fill(); g.globalAlpha = 1; }
        if (e > .6) {
          g.font = `700 ${breit > 40 ? 17 : 15}px "Tagein Display", system-ui`; g.textAlign = 'center'; g.textBaseline = 'alphabetic';
          const hin = heim && n !== heuteNr ? Math.sign(heuteNr - n) : 0; // der kleine Pfeil zeigt, wo heute liegt
          g.globalAlpha = Math.min(1, (e - .6) * 3.2); g.fillStyle = g.strokeStyle = f.tinte; g.fillText(tagImMonat(t), mitte - hin * (breit > 40 ? 4.7 : 4), cy + (breit > 40 ? 6 : 5.4));
          if (hin) { const px = mitte + hin * (breit / 2 - (breit > 40 ? 10.5 : 6.8)); g.lineWidth = 1.9; g.lineCap = g.lineJoin = 'round'; g.beginPath(); const k = breit > 40 ? 3.6 : 2.9; g.moveTo(px - hin * k * .83, cy - k); g.lineTo(px, cy); g.lineTo(px - hin * k * .83, cy + k); g.stroke(); }
          g.globalAlpha = 1;
        }
      }
      if (n === heuteNr && e < .5) { g.globalAlpha = 1 - 2 * e; g.beginPath(); g.arc(mitte, cy + hb * .375, 1.9, 0, 7); g.fillStyle = f.tinte; g.fill(); g.globalAlpha = 1; } // Punkt: hier ist heute
    }
    if (jahrlang) {
      const jahr = jahrVon(tagVon(Math.round(p))), schrift = getComputedStyle(canvas); g.font = `400 12px "Tagein Text", system-ui`; g.globalAlpha = .9; namen = []; g.textAlign = 'left'; g.textBaseline = 'alphabetic'; g.fillStyle = schrift.color;
      let bis = -9; MONATE.forEach((m, i) => { const wort = m.slice(0, 3), n = nr(`${jahr}-${String(i + 1).padStart(2, '0')}-01`), l = x(n - .5); if ((W < 480 && i % 2) || l < bis + 5) return; /* im schmalen Fenster nur jeder zweite */ g.fillText(wort, l, hb + 23); bis = l + g.measureText(wort).width; namen.push({ n, l, bis }); }); g.globalAlpha = 1;
    }
  }
  const starte = () => { if (!lauf) { zuletzt = performance.now(); lauf = requestAnimationFrame(schritt); } };
  function schritt(jetzt) {
    const dt = Math.max(0, Math.min(40, jetzt - zuletzt)); zuletzt = jetzt;
    if (!zieht || art === 'jahr') { p += (ziel - p) * (1 - Math.exp(-dt / (zieht ? 30 : zeit))); if (Math.abs(ziel - p) < .004) p = ziel; }
    if (klang && performance.now() > klang.ende) verklinge();
    male(); lauf = p !== ziel || zieht || klang ? requestAnimationFrame(schritt) : 0;
  }
  const verklinge = () => { klang = null; delete canvas.dataset.klang; };
  const melde = (t, wie) => { if (t === tag) return; tag = t; sage(); beiTag(t, wie); };
  const sage = () => { canvas.setAttribute('aria-valuenow', tagNr(tag)); canvas.setAttribute('aria-valuetext', `${TAGE[wochentag(tag)]}, ${datumText(tag)} ${jahrVon(tag)}`); };
  const band = {
    setze(t, { sofort = false } = {}) {
      if (zieht) return;
      const neu = nr(t), anderesJahr = art === 'jahr' && jahrVon(t) !== jahrVon(tagVon(Math.round(p)));
      if (t !== tag) { tag = t; sage(); }
      ziel = neu; zeit = 75; if (sofort || ruhig.matches || anderesJahr) p = neu; else if (art === 'ring' && Math.abs(p - neu) > 60) p = neu - 60 * Math.sign(neu - p);
      starte();
    },
    /** Während eines Wischens über das Blatt läuft das Band mit. */
    neige(um) { if (!zieht) { p = ziel = nr(tag) + um; male(); } },
    /** Gutes klingt nach: `tage` heben sich nacheinander, ohne sie läuft eine Welle über den ganzen Strahl. Ein Griff an den Strahl beendet es. */
    klinge({ was, tage, farbe: ton, kraft, dauer = 0, versatz = 0, halt, warte = 0 }) { if (zieht || !W) return; const start = performance.now() + warte; klang = { tage: tage?.map(nr), farbe: ton, kraft, dauer, versatz, halt, start, ende: start + (tage ? tage.length * versatz : dauer) + halt + 620 }; canvas.dataset.klang = was; starte(); },
    still() { if (klang) { verklinge(); starte(); } },
    get zieht() { return !!zieht; },
    neu() { starte(); },
    form(neueArt, hoehe, mitte, mitHeim = false) { art = neueArt; hb = hoehe; heim = mitHeim; breit = mitte; lupe(); miss(); },
  };
  function miss() { const r = canvas.getBoundingClientRect(); if (!r.width) { W = 0; return; } W = canvas.clientWidth; const l = canvas.closest('.fuss')?.getBoundingClientRect(); M = heim && l ? l.left + l.width / 2 - r.left : W / 2; canvas.parentNode.style.setProperty('--m', `${M}px`); H = hb + (art === 'jahr' ? 32 : 8); canvas.style.height = `${H}px`; const dpr = devicePixelRatio || 1; canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr); male(); }
  new ResizeObserver(() => { if (canvas.clientWidth !== W) miss(); }).observe(canvas);
  document.fonts?.ready.then(male);

  /** Der Tag, dessen Scheibe groß genau unter dem Zeiger stünde. Die Lupe verschiebt alles, darum wird gesucht statt gerechnet. */
  const unterZeiger = (px, a, b) => { const alt = p; for (let i = 0; i < 14; i++) { p = (a + b) / 2; if (lage().x(p) < px) a = p; else b = p; } const n = Math.round(p); p = alt; return n; };
  const scheibe = (px) => { const { x, von, bis } = lage(); for (let n = von; n <= bis; n++) if (px < x(n + .5)) return n; return bis; };
  /** Ein Klick meint, was man gerade sieht: den Strich unter dem Zeiger oder den Monatsnamen. Erst beim Ziehen folgt die Lupe dem Zeiger. */
  const treffer = (px, py) => (art === 'jahr' && py > hb + 6 && namen.find(({ l, bis }) => px >= l - 8 && px <= bis + 8)?.n) || scheibe(px);
  canvas.addEventListener('pointerdown', (e) => {
    if (e.button || zieht) return; if (klang) verklinge(); canvas.setPointerCapture(e.pointerId);
    const px = e.clientX - canvas.getBoundingClientRect().left; zieht = { id: e.pointerId, x0: px, y0: e.clientY, x: px, zeit: e.timeStamp, v: 0, p0: p, steht: Math.round(ziel), da: treffer(px, e.clientY - canvas.getBoundingClientRect().top), los: false };
    if (art === 'jahr') { const m = lage().x(p); zieht.griff = Math.abs(px - m) < breit / 2 ? px - m : 0; } zeit = 75; starte();
  });
  canvas.addEventListener('pointermove', (e) => {
    if (zieht?.id !== e.pointerId) return; const px = e.clientX - canvas.getBoundingClientRect().left, dx = px - zieht.x0;
    if (!zieht.los && Math.abs(e.clientY - zieht.y0) > 10 && Math.abs(e.clientY - zieht.y0) > Math.abs(dx)) { brichAb(); return; } // senkrecht gewischt, nicht getippt
    if (!zieht.los && Math.abs(dx) < 4) return; zieht.los = true;
    const dt = Math.max(1, e.timeStamp - zieht.zeit); zieht.v = zieht.v * .6 + (-(px - zieht.x) / 11 / dt) * .4; zieht.x = px; zieht.zeit = e.timeStamp;
    if (art === 'ring') p = zieht.p0 - dx / 11;
    else { const j = jahrVon(tag), a = nr(`${j}-01-01`), b = nr(`${j}-12-31`); ziel = Math.min(b, Math.max(a, unterZeiger(px - zieht.griff, a, b))); }
    if (art === 'ring') ziel = p; melde(tagVon(Math.round(ziel)), 'zieht');
  });
  const brichAb = () => { if (!zieht) return; const z = zieht; zieht = null; if (z.los) { ziel = Math.round(art === 'jahr' ? ziel : p); melde(tagVon(ziel), 'zieht'); beiLos(tag, true); } else ziel = z.steht; starte(); };
  const los = (e) => {
    if (zieht?.id !== e.pointerId) return; const z = zieht; zieht = null;
    if (heim && !z.los && Math.abs(z.x0 - M) <= breit / 2 + 3) { // Auf der Mitte: zu heute. Läuft das Band schon dorthin, stört ein zweiter Tipp nicht; läuft es nach einem Wurf, hält er es nur an.
      const rollt = Math.abs(z.p0 - z.steht) > .5; if (z.steht === nr(heute())) { if (rollt || z.da === z.steht) { starte(); return; } } else if (!rollt) { starte(); beiMitte(); return; }
    }
    const n = !z.los ? z.da : art === 'ring' && e.timeStamp - z.zeit < 60 ? Math.round(p + z.v * 140) : Math.round(art === 'jahr' ? ziel : p);
    zeit = z.los && art === 'ring' && n !== Math.round(p) ? 140 : 75; /* Schwung läuft aus, statt nochmal schneller zu werden */ ziel = n; if (ruhig.matches) p = n; melde(tagVon(n), z.los ? 'zieht' : 'tipp'); beiLos(tag, z.los); starte();
  };
  canvas.addEventListener('pointerup', los); canvas.addEventListener('pointercancel', (e) => { if (zieht?.id === e.pointerId) brichAb(); });
  /* Zwei Finger auf dem Trackpad zeigen, wohin es geht: nach rechts heißt später. Ziehen greift dagegen den Streifen selbst. */
  canvas.addEventListener('wheel', (e) => { if (Math.abs(e.deltaX) < Math.abs(e.deltaY) || art !== 'ring') return; e.preventDefault(); rad -= e.deltaX; const n = Math.trunc(rad / 22); if (n) { rad -= n * 22; const t = plus(tag, n); ziel = nr(t); if (ruhig.matches) p = ziel; melde(t, 'zieht'); starte(); clearTimeout(radUhr); radUhr = setTimeout(() => beiLos(tag, true), 200); } }, { passive: false });
  let rad = 0, radUhr = 0;
  canvas.addEventListener('keydown', (e) => {
    if (e.altKey || e.metaKey || e.ctrlKey) return; if (heim && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); beiMitte(); return; }
    const um = { ArrowLeft: -1, ArrowRight: 1, ArrowDown: -1, ArrowUp: 1, PageUp: -30, PageDown: 30 }[e.key], t = um ? plus(tag, um) : e.key === 'Home' ? heute() : null;
    if (t) { e.preventDefault(); band.setze(t); beiTag(t, 'taste'); }
  });
  for (const [k, v] of Object.entries({ role: 'slider', tabindex: 0, 'aria-label': 'Tag wählen', 'aria-valuemin': 1, 'aria-valuemax': 366 })) canvas.setAttribute(k, v);
  sage();
  return band;
}
