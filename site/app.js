// Koyomi, Oberfläche: Tagesblatt, Seiten, Später, Eingabefeld, Suche und Einstellungen. Setzt die Teile zusammen.
import { MONATE, SPAETER, abstand, faellig, tagWort, alsText, allesAlsText, datumText, baumListe, erwaehnt, farbe, wegZu, fortschritt, heute, imJahr, istFertig, istTag, jahrVon, kurz, lebt, leseEingabe, liegenGeblieben, naehe, offenVonVorher, plus, rueckblick, seitenbaum, suche, tagNr, tagImMonat, tagesblatt, TAGE, volleTage, wochentag, glatt, getaneTage, wocheVon, wochenstand, wochenziel } from './kern.js';
import { idbPlatte, oeffneLager } from './lager.js';
import { beschaeftigt, bilderPlatte, macheBilder, nurBilder } from './bilder.js';
import { macheTaten } from './taten.js';
import { macheBand } from './band.js';
import { befehl, macheEditor } from './editor.js';
import { hilfe } from './hilfe.js';
import { journalText } from './journal.js';
import { macheLohn, rund } from './lohn.js';
import { MORGEN_SICHTEN, macheMorgen } from './morgen.js';
import { BLEIBT, GROB, RUHIG, el, gleitend, gleiteHoehe, hinweis as zeigeHinweis, knopf, macheSeitenzug, ohneFokus, schliesse, neuerSchwung, schwebendes, seitlich, zeigeKalender, zeigeMenue, ziehe } from './teile.js';
import { SEITENZEICHEN, ahne, marke, zeichen } from './zeichen.js';
import { macheKonto } from './konto.js';
import { wacheFassung } from './fassung.js';

const KLEIN = new URLSearchParams(location.search).has('klein'), BREIT = matchMedia('(min-width:700px) and (min-height:480px),(min-width:1000px)');
const MAC = window.webkit?.messageHandlers?.tagein, sageMac = (was, mehr = {}) => MAC?.postMessage({ was, ...mehr });
const sicher = (fn, sonst) => { try { return fn(); } catch { return sonst; } };
const app = document.querySelector('.app'), wurzel = document.documentElement;
wurzel.classList.toggle('klein', KLEIN); wurzel.classList.toggle('mac', !!MAC);

const lager = await oeffneLager({ platte: idbPlatte(), notiz: sicher(() => localStorage, null), kanal: sicher(() => new BroadcastChannel('tagein'), null) }).catch((e) => { wurzel.classList.add('bereit'); app.append(el('div.panne', {}, el('b', {}, 'Koyomi kommt gerade nicht an deine Texte.'), el('p', {}, 'Es ist nichts verloren. Meist hilft es, die Seite neu zu laden.'), el('button.still', { onclick: () => location.reload() }, 'Nochmal laden'))); throw e; });
navigator.storage?.persist?.().catch(() => {});
const taten = macheTaten(lager), bilder = macheBilder({ platte: bilderPlatte() });
let jetzt = heute(), ort = jetzt, vollSet = null, klapp = ''; // welche Liste unter dem Datum offen ist: 'offen', 'weiter', 'bald' oder keine
const voll = (t) => (vollSet ??= volleTage(lager.zeilen())).has(t);
const seiten = () => lager.seiten().filter((s) => lebt(s) && !s.vorlage).sort((a, b) => a.rang - b.rang || (a.id < b.id ? -1 : 1));
const seite = () => (istTag(ort) || ort === SPAETER ? null : lager.seite(ort));
const name = (o) => (istTag(o) ? naehe(o, jetzt) : o === SPAETER ? 'Später' : lager.seite(o)?.titel || 'Ohne Titel');
const bild = (s) => s.zeichen || ahne(s.titel);
let baumDa = null; const baum = () => (baumDa ??= seitenbaum(lager.zeilen(), lager.seiten()));
/* Welche Zweige der Seitenliste aufgeklappt sind, merkt sich jedes Gerät für sich. In der Seitenleiste bleibt offen, was offen ist. Das Menü am Telefon und im kleinen Fenster beginnt jedes Mal zugeklappt (oeffneBlatt). */
const aufgeklappt = new Set(sicher(() => JSON.parse(localStorage.getItem('tagein-zweige')) || [], []));
const klappe = (id, auf = !aufgeklappt.has(id)) => { if (auf) aufgeklappt.add(id); else aufgeklappt.delete(id); sicher(() => localStorage.setItem('tagein-zweige', JSON.stringify([...aufgeklappt]))); };
const klappeWeg = (pfad) => pfad.forEach((p) => klappe(p, true));
/** Die Seiten als Liste mit Tiefe, nur Aufgeklapptes. Eine Seite kann unter mehreren anderen stehen. */
function zweige() {
  const b = baum(), l = [], lauf = (id, tiefe, davor) => { const kinder = b.kinder(id).filter((k) => !davor.includes(k)), auf = kinder.length > 0 && aufgeklappt.has(id); l.push({ s: lager.seite(id), tiefe, unter: davor.at(-1) ?? '', kinder: kinder.length, auf }); if (auf && tiefe < 6) kinder.forEach((k) => lauf(k, tiefe + 1, [...davor, id])); };
  b.wurzeln.forEach((id) => lauf(id, 0, [])); return l;
}
const zweigKnopf = (x, danach) => el('button.auf', { tabindex: '-1', 'aria-expanded': String(x.auf), 'aria-label': `${x.auf ? 'Zuklappen' : 'Aufklappen'}: ${x.s.titel || 'Ohne Titel'}`, html: zeichen('rechts'), onclick: (e) => { e.stopPropagation(); klappe(x.s.id); danach(); } });
/** Was der Seitenzug über eine Zeile wissen muss. */
const ziehbar = (e, x) => { Object.assign(e.dataset, { seite: x.s.id, unter: x.unter, tiefe: x.tiefe, ...(x.kinder ? { auf: x.auf ? '1' : '0' } : {}) }); e.style.setProperty('--t', x.tiefe); return e; };
const seitenzug = (kasten, roller, male) => macheSeitenzug(kasten, { roller, oeffne: (id) => { klappe(id, true); male(); },
  drin: (id, wo) => { const b = baum(), da = new Set([id]); for (const x of da) b.kinder(x).forEach((k) => da.add(k)); return da.has(wo); },
  ab: (id, wohin) => { const { von, unter } = wohin, n = (x) => `„${name(x)}“`; if (!taten.ordneSeite(id, wohin)) return; if (unter) klappe(unter, true); herkunft = null; zeichneRest(); male();
    const noch = von && !unter ? baum().alleEltern(id) : []; if (von !== unter) hinweis(noch.length ? `Nicht mehr unter ${n(von)}, aber noch unter ${n(noch[0])}` : unter ? `Liegt jetzt unter ${n(unter)}` : 'Liegt jetzt ganz oben', { name: 'Rückgängig', danach: male }, 5000); } });
const zurueckTat = { name: 'Rückgängig' };
/** „Rückgängig“ in einem Hinweis gehört zu dem Schritt, von dem er spricht, auch wenn danach schon weitergeschrieben wurde. */
function hinweis(text, tat = null, dauer) {
  if (tat?.name === 'Rückgängig') { const s = lager.letzterSchritt(), danach = tat.danach; tat = { name: tat.name, tut: () => { rueckgaengig(false, s); danach?.(); } }; }
  return zeigeHinweis(text, tat, dauer);
}

/* ---------- Gerüst ---------- */
const nav = el('nav.nav', { 'aria-label': 'Koyomi' }), kopf = el('header.kopf'), offen = el('section.offen'), morgens = el('section.morgens'), auswahl = el('section.auswahl', { 'aria-label': 'Mit Vorlage beginnen' }), zeilen = el('div.zeilen'), liegen = el('section.liegen'), weiter = el('section.weiter', { 'aria-label': 'Weitergeschoben' }), frueher = el('aside.frueher', { 'aria-label': 'Früher an diesem Tag' });
const inhalt = el('div.inhalt', {}, el('div.blattseite', {}, kopf, el('div.tage', {}, offen, weiter, morgens), zeilen, auswahl, liegen), frueher), roller = el('main.roller', { tabindex: '-1' }, inhalt);
/* Unten steht eine einzige Leiste: Menü, Zeitstrahl, Heute. Geschrieben wird direkt auf der Seite; nur das kleine Fenster am Mac hat ein Feld, dort tippt man sofort los. */
const canvas = el('canvas.band'), eingabe = KLEIN ? macheEingabe() : null, menueKnopf = knopf('menue', 'Seiten und Suche', () => oeffneBlatt(), 'sk');
const zuHeute = el('button.zuheute', { 'aria-label': 'Zu heute', tabindex: '-1', hidden: true, onclick: () => zeige(jetzt) }); // liegt unsichtbar unter der Mitte des Zeitstrahls, für VoiceOver
const strahl = el('div.strahl', {}, zuHeute, canvas), fuss = el('footer.fuss', {}, ...(KLEIN ? [strahl] : [menueKnopf, strahl]));
app.append(el('div.himmel', { 'aria-hidden': 'true' }), nav, roller, fuss); // Das iPhone färbt den Streifen hinter der Uhr nach dem, was oben fest steht. Ohne .himmel behält es die Farbe der vorigen Seite.
if (KLEIN) app.prepend(kopf, el('div.unt', {}, eingabe.kasten));
const band = macheBand(canvas, { istVoll: voll, beiTag: (t, wie) => { zeige(t, { vomBand: true, sanft: wie !== 'zieht' }); if (wie === 'taste') merkeWeg(); }, beiLos: () => merkeWeg(), beiMitte: () => zeige(jetzt) });
if (MAC) addEventListener('contextmenu', (e) => { if (!e.target.closest('textarea,input') && getSelection().isCollapsed) e.preventDefault(); }); // sonst böte das Fenster „Neu laden“ an
/* Der Fuß schwebt am Telefon über dem Blatt. So viel Platz lässt das Blatt unten frei; beim Schreiben ist er weg, dann bleibt das letzte Maß. */
new ResizeObserver(() => { if (fuss.offsetHeight) roller.style.setProperty('--fuss', `${fuss.offsetHeight}px`); }).observe(fuss);
const editor = macheEditor({ wurzel: zeilen, roller, lager, taten, heute: () => jetzt, voll, hinweis, geheZu: (o, x) => geheZeile(o, x?.id), neuDarin: (id) => { zeige(id); fokusTitel(); }, beiFokus, rueckgaengig, nachOben: () => { if (!seite()) return false; fokusTitel(); return true; }, zeigeTag: (t) => { if (istTag(ort)) band.setze(t || ort); }, bilder });
const tasten = editor.leiste(); app.append(tasten);
/* Erst hören, was andere Geräte getan haben, dann aufräumen. */
let gehoert = false, rettUhr = 0; const retteBald = (ms) => { if (gehoert) { clearTimeout(rettUhr); rettUhr = setTimeout(rette, ms); } }; // auch später noch: Ein anderes Gerät kann jederzeit auf eine gelöschte Seite schreiben
const rette = () => { const n = taten.rette(); if (n) hinweis(`${n === 1 ? 'Eine Zeile lag' : `${n} Zeilen lagen`} auf einer gelöschten Seite. Jetzt unter Später.`, { name: 'Ansehen', tut: () => zeige(SPAETER) }, BLEIBT); };
const raeumeBilder = async () => { try { await bilder.entferne(lager.raeumeAuf() || []); await bilder.fege(lager.bilder()); } catch { /* beim nächsten Mal */ } };
const nachHoeren = () => { raeumeBilder(); gehoert = true; retteBald(15000); };
const konto = macheKonto({ lager, bilder, beiGehoert: nachHoeren, beiPost: (id, tag) => { if (id.startsWith('duo-')) taten.beiTraining(tag); }, beiAbgemeldet: () => hinweis('Der Abgleich ist aus. Melde dich neu an.', { name: 'Anmelden', tut: () => oeffneBlatt('einstellungen') }, BLEIBT), beiStatus: () => { if (blatt?.sicht === 'einstellungen') blatt.zeichne(); } });

/* ---------- Wo bin ich ---------- */
const rollstand = new Map(); let gemerkt = null, herkunft = null, letzterTag = null; // wo man auf jeder Seite war, und woher man kam
function zeige(neu, { vomBand = false, sanft = true, still = false, zurueck = false, rasch = false, ausListe = false, rolle = false } = {}) {
  if (!istTag(neu) && neu !== SPAETER && !lebt(lager.seite(neu))) neu = jetzt;
  const anders = neu !== ort; schliesse('weg');
  if (anders) { wechsel++; gemerkt ??= ort; rollstand.set(ort, roller.scrollTop); herkunft = zurueck || still ? history.state?.von ?? null : ausListe ? null : gemerkt; ort = neu; klappeWeg(istTag(ort) || ort === SPAETER ? [] : wegZu(baum(), ort, herkunft)); if (klapp !== 'bald') klapp = ''; if (document.activeElement?.closest?.('.zeilen, .kopf')) document.activeElement.blur(); }
  const tag = istTag(ort);
  const vonSeite = wurzel.classList.contains('zeitlos'); wurzel.classList.toggle('zeitlos', !tag);
  if (tag) { letzterTag = ort === jetzt ? null : ort; /* heute bleibt heute, auch nach Mitternacht */ const f = farbe(tagNr(ort)); wurzel.style.setProperty('--h', f.h.toFixed(1)); wurzel.style.setProperty('--c', f.c.toFixed(3)); if (!vomBand) band.setze(ort, { sofort: still || vonSeite }); } // auf Seiten ist das Band unsichtbar, danach rutscht es nicht erst hin
  faerbeRand(); zeichne(); ordne(); zeichneRest();
  if (anders) { roller.scrollTop = zurueck || rolle ? rollstand.get(ort) || 0 : 0; if (zurueck || still) gemerkt = ort; if (sanft && !rasch && !RUHIG.matches) inhalt.animate([{ opacity: .3 }, { opacity: 1 }], { duration: 180, easing: 'ease-out' }); if (rasch) { clearTimeout(raschUhr); raschUhr = setTimeout(() => merkeWeg(true), 150); } else if (!vomBand && !still) merkeWeg(false, ausListe); }
}
/** Zu einem Ort und dort zur Zeile, die gemeint war. */
function geheZeile(o, id, wie) { zeige(o, wie); const e = id && zeilen.querySelector(`[data-id="${id}"]`); if (e) { e.scrollIntoView({ block: 'center' }); e.classList.add('neu'); setTimeout(() => e.classList.remove('neu'), 900); } }
/** `rasch`: Die Pfeiltaste ist gehalten. Dann zählt nur, wo man ankommt, als ein einziger Schritt zurück. */
let raschUhr = 0;
function merkeWeg(rasch = false, ausListe = false) { const h = ort === jetzt ? '#heute' : `#${ort}`; if (location.hash !== h) { if (rasch) history.replaceState(history.state, '', h); else history.pushState({ von: ausListe ? null : gemerkt }, '', h); gemerkt = ort; } }
addEventListener('popstate', () => zeige(ausHash(), { zurueck: true }));
const ausHash = () => { const roh = location.hash.slice(1), h = sicher(() => decodeURIComponent(roh), ''); return !h || h === 'heute' ? jetzt : h; };
const nacht = matchMedia('(prefers-color-scheme: dark)');
function faerbeRand() { document.querySelector('meta[name=theme-color]').content = nacht.matches ? '#191713' : '#faf8f4'; }
nacht.addEventListener('change', faerbeRand);

/* ---------- Zeichnen ---------- */
function zeichne() {
  const tag = istTag(ort), t = tag ? tagesblatt(lager.zeilen(), ort) : null;
  editor.zeige(tag ? { ort, oben: [...t.wieder, ...t.vonSeiten], eigene: t.eigene, leer: t.eigene.length || t.wieder.length || t.vonSeiten.length ? 'Weiterschreiben' : ort < jetzt ? 'Was war?' : 'Was steht an?', art: ort < jetzt ? 'text' : 'aufgabe' }
    : { ort, oben: [], eigene: lager.von(ort), leer: ort === SPAETER ? 'Irgendwann mal …' : lager.von(ort).length ? 'Weiterschreiben' : 'Einfach losschreiben', art: ort === SPAETER ? 'aufgabe' : 'text' });
}
/* Aufgaben des Tages rücken zusammen, aber nie, während man in den Zeilen schreibt, und nie, weil ein anderes Gerät gerade etwas ändert: Dort schreibt vielleicht noch jemand. */
let ordnet = false;
function ordne() { if (ordnet || !istTag(ort) || editor.aktiv || schwebendes() || app.classList.contains('amZiehen')) return; ordnet = true; try { gleitend(() => [...zeilen.children], () => taten.ordneTag(ort)); } finally { ordnet = false; } }
/* Beim Tippen zählt nur die Zeile selbst. Leiste, Band und Rückblick ziehen in der nächsten Pause nach. */
let restLauf = 0, restUhr = 0, getippt = -1e3; addEventListener('input', () => { getippt = performance.now(); }, true);
const baldRest = () => {
  clearTimeout(restUhr); if (performance.now() - getippt < 40) { restUhr = setTimeout(() => { getippt = -1e3; baldRest(); }, 160); return; }
  if (document.hidden) { zeichneRest(); return; } // verdeckt gibt es keine Bilder, die Zahl in der Menüleiste soll trotzdem stimmen
  restLauf ||= requestAnimationFrame(() => { restLauf = 0; zeichneRest(); });
};
let kopfWie = '';
const vonHier = () => (herkunft && herkunft !== ort && (istTag(herkunft) || herkunft === SPAETER || lebt(lager.seite(herkunft))) ? herkunft : null);
/** Zurück, woher man kam. Hat das System den Verlauf inzwischen vergessen, geht es trotzdem dorthin. */
let wechsel = 0; function geheZurueck(von) { const war = wechsel; history.back(); setTimeout(() => { if (wechsel === war) zeige(von); }, 400); }
/** Steht über jeder Seite: wo sie liegt, von „Seiten“ bis zur Seite darüber. „Seiten“ öffnet die Seitenliste (01.01.2027).
    Wer über einen Link von woanders kam, hat davor einen eigenen Knopf zurück. Aus der Liste geöffnet gibt es keinen, da zählt nur der Ort. */
const amFon = () => !KLEIN && !BREIT.matches, listenWahl = (o) => ({ ausListe: amFon() && !istTag(o) && o !== SPAETER });
const wegHier = (id) => (id === SPAETER ? [] : wegZu(baum(), id, vonHier()));
const fremdHer = (id) => { const von = vonHier(); return id === SPAETER ? von ?? jetzt : von && !wegHier(id).includes(von) && !(!istTag(von) && von !== SPAETER && wegZu(baum(), von).includes(id)) ? von : null; };
const zeichneWeg = (id) => {
  const von = vonHier(), her = fremdHer(id), fremd = amFon() && id !== SPAETER && her && istTag(her) ? null : her /* am Telefon führt das × zum Tag zurück */, vorlage = lager.seite(id)?.vorlage, geh = (x) => () => (x === von ? geheZurueck(x) : zeige(x)), wohin = fremd === jetzt ? 'Heute' : fremd && name(fremd);
  const stufen = id === SPAETER ? [] : [el('button.start', { 'aria-haspopup': 'dialog', onclick: () => { oeffneBlatt(vorlage ? 'vorlagen' : 'suche', wegHier(id)); blatt.zeigeOrt(); } }, vorlage ? 'Vorlagen' : 'Seiten'), ...wegHier(id).map((x) => el('button.pfad', { onclick: geh(x) }, name(x)))];
  const nav = el('nav.oben', { 'aria-label': 'Hier liegt die Seite' }, fremd ? el(`button.kam${fremd === jetzt ? '.heute' : ''}`, { 'aria-label': `Zurück zu ${wohin}`, onclick: geh(fremd) }, el('i', { html: zeichen('links') }), el('span', {}, wohin)) : null,
    ...stufen.flatMap((e, i) => [i ? el('i', { 'aria-hidden': 'true', html: zeichen('rechts') }) : null, e]));
  requestAnimationFrame(() => { nav.scrollLeft = 1e4; }); return nav; // passt ein langer Weg nicht, ist sein Ende zu sehen
};
const fokusTitel = () => kopf.querySelector('.titel textarea')?.focus({ preventScroll: true });
function zeichneRest() {
  zuHeute.hidden = ort === jetzt || !istTag(ort); zeichneKopf(); zeichneAuswahl(); const tage = () => { zeichneOffen(); zeichneMorgens(); zeichneWeiter(); }; if (klapp) gleiteHoehe(offen.parentElement, tage); else tage(); zeichneRingknopf(); zeichneLiegen(); zeichneFrueher(); zeichneNav(); band.neu(); eingabe?.platz();
  const f = fortschritt(lager.zeilen(), jetzt); sageMac('stand', { offen: f.offen, anteil: f.gesamt ? f.fertig / f.gesamt : -1, zurueck: lager.kannZurueck() });
  document.title = MAC ? 'Koyomi' : `${istTag(ort) ? (ort === jetzt ? 'Heute' : datumText(ort)) : name(ort)} · Koyomi`;
}
let warnung = null;
let lohn = null; // entsteht am Ende, wenn Zeitstrahl und Ringe stehen
lager.beobachte((was) => {
  if (was.art === 'gesichert') { if (lager.gesichert) { warnung?.(); warnung = null; } else warnung = hinweis('Auf diesem Gerät lässt sich gerade nichts speichern. Lass die App offen, deine Änderungen sind noch da.', null, BLEIBT); return; }
  vollSet = null; baumDa = null;
  if (was.doppelt) setTimeout(() => hinweis(`${was.doppelt === 1 ? 'Eine Zeile wurde' : `${was.doppelt} Zeilen wurden`} auf zwei Geräten zugleich geändert. Beide Versionen stehen untereinander.`, null, BLEIBT));
  if (!istTag(ort) && ort !== SPAETER && !lebt(lager.seite(ort))) { zeige(jetzt); return; }
  zeichne(); lohn?.sieh(was.art); if (was.art !== 'fremd') ordne(); else retteBald(7e4); baldRest();
});

/* Nur heute steht kräftig da und sagt „Heute“. Jeder andere Tag ist leiser, und sein Knopf zeigt in die Richtung, in der heute liegt. */
const heim = () => el(`button.heim${istTag(ort) && ort < jetzt ? '.vor' : ''}`, { onclick: () => zeige(jetzt) }, el('i', { html: zeichen(istTag(ort) && ort < jetzt ? 'rechts' : 'links') }), 'Zu heute');
function untertitel() { const n = abstand(jetzt, ort), w = TAGE[wochentag(ort)]; if (!n) return [el('span', {}, el('b', {}, 'Heute'), `, ${w}`)]; return `${n === 1 ? 'Morgen, ' : n === -1 ? 'Gestern, ' : ''}${w}${jahrVon(ort) !== jahrVon(jetzt) ? `, ${jahrVon(ort)}` : ''}`; }
let zieheNamenNach = () => {};
function zeichneKopf() {
  const s = seite(), fon = !KLEIN && !BREIT.matches, wie = JSON.stringify([ort, jetzt, fon, s && [s.titel, bild(s), s.am, s.vorlage, s.unter, istMensch(s), [...wegHier(s.id), ...baum().alleEltern(s.id)].map((x) => [x, name(x)])], vonHier() && [herkunft, name(herkunft)]]); if (wie === kopfWie) return;
  const gleicheSeite = s && kopf.dataset.ort === ort; kopfWie = wie; kopf.dataset.ort = ort;
  if (gleicheSeite) { const t = kopf.querySelector('.titel textarea'); if (t.value !== s.titel) { t.value = s.titel; t.parentNode.dataset.t = s.titel; } kopf.querySelector('.seitenzeichen').innerHTML = zeichen(bild(s)); kopf.querySelector('.oben').replaceWith(zeichneWeg(s.id)); kopf.querySelector('.tagname').replaceWith(seitenZeile(s)); return; }
  const mehr = knopf('mehr', 'Mehr', (e) => mehrMenue(e.currentTarget), 'rund.mehr'), rechts = el('div.rechts', {}, KLEIN && MAC ? knopf('fenster', 'Im großen Fenster öffnen', () => sageMac('gross', { ort })) : null, mehr, fon && !istTag(ort) ? knopf('weg', 'Seite schließen', () => { const t = letzterTag ?? jetzt; if (vonHier() === t) geheZurueck(t); else zeige(t, { rolle: true }); }, 'rund.schliessen') : null);
  if (istTag(ort) && fon) { // Am Telefon steht oben nur Text. Datum und Wochentag sind ein Knopf: Kalender, darunter alles, was man mit dem Tag tun kann.
    const datum = el('button.datum', { 'aria-label': `${datumText(ort)}, Kalender und Aktionen`, 'aria-haspopup': 'dialog', onclick: () => zeigeKalender({ bei: wo, tag: ort, voll, waehle: (t) => zeige(t), taten: aktionen(wo, false), titel: datumText(ort), auf: () => wo.classList.add('auf'), zu: () => wo.classList.remove('auf') }) }, datumText(ort));
    const wo = el('div.tagkopf', {}, el(`h1${ort === jetzt ? '' : '.anders'}`, {}, datum), el('p.tagname', {}, ...[untertitel()].flat(), el('i', { html: zeichen('runter') }))); kopf.replaceChildren(wo);
  } else if (istTag(ort)) {
    const datum = el('button.datum', { 'aria-label': `${datumText(ort)}, anderen Tag wählen`, onclick: () => zeigeKalender({ bei: datum, tag: ort, voll, waehle: (t) => zeige(t) }) }, datumText(ort));
    kopf.replaceChildren(rechts, el(`h1${ort === jetzt ? '' : '.anders'}`, {}, datum), el('p.tagname', {}, ...[untertitel()].flat(), ort !== jetzt && !KLEIN ? heim() : null)); // im kleinen Fenster führt die Mitte des Zeitstrahls zu heute
  } else if (!s) kopf.replaceChildren(rechts, zeichneWeg(SPAETER), el('h1', {}, 'Später'), KLEIN ? el('p.tagname', {}, heim()) : el('p.tagname.leer'));
  else {
    const ta = el('textarea', { rows: 1, 'aria-label': 'Titel der Seite', placeholder: 'Titel', autocomplete: 'off', enterkeyhint: 'next', spellcheck: 'false' }), t = el('div.titel', { 'data-t': s.titel }, ta); ta.value = s.titel;
    ta.addEventListener('input', () => { if (ta.value.includes('\n')) ta.value = ta.value.replace(/\n/g, ' '); t.dataset.t = ta.value; lager.tue((x) => x.seite(ort, { titel: ta.value }), { buendel: `titel:${ort}` }); });
    let hiess = s.titel; zieheNamenNach = () => { const n = lager.seite(s.id); if (lebt(n) && n.titel !== hiess) taten.benenneNach(s.id, hiess, n.titel); hiess = n?.titel ?? ''; }; ta.addEventListener('focus', () => { hiess = lager.seite(s.id)?.titel ?? ''; }); ta.addEventListener('blur', zieheNamenNach); // der neue Name zieht auch in den Texten nach, die hierher verweisen
    ta.addEventListener('beforeinput', (e) => { if (e.inputType === 'historyUndo' || e.inputType === 'historyRedo') { e.preventDefault(); rueckgaengig(e.inputType === 'historyRedo'); return; } if (e.inputType === 'insertLineBreak') { e.preventDefault(); const erste = zeilen.firstElementChild?.dataset.id; if (erste) editor.fokussiere(erste, 0); } });
    ta.addEventListener('keydown', (e) => { if (e.key === 'ArrowDown') { e.preventDefault(); editor.fokussiere(zeilen.firstElementChild.dataset.id, 0); } if (e.key === 'Escape') ta.blur(); });
    const zk = el('button.seitenzeichen', { 'aria-label': 'Zeichen der Seite ändern', html: zeichen(bild(s)), onclick: () => zeichenWahl(zk) });
    kopf.replaceChildren(rechts, zeichneWeg(s.id), el('div.seitentitel', {}, zk, el('h1', {}, t)), seitenZeile(s));
  }
}
/* Auf der Seite eines Menschen trägt man ein Treffen mit einem Griff ein. Es steht dann auf dem heutigen Tag und hier daneben. */
const LEUTE = /^(menschen|leute|freunde|familie)$/i;
const istMensch = (s) => !s.vorlage && (s.aus === 'vorlage-mensch' || baum().eltern(s.id).some((e) => LEUTE.test(name(e).trim())));
function trageTreffenEin(s) { const r = taten.treffen(s.id); zeige(jetzt); editor.fokussiere(r.id, r.pos); }
/* Unter dem Titel steht nur, was weiterhilft. Wann zuletzt geschrieben wurde, steht unten im Menü „Mehr“ (01.01.2027). */
function seitenZeile(s) {
  const auch = s.vorlage ? [] : baum().alleEltern(s.id).filter((x) => !wegHier(s.id).includes(x)).slice(0, 3);
  const text = s.vorlage ? (s.vorlage === 'tag' ? 'Vorlage zum Einsetzen mit „/“' : `Vorlage für neue Seiten${s.unter ? ` unter „${s.unter}“` : ''}`) : auch.length ? el('span', {}, 'Auch auf ', ...auch.flatMap((x, i) => [i ? ', ' : '', el('button.auch', { onclick: () => zeige(x) }, name(x))])) : null;
  const teile = [text, istMensch(s) ? el('button.heim', { 'aria-label': 'Treffen eintragen', onclick: () => trageTreffenEin(s) }, '+ Treffen') : null, KLEIN ? heim() : null].filter(Boolean);
  return el(`p.tagname${teile.length ? '' : '.leer'}`, {}, ...teile);
}
function zuletzt(s) {
  if (!s || s.vorlage) return null; const am = heute(new Date(Math.max(s.am, ...lager.von(s.id).map((z) => z.am))));
  return `Zuletzt geändert ${am === jetzt ? 'heute' : am === plus(jetzt, -1) ? 'gestern' : `am ${datumText(am)}${jahrVon(am) === jahrVon(jetzt) ? '' : ` ${jahrVon(am)}`}`}`;
}
/* Eine leere Seite bietet leise an, mit einer Vorlage zu beginnen. Wer losschreibt, sieht das Angebot nicht mehr. */
function zeichneAuswahl() {
  if (!KLEIN && !konto.an && istTag(ort) && !lager.zeilen().some((z) => z.text.trim()) && !seiten().length) { auswahl.hidden = false; auswahl.replaceChildren(el('div', {}, el('button', { onclick: () => oeffneBlatt('einstellungen') }, el('i', { html: zeichen('person') }), 'Anmelden'))); return; }
  const s = seite(), l = s && !s.vorlage && !lager.von(s.id).some((z) => z.text.trim() || z.art === 'seite' || z.art === 'strich') ? taten.vorlagen().filter((v) => v.fuer === 'seite') : []; auswahl.hidden = !l.length;
  auswahl.replaceChildren(...(l.length ? [el('p', {}, 'Vorlagen'), el('div', {}, ...l.map((v) => ohneFokus(el('button', { onclick: () => nimmVorlage(s.id, v) }, el('i', { html: zeichen(v.zeichen || ahne(v.titel)) }), v.titel))))] : []));
}
function nimmVorlage(id, v) {
  taten.fegeEnde(id); const r = taten.fuelleAus(id, v.id); if (!lager.seite(id).titel) fokusTitel(); else if (r && !GROB.matches) editor.fokussiere(r.id, r.pos);
  const unter = v.unter && baum().alleEltern(id).find((e) => glatt(name(e)) === glatt(v.unter)); hinweis(unter ? `Vorlage eingesetzt. Die Seite steht unter „${name(unter)}“.` : `Vorlage „${v.titel}“ eingesetzt`, zurueckTat, 5000);
}
function zeichenWahl(bei) {
  const s = seite(); zeigeMenue({ bei, titel: 'Zeichen', eintraege: SEITENZEICHEN.map((n) => ({ name: '', titel: `Zeichen ${n}`, bild: n, an: false, tut: () => lager.tue((t) => t.seite(s.id, { zeichen: n })) })) });
  schwebendes()?.kasten.classList.add('raster');
}
/** Unter welcher Seite eine Seite liegt, als leises Wort daneben. */
const ueberSeite = (id) => { const o = wegZu(baum(), id).at(-1); return o ? name(o) : ''; };
/** Was man mit dem Tag oder der Seite tun kann. `rechts`: Weitere Menüs hängen rechts am Knopf. */
function aktionen(bei, rechts = true) {
  const s = seite(), l = istTag(ort) ? (() => { const t = tagesblatt(lager.zeilen(), ort); return [...t.wieder, ...t.vonSeiten, ...t.eigene]; })() : lager.von(ort), offene = istTag(ort) ? l.filter((z) => z.art === 'aufgabe' && !z.fertig && !z.jaehrlich && z.text.trim()) : [];
  const e = [
    KLEIN && { name: 'Seiten und Suche', bild: 'suche', tut: () => oeffneBlatt() },
    GROB.matches && lager.kannZurueck() && { name: 'Rückgängig', bild: 'zurueck', tut: () => rueckgaengig() },
    offene.length && ort >= jetzt && { name: `${offene.length === 1 ? 'Offenes' : `${offene.length} Offene`} auf ${tagWort(plus(ort, 1), jetzt)}`, bild: 'rechts', tut: () => { taten.aufTag(offene.filter((z) => !offene.some((x) => x !== z && taten.anhang(x.id).some((q) => q.id === z.id))).map((z) => z.id), plus(ort, 1)); hinweis(`Auf ${tagWort(plus(ort, 1), jetzt)} verschoben`, zurueckTat); } },
    lager.von(ort).length > 1 && { name: 'Alles auswählen', bild: 'alles', tut: () => editor.ganz() },
    { name: 'Bild einfügen', bild: 'foto', tut: () => editor.waehleBild() },
    { name: 'Als Text kopieren', bild: 'kopie', tut: async () => { const t = `# ${istTag(ort) ? `${TAGE[wochentag(ort)]}, ${datumText(ort)} ${jahrVon(ort)}` : name(ort)}\n\n${alsText(l, istTag(ort) ? ort : undefined, (id) => name(id))}\n`; try { await navigator.clipboard.writeText(t); hinweis('Kopiert'); } catch { hinweis('Kopieren hat nicht geklappt', null, 5000); } } },
    ort === jetzt && taten.taeglichAn() && { name: 'Gewohnheiten ausblenden', bild: 'verborgen', tut: () => { taten.zeigeTaeglich(false); hinweis('Ausgeblendet. Wieder da über die Einstellungen.', zurueckTat, 6000); } },
    ort === jetzt && !KLEIN && taten.journal.an() && { name: 'Journal ausblenden', bild: 'verborgen', tut: () => { taten.journal.zeige(false); hinweis('Ausgeblendet. Wieder da über die Einstellungen.', zurueckTat, 6000); } },
    istTag(ort) && { name: 'Ein Jahr zurück', bild: 'links', tut: () => zeige(imJahr(ort, jahrVon(ort) - 1)) },
    s?.vorlage && !taten.mitgebracht(s.id) && { name: s.vorlage === 'tag' ? 'Für neue Seiten verwenden' : 'Zum Einfügen mit „/“ verwenden', bild: 'blatt', tut: () => { taten.fuerTage(s.id); } },
    s && istMensch(s) && { name: 'Treffen eintragen', bild: 'person', tut: () => trageTreffenEin(s) },
    s && !s.vorlage && { name: 'Neue Unterseite', bild: 'plus', tut: () => { const n = taten.neueSeite(''); taten.ordneEin(n.id, s.id); zeige(n.id); fokusTitel(); } },
    seiten().some((x) => x.id !== ort) && { name: 'Seite hierher legen …', bild: 'at', tut: () => { const schon = lager.von(ort).filter((z) => z.art === 'seite').map((z) => z.ziel), l = seiten().filter((x) => x.id !== ort && !schon.includes(x.id)); zeigeMenue({ bei, rechts, suche: true, titel: 'Welche Seite?', eintraege: l.length ? l.map((x) => ({ name: x.titel || 'Ohne Titel', bild: bild(x), kurz: ueberSeite(x.id), tut: () => { taten.ordneEin(x.id, ort); zeilen.querySelector('.phantom')?.scrollIntoView({ block: 'nearest' }); hinweis(`„${x.titel || 'Ohne Titel'}“ steht jetzt hier`, zurueckTat); } })) : [{ name: 'Alle Seiten stehen schon hier', bild: 'fertig', tut: () => {} }] }); } },
    s && !s.vorlage && seiten().length > 1 && { name: 'Einordnen unter …', bild: 'rein', tut: () => {
      const b = baum(), hier = wegHier(s.id).at(-1), l = baumListe(b).filter((x) => x.id !== s.id && !wegZu(b, x.id).includes(s.id)), n = (id) => name(id) || 'Ohne Titel';
      zeigeMenue({ bei, rechts, suche: true, titel: 'Einordnen unter', eintraege: [...(hier && b.alleEltern(s.id).length === 1 ? [{ name: 'Ganz oben', bild: 'hoch', tut: () => { taten.nachOben(s.id, hier); herkunft = null; zeichneRest(); hinweis(`Liegt jetzt ganz oben, nicht mehr unter „${n(hier)}“`, zurueckTat, 5000); } }, null] : []), ...l.map((x) => ({ name: n(x.id), bild: bild(lager.seite(x.id)), tiefe: x.tiefe, an: x.id === hier, tut: () => { if (x.id === hier) return; taten.zieheUm(s.id, x.id, hier); herkunft = null; zeichneRest(); hinweis(`Liegt jetzt unter „${n(x.id)}“${hier ? `, nicht mehr unter „${n(hier)}“` : ''}`, zurueckTat, 5000); } }))] });
    } },
    s && !s.vorlage && l.some((z) => z.art === 'aufgabe' && z.fertig) && { name: 'Alle Haken entfernen', bild: 'aufgabe', tut: () => { taten.ohneHaken(s.id); hinweis('Alles wieder offen', zurueckTat); } },
    s && !s.vorlage && l.length > 1 && { name: 'Als Vorlage speichern', bild: 'blatt', tut: () => { const n = taten.alsVorlage(s.id); hinweis(`„${n.titel}“ ist jetzt auch eine Vorlage`, { name: 'Ansehen', tut: () => zeige(n.id) }); } },
    s && null, s?.vorlage && { name: taten.mitgebracht(s.id) ? 'Ursprüngliche Vorlage wiederherstellen' : 'Vorlage löschen', bild: taten.mitgebracht(s.id) ? 'zurueck' : 'korb', schlimm: !taten.mitgebracht(s.id), tut: () => { taten.loescheSeite(s.id); zeige(jetzt); oeffneBlatt('vorlagen'); hinweis(taten.mitgebracht(s.id) ? `„${s.titel}“ ist wieder wie am Anfang` : `Vorlage „${s.titel || 'Ohne Titel'}“ gelöscht`, zurueckTat); } },
    s && !s.vorlage && { name: 'Seite löschen', bild: 'korb', schlimm: true, tut: () => { const drunter = baum().kinder(s.id).length; zeige(wegHier(s.id).at(-1) ?? jetzt); taten.loescheSeite(s.id); hinweis(`„${s.titel || 'Ohne Titel'}“ gelöscht.${drunter ? ' Unterseiten bleiben.' : ''}`, { name: 'Rückgängig', danach: () => zeige(s.id) }); } },
  ].filter((x) => x !== false && x !== 0 && x !== undefined);
  return s ? e : e.filter(Boolean);
}
const mehrMenue = (bei) => zeigeMenue({ bei, rechts: true, titel: 'Mehr', fuss: zuletzt(seite()), eintraege: aktionen(bei) });

/** Die letzten Tage beim Namen. */
const seitWann = (t) => { const n = abstand(t, jetzt); return n > 1 && n < 7 ? TAGE[wochentag(t)] : naehe(t, jetzt); };
/* Offenes von vorher: eine leise Zeile, erst auf Wunsch eine Liste. */
/* Der Haken bleibt kurz stehen, bevor die Zeile geht. Wer gleich die nächste abhakt, trifft sie noch an ihrem Platz; erst danach gehen alle zusammen. */
const gehakt = new Set(); let hakUhr = 0;
function hakeBald(id, li) { const an = !gehakt.delete(id); if (an) gehakt.add(id); li.classList.toggle('fertig', an); clearTimeout(hakUhr); hakUhr = setTimeout(hakeJetzt, 520); }
function hakeJetzt() { clearTimeout(hakUhr); const l = [...gehakt].map((id) => lager.zeile(id)).filter(lebt); gehakt.clear(); if (!l.length) return; taten.hakeAlle(l.map((z) => [z.id, faellig(z, jetzt)])); hinweis(l.length > 1 ? `${l.length} erledigt` : 'Erledigt', zurueckTat); }
/* Nach „Heute“, „Morgen“ oder dem Papierkorb rückt die nächste Zeile nach. Ein zweiter Tipp gleich darauf meinte noch die alte. */
let sperre = 0; for (const e of [offen, liegen]) e.addEventListener('click', (x) => { if (performance.now() < sperre) { x.stopPropagation(); x.preventDefault(); } }, true);
function aufgabenListe(l, knoepfe) {
  return el('ul', {}, ...l.map((z) => el(`li${gehakt.has(z.id) || istFertig(z, faellig(z, jetzt)) ? '.fertig' : ''}`, {}, el('button.k', { role: 'checkbox', 'aria-checked': 'false', 'aria-label': `Erledigt: ${z.text}`, html: '<svg viewBox="0 0 22 22"><path d="M6.400 11.400l3.100 3.100 6-6.700"/></svg>', onclick: (e) => hakeBald(z.id, e.currentTarget.parentNode) }), el('button.t', { onclick: () => geheZeile(istTag(z.ort) ? faellig(z, jetzt) : z.ort, z.id) }, z.text, el('small', {}, `${istTag(z.ort) ? '' : `${name(z.ort)} · `}${seitWann(faellig(z, jetzt))}`)), el('span', {}, ...knoepfe(z)))));
}
const holeAuf = (ids, t) => { sperre = performance.now() + 350; taten.holeNach(ids, t); hinweis(ids.length > 1 ? `${ids.length} Aufgaben auf ${tagWort(t, jetzt)} verschoben` : `Auf ${tagWort(t, jetzt)} verschoben`, zurueckTat); }, aufTagMit = (z, t) => () => holeAuf([z.id], t);
const wegKnopf = (z) => knopf('korb', `Löschen: ${z.text}`, () => { sperre = performance.now() + 350; taten.loesche(z.id); hinweis('Gelöscht', zurueckTat); }, 'x');
const tagKnoepfe = (z) => [el('button.still', { onclick: aufTagMit(z, jetzt) }, 'Heute'), el('button.still', { onclick: aufTagMit(z, plus(jetzt, 1)) }, 'Morgen'), z.jaehrlich ? null : knopf('mehr', `Anderer Tag: ${z.text}`, (e) => editor.wann(z.id, e.currentTarget), 'x'), z.jaehrlich ? null : wegKnopf(z)];
/** Was länger als zwei Wochen offen ist und nicht von Hand nach „Später“ kam. Es steht dort, und die Zahl sagt es. */
const aeltere = () => liegenGeblieben(lager.zeilen(), jetzt).filter((z) => !z.ruht).length;
/* Was zu anderen Tagen gehört, steht in einer Zeile unter dem Datum: offen von vorher und verschoben. Aufgeklappt ist höchstens eines davon. Was noch kommt, steht nur an seinem Tag. */
const klappzeile = (was, text) => el('button.offenzeile', { 'aria-expanded': String(klapp === was), 'data-was': was, onclick: () => { const auf = klapp !== was; gleiteHoehe(offen.parentElement, () => { klapp = auf ? was : ''; zeichneOffen(); zeichneWeiter(); }); const e = wurzel.querySelector(`.offenzeile[data-was="${was}"]`); e?.focus({ preventScroll: true });
  if (e && !RUHIG.matches) { const o = { duration: 220, easing: 'ease-out' }; e.querySelector('svg').animate([{ transform: `rotate(${auf ? 0 : 180}deg)` }, { transform: `rotate(${auf ? 180 : 0}deg)` }], o); if (auf) e.parentElement.querySelector('ul')?.animate([{ opacity: 0 }, { opacity: 1 }], o); } } }, text, el('i', { html: zeichen('runter') }));
/** Eine Zeile, bis der Morgen festgehalten ist. Danach ist sie weg. */
/** Das Journal wohnt bei den Ringen. Nur wer keine Ringe hat, bekommt dafür eine Zeile unter dem Datum. */
const ohneRinge = () => !taten.taeglichAn() || !taten.taeglich().length;
function zeichneMorgens() { const da = !KLEIN && ort === jetzt && ohneRinge() && taten.journal.offen(); if (da === !!morgens.firstChild) return; morgens.replaceChildren(...(da ? [el('button.offenzeile', { onclick: () => oeffneBlatt('morgen') }, 'Wie war gestern?', el('i', { html: zeichen('rechts') }))] : [])); }
function zeichneOffen() {
  const l = ort === jetzt ? offenVonVorher(lager.zeilen(), jetzt) : []; offen.hidden = !l.length; if (!l.length) { offen.replaceChildren(); if (klapp === 'offen') klapp = ''; return; }
  const offenAuf = klapp === 'offen';
  const aelter = offenAuf ? aeltere() : 0;
  offen.replaceChildren(klappzeile('offen', `${l.length} offen`), ...(offenAuf ? [aufgabenListe(l, tagKnoepfe), l.length > 1 ? el('div.alle', {}, ...[['heute', jetzt], ['morgen', plus(jetzt, 1)]].map(([wort, t]) => el('button.still', { onclick: () => holeAuf(l.map((z) => z.id), t) }, `Alle auf ${wort}`))) : null, aelter ? el('button.still.leise.aelter', { onclick: () => zeige(SPAETER) }, `${aelter} ältere unter „Später“`) : null].filter(Boolean) : []));
}
/* Gewohnheiten: Nur ein kleiner Ring für alle zusammen (vier ineinander waren zu kleinteilig), am Telefon immer unten rechts, sonst auf heute neben dem Wochentag. Antippen öffnet das Blatt, gedrückt halten hakt sofort ab. Im Blatt dahinter hat jede Gewohnheit ihren eigenen. Ein Ring schließt sich, wenn das Ziel der Woche geschafft ist. */
const HAKEN = '<svg viewBox="0 0 22 22"><path d="M6.400 11.400l3.100 3.100 6-6.700"/></svg>', WTAGE = ['Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag', 'Sonntag'], RINGE = 4;
const zielText = (n) => (n >= 7 ? 'Täglich' : `${n}× pro Woche`);
/** Jede Gewohnheit hat ihre Farbe (--r1 bis --r4 in app.css, hell wie im Zeitstrahl): Ring, Punkte und Verlauf gehören so zusammen. */
const ringfarbe = (e, i) => { if (i >= 0 && i < RINGE) e.style.setProperty('--rf', `var(--r${i + 1})`); else e.style.removeProperty('--rf'); return e; };
/** Ein Ring: `teil` 0 bis 1. Ohne Nummer trägt er die Farbe des Zeitstrahls. */
function macheRing(dick = 6) {
  const r = 21.5 - dick / 2, e = el('i.ringe', { 'aria-hidden': 'true', html: `<svg viewBox="0 0 44 44"><circle cx="22" cy="22" r="${r}"/><circle class="zu" pathLength="100" cx="22" cy="22" r="${r}"/></svg>` }), zu = e.querySelector('.zu'); e.style.setProperty('--dick', dick);
  return { e, setze(teil, nr = -1) { ringfarbe(e, nr); zu.style.strokeDashoffset = 100 - 100 * teil; zu.style.opacity = teil ? 1 : 0; },
    /** Geschafft: Sobald der Ring zu ist, löst sich ein feiner Ring und verschwindet. */
    loese(weit = 1.38) { if (RUHIG.matches) return; const o = zu.cloneNode(); o.removeAttribute('style'); o.setAttribute('class', 'los'); zu.after(o); o.animate([{ opacity: .75, transform: 'scale(1)' }, { opacity: 0, transform: `scale(${weit})`, strokeWidth: 1 }], { duration: 700, delay: 430, easing: 'cubic-bezier(.2,.7,.3,1)' }).finished.catch(() => {}).then(() => o.remove()); } };
}
const teil = (s) => Math.min(1, s.n / s.ziel), wochenschnitt = (l) => l.reduce((a, z) => a + teil(wochenstand(z, jetzt)), 0) / (l.length || 1); // zu, wenn jedes Ziel der Woche geschafft ist
/** Was neben einer Gewohnheit steht. Beim 10., 25., 50. und jedem 100. Mal einen Tag lang das. */
const rundesMal = (z) => { const n = getaneTage(z).length; return taten.heuteErledigt(z) && rund(n) ? n : 0; }, standText = (z, s) => { const n = rundesMal(z); return n ? `Zum ${n}. Mal` : s.gut ? 'Woche geschafft' : `${s.n} von ${s.ziel}`; };
const kleinerRing = macheRing(), ringKnopf = el('button.ringknopf', { onclick: () => oeffneBlatt('ringe') }, kleinerRing.e);
let halter = null; haltbar(ringKnopf);
function zeichneRingknopf() {
  const l = taten.taeglichAn() ? taten.taeglich() : [], unten = !KLEIN && !BREIT.matches; blatt?.stand?.(); halter?.stand();
  if (!l.length || (!unten && ort !== jetzt)) { ringKnopf.remove(); return; }
  if (!blatt) { const t = wochenschnitt(l); kleinerRing.setze(t); ringKnopf.classList.toggle('voll', t > .999); } /* liegt das Blatt davor, zieht er nach dem Schließen nach: So sieht man es */ ringKnopf.setAttribute('aria-label', `Gewohnheiten: ${l.map((z) => { const s = wochenstand(z, jetzt); return `${z.text} ${s.n} von ${s.ziel}`; }).join(', ')}`);
  const fragt = !KLEIN && taten.journal.offen(); ringKnopf.classList.toggle('fragt', fragt); if (fragt) ringKnopf.setAttribute('aria-label', `${ringKnopf.getAttribute('aria-label')}. Wie war gestern? Noch offen`);
  ringKnopf.classList.toggle('sk', unten); const platz = unten ? fuss : kopf; if (ringKnopf.parentNode !== platz) platz.append(ringKnopf);
}
/** Gedrückt halten: Die Gewohnheiten steigen aus dem Knopf auf. Auf eine ziehen und loslassen hakt sie für heute ab. Wer ohne Ziehen loslässt, kann in Ruhe tippen; daneben geht es zu. Geht an jedem Tag. */
function haltbar(k) {
  let uhr = 0, von = null, gehalten = false; const los = () => { clearTimeout(uhr); k.classList.remove('haelt'); von = null; }, auf = () => { gehalten = true; k.classList.remove('haelt'); zeigeHalter(k); };
  k.addEventListener('pointerdown', (e) => { gehalten = false; if (e.button || !e.isPrimary || e.pointerType === 'mouse' || !taten.taeglichAn() || halter) return; von = { x: e.clientX, y: e.clientY }; try { k.setPointerCapture(e.pointerId); } catch { /* schon wieder weg */ } k.classList.add('haelt'); uhr = setTimeout(auf, 320); });
  k.addEventListener('pointermove', (e) => { if (!von) return; if (halter) halter.ziele(e.clientX, e.clientY); else if (Math.hypot(e.clientX - von.x, e.clientY - von.y) > 12) los(); });
  k.addEventListener('pointerup', (e) => { const zog = von && gehalten; los(); if (zog) { halter?.lasse(e.clientX, e.clientY); setTimeout(() => { gehalten = false; }, 400); } }); k.addEventListener('pointercancel', () => { const zog = von && gehalten; los(); if (zog) halter?.zu(); });
  k.addEventListener('click', (e) => { if (gehalten) { gehalten = false; e.stopImmediatePropagation(); e.preventDefault(); } }, true); // dieser Klick gehört noch zum Halten
  k.addEventListener('contextmenu', (e) => { e.preventDefault(); if (GROB.matches || halter || !taten.taeglichAn()) return; los(); // mit der Maus ein gewöhnliches Menü: Pfeile, Esc und Fokus wie überall
    zeigeMenue({ bei: k, rechts: true, titel: 'Gewohnheiten für heute', eintraege: taten.taeglich().map((z) => { const s = wochenstand(z, jetzt); return { name: z.text, kurz: standText(z, s), an: taten.heuteErledigt(z), tut: () => taten.hakeTaeglich(z.id) }; }) }); });
}
function zeigeHalter(k) {
  const a = app.getBoundingClientRect(), r = k.getBoundingClientRect(), drunter = r.top - a.top < a.height / 2, alle = taten.taeglich(), fremd = ort !== jetzt, platz = (drunter ? a.bottom - r.bottom : r.top - a.top) - (fremd ? 62 : 34), passt = Math.max(2, Math.floor(platz / 50)), l = alle.length > passt ? alle.slice(0, passt - 1) : alle, hoehe = Math.min(68, Math.floor(platz / (l.length + (l.length < alle.length)))); let uhr = 0;
  const zeilen = l.map((z, i) => { const ring = macheRing(5), b = el('button.hr', { role: 'menuitemcheckbox', onclick: () => hake(i) }, el('span', {}, el('b', {}, z.text), el('small')), el('span.hring', {}, ring.e, el('i.hh', { html: HAKEN }))); b.style.setProperty('--n', drunter ? i : l.length - 1 - i); return { id: z.id, b, ring }; });
  if (l.length < alle.length) { const b = el('button.hr.alle', { role: 'menuitem', onclick: () => hake(l.length) }, el('span', {}, el('b', {}, 'Alle')), el('span.hring', { html: zeichen('mehr') })); b.style.setProperty('--n', 0); zeilen.push({ b }); }
  const kreuz = el('button.hx', { 'aria-label': 'Schließen', html: zeichen('weg') }); Object.assign(kreuz.style, { left: `${r.left - a.left}px`, top: `${r.top - a.top}px`, width: `${r.width}px`, height: `${r.height}px` }); // genau dort, wo der Finger schon liegt
  const liste = el('div.hliste', { role: 'menu', 'aria-label': 'Gewohnheiten für heute' }, fremd ? el('p.fuer', {}, 'Heute') : null, ...zeilen.map((z) => z.b)), e = el('div.halter', { onpointerdown: () => { neu = true; }, onclick: (x) => { if (!x.target.closest('.hr')) halter?.zu(); } }, liste, kreuz); let neu = false, drin = false;
  e.addEventListener('click', (x) => { if (!neu && x.detail) { x.stopImmediatePropagation(); x.preventDefault(); } }, true); // der Klick vom Loslassen nach dem Halten zählt nicht, erst ein neuer Tipp
  liste.style.setProperty('--z', `${hoehe}px`); liste.style.right = `${Math.max(8, a.right - r.right + (r.width - 54) / 2)}px`; liste.style[drunter ? 'top' : 'bottom'] = `${drunter ? r.bottom - a.top + 10 : a.bottom - r.top + 12}px`;
  const stand = () => zeilen.forEach(({ id, b, ring }, i) => { const z = id && lager.zeile(id); if (!lebt(z)) return; const s = wochenstand(z, jetzt), an = taten.heuteErledigt(z); ring.setze(teil(s), i); b.classList.toggle('fertig', an); b.setAttribute('aria-checked', String(an)); b.querySelector('small').textContent = standText(z, s); });
  const bei = (x, y) => zeilen.findIndex(({ b }) => { const q = b.getBoundingClientRect(); return y >= q.top && y <= q.bottom && x >= q.left - 24; }), aufKreuz = (x, y) => { const q = kreuz.getBoundingClientRect(); return x >= q.left - 8 && x <= q.right + 8 && y >= q.top - 8 && y <= q.bottom + 8; }, ziele = (x, y) => { const n = bei(x, y); drin ||= n >= 0; kreuz.classList.toggle('an', drin && aufKreuz(x, y)); e.classList.toggle('zielt', n >= 0); zeilen.forEach(({ b }, i) => b.classList.toggle('an', i === n)); };
  const hake = (i) => { if (!zeilen[i].id) { weg(); oeffneBlatt('ringe'); return; } const gut = () => wochenstand(lager.zeile(zeilen[i].id), jetzt).gut, vor = gut(); taten.hakeTaeglich(zeilen[i].id); stand(); if (vor || !gut()) return false; zeilen[i].ring.loese(); if (!RUHIG.matches) zeilen[i].b.lastChild.animate([{ scale: 1 }, { scale: 1.24 }, { scale: 1 }], { duration: 520, delay: 260, easing: 'cubic-bezier(.3,.7,.2,1)' }); return true; };
  const taste = (x) => { if (x.key === 'Escape') { x.preventDefault(); x.stopPropagation(); halter?.zu(); } }, weg = () => halter?.zu();
  halter = { stand, ziele, lasse: (x, y) => { const n = bei(x, y); kreuz.classList.remove('an'); if (n < 0) { if (drin && aufKreuz(x, y)) weg(); return; } const gut = hake(n); if (!zeilen[n].id) return; liste.inert = true; uhr = setTimeout(weg, gut ? 1250 : 950); }, zu() { clearTimeout(uhr); halter = null; removeEventListener('keydown', taste, true); removeEventListener('resize', weg); e.classList.add('geht'); e.inert = true; setTimeout(() => e.remove(), 200); } };
  addEventListener('keydown', taste, true); addEventListener('resize', weg); app.append(e); stand();
}
/** Eine Zeile im Blatt: Der Kreis hakt heute ab, der Name zeigt den Verlauf, die Punkte sind die Woche. Dieselbe Zeile bleibt stehen, damit sich alles bewegen kann. */
function setzeGewohnheiten(karte, l, verlauf) {
  const da = new Map([...karte.children].map((b) => [b.dataset.id, b])), neu = l.map((z, nr) => {
    const r = ringfarbe(da.get(z.id) ?? el('div.gw', { 'data-id': z.id }, el('button.hk', { role: 'checkbox', onclick: () => taten.hakeTaeglich(z.id) }, el('i.k', { html: HAKEN })), el('button.nm', { onclick: () => verlauf(z.id) }, el('span'), el('em'), el('span.woche', { 'aria-hidden': 'true' }, ...WTAGE.map(() => el('i'))), el('i.pfeil', { html: zeichen('rechts') }))), nr);
    const [hk, nm] = r.children, [name, zahl, woche] = nm.children, an = taten.heuteErledigt(z), s = wochenstand(z, jetzt);
    hk.classList.toggle('fertig', an); hk.setAttribute('aria-checked', String(an)); hk.setAttribute('aria-label', z.text); nm.setAttribute('aria-label', `${z.text}: diese Woche ${s.n} von ${s.ziel}. Verlauf zeigen`);
    if (name.textContent !== z.text) name.textContent = z.text; zahl.textContent = rundesMal(z) ? `${rundesMal(z)}. Mal` : `${s.n}/${s.ziel}`; r.classList.toggle('gut', s.gut); s.tage.forEach((t, i) => { woche.children[i].className = `${t.an ? 'an' : ''}${t.tag === jetzt ? ' jetzt' : ''}`; }); return r; });
  if (neu.length !== karte.children.length || neu.some((b, i) => karte.children[i] !== b)) karte.replaceChildren(...neu);
}
/** Ein Wochenziel ist geschafft: Die getanen Tage hüpfen nacheinander. Sind es alle, läuft es Tag für Tag durch alle Zeilen, reihe ist dann die wievielte. */
function huepfe(zeile, reihe = -1) {
  if (RUHIG.matches) return; [...zeile.querySelector('.woche').children].map((p, tag) => ({ p, tag })).filter((x) => x.p.classList.contains('an')).forEach(({ p, tag }, n) => p.animate([{ transform: 'none', easing: 'cubic-bezier(.2,.7,.4,1)' }, { transform: 'translateY(-11px) scale(1.45)', offset: .36, easing: 'cubic-bezier(.5,0,.7,.4)' }, { transform: 'none', offset: .7, easing: 'ease-out' }, { transform: 'translateY(-2.5px)', offset: .85, easing: 'ease-in' }, { transform: 'none' }], { id: 'huepf', duration: 560, delay: 420 + (reihe < 0 ? n * 130 : tag * 95 + reihe * 35) }));
}
/* Weitergeschobenes liegt jetzt woanders. Auf seinem alten Tag bleibt nur eine leise Zeile, die auf Wunsch sagt, was und wohin. */
function zeichneWeiter() {
  const l = istTag(ort) ? tagesblatt(lager.zeilen(), ort).weiter : []; weiter.hidden = !l.length; if (!l.length && klapp === 'weiter') klapp = '';
  weiter.replaceChildren(
    ...(l.length ? [klappzeile('weiter', `${l.length} verschoben`)] : []),
    ...(klapp === 'weiter' ? [el('ul', {}, ...l.map((z) => el('li', {}, el('button', { onclick: () => geheZeile(z.ort, z.id), 'aria-label': `${z.text}, liegt jetzt auf ${name(z.ort)}` }, el('span', {}, z.text), el('small', {}, name(z.ort)), el('i', { html: zeichen('rechts') })))))] : []));
}
function zeichneLiegen() {
  const l = ort === SPAETER ? liegenGeblieben(lager.zeilen(), jetzt) : []; liegen.hidden = !l.length;
  liegen.replaceChildren(...(l.length ? [el('h2', {}, 'Liegen geblieben'), aufgabenListe(l, tagKnoepfe)] : []));
}
const kleinbild = (z) => { const e = el('div.foto.kleiner', { role: 'img', 'aria-label': 'Bild', style: `--b:${z.breite || 1200}px;--v:${((z.breite || 4) / (z.hoehe || 3)).toFixed(4)}` }); bilder.zeige(e, z.bild); return e; };
const absatz = (z, tag) => z.art === 'bild' ? kleinbild(z) : el(`p.${z.art}${z.einzug > 0 ? `.e${Math.min(2, z.einzug)}` : ''}${z.art === 'aufgabe' && istFertig(z, tag) ? '.fertig' : ''}`, {}, z.art === 'seite' ? name(z.ziel) : z.text);
/* Neben einer Seite steht, was in den Tagen über sie geschrieben wurde. */
function zeichneErwaehnt() {
  const l = seite() ? erwaehnt(lager.zeilen(), ort).filter((x) => istTag(x.ort) || x.ort === SPAETER || lebt(lager.seite(x.ort))) : []; frueher.hidden = !l.length; wurzel.classList.toggle('mitrand', !!l.length); frueher.setAttribute('aria-label', 'Erwähnt');
  const titel = (o) => (istTag(o) ? `${datumText(o)}${jahrVon(o) === jahrVon(jetzt) ? '' : ` ${jahrVon(o)}`}` : name(o)), max = KLEIN ? 3 : 8;
  frueher.replaceChildren(l.length ? el('p.rand', {}, l.every((x) => istTag(x.ort)) ? 'Aus deinen Tagen' : 'Hier erwähnt') : '', ...l.slice(0, KLEIN ? 3 : 40).map((x) => el('section.jahr.tag', {}, el('button.zahl', { onclick: () => zeige(x.ort), title: GROB.matches ? null : istTag(x.ort) ? 'Diesen Tag öffnen' : 'Öffnen' }, titel(x.ort)), ...x.zeilen.slice(0, max).map((z) => absatz(z, istTag(x.ort) ? x.ort : undefined)), x.zeilen.length > max ? el('button.still.leise', { onclick: () => zeige(x.ort) }, `${x.zeilen.length - max} weitere`) : null)));
}
/* Auf heute steht daneben, was in den nächsten Tagen kommt. */
function zeichneFrueher() {
  if (!istTag(ort)) { zeichneErwaehnt(); return; } wurzel.classList.remove('mitrand'); frueher.setAttribute('aria-label', 'Früher an diesem Tag');
  const r = rueckblick(lager.zeilen(), ort), max = KLEIN ? 3 : 7; frueher.hidden = !r.length;
  frueher.replaceChildren(...(KLEIN ? r.slice(0, 1) : r).map((x) => el('section.jahr', {}, el('button.zahl', { onclick: () => zeige(x.tag), title: GROB.matches ? null : 'Diesen Tag öffnen' }, x.titel), ...x.zeilen.slice(0, max).map((z) => absatz(z, x.tag)), x.zeilen.length > max ? el('button.still.leise', { onclick: () => zeige(x.tag) }, `${x.zeilen.length - max} weitere`) : null)),
    );
}
let navOrt = null;
function zeichneNav() {
  if (KLEIN || !BREIT.matches) return;
  const k = (o, titel, zn, tut = () => zeige(o), zahl = 0) => el(`button${ort === o ? '.an' : ''}`, { onclick: tut, 'aria-current': ort === o ? 'page' : null, 'data-ort': o }, el('i', { html: zeichen(zn) }), el('span', {}, titel), zahl ? el('em', { 'aria-label': `${zahl} liegen geblieben` }, String(zahl)) : null);
  const wer = (b) => (b.matches('.auf') ? `auf:${b.previousSibling.dataset.ort}` : b.dataset.ort || b.textContent), hatte = nav.contains(document.activeElement) && document.activeElement !== nav ? wer(document.activeElement) : null;
  nav.replaceChildren(k(jetzt, 'Heute', 'heute'), k('', 'Suchen', 'suche', () => oeffneBlatt()), k(SPAETER, 'Später', 'spaeter', undefined, aeltere()), el('div.seiten', {}, ...zweige().map((x) => { const b = k(x.s.id, x.s.titel || 'Ohne Titel', bild(x.s)); ziehbar(b, x); return el('div.zweig', {}, b, x.kinder ? zweigKnopf(x, zeichneNav) : null); })), k('', 'Neue Seite', 'plus', neueSeite), el('div.unten', {}, k('', 'Einstellungen', 'regler', () => oeffneBlatt('einstellungen'))));
  if (hatte) [...nav.querySelectorAll('button')].find((b) => wer(b) === hatte)?.focus({ preventScroll: true });
  if (navOrt !== ort) { navOrt = ort; nav.querySelector('.an')?.scrollIntoView({ block: 'nearest' }); }
}
seitenzug(nav, () => nav, zeichneNav);
function neueSeite() { schliesseBlatt(); const s = taten.neueSeite(''); zeige(s.id, listenWahl(s.id)); fokusTitel(); }

/* ---------- Eingabefeld im kleinen Fenster ---------- */
function macheEingabe() {
  const ta = el('textarea', { rows: 1, placeholder: 'Aufschreiben …', 'aria-label': 'Aufschreiben', enterkeyhint: 'send', autocapitalize: 'sentences' }), tx = el('div.tx', {}, ta), marken = el('span.marken'), knopfFuer = (was, art, name, bild) => { const b = ohneFokus(el(`button.${was}`, { 'aria-label': name, title: name, html: bild })); b.addEventListener('click', () => ab(art)); return b; };
  /* Zwei Knöpfe, beide schicken sofort ab. Solange niemand schreibt, steht dort nur das Plus. */
  const alsNotiz = knopfFuer('notiz', 'text', 'Als Notiz aufschreiben', zeichen('zettel')), alsAufgabe = knopfFuer('plus', 'aufgabe', 'Als Aufgabe aufschreiben', `<svg viewBox="0 0 18 18" aria-hidden="true"><path d="M9 3v12M3 9h12"/></svg>${zeichen('aufgabe')}`);
  const kasten = el('div.eing', {}, tx, el('div.ab', {}, alsNotiz, alsAufgabe), marken); const LAGE = 'tagein-entwurf-klein'; let ziel = null, zu = [], ohneTag = false, menue = null, gelesen = { text: '', tag: null }, abbruch = -1;
  sicher(() => { const e = JSON.parse(localStorage.getItem(LAGE)); if (e?.t) { ta.value = e.t; ziel = e.ziel && lebt(lager.seite(e.ziel)) ? e.ziel : null; zu = (e.zu || []).filter((x) => lebt(lager.seite(x))); ohneTag = !!e.ohneTag; } });
  function lies() {
    const t = ta.value; tx.dataset.t = t; if (!t) ohneTag = false; kasten.classList.toggle('hat', !!t.trim());
    sicher(() => (t.trim() ? localStorage.setItem(LAGE, JSON.stringify({ t, ziel, zu, ohneTag })) : localStorage.removeItem(LAGE))); // halb Geschriebenes übersteht einen Neustart
    gelesen = ohneTag || t.includes('\n') ? { text: t.trim(), tag: null } : leseEingabe(t, jetzt);
    marken.replaceChildren(...[ziel && [`Auf „${lager.seite(ziel)?.titel || 'Seite'}“`, () => { ziel = null; }], gelesen.tag && [naehe(gelesen.tag, jetzt), () => { ohneTag = true; }], ...zu.map((x) => lager.seite(x)).filter((s) => lebt(s) && s.titel && glatt(t).includes(glatt(s.titel))).map((s) => [s.titel, () => { zu = zu.filter((x) => x !== s.id); }])].filter(Boolean).map(([n, weg]) => ohneFokus(el('button.marke', { 'aria-label': `${n} entfernen`, onclick: () => { weg(); lies(); } }, n, el('i', { html: zeichen('weg') })))));
    const m = t.slice(0, ta.selectionStart).match(/(?:^|\s)@([^@\n]{0,34})$/), frage = m ? glatt(m[1].trim()) : '', i = m ? ta.selectionStart - m[1].length - 1 : -1, l = m && abbruch !== i ? seiten().filter((s) => s.titel && glatt(s.titel).includes(frage)).sort((a, b) => glatt(b.titel).startsWith(frage) - glatt(a.titel).startsWith(frage)) : []; if (!m) abbruch = -1;
    const roh = m?.[1].trim(), neu = roh && abbruch !== i && !l.some((s) => glatt(s.titel) === frage) && roh.split(/\s+/).length < 6;
    const leer = m && !roh && abbruch !== i && !l.length; if (!l.length && !neu && !leer) { if (menue) { menue = null; schliesse('leer'); } return; }
    const nimm = (hole, drauf) => () => { menue = null; const s = hole(), a = ta.value.slice(0, i), b = ta.value.slice(i + 1 + m[1].length); if (drauf) ziel = s.id; else zu = [...new Set([...zu, s.id])]; const mitte = drauf ? '' : s.titel; ta.value = drauf ? (a + b).replace(/\s+$/, ' ').replace(/^\s+/, '') : a + mitte + b; const p = drauf ? ta.value.length : i + mitte.length; ta.focus({ preventScroll: true }); ta.setSelectionRange(p, p); lies(); };
    const eintraege = leer ? [{ name: 'Namen der Seite tippen', bild: 'plus', leise: true, tut: () => { menue = null; } }] : [...l.slice(0, 5).map((s) => ({ name: s.titel, bild: bild(s), tut: nimm(() => s) })), neu && { name: `Neue Seite „${roh}“`, bild: 'plus', leise: /\s/.test(m[1]), tut: nimm(() => taten.seiteNamens(roh)) }, ...(l.length && frage ? [null, { name: `Auf „${l[0].titel}“ legen`, bild: 'rechts', tut: nimm(() => l[0], true) }] : [])].filter((x) => x !== false && x !== '' && x !== undefined);
    if (menue) menue.fuelle(eintraege); else menue = zeigeMenue({ bei: kasten, eintraege, fremd: true, titel: 'Seite verlinken', zu: (w) => { menue = null; if (w === 'esc' || w === 'daneben') abbruch = i; } });
  }
  function ab(art = 'aufgabe') {
    const roh = ta.value; if (!roh.trim()) { ta.focus({ preventScroll: true }); return; }
    const wo = ziel || ort, viele = roh.split('\n').filter((x) => x.trim()), neue = (viele.length > 1 ? viele.map((text) => ({ text, tag: null })) : [gelesen]).map((x) => taten.lege({ text: x.text, art, tag: x.tag, ort: wo, zu: zu.filter((s) => lebt(lager.seite(s)) && glatt(x.text).includes(glatt(lager.seite(s).titel))) })).filter(Boolean);
    ta.value = ''; ziel = null; zu = []; ohneTag = false; lies(); const z = neue.at(-1); if (!z) return;
    const da = z.ort === ort || z.tag === ort;
    if (da) { const e = zeilen.querySelector(`[data-id="${z.id}"]`); e?.classList.add('neu'); setTimeout(() => e?.classList.remove('neu'), 600); e?.scrollIntoView({ block: 'nearest', behavior: RUHIG.matches ? 'auto' : 'smooth' }); }
    const wohin = z.ort !== wo && istTag(z.ort) ? z.ort : z.tag; if (!da || (wohin && wohin !== ort)) hinweis(wohin ? `Eingetragen für ${tagWort(wohin, jetzt)}${istTag(z.ort) ? '' : ` und auf „${name(z.ort)}“`}` : `Eingetragen auf „${name(z.ort)}“`, { name: 'Ansehen', tut: () => zeige(da ? wohin : z.ort) }, 4000);
  }
  ta.addEventListener('input', lies);
  ta.addEventListener('beforeinput', (e) => { if (e.inputType === 'insertLineBreak' || e.inputType === 'insertParagraph') { e.preventDefault(); if (menue?.gewaehlt) menue.waehle(); else { if (menue) { menue = null; schliesse('leer'); } ab(); } } });
  ta.addEventListener('keydown', (e) => { if (e.isComposing || menue?.taste(e)) return; if (e.key === 'ArrowDown') { const x = zeilen.firstElementChild; if (x) { e.preventDefault(); editor.fokussiere(x.dataset.id, 0); } } });
  if (ta.value) queueMicrotask(lies);
  return { kasten, fokus: () => ta.focus({ preventScroll: true }), platz: () => { const n = istTag(ort) && ort !== jetzt ? naehe(ort, jetzt) : ''; ta.placeholder = n ? `Für ${tagWort(ort, jetzt)} …` : 'Aufschreiben …'; } };
}

/* ---------- Seiten, Suche, Einstellungen: ein Blatt ---------- */
let blatt = null;
function schliesseBlatt() { if (!blatt) return; const b = blatt; blatt = null; hinten(false); b.schleier.classList.add('geht'); if (b.schleier.contains(document.activeElement)) document.activeElement.blur(); setTimeout(() => b.schleier.remove(), RUHIG.matches ? 0 : 200); if (!GROB.matches) b.davor?.focus?.({ preventScroll: true }); setTimeout(zeichneRingknopf, 140); }
/** Was hinter dem Blatt liegt, ist so lange nicht erreichbar. */
function hinten(zu) { for (const e of app.children) if (!e.matches('.schleier, .hinweis')) e.inert = zu; }
function oeffneBlatt(sicht = 'suche', weg = []) {
  if (blatt) { blatt.sicht = sicht; blatt.zeichne(); return; } schliesse('weg'); if (!BREIT.matches) [...aufgeklappt].forEach((id) => klappe(id, false)); klappeWeg(weg); document.querySelector('.hinweis')?.remove();
  const feld = el('input', { type: 'text', placeholder: GROB.matches ? 'Suchen' : 'Suchen oder aufschreiben', 'aria-label': 'Suchen', enterkeyhint: 'search', autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false' }), suchzeile = el('label.suchfeld', {}, el('i', { html: zeichen('suche') }), feld), koerper = el('div.koerper');
  const b = el('div.blatt', { tabindex: '-1', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Seiten und Suche' }, el('div.zug'), suchzeile, koerper), schleier = el('div.schleier', { onpointerdown: (e) => { daneben = e.target === schleier; if (daneben) e.preventDefault(); }, onclick: (e) => { if (daneben && e.target === schleier) schliesseBlatt(); } }, b); let daneben = false, an = 0, reihen = [];
  const reihe = (zn, titel, rechts, tut, klasse = '') => { const i = reihen.length, e = el(`button.reihe${klasse}`, { onclick: tut, tabindex: ['ringe', 'gewohnheit', ...MORGEN_SICHTEN].includes(blatt?.sicht) ? '0' : '-1', onpointermove: () => { if (!GROB.matches && an !== i && !app.classList.contains('amZiehen')) markiere(i); } }, el('i', { html: zn.marke ? marke(zn.marke) : zeichen(zn) }), el('span.n', {}, titel), rechts ? el('em', {}, rechts) : null, klasse.includes('.geh') ? el('i.pfeil', { html: zeichen('rechts') }) : null); reihen.push(e); return e; };
  /** Seiten tragen eine runde Marke, alles andere ein einfaches Zeichen. Eine Karte fasst zusammen, was zusammengehört. */
  const mk = (s) => ({ marke: bild(s) }), karte = (...k) => el('div.karte', {}, ...k), tiefe = (e, x) => { e.style.setProperty('--t', x.tiefe); return e; };
  /** Rollt nur die Liste. scrollIntoView rollte die ganze App mit, solange das Blatt noch hereinfährt, und alles hüpfte. */
  const insBild = (e) => { if (!e) return; const r = e.getBoundingClientRect(), k = koerper.getBoundingClientRect(); koerper.scrollTop += r.top < k.top ? r.top - k.top : Math.max(0, r.bottom - k.bottom); };
  const markiere = (i) => { an = i; reihen.forEach((r, n) => r.classList.toggle('an', n === i && !GROB.matches)); if (!GROB.matches) insBild(reihen[i]); };
  const geh = (o, id) => () => { schliesseBlatt(); geheZeile(o, id, listenWahl(o)); };
  const hebeHervor = (text, frage) => { const w = glatt(frage).split(/\s+/)[0], i = text.toLowerCase().indexOf(frage.trim().toLowerCase().split(/\s+/)[0]); if (i < 0 || !w) return text; const l = frage.trim().split(/\s+/)[0].length, von = Math.max(0, i - 40); return el('span', {}, von ? '…' : '', text.slice(von, i), el('mark', {}, text.slice(i, i + l)), text.slice(i + l)); };
  /** Zugeklappt oder weitergetippt: Das Blatt wird nie kleiner, sonst wanderte alles unter dem Finger weg. */
  const halte = (tut) => gleiteHoehe(b, () => { const h = b.offsetHeight; b.style.height = ''; tut(); if (b.offsetHeight < h) b.style.height = `${h}px`; });
  const neuGemalt = () => { if (!blatt || blatt.sicht !== 'suche') return; const h = koerper.scrollTop; halte(zeichneSuche); koerper.scrollTop = h; }; seitenzug(koerper, () => koerper, neuGemalt);
  function zeichneSuche() {
    const q = feld.value; reihen = [];
    if (!q.trim()) {
      koerper.replaceChildren(el('div.feste', {}, reihe({ marke: 'heute' }, 'Heute', '', geh(jetzt)), reihe({ marke: 'spaeter' }, 'Später', aeltere() || '', geh(SPAETER))), el('h3', {}, 'Seiten'),
        karte(...zweige().map((x) => { const e = ziehbar(reihe(mk(x.s), x.s.titel || 'Ohne Titel', '', geh(x.s.id)), x); if (x.s.id === ort) { e.classList.add('hier'); e.setAttribute('aria-current', 'page'); } return x.kinder ? tiefe(el('div.zweig', {}, e, zweigKnopf(x, neuGemalt)), x) : e; }), reihe('plus', 'Neue Seite', '', neueSeite, '.neu')),
        karte(reihe('regler', 'Einstellungen', '', () => { blatt.sicht = 'einstellungen'; blatt.zeichne(); }, '.geh')));
    } else {
      const r = suche(lager.zeilen(), lager.seiten(), q, jetzt), g = leseEingabe(q, jetzt), kinder = [];
      if (r.tag) kinder.push(reihe('kalender', `${TAGE[wochentag(r.tag)]}, ${datumText(r.tag)}${jahrVon(r.tag) === jahrVon(jetzt) ? '' : ` ${jahrVon(r.tag)}`}`, 'Öffnen', geh(r.tag)));
      for (const s of r.seiten) kinder.push(reihe(mk(s), s.titel, ueberSeite(s.id) || 'Seite', geh(s.id)));
      for (const z of r.zeilen) kinder.push(reihe(z.art === 'aufgabe' ? (z.fertig ? 'aufgabe' : 'kreis') : 'menue', hebeHervor(z.text, q), istTag(z.ort) ? kurz(z.ort, jetzt) : name(z.ort), geh(z.ort, z.id)));
      const treffer = kinder.length ? karte(...kinder) : el('p.nichts', {}, 'Dazu steht noch nichts.');
      koerper.replaceChildren(treffer, karte(reihe('plus', `„${g.text}“ aufschreiben`, g.tag ? naehe(g.tag, jetzt) : 'Heute', () => { const z = taten.lege({ text: g.text, ort: jetzt, tag: g.tag }); schliesseBlatt(); if (z) hinweis(`Eingetragen für ${tagWort(z.ort, jetzt)}`, { name: 'Ansehen', tut: () => zeige(z.ort) }, 4000); }, '.neu'), reihe('blatt', `Neue Seite „${q.trim()}“`, '', () => { const s = taten.neueSeite(q.trim()); schliesseBlatt(); zeige(s.id, listenWahl(s.id)); }, '.neu')));
    }
    markiere(0);
  }
  const zurueck = (titel, nach) => el('header', {}, nach === null ? el('span.rund.leer') : knopf('links', 'Zurück', () => { blatt.sicht = nach; blatt.zeichne(); }), el('b', {}, titel), knopf('weg', 'Schließen', schliesseBlatt));
  function zeichneEinstellungen() {
    reihen = [];
    const datei = el('input', { type: 'file', accept: '.json,application/json', hidden: true, onchange: async () => { try { const n = lager.spieleEin(JSON.parse(await datei.files[0].text())); hinweis(n ? `${n} ${n === 1 ? 'Eintrag' : 'Einträge'} zurückgeholt` : 'Alles war schon da'); } catch (e) { hinweis(e instanceof SyntaxError ? 'Diese Datei kann ich nicht lesen.' : e.message, null, 6000); } } });
    koerper.replaceChildren(...[zurueck('Einstellungen', 'suche'), konto.kasten(), karte(reihe('aufgabe', 'Gewohnheiten', taten.taeglich().length && !taten.taeglichAn() ? 'Ausgeblendet' : '', () => { blatt.sicht = 'taeglich'; blatt.zeichne(); }, '.geh'), reihe('sonne', 'Journal', taten.journal.an() ? '' : 'Ausgeblendet', () => { blatt.sicht = 'fragen'; blatt.vonFragen = 'einstellungen'; blatt.zeichne(); }, '.geh'), reihe('blatt', 'Vorlagen', '', () => { blatt.sicht = 'vorlagen'; blatt.zeichne(); }, '.geh')), el('h3', {}, 'Sichern'),
      karte(reihe('text', 'Alles als Text', '', () => gib(`Koyomi ${jetzt}.md`, [allesAlsText(lager.zeilen(), lager.seiten()), journalText(lager.zeilen())].filter(Boolean).join('\n\n# Journal\n\n'), 'text/markdown')), reihe('schachtel', 'Sicherung speichern', '', () => gib(`Koyomi-Sicherung ${jetzt}.json`, JSON.stringify(lager.sicherung()), 'application/json')), reihe('zurueck', 'Sicherung zurückspielen', '', () => datei.click())), datei,
      karte(MAC ? null : reihe('neu', 'Koyomi aktualisieren', neuText, aktualisiere), reihe('korb', 'Papierkorb', '', () => { blatt.sicht = 'papierkorb'; blatt.zeichne(); }, '.geh'), reihe('hilfe', 'Hilfe', '', () => { blatt.sicht = 'hilfe'; blatt.zeichne(); }, '.geh'))]);
  }
  /** Gewohnheiten: jede Zeile ein Feld, unten eins für Neues. Beim Verlassen eines Feldes kommt oder geht nur seine Zeile, und erst nach dem Klick, der es verließ. Sonst träfe der ins Leere. */
  function zeichneTaeglichListe() {
    reihen = []; const male = () => { if (blatt?.sicht === 'taeglich') { zeichneTaeglichListe(); b.focus({ preventScroll: true }); } }, an = taten.taeglichAn(), l = taten.taeglich();
    const feld = (mehr) => el('input', { type: 'text', autocomplete: 'off', enterkeyhint: 'done', maxlength: 80, ...mehr }), enter = (tut) => (x) => { if (x.key === 'Enter' && !x.isComposing) { x.preventDefault(); tut(); } };
    const zeile = (z) => { const e = feld({ 'aria-label': 'Gewohnheit', onkeydown: enter(() => e.blur()), onblur: () => { if (!lebt(lager.zeile(z.id))) return; taten.benenneTaeglich(z.id, e.value); if (!e.value.trim()) setTimeout(() => r.remove(), 250); } }); e.value = z.text;
      const r = el('div.feldzeile', {}, el('i', { html: zeichen('kreis') }), e, el('button.still.zl', { 'aria-label': `Ziel und Verlauf: ${z.text}`, onclick: () => { if (!lebt(lager.zeile(z.id))) return; zeigeVerlauf(z.id, 'taeglich'); } }, wochenziel(z) >= 7 ? 'Täglich' : `${wochenziel(z)}× pro Woche`), knopf('weg', `Löschen: ${z.text}`, () => { taten.loesche(z.id); male(); hinweis('Gelöscht', { ...zurueckTat, danach: male }); })); return r; };
    const lege = (warte) => { const z = taten.neuTaeglich(dazu.value); if (!z) return; dazu.value = ''; dazu.placeholder = 'Hinzufügen'; const rein = () => { unten.before(zeile(z)); schalter.hidden = false; }; if (warte) setTimeout(rein, 250); else rein(); };
    const dazu = feld({ placeholder: l.length ? 'Hinzufügen' : 'Zum Beispiel Shake mit Kreatin', 'aria-label': 'Hinzufügen', onkeydown: enter(() => lege(false)), onblur: () => lege(true) }), unten = el('div.feldzeile', {}, el('i', { html: zeichen('plus') }), dazu);
    const schalter = karte(reihe(an || !l.length ? 'verborgen' : 'aufgabe', an || !l.length ? 'Ausblenden' : 'Wieder einblenden', '', () => { taten.zeigeTaeglich(!taten.taeglichAn()); male(); })); schalter.hidden = !l.length;
    koerper.replaceChildren(zurueck('Gewohnheiten', sicht === 'ringe' ? 'ringe' : 'einstellungen'), karte(...l.map(zeile), unten), el('p.nichts', {}, 'Auf „Heute“ steht ein Ring für alle zusammen. Ein Training aus Duo hakt „Training“ oder „Sport“ von selbst ab.'), schalter);
  }
  const zeigeVerlauf = (id, von) => { blatt.sicht = 'gewohnheit'; blatt.id = id; blatt.von = von; blatt.zeichne(); };
  /** Das Blatt hinter dem Ring: jede Gewohnheit mit ihrem eigenen, darunter zum Abhaken. Beim Öffnen laufen die Ringe einmal voll. */
  function zeichneRinge() {
    reihen = []; const grosse = el('div.einzeln'), k = karte(); let ringe = [], leer = false;
    const stand = () => { const l = taten.taeglich(); if (ringe.map((x) => x.id).join() !== l.map((z) => z.id).join()) { ringe = l.map((z) => ({ id: z.id, ring: macheRing(4.4), zahl: el('b'), name: el('span') })); grosse.replaceChildren(...ringe.map((x) => el('div', { 'aria-hidden': 'true' }, x.ring.e, x.zahl, x.name))); grosse.style.setProperty('--n', l.length > 4 ? 3 : l.length); grosse.classList.toggle('eng', l.length > 3); }
      l.forEach((z, i) => { const s = wochenstand(z, jetzt), x = ringe[i]; x.ring.setze(leer ? 0 : teil(s), i); x.zahl.replaceChildren(String(s.n), el('small', {}, `/${s.ziel}`)); x.name.textContent = z.text; x.neu = x.gut === false && s.gut; x.gut = s.gut; }); setzeGewohnheiten(k, l, (id) => zeigeVerlauf(id, 'ringe'));
      const neu = ringe.filter((x) => x.neu), alle = neu.length && l.length > 1 && ringe.every((x) => x.gut); if (!neu.length) return;
      const r = ringe[0].ring.e.getBoundingClientRect(), weit = Math.min(1.38, 1 + 2 * (r.left - koerper.getBoundingClientRect().left) / r.width); // am Rand wird nichts abgeschnitten
      (alle ? ringe : neu).forEach((x) => { x.ring.loese(weit); huepfe(k.children[ringe.indexOf(x)], alle ? ringe.indexOf(x) : -1); }); };
    koerper.replaceChildren(zurueck('Gewohnheiten', null), ort !== jetzt ? el('p.fuer', {}, 'Heute') : '', ...journal.frage(), grosse, k, karte(reihe('regler', 'Bearbeiten', '', () => { blatt.sicht = 'taeglich'; blatt.zeichne(); }, '.geh')), ...journal.wieEsGing()); leer = !blatt.war && !RUHIG.matches; stand(); blatt.stand = stand;
    if (leer) setTimeout(() => { leer = false; if (grosse.isConnected) stand(); }, 160);
  }
  /** Eine Gewohnheit: ihr Ziel und die letzten Wochen. Jeder vergangene Tag lässt sich nachtragen. Gezählt wird nur, was getan ist. */
  function zeichneGewohnheit() {
    const id = blatt.id, z = () => lager.zeile(id); reihen = []; if (!lebt(z())) { blatt.sicht = 'taeglich'; zeichneTaeglichListe(); return; }
    const erster = getaneTage(z())[0] ?? jetzt, alle = Math.floor(abstand(wocheVon(erster)[0], jetzt) / 7) + 1, zahl = blatt.ganz === id ? Math.max(5, alle) : 5;
    const wort = el('span', { 'aria-live': 'polite' }), weniger = knopf('minus', 'Seltener', () => setze(-1)), mehr = knopf('plus', 'Öfter', () => setze(1)), summe = el('p.nichts.summe', { 'aria-live': 'polite' });
    const setze = (um) => { taten.setzeZiel(id, Math.min(7, wochenziel(z()) + um)); stand(); };
    const wochen = Array.from({ length: zahl }, (_, i) => plus(jetzt, -7 * (zahl - 1 - i))).map((t, i, l) => ({ t, e: el('div.wo', {}, el('small', {}, i && wocheVon(l[i - 1])[0].slice(5, 7) === wocheVon(t)[0].slice(5, 7) ? '' : MONATE[+wocheVon(t)[0].slice(5, 7) - 1].slice(0, 3)), ...wocheVon(t).map((tag, i) => el('button', { role: 'checkbox', disabled: tag > jetzt, 'aria-label': `${WTAGE[i]}, ${datumText(tag)}`, onclick: () => { taten.hakeTaeglich(id, tag); stand(); } }, el('i', {}, String(tagImMonat(tag)))))) }));
    const stand = () => {
      if (!lebt(z())) return; const n = wochenziel(z()), s = wochenstand(z(), jetzt), ganz = getaneTage(z()).length; wort.textContent = zielText(n); weniger.disabled = n <= 1; mehr.disabled = n >= 7;
      for (const { t, e } of wochen) { const w = wochenstand(z(), t); e.classList.toggle('gut', w.gut); w.tage.forEach((x, i) => { const k = e.children[i + 1]; k.setAttribute('aria-checked', String(x.an)); k.className = `${x.an ? 'an' : ''}${x.tag === jetzt ? ' jetzt' : ''}`; }); }
      summe.textContent = `Diese Woche ${s.n} von ${s.ziel}${s.gut ? ', geschafft' : ''}. Insgesamt ${ganz}\u00a0${ganz === 1 ? 'Tag' : 'Tage'}.`;
    };
    koerper.replaceChildren(...[zurueck(z().text, blatt.von ?? 'taeglich'), karte(el('div.zielzeile', {}, el('b', {}, 'Ziel'), weniger, wort, mehr)),
      karte(ringfarbe(el('div.verlauf', {}, el('div.wo.wk', { 'aria-hidden': 'true' }, el('small'), ...WTAGE.map((w) => el('small', {}, w.slice(0, 2)))), ...wochen.map((w) => w.e)), taten.taeglich().findIndex((x) => x.id === id))), summe, alle > zahl ? karte(reihe('kalender', 'Alle Wochen', '', () => { blatt.ganz = id; blatt.zeichne(); })) : null].filter(Boolean)); stand(); blatt.stand = stand;
  }
  function zeichneVorlagen() {
    reihen = []; const oeffne = (id) => () => { schliesseBlatt(); const v = taten.oeffneVorlage(id); zeige(v, listenWahl(v)); };
    const gruppe = (titel, fuer) => { const l = taten.vorlagen().filter((v) => v.fuer === fuer); return l.length ? [el('h3', {}, titel), karte(...l.map((v) => reihe({ marke: v.zeichen || ahne(v.titel) }, v.titel, v.eigen && taten.mitgebracht(v.id) ? 'Angepasst' : '', oeffne(v.id))))] : []; };
    koerper.replaceChildren(zurueck('Vorlagen', 'einstellungen'), ...gruppe('Für neue Seiten', 'seite'), ...gruppe('Zum Einsetzen mit „/“', 'tag'), karte(reihe('plus', 'Neue Vorlage', '', () => { const n = taten.neueVorlage(); schliesseBlatt(); zeige(n.id, listenWahl(n.id)); fokusTitel(); }, '.neu')));
  }
  function zeichneKorb() {
    reihen = []; const k = lager.papierkorb(), aufSeite = new Set(k.seiten.map((s) => `${s.id}:${s.geloescht}`)), einzeln = k.zeilen.filter((z) => !aufSeite.has(`${z.ort}:${z.geloescht}`) && !(z.art === 'seite' && aufSeite.has(`${z.ziel}:${z.geloescht}`))).slice(0, 100);
    const r = (zn, titel, tut) => el('div.reihe.korb', {}, el('i', { html: zn.marke ? marke(zn.marke) : zeichen(zn) }), el('span.n', {}, titel), el('button.still', { onclick: () => { tut(); zeichneKorb(); } }, 'Zurückholen'));
    koerper.replaceChildren(zurueck('Papierkorb', 'einstellungen'), k.seiten.length + einzeln.length ? karte(...k.seiten.map((s) => r(mk(s), s.titel || 'Ohne Titel', () => taten.holeSeite(s.id))), ...einzeln.map((z) => r(z.art === 'aufgabe' ? 'heute' : z.art === 'seite' ? 'offen' : z.art === 'bild' ? 'foto' : 'menue', z.art === 'seite' ? `Link zu „${z.text}“` : z.text, () => taten.holeZeile(z.id)))) : el('p.nichts', {}, 'Leer'));
  }
  /** Zugeklappte Abschnitte, immer nur einer offen. Die Tasten stehen dort, wo es eine Tastatur gibt. */
  function zeichneHilfe() {
    reihen = []; const mac = /Mac/.test(navigator.platform), c = mac ? '⌘' : 'Strg ', a = mac ? '⌥' : 'Alt ', s = mac ? '⇧' : 'Umschalt ';
    /* Das offene Thema geht zu, das neue auf: beides in einem Zug. Die angetippte Zeile bleibt, wo sie ist, oder gleitet hoch, bis ihr Text zu sehen ist. */
    const auf = (e) => { e.preventDefault(); const d = e.currentTarget.parentNode, an = !d.open, y = d.getBoundingClientRect().top; halte(() => {
      for (const x of koerper.querySelectorAll('.thema[open]')) x.open = false; d.open = an; koerper.scrollTop += d.getBoundingClientRect().top - y; if (!an) return;
      const k = koerper.getBoundingClientRect(), r = d.getBoundingClientRect(); if (r.bottom > k.bottom) koerper.scrollTop += Math.min(r.bottom - k.bottom + 14, r.top - k.top - 46); });
      const um = y - d.getBoundingClientRect().top; if (Math.abs(um) > 1 && !RUHIG.matches) for (const x of koerper.children) x.animate([{ transform: `translateY(${um}px)` }, { transform: 'none' }], { duration: 240, easing: 'cubic-bezier(.3,.7,.2,1)' }); }, teil = (name, zn, ...inhalt) => el('details.thema', { name: 'hilfe' }, el('summary', { onclick: auf }, el('i', { html: zeichen(zn) }), el('span', {}, name), el('i.pfeil', { html: zeichen('runter') })), ...inhalt);
    koerper.replaceChildren(zurueck('Hilfe', 'einstellungen'), karte(...hilfe({ finger: GROB.matches, mac: !!MAC, fon: !KLEIN && !BREIT.matches }).map((t) => teil(t.name, t.bild, el('dl', {}, ...t.punkte.flatMap(([f, a]) => [el('dt', {}, f), el('dd', {}, a)])))), GROB.matches ? '' : teil('Tasten', 'schraeg', el('dl.tastenliste', {}, ...[['/', 'Menü beim Schreiben'], ['[] ', 'Aufgabe'], ['- ', 'Liste'], ['# ', 'Überschrift'], ['## ', 'Zwischenüberschrift'], ['@', 'Seite verlinken oder anlegen'], ['---', 'Trennlinie'], ['>>', 'Aufgabe auf den nächsten Tag'], ['Tab', 'Einrücken'], [`${c}↩`, 'Abhaken'], [`${c}D`, 'Wann?'], [`${a}${c}↑ ↓`, 'Verschieben'], [`${s}${c}⌫`, 'Löschen'], [`${c}A ${c}A`, 'Alle Zeilen auswählen'], [`${c}Z`, 'Rückgängig'], [`${c}K`, 'Suchen'], [`${c}J`, 'Heute'], [`${a}← →`, 'Ein Tag zurück, vor'], ...(MAC ? [['⌃⌥N', 'Fenster in der Menüleiste'], ['⌘N', 'Neue Seite']] : [])].flatMap(([t, n]) => [el('dt', {}, t), el('dd', {}, n)])))));
  }
  const journal = macheMorgen({ lager, taten, h: { koerper, karte, reihe, zurueck, knopf, halte, hinweis, zurueckTat, macheRing, teil, zielText, blatt: () => blatt, zu: schliesseBlatt, heute: () => jetzt, ringNr: (id) => taten.taeglich().findIndex((z) => z.id === id) } });
  blatt = { zeigeOrt: () => insBild(koerper.querySelector('.hier')), sicht, schleier, davor: document.activeElement, zeichne() { if (this.war) gleiteHoehe(b, () => this.male()); else this.male(); }, male() { if (koerper.contains(document.activeElement)) document.activeElement.blur(); /* ein offenes Feld sichert sich dabei */ b.style.height = ''; suchzeile.hidden = this.sicht !== 'suche'; this.stand = null; b.dataset.sicht = this.sicht; ({ suche: zeichneSuche, einstellungen: zeichneEinstellungen, taeglich: zeichneTaeglichListe, gewohnheit: zeichneGewohnheit, ringe: zeichneRinge, vorlagen: zeichneVorlagen, papierkorb: zeichneKorb, hilfe: zeichneHilfe, ...journal.sichten })[this.sicht](); b.setAttribute('aria-label', koerper.querySelector('header b')?.textContent || 'Seiten und Suche'); koerper.scrollTop = 0; if (this.sicht !== 'suche') { markiere(GROB.matches || ['taeglich', 'gewohnheit', 'ringe', ...MORGEN_SICHTEN].includes(this.sicht) ? -1 : 0); b.focus({ preventScroll: true }); } else if (this.war && !GROB.matches) feld.focus({ preventScroll: true }); this.war = this.sicht; } };
  feld.addEventListener('input', () => { gleiteHoehe(b, () => { zeichneSuche(); b.style.height = '100%'; }); koerper.scrollTop = 0; }); /* beim ersten Buchstaben wächst es einmal ganz auf, danach steht es still, egal wie viele Treffer kommen */
  schleier.addEventListener('keydown', (e) => { if (!blatt) return; if (e.key === 'Escape') { e.stopPropagation(); if (blatt.sicht !== 'suche' && blatt.sicht !== sicht) { const k = koerper.querySelector('header .rund'); if (k) k.click(); else schliesseBlatt(); } else if (feld.value && blatt.sicht === 'suche') { feld.value = ''; halte(zeichneSuche); } else schliesseBlatt(); } else if (e.isComposing || (blatt.sicht !== 'suche' && e.target.matches('input, button, summary'))) return; else if (!reihen.length) return; else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); markiere((an + (e.key === 'ArrowDown' ? 1 : -1) + reihen.length) % reihen.length); } else if (e.key === 'Enter') { e.preventDefault(); reihen[an]?.click(); } });
  const zug = b.firstChild; let y0 = null, um = 0, seit = 0;
  const lasse = (gilt) => { if (y0 == null) return; y0 = null; b.style.transition = ''; if (gilt && (um > 90 || (um > 36 && Date.now() - seit < 240))) { b.style.transform = 'translateY(100%)'; schliesseBlatt(); } else b.style.transform = ''; };
  b.addEventListener('touchstart', (e) => { lasse(false); if (e.touches.length > 1) return; um = 0; seit = Date.now(); y0 = zug.contains(e.target) || (koerper.scrollTop <= 0 && !e.target.closest('input')) ? e.touches[0].clientY : null; }, { passive: true });
  b.addEventListener('touchmove', (e) => { if (y0 == null) return; if (app.classList.contains('amZiehen')) { lasse(false); return; } um = e.touches[0].clientY - y0; if (um < 0 && koerper.scrollHeight > koerper.clientHeight) { lasse(false); return; } if (um > 0) { e.preventDefault(); b.style.transform = `translateY(${um}px)`; b.style.transition = 'none'; } }, { passive: false });
  b.addEventListener('touchend', () => lasse(true)); b.addEventListener('touchcancel', () => lasse(false));
  app.append(schleier); hinten(true); blatt.zeichne(); if (sicht === 'suche' && !GROB.matches) feld.focus({ preventScroll: true });
}
async function gib(name, inhalt, typ) {
  if (MAC) { sageMac('datei', { name, inhalt }); return; }
  const f = new File([inhalt], name, { type: typ });
  if (GROB.matches && navigator.canShare?.({ files: [f] })) { try { await navigator.share({ files: [f] }); } catch { /* abgebrochen */ } return; }
  const a = el('a', { href: URL.createObjectURL(f), download: name }); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 10000);
}

/* ---------- Rückgängig, Tasten, Fokus ---------- */
const EIGENES = 'input, .eing textarea, .ganz textarea'; // diese Felder nehmen Getipptes selbst zurück
function rueckgaengig(vor = false, schritt = null) {
  const f = vor === true ? lager.vor() : schritt ? lager.nimm(schritt) : lager.zurueck(); if (!f) { hinweis(vor === true ? 'Nichts zu wiederholen' : 'Nichts mehr rückgängig zu machen'); return; }
  const z = f.id && lager.zeile(f.id), da = lebt(z) && zeilen.querySelector(`[data-id="${f.id}"]`);
  if (da && (editor.aktiv || !GROB.matches) && !document.activeElement?.closest?.('.eing, .kopf .titel')) editor.fokussiere(f.id, f.pos);
  else if (!da && lebt(z) && z.ort !== ort && z.tag !== ort) hinweis(`Geändert auf „${name(z.ort)}“`, { name: 'Ansehen', tut: () => zeige(z.ort) }, 4000);
}
addEventListener('keydown', (e) => {
  if (e.isComposing) return; const t = e.target, imFeld = t.matches?.(EIGENES), k = e.key.toLowerCase();
  if (befehl(e) && k === 'z' && !imFeld) { e.preventDefault(); rueckgaengig(e.shiftKey); return; }
  if (befehl(e) && (k === 'k' || k === 'f') && !e.shiftKey) { e.preventDefault(); if (blatt) schliesseBlatt(); else oeffneBlatt(); return; }
  if (befehl(e) && k === 'j') { e.preventDefault(); schliesseBlatt(); zeige(jetzt); return; }
  if (blatt && !schwebendes() && e.key === 'Escape') { schliesseBlatt(); return; } // nach dem Aufklappen liegt der Fokus nicht mehr im Blatt
  if (blatt || schwebendes() || beschaeftigt()) return;
  if (MAC && befehl(e) && !e.shiftKey && !e.altKey && (e.key === '[' || e.key === ']')) { e.preventDefault(); if (e.key === '[') history.back(); else history.forward(); return; }
  if (e.altKey && !befehl(e) && !e.ctrlKey && istTag(ort) && (e.key === 'ArrowLeft' || e.key === 'ArrowRight') && !t.value && !e.defaultPrevented) { e.preventDefault(); zeige(plus(ort, e.key === 'ArrowLeft' ? -1 : 1), { rasch: e.repeat }); return; }
  if (e.key === 'Escape' && KLEIN) { sageMac('zu'); return; }
  const frei = t === document.body || t === roller; if (frei && befehl(e) && k === 'a' && !e.shiftKey && lager.von(ort).length) { e.preventDefault(); editor.ganz(); return; }
  if (frei || t === canvas || nav.contains(t)) { if ((e.key === 'ArrowLeft' || e.key === 'ArrowRight') && istTag(ort) && t !== canvas) { e.preventDefault(); zeige(plus(ort, e.key === 'ArrowLeft' ? -1 : 1), { rasch: e.repeat }); } else if (nav.contains(t) && e.key === 'Enter') return; else if (e.key === 'Enter' || (e.key.length === 1 && !e.metaKey && !e.ctrlKey && !e.altKey && e.key !== ' ')) { if (KLEIN) eingabe.fokus(); else editor.fokusWeiter(); if (e.key === 'Enter') e.preventDefault(); } }
});
let gedruecktIn = null, schriebGerade = false; addEventListener('pointerdown', (e) => { gedruecktIn = e.target; schriebGerade = !!document.activeElement?.matches?.('textarea, input'); }, true); // vor dem Klick merken: Beim Klick hat schon der Hintergrund den Fokus
roller.addEventListener('click', (e) => { if (gedruecktIn?.tagName === 'TEXTAREA') return; if (e.target === roller || e.target === inhalt || e.target.matches('.blattseite, .zeilen')) { if (schriebGerade) document.activeElement?.blur?.(); /* der erste Klick ins Freie schreibt weiter, der nächste hört auf */ else editor.fokusEnde(); } });
function beiFokus(id) { if (!id) setTimeout(ordne, 300); /* erst, wenn der Tipp vorbei ist, sonst träfe er eine andere Zeile */ const an = !!id && GROB.matches; if (app.classList.contains('tippt') === an) return; app.classList.toggle('tippt', an); passeAn(); }

/* Tastatur auf dem iPhone: Die App füllt genau den sichtbaren Rest. */
const vv = window.visualViewport, volle = new Map(); // volle Höhe je Breite, ohne Tastatur gemessen: Das iPhone verkleinert manchmal auch innerHeight
/* Beim Öffnen meldet das iPhone die neue Höhe erst, wenn die Tastatur steht, und schiebt vorher die ganze Seite hoch: Das Bild springt weg und zurück.
   Dagegen hilft zweierlei. Ein durchsichtiges Feld verfolgt iOS nicht, deshalb ist es für einen Augenblick durchsichtig (der Text darin bleibt sichtbar, siehe .kommt).
   Und die App gleitet von selbst auf die Höhe, die beim letzten Mal übrig blieb, statt auf die Meldung zu warten. */
const TASTE = 'tagein-tastatur'; let kommt = 0, uhrTaste = 0, gleitet = null, ziel = 0;
const rest = () => sicher(() => JSON.parse(localStorage.getItem(TASTE)))?.[innerWidth] ?? Math.round((volle.get(innerWidth) || innerHeight) * .5);
const merkeRest = (h) => { if (rest() !== h) sicher(() => localStorage.setItem(TASTE, JSON.stringify({ ...sicher(() => JSON.parse(localStorage.getItem(TASTE))), [innerWidth]: h }))); };
/** Geht die Tastatur zu, steht die Leiste schon an ihrem Platz ganz unten und wird nur freigegeben. Sonst tauchte sie mitten im Bild auf und führe mit hinunter. */
const tief = (px) => (px > 0 ? fuss.style.setProperty('--drunter', `${px}px`) : fuss.style.removeProperty('--drunter'));
function gleite(h, rolle0 = roller.scrollTop, von = app.getBoundingClientRect().height) { // h = 0: wieder ganz
  ziel = h; app.style.height = h ? `${h}px` : ''; const nach = h || app.getBoundingClientRect().height, rolle1 = roller.scrollTop, g = gleitet = {};
  const fertig = () => { gleitet = null; tief(0); app.style.height = h ? `${h}px` : ''; if (rolle1 !== rolle0) roller.scrollTop = rolle1; passeAn(); };
  if (RUHIG.matches || !GROB.matches || Math.abs(nach - von) < 2) { gleitet = null; tief(0); return; }
  const lege = (k) => { const jetztHoch = von + (nach - von) * k; app.style.height = `${jetztHoch}px`; tief(h ? 0 : nach - jetztHoch); if (rolle1 !== rolle0) roller.scrollTop = rolle0 + (rolle1 - rolle0) * k; };
  /* Dieselbe Feder wie die Tastatur. Beim Öffnen steht die App kurz still, bis die Tastatur losfährt; die Uhr läuft deshalb erst ab dem nächsten gezeichneten Bild. Lässt iOS Bilder aus, macht sie keinen Satz, sondern dort weiter. */
  let t0 = 0, um = 0; const bild = (t) => { if (gleitet !== g) return; um += Math.min(24, t - (t0 || t)); t0 = t; const x = um * .024, k = 1 - (1 + x) * Math.exp(-x); if (k > .995) fertig(); else { lege(k); requestAnimationFrame(bild); } };
  lege(0); requestAnimationFrame(bild);
}
/** Durchsichtig, bis die Tastatur gemeldet ist, höchstens eine halbe Sekunde. Die Uhr läuft erst ab dem zweiten gezeichneten Bild: Beim erneuten Öffnen zeichnet iOS erst nach fast 100 ms. */
let zeigFeld = () => {};
function verbirg(f) {
  zeigFeld(); let bild = null;
  if (!f.closest('.tx,.titel')) { // ein Feld für sich: Solange steht ein Abbild an seiner Stelle, sonst verschwände es samt Rahmen
    bild = f.cloneNode(); bild.value = f.value; for (const a of ['id', 'name', 'autocomplete', 'required', 'autofocus']) bild.removeAttribute(a); bild.inert = true; bild.setAttribute('aria-hidden', 'true'); bild.classList.add('abbild');
    bild.style.cssText = `position:absolute;margin:0;left:${f.offsetLeft}px;top:${f.offsetTop}px;width:${f.offsetWidth}px;height:${f.offsetHeight}px;pointer-events:none`; f.after(bild);
  }
  f.classList.add('kommt'); let uhr = 0; const weg = () => { clearTimeout(uhr); vv.removeEventListener('resize', bald); f.classList.remove('kommt'); bild?.remove(); }, bald = () => { clearTimeout(uhr); uhr = setTimeout(weg, 60); }; zeigFeld = weg;
  const offen = app.classList.contains('tastatur'); if (!offen) vv.addEventListener('resize', bald);
  requestAnimationFrame(() => requestAnimationFrame(() => { if (zeigFeld === weg && !uhr) uhr = setTimeout(weg, offen ? 60 : 500); }));
}
const FELD = 'textarea,input:not([type=checkbox],[type=radio],[type=file],[type=date],[type=range])';
document.addEventListener('focus', (e) => {
  const f = e.target; if (!vv || !GROB.matches || !f.matches?.(FELD) || f.readOnly) return;
  const tx = f.closest('.tx,.titel'); if (tx) tx.dataset.p = f.value ? '' : f.placeholder; verbirg(f);
  const h = rest(), von = app.getBoundingClientRect().height, rolle = roller.scrollTop; if (!h || kommt || app.classList.contains('tastatur')) return; // h = 0: Hier kam zuletzt keine, eine echte Tastatur ist verbunden
  kommt = h; clearTimeout(uhrTaste); uhrTaste = setTimeout(() => { if (!kommt) return; kommt = 0; if (document.activeElement === f) merkeRest(0); passeAn(); }, 1200);
  requestAnimationFrame(() => { if (document.activeElement !== f || !kommt) return; app.style.height = `${h}px`; zeigeAktives(); gleite(h, rolle, von); });
}, true);
function zeigeAktives() {
  const e = document.activeElement;
  if (editor.imGanzen) editor.zeigeGanz(); else if (editor.aktiv) { const r = e.getBoundingClientRect(), a = roller.getBoundingClientRect(), luft = Math.min(64, a.height * .15); if (r.bottom > a.bottom - luft) roller.scrollTop += r.bottom - a.bottom + luft; }
  else if (e?.closest('.kopf')) e.closest('.titel')?.scrollIntoView({ block: 'nearest' });
}
function passeAn() {
  const schreibt = vv && GROB.matches && !!document.activeElement?.matches?.('textarea,input'); if (!schreibt) volle.set(innerWidth, Math.max(volle.get(innerWidth) || 0, innerHeight));
  const da = schreibt && Math.max(volle.get(innerWidth) || 0, innerHeight) - vv.height > 40; if (da) { kommt = 0; if (vv.height > 120) merkeRest(Math.round(vv.height)); /* beim Drehen meldet iOS kurz Unsinn */ } else if (!schreibt) kommt = 0;
  const hoch = da || !!kommt, h = kommt || (da ? Math.round(vv.height) : 0); app.classList.toggle('tastatur', hoch);
  app.style.transform = hoch && vv.offsetTop ? `translateY(${vv.offsetTop}px)` : '';
  if (kommt && !gleitet) return; // das Gleiten beginnt gleich, siehe oben
  if (h !== ziel) gleite(h); if (hoch && !gleitet) requestAnimationFrame(zeigeAktives);
}
passeAn(); vv?.addEventListener('resize', passeAn); vv?.addEventListener('scroll', passeAn);
/* Nach einem Tipp kurz warten: Der Fokus geht vielleicht nur ins nächste Feld. Schließt das iPhone die Tastatur selbst, gleich mit ihr mitgehen. */
let tippAm = 0; addEventListener('pointerdown', () => { tippAm = performance.now(); }, true);
document.addEventListener('focusout', () => setTimeout(() => { if (!document.activeElement?.matches?.('textarea,input')) { kommt = 0; app.style.transform = ''; app.classList.remove('tastatur', 'tippt'); if (ziel) gleite(0); scrollTo(0, 0); } }, performance.now() - tippAm < 500 ? 80 : 0));

/* Seitlich wischen: ein Tag weiter oder zurück. Das Band läuft mit. */
let wisch = null;
const gleiteTag = (von, o) => { if (!RUHIG.matches) inhalt.animate([{ opacity: o, transform: `translateX(${von}px)` }, { opacity: 1, transform: 'none' }], { duration: 240, easing: 'cubic-bezier(.3,.7,.2,1)' }); }; // nur zur Seite, nie nach oben
roller.addEventListener('touchstart', (e) => { wischEnde(false); wisch = istTag(ort) && e.touches.length === 1 && e.touches[0].clientX > 26 && !app.classList.contains('tippt') ? { x: e.touches[0].clientX, y: e.touches[0].clientY, an: false, seit: Date.now() } : null; }, { passive: true });
roller.addEventListener('touchmove', (e) => { if (!wisch || app.classList.contains('amZiehen')) return; const dx = e.touches[0].clientX - wisch.x, dy = e.touches[0].clientY - wisch.y; if (!wisch.an) { if (Math.abs(dy) > 10 && Math.abs(dy) > Math.abs(dx)) { wisch = null; return; } if (Math.abs(dx) < 14 || Math.abs(dx) < Math.abs(dy) * 1.4) return; wisch.an = true; /* läuft der vorige Wechsel noch, macht der Finger genau dort weiter */ const s = getComputedStyle(inhalt); wisch.ab = s.transform === 'none' ? 0 : new DOMMatrix(s.transform).m41; wisch.o = +s.opacity; inhalt.getAnimations().forEach((a) => a.cancel()); } e.preventDefault(); wisch.dx = dx; const um = Math.max(-1, Math.min(1, -dx / 170)); band.neige(um); inhalt.style.transform = `translateX(${wisch.ab + dx * .35}px)`; inhalt.style.opacity = (1 - Math.abs(um) * .7) * (wisch.o + (1 - wisch.o) * Math.min(1, Math.abs(dx) / 80)); }, { passive: false });
/** Weit genug oder kurz und schnell: der nächste Tag. Ein zweiter Finger oder ein Abbruch durch das System zählt nicht. */
function wischEnde(gilt) {
  const w = wisch; wisch = null; if (!w?.an) return; const { dx, ab } = w, o = +inhalt.style.opacity || 1, weiter = gilt && (Math.abs(dx) > 55 || (Math.abs(dx) > 26 && Date.now() - w.seit < 240)); inhalt.style.transform = ''; inhalt.style.opacity = '';
  if (weiter) zeige(plus(ort, dx < 0 ? 1 : -1), { sanft: false }); else band.setze(ort);
  if (weiter) gleiteTag(dx < 0 ? 28 : -28, .3); else gleiteTag(ab + dx * .35, o);
}
roller.addEventListener('touchend', () => wischEnde(true)); roller.addEventListener('touchcancel', () => wischEnde(false));
seitlich(roller, { gilt: () => istTag(ort) && !blatt && !schwebendes() && !app.classList.contains('amZiehen'), tut: (um) => { zeige(plus(ort, um), { sanft: false }); gleiteTag(um * 28, .3); } });

/* ---------- Aktuell bleiben ---------- */
/* Eine neue Fassung kommt von selbst, solange niemand etwas tut. Sonst fragt sie. Von Hand geht es in den Einstellungen und am Handy durch Herunterziehen. */
let fassung = null, neuDa = false, neuText = '', sucht = false, sichtbarSeit = Date.now(), letzteTat = 0;
for (const n of ['pointerdown', 'keydown', 'touchstart']) addEventListener(n, () => { letzteTat = Date.now(); }, { capture: true, passive: true });
const schreibtGerade = () => !!document.activeElement?.matches?.('textarea,input');
async function ladeNeu(sage = false) { await lager.gespeichert(); if (sage) sicher(() => sessionStorage.setItem('koyomi-neu', '1')); location.reload(); }
function neueFassung() {
  if (!neuDa || sucht) return;
  if (!schreibtGerade() && !blatt && !schwebendes() && !beschaeftigt() && (document.hidden || (letzteTat < sichtbarSeit && Date.now() - sichtbarSeit < 15e3))) { ladeNeu(); return; }
  hinweis('Es gibt eine neue Version von Koyomi', { name: 'Laden', tut: () => ladeNeu(true) }, BLEIBT);
}
const setzeNeuText = (t) => { neuText = t; if (blatt?.sicht === 'einstellungen') { const r = koerperReihe(); if (r) { let e = r.querySelector('em'); if (!e) r.append(e = el('em', { role: 'status' })); e.textContent = t; } } };
const koerperReihe = () => [...document.querySelectorAll('.koerper .reihe')].find((r) => r.textContent.startsWith('Koyomi aktualisieren'));
/** Holt, was andere Geräte geschrieben haben, und sieht nach einer neuen Fassung. */
async function aktualisiere() {
  if (sucht) return; sucht = true; setzeNeuText('Sucht …'); konto.wecke();
  const [was] = await Promise.all([!navigator.onLine ? 'fehler' : fassung ? fassung.suche() : 'aktuell', new Promise((r) => setTimeout(r, 600))]); sucht = false;
  if (was === 'neu') { setzeNeuText('Lädt neu …'); await ladeNeu(true); return; }
  const text = was === 'aktuell' ? 'Alles aktuell' : 'Keine Verbindung'; setzeNeuText(text); if (blatt?.sicht !== 'einstellungen') hinweis(text);
  setTimeout(() => { if (!sucht) setzeNeuText(''); }, 6000);
}
function starteFassung() {
  if (sicher(() => sessionStorage.getItem('koyomi-neu'))) { sicher(() => sessionStorage.removeItem('koyomi-neu')); hinweis('Koyomi ist jetzt aktuell'); }
  if (MAC || !('serviceWorker' in navigator) || (location.protocol !== 'https:' && !new URLSearchParams(location.search).has('dienst'))) return;
  fassung = wacheFassung({ dienst: navigator.serviceWorker, neu: () => { neuDa = true; neueFassung(); } });
  document.addEventListener('visibilitychange', () => { if (!document.hidden) sichtbarSeit = Date.now(); neueFassung(); if (!document.hidden) fassung.sucheBald(); });
  setInterval(() => { if (!document.hidden) fassung.sucheBald(); }, 15 * 60e3);
}
/* Ganz oben weiter herunterziehen: Der Kreispfeil kommt mit, losgelassen lädt er. */
if (GROB.matches && !MAC) {
  const WEG = 120, rad = el('div.nachladen', { 'aria-hidden': 'true', html: zeichen('neu') }); app.append(rad); let zug = null;
  const stelle = (p) => { rad.style.opacity = Math.min(1, p * 1.4); rad.style.transform = `translate(-50%,${p * 58}px) rotate(${p * 300}deg)`; rad.classList.toggle('reif', p >= 1); };
  const lasse = () => { zug = null; rad.classList.remove('folgt', 'reif'); rad.style.opacity = ''; rad.style.transform = ''; };
  roller.addEventListener('touchstart', (e) => { if (zug) lasse(); zug = !sucht && e.touches.length === 1 && roller.scrollTop <= 0 && !blatt && !schwebendes() && !schreibtGerade() ? { x: e.touches[0].clientX, y: e.touches[0].clientY, p: 0 } : null; }, { passive: true });
  roller.addEventListener('touchmove', (e) => { if (!zug) return; const dx = e.touches[0].clientX - zug.x, dy = e.touches[0].clientY - zug.y;
    if (e.touches.length > 1 || app.classList.contains('amZiehen') || roller.scrollTop > 0 || (!zug.p && Math.abs(dx) > 10 && Math.abs(dx) > Math.abs(dy)) || dy < -6) { lasse(); return; }
    if (dy < 24 && !zug.p) return; zug.p = Math.max(.001, Math.min(1, (dy - 24) / (WEG - 24))); rad.classList.add('folgt'); stelle(zug.p); }, { passive: true });
  roller.addEventListener('touchend', () => { if (!zug) return; const reif = zug.p >= 1; lasse(); if (reif) { rad.classList.add('laeuft'); aktualisiere().finally(() => rad.classList.remove('laeuft')); } });
  roller.addEventListener('touchcancel', lasse);
}

/* ---------- Zeit, Größe, Start ---------- */
function forme() { if (KLEIN) band.form('ring', 28, 40, true); else if (BREIT.matches) band.form('jahr', 40, 40); else band.form('ring', 40, 44, true); }
let warBreit = BREIT.matches; const pruefeBreite = () => { if (warBreit === BREIT.matches) return; warBreit = BREIT.matches; forme(); zeichneRest(); };
BREIT.addEventListener('change', pruefeBreite); addEventListener('resize', pruefeBreite); // die App vom Home-Bildschirm meldet das Drehen nicht immer über die Abfrage
let weg = 0;
function pruefeTag() { const h = heute(); if (h === jetzt) return; const war = ort === jetzt; if (war && schreibtGerade() && performance.now() - getippt < 12e4) return; /* um Mitternacht nicht aus dem Satz reißen */ jetzt = h; vollSet = null; if (war) zeige(h); else { zeichne(); kopfWie = ''; zeichneRest(); } sichereTaeglich(); }
setInterval(pruefeTag, 20000);
document.addEventListener('visibilitychange', () => { if (document.hidden) { weg = Date.now(); editor.sichere(); hakeJetzt(); zieheNamenNach(); if (GROB.matches && schreibtGerade()) document.activeElement.blur(); /* Kommt man über „◂“ zurück, läge das Feld sonst unter der Tastatur. Der Text ist gesichert. */ return; } pruefeTag(); retteBald(3000); if (weg && Date.now() - weg > 4 * 36e5) zeige(jetzt); band.neu(); });
addEventListener('focus', pruefeTag);
function sichereTaeglich(auchKlein = false) { if (MAC && (!KLEIN || auchKlein) && lager.zeilen().length) sageMac('sicherung', { tag: jetzt, inhalt: JSON.stringify(lager.sicherung()) }); }

const imFeld = () => document.activeElement?.matches?.(EIGENES);
/** Für die Mac-App. */
/* Der Zeitstrahl ist zu sehen, wenn nichts davor liegt und keine Tastatur offen ist. */
lohn = macheLohn({ lager, taten, band, heute: () => jetzt, farbe: (nr) => getComputedStyle(document.documentElement).getPropertyValue(nr >= 0 && nr < RINGE ? `--r${nr + 1}` : '--akzent').trim(), beiAlle: () => kleinerRing.loese(),
  frei: () => !blatt && !halter && !document.querySelector('.menue,.kalender,.gross') && !(GROB.matches && schreibtGerade()) && !band.zieht });
window.tagein = { schwung: neuerSchwung, spieleEin: async (text) => { const n = lager.spieleEin(JSON.parse(text)); await lager.gespeichert(); sichereTaeglich(true); return n; }, heute: () => zeige(jetzt), zeige, fokus: () => (KLEIN ? eingabe.fokus() : editor.fokusWeiter()), neueSeite, suche: () => oeffneBlatt(), einstellungen: () => oeffneBlatt('einstellungen'), hilfe: () => oeffneBlatt('hilfe'), pruefe: () => pruefeTag(), zurueck: () => (imFeld() ? document.execCommand('undo') : rueckgaengig()), vor: () => (imFeld() ? document.execCommand('redo') : rueckgaengig(true)), auf: () => { pruefeTag(); if (ort !== jetzt && Date.now() - weg > 6e5) zeige(jetzt); if (KLEIN) document.activeElement?.blur?.(); /* erst schauen: Wer lostippt, landet trotzdem im Feld */ }, zu: () => { weg = Date.now(); schliesse('weg'); schliesseBlatt(); } };

forme(); if (!konto.an) nachHoeren(); zeige(KLEIN ? jetzt : ausHash(), { still: true, sanft: false }); wurzel.classList.add('bereit');
/* Früher gab es unten ein Feld „Aufschreiben“. Stand dort noch etwas Angefangenes, kommt es einmal als Zeile auf die Seite. */
if (!KLEIN) sicher(() => {
  const e = JSON.parse(localStorage.getItem('tagein-entwurf')); if (!e?.t?.trim()) return; const wo = e.ziel && lebt(lager.seite(e.ziel)) ? e.ziel : jetzt;
  for (const t of e.t.split('\n').filter((x) => x.trim())) { const { text, tag } = e.ohneTag || e.t.includes('\n') ? { text: t.trim(), tag: null } : leseEingabe(t, jetzt); taten.lege({ text, art: 'aufgabe', tag, ort: wo, zu: (e.zu || []).filter((x) => lebt(lager.seite(x)) && glatt(text).includes(glatt(lager.seite(x).titel))) }); }
  localStorage.removeItem('tagein-entwurf');
});
sichereTaeglich(); konto.starte();
starteFassung();

/* ---------- Bilder hineinziehen und einfügen ---------- */
{
  const mitDatei = (e) => e.dataTransfer?.types.includes('Files'); let ziel = null;
  const markiere = (e) => { const z = e && [...zeilen.querySelectorAll('.z:not(.fremd,.aufgabe)')].filter((q) => q.getBoundingClientRect().top < e.clientY).at(-1) || null; if (z === ziel) return; ziel?.classList.remove('drunter'); ziel = z; z?.classList.add('drunter'); };
  addEventListener('dragover', (e) => { if (!mitDatei(e)) return; e.preventDefault(); const geht = !blatt && !editor.imGanzen; e.dataTransfer.dropEffect = geht ? 'copy' : 'none'; markiere(geht ? e : null); });
  addEventListener('dragleave', (e) => { if (!e.relatedTarget) markiere(null); });
  addEventListener('drop', (e) => { if (!mitDatei(e)) return; e.preventDefault(); const nach = ziel?.dataset.id; markiere(null); if (!blatt && !editor.imGanzen) editor.fuegeBilder(e.dataTransfer.files, nach); });
  document.addEventListener('beforepaste', (e) => { if (!/^(INPUT|TEXTAREA)$/.test(document.activeElement?.tagName) || document.activeElement.readOnly) e.preventDefault(); }); // sonst bleibt „Einsetzen“ in Safari grau, solange kein Feld den Fokus hat
  document.addEventListener('paste', (e) => { if (blatt || schwebendes() || beschaeftigt() || editor.imGanzen || e.defaultPrevented || /^(INPUT|TEXTAREA)$/.test(document.activeElement?.tagName) || !nurBilder(e.clipboardData)) return; e.preventDefault(); editor.fuegeBilder(e.clipboardData.files); });
}
