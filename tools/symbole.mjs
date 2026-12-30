// Zeichnet alle App-Symbole neu: node tools/symbole.mjs
import { mkdirSync, writeFileSync } from 'node:fs';
import { farbe } from '../site/kern.js'; import { chrome } from './chrome.mjs';
const B = [8, 12, 17, 34, 17, 12, 8], T = [20, 80, 122, 190, 262, 300, 342], L = [.72, .74, .78, .86, .78, .74, .71], C = [.12, .12, .14, .165, .15, .145, .12];
const streifen = (f = 1) => { let x = (120 - 108 - 18) / 2; return B.map((b, i) => { const m = i === 3, r = m ? 10 : Math.min(b / 2, 5), y = m ? 24 : 33, e = `<rect x="${x}" y="${y}" width="${b}" height="${m ? 72 : 54}" rx="${r}" fill="oklch(${L[i]} ${C[i]} ${farbe(T[i]).h.toFixed(1)})"/>`; x += b + 3; return e; }).join(''); };
const svg = (rund, grund = '#fbfcfd') => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120">${`<rect width="120" height="120" rx="${rund}" fill="${grund}"/><clipPath id="r"><rect width="120" height="120" rx="${rund}"/></clipPath><g clip-path="url(#r)">`}${streifen()}</g></svg>`;
const mac = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024"><defs><filter id="s" x="-20%" y="-20%" width="140%" height="150%"><feDropShadow dx="0" dy="12" stdDeviation="14" flood-opacity=".28"/></filter></defs><rect x="100" y="100" width="824" height="824" rx="186" fill="#fbfcfd" filter="url(#s)"/><clipPath id="r"><rect x="100" y="100" width="824" height="824" rx="186"/></clipPath><g clip-path="url(#r)"><g transform="translate(100 100) scale(6.8667)">${streifen()}</g></g></svg>`;
const wo = new URL('../', import.meta.url).pathname; mkdirSync(`${wo}site/symbol`, { recursive: true }); mkdirSync(`${wo}mac/symbol.iconset`, { recursive: true });
writeFileSync(`${wo}site/symbol/klein.svg`, svg(27.4));
const c = await chrome({ breite: 1100, hoehe: 1100, finger: false, daten: null });
const male = async (s, g, datei) => { await c.s('Emulation.setDeviceMetricsOverride', { width: g, height: g, deviceScaleFactor: 1, mobile: false }); await c.s('Emulation.setDefaultBackgroundColorOverride', { color: { r: 0, g: 0, b: 0, a: 0 } }); await c.js(`document.documentElement.innerHTML='<body style="margin:0"><img width="${g}" height="${g}" style="display:block" src="data:image/svg+xml;base64,${Buffer.from(s).toString('base64')}"></body>';document.querySelector('img').decode().then(()=>1)`); await c.bild(datei); };
for (const g of [180, 192, 512]) await male(svg(0), g, `${wo}site/symbol/${g}.png`);
for (const g of [16, 32, 128, 256, 512]) for (const f of [1, 2]) await male(mac, g * f, `${wo}mac/symbol.iconset/icon_${g}x${g}${f === 2 ? '@2x' : ''}.png`);
await c.ende();
