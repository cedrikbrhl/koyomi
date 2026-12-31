// Trägt vor dem Veröffentlichen Fassung und Prüfsummen in den Service Worker ein: node tools/fassung.mjs <Fassung> [Ordner].
// GitHub liefert nach dem Veröffentlichen minutenlang teils alte, teils neue Dateien aus. Mit den Prüfsummen übernimmt ein Gerät nur, was zusammengehört.
import { createHash } from 'node:crypto'; import { readFileSync, writeFileSync } from 'node:fs'; import { join } from 'node:path'; import { pathToFileURL } from 'node:url';
export function mitFassung(sw, fassung, lies) {
  const liste = sw.match(/const DATEIEN = \[(.*?)\];/s)?.[1].match(/'([^']+)'/g).map((d) => d.slice(1, -1)); if (!liste?.length) throw Error('Dateiliste nicht gefunden');
  const summen = Object.fromEntries(liste.map((d) => [d, createHash('sha256').update(lies(d === './' ? 'index.html' : d)).digest('hex')])), neu = sw.replace('__FASSUNG__', fassung).replace('const SUMMEN = {};', () => `const SUMMEN = ${JSON.stringify(summen)};`);
  if (neu.includes('__FASSUNG__') || neu.includes('const SUMMEN = {};')) throw Error('Fassung oder Prüfsummen nicht eingetragen'); return neu;
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) { const [, , fassung, ordner = 'site'] = process.argv; if (!fassung) throw Error('Fassung fehlt'); const f = join(ordner, 'sw.js'); writeFileSync(f, mitFassung(readFileSync(f, 'utf8'), fassung, (d) => readFileSync(join(ordner, d)))); console.log(`Fassung ${fassung}`); }
