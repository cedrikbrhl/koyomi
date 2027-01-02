// Zeichnet alle App-Symbole neu: node tools/symbole.mjs
import { mkdirSync, writeFileSync } from 'node:fs';
import { chrome } from './chrome.mjs';
// Der Zeitstrahl auf Punktpapier: sechs Tage und der gewählte als gelbe Scheibe. Ganz klein ohne Punkte und mit weniger Strichen.
// Die Striche nicht dünner machen: iOS dunkelt den hellen Grund in dunkler Darstellung selbst ab, aber nur, wenn das Motiv genug Fläche hat. Mit 6 statt 9 blieb das Symbol hell (Simulator, 02.01.2027).
const STRICHE = [[-5, 235.6], [8, 181.3], [21, 133.7], [90, 74.7], [103, 46.4], [116, 283]], GRUND = 'oklch(.985 .006 95)';
const punkte = [10, 30, 50, 70, 90, 110].flatMap((x) => [10, 30, 90, 110].map((y) => `<circle cx="${x}" cy="${y}" r=".95" fill="oklch(.9 .014 88)"/>`)).join('');
const strich = (x, b, h, ton) => `<rect x="${x}" y="${60 - h / 2}" width="${b}" height="${h}" rx="${b / 2}" fill="oklch(.74 .14 ${ton})"/>`, scheibe = (r) => `<circle cx="60" cy="60" r="${r}" fill="oklch(.86 .165 97)"/>`;
const bild = punkte + STRICHE.map(([x, ton]) => strich(x, 9, 46, ton)).join('') + scheibe(25), winzig = [[5, 200], [20, 133.7], [91, 60], [106, 15]].map(([x, ton]) => strich(x, 9, 46, ton)).join('') + scheibe(25);
const svg = (rund, was = bild) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120"><clipPath id="r"><rect width="120" height="120" rx="${rund}"/></clipPath><g clip-path="url(#r)"><rect width="120" height="120" fill="${GRUND}"/>${was}</g></svg>`;
const mac = (was = bild) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024"><defs><filter id="s" x="-20%" y="-20%" width="140%" height="150%"><feDropShadow dx="0" dy="12" stdDeviation="14" flood-opacity=".28"/></filter></defs><rect x="100" y="100" width="824" height="824" rx="186" fill="${GRUND}" filter="url(#s)"/><clipPath id="r"><rect x="100" y="100" width="824" height="824" rx="186"/></clipPath><g clip-path="url(#r)"><g transform="translate(100 100) scale(6.8667)">${was}</g></g></svg>`;
const wo = new URL('../', import.meta.url).pathname; mkdirSync(`${wo}site/symbol`, { recursive: true }); mkdirSync(`${wo}mac/symbol.iconset`, { recursive: true });
writeFileSync(`${wo}site/symbol/klein.svg`, svg(27.4, winzig));
const c = await chrome({ breite: 1100, hoehe: 1100, finger: false, daten: null });
const male = async (s, g, datei) => { await c.s('Emulation.setDeviceMetricsOverride', { width: g, height: g, deviceScaleFactor: 1, mobile: false }); await c.s('Emulation.setDefaultBackgroundColorOverride', { color: { r: 0, g: 0, b: 0, a: 0 } }); await c.js(`document.documentElement.innerHTML='<body style="margin:0"><img width="${g}" height="${g}" style="display:block" src="data:image/svg+xml;base64,${Buffer.from(s).toString('base64')}"></body>';document.querySelector('img').decode().then(()=>1)`); await c.bild(datei); };
for (const g of [180, 192, 512]) await male(svg(0), g, `${wo}site/symbol/${g}.png`);
for (const g of [16, 32, 128, 256, 512]) for (const f of [1, 2]) await male(g * f <= 32 ? mac(winzig) : mac(), g * f, `${wo}mac/symbol.iconset/icon_${g}x${g}${f === 2 ? '@2x' : ''}.png`);
await c.ende(); process.exit(0);
