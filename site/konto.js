// Koyomi, Konto: schaltet den Abgleich zwischen Geräten ein. Ohne freigegebene Verbindung (config.js) sagt es nur, wo die Texte liegen.
import { CODE, POST, VERBINDUNG } from './config.js';
import { starteAbgleich } from './abgleich.js';
import { starteBriefkasten } from './briefkasten.js';
import { el } from './teile.js';

const MARKE = 'tagein-marke', AN = 'tagein-konto';
const KURZBEFEHL = 'In Koyomi aufschreiben.shortcut', NETZ = 'Keine Verbindung. Versuch es gleich noch einmal.', ALT = 'Das hat zu lange gedauert. Fang noch einmal an.';
const grund = (e, sonst) => { const c = `${e?.code} ${e?.message}`; return e?.text || (/network|unavailable|import/i.test(c) ? NETZ : /too-many/.test(c) ? 'Zu viele Versuche. Warte ein paar Minuten.' : /operation-not-allowed/.test(c) ? 'In Firebase noch nicht freigeschaltet.' : /expired|timeout|invalid-multi-factor-session/.test(c) ? ALT : sonst); };
export function macheKonto({ lager, bilder, beiStatus, beiGehoert = () => {}, beiAbgemeldet = () => {}, beiPost = () => {} }) {
  let leitung = null, abgleich = null, post = null, status = '', nutzer = null, fehler = '', arbeitet = false, schritt = null; // schritt: das Formular, das gerade statt der Übersicht dran ist
  const sage = (s) => { status = s; if (!schritt) beiStatus(); }; // Der Abgleich im Hintergrund wirft kein halb ausgefülltes Feld weg
  async function verbinde() { leitung ??= (await import('./verbindung.js')).oeffneVerbindung(VERBINDUNG); return leitung; }
  function los(n) {
    nutzer = n; abgleich?.beende(); post?.beende(); abgleich = post = null; if (!n) { bilder.verbinde(null); schritt = null; sage(''); if (localStorage.getItem(AN)) beiAbgemeldet(); return; }
    const schluessel = `${MARKE}-${n.uid}`; localStorage.setItem(AN, '1');
    if (!lager.zeilen().length && !lager.seiten().length) localStorage.removeItem(schluessel); // Hat das Gerät seine Datenbank verloren, holt es alles neu
    if (!localStorage.getItem(schluessel)) lager.allesNeuSenden();
    bilder.verbinde(leitung.bilder(n.uid), !localStorage.getItem(schluessel)); sage(''); abgleich = starteAbgleich({ lager, beiGehoert: () => { beiGehoert(); if (POST && nutzer === n) post ??= starteBriefkasten({ fach: leitung.fach(n.uid), von: lager.von, beiAbgelegt: beiPost, beiStatus: () => { if (!schritt || schritt === vomIphone) beiStatus(); } }); }, tor: leitung.tor(n.uid), marke: JSON.parse(localStorage.getItem(schluessel) || 'null'), merkeMarke: (m) => localStorage.setItem(schluessel, JSON.stringify(m)), beiStatus: sage });
  }
  const wecke = () => { abgleich?.wecke(); post?.wecke(); bilder.wecke(); };
  // iOS hält die App kurz nach dem Verlassen an: Was noch wartet, geht deshalb sofort raus.
  document.addEventListener('visibilitychange', () => { if (document.hidden) abgleich?.sende(); else wecke(); }); addEventListener('pagehide', () => abgleich?.sende()); addEventListener('online', wecke);

  const feld = (name, titel, mehr = {}) => el('input', { name, placeholder: titel, 'aria-label': titel, required: true, ...mehr });
  const wortFeld = () => feld('password', 'Passwort', { type: 'password', autocomplete: 'current-password' }), codeFeld = () => feld('code', 'Code, 6 Ziffern', { inputMode: 'numeric', autocomplete: 'one-time-code' });
  const zeige = (s) => { schritt = s; beiStatus(); document.querySelector('.kasten input:not([readonly])')?.focus(); };
  /** Ein Schritt: tut bekommt die Werte. Geht es schief, steht der Grund darunter und der Schritt bleibt. */
  function bogen({ titel, felder = [], knopf, tut, sonst, ab = true }) {
    const eingaben = felder.filter((f) => f.name), senden = el('button.still', { type: 'submit' }, knopf);
    return el('form.kasten', { onsubmit: async (e) => {
      e.preventDefault(); if (arbeitet) return; arbeitet = true; fehler = ''; senden.disabled = true; const hier = schritt;
      try { await tut(...eingaben.map((f) => (f.name === 'code' ? f.value.replace(/\D/g, '') : f.type === 'password' ? f.value : f.value.trim()))); } catch (x) { fehler = grund(x, sonst); if (fehler === ALT) schritt = null; }
      arbeitet = false; if (fehler && schritt && schritt === hier) zeige(schritt); else if (!schritt || schritt === hier) beiStatus();
    } }, el('b', {}, titel), ...felder, fehler ? el('p.fehler', { role: 'alert' }, fehler) : null, el('div.zwei', {}, senden, ab ? el('button.still.leise', { type: 'button', onclick: () => { fehler = ''; schritt = null; beiStatus(); } }, 'Abbrechen') : null));
  }
  const frageCode = (weiter, danach) => zeige(() => bogen({ titel: 'Code eingeben', felder: [el('p', {}, 'Du findest ihn in der App „Passwörter“ bei Koyomi.'), codeFeld()], knopf: 'Weiter', sonst: 'Der Code stimmt nicht. Nimm den neuesten.', tut: async (c) => { await weiter(c); await danach(); } }));
  const frageWort = (danach) => zeige(() => bogen({ titel: 'Dein Passwort', felder: [wortFeld()], knopf: 'Weiter', sonst: 'Das Passwort stimmt nicht.', tut: async (w) => { const r = await leitung.pruefe(w); if (r) frageCode(r.weiter, danach); else await danach(); } }));
  async function richteEin() {
    const g = await leitung.neuerCode();
    zeige(() => bogen({ titel: 'Code einrichten', felder: [el('p', {}, 'Lege den Code in „Passwörter“ ab. Dort steht dann alle 30 Sekunden ein neuer.'), el('a.still', { href: g.link }, 'In „Passwörter“ öffnen'), el('p', {}, 'Oder trag dort diesen Schlüssel ein:'), el('input', { readOnly: true, value: g.schluessel.replace(/.{4}(?=.)/g, '$& '), 'aria-label': 'Schlüssel', onfocus: (e) => e.target.select() }), codeFeld()], knopf: 'Einschalten', sonst: 'Der Code stimmt nicht. Nimm den neuesten.', tut: async (c) => { await g.fertig(c); schritt = null; } }));
  }
  async function schuetze() {
    if (await leitung.mailBestaetigt()) { frageWort(richteEin); return; }
    await leitung.schickeMail();
    zeige(() => bogen({ titel: 'Eine Mail ist unterwegs', felder: [el('p', {}, 'Tippe auf den Link darin und komm dann hierher zurück.')], knopf: 'Erledigt', sonst: 'Das hat nicht geklappt.', tut: async () => { if (!(await leitung.mailBestaetigt())) throw { text: 'Deine Adresse ist noch nicht bestätigt.' }; frageWort(richteEin); } }));
  }
  const kopiere = async (e, feldDavor) => { const k = e.currentTarget; feldDavor.select(); try { await navigator.clipboard.writeText(feldDavor.value); } catch { document.execCommand('copy'); } k.textContent = 'Kopiert'; };
  /** Der Kurzbefehl: erst ein Zugang, dann zwei Schritte bis zum Widget. */
  function vomIphone() {
    if (!post?.zugang) return bogen({ titel: 'Vom iPhone aufschreiben', felder: [el('p', {}, 'Ein Kurzbefehl schreibt in Koyomi, ohne es zu öffnen.')], knopf: 'Einrichten', sonst: 'Das hat nicht geklappt.', tut: () => post.richteEin() });
    const zugang = el('input', { readOnly: true, value: post.zugang, 'aria-label': 'Zugang', onfocus: (e) => e.target.select() }), adresse = new URL(encodeURIComponent(KURZBEFEHL), /^http/.test(location.protocol) ? location.href : 'https://cedrikbrhl.github.io/koyomi/').href;
    return el('div.kasten', {}, el('b', {}, 'Vom iPhone aufschreiben'), el('p', {}, '1. Kopiere deinen Zugang.'), zugang, el('button.still', { onclick: (e) => kopiere(e, zugang) }, 'Zugang kopieren'),
      el('p', {}, '2. Lade den Kurzbefehl und füge den Zugang dort ein.'), el('a.still', { href: adresse, download: KURZBEFEHL }, 'Kurzbefehl laden'), el('p', {}, 'Duo und Bücherregal nutzen denselben Zugang. Füge ihn dort bei „Koyomi“ ein.'), fehler ? el('p.fehler', { role: 'alert' }, fehler) : null,
      el('div.zwei', {}, el('button.still', { onclick: () => { schritt = null; beiStatus(); } }, 'Fertig'), el('button.still.leise', { onclick: () => starte(async () => { await post.schliesse(); schritt = null; beiStatus(); }) }, 'Ausschalten')));
  }
  const starte = async (tut) => { if (arbeitet) return; arbeitet = true; fehler = ''; try { await tut(); } catch (x) { fehler = grund(x, 'Das hat nicht geklappt.'); } arbeitet = false; if (fehler) beiStatus(); };
  return {
    get an() { return !!(VERBINDUNG && localStorage.getItem(AN)); },
    wecke,
    async starte() { if (VERBINDUNG && localStorage.getItem(AN)) { try { (await verbinde()).beiAnmeldung(los); } catch { sage('stockt'); } } },
    kasten() {
      if (!VERBINDUNG) return el('div.kasten', {}, el('b', {}, 'Nur auf diesem Gerät'));
      if (schritt) return schritt();
      if (nutzer) return el('div.kasten', {}, el('b', {}, 'Abgleich ist an'), el('p', { role: 'status' }, { aktuell: 'Alles ist auf dem neuesten Stand.', sendet: 'Überträgt gerade.', stockt: 'Gerade keine Verbindung.', verweigert: 'Dieses Konto darf hier nicht abgleichen.' }[status] || 'Verbindet sich.'), fehler ? el('p.fehler', { role: 'alert' }, fehler) : null,
        el('div.zwei', {}, el('button.still', { onclick: async () => { abgleich?.beende(); post?.beende(); abgleich = post = null; bilder.verbinde(null); localStorage.removeItem(AN); await leitung.abmelden(); nutzer = null; sage(''); } }, 'Abmelden'),
          leitung.codeAn() ? el('button.still', { onclick: () => starte(() => frageWort(async () => { await leitung.codeAus(); schritt = null; })) }, 'Code ausschalten') : CODE ? el('button.still', { onclick: () => starte(schuetze) }, 'Mit Code schützen') : null,
          POST && post ? el('button.still', { onclick: () => { fehler = ''; zeige(vomIphone); } }, 'Vom iPhone aufschreiben') : null));
      const mail = feld('email', 'E-Mail', { type: 'email', autocomplete: 'username' });
      return bogen({ titel: 'Auf allen Geräten', felder: [mail, wortFeld()], knopf: 'Anmelden', ab: false, sonst: 'E-Mail oder Passwort stimmt nicht.', tut: async (m, w) => { const l = await verbinde(), r = await l.anmelden(m, w), an = () => { schritt = null; l.beiAnmeldung(los); }; if (r) frageCode(r.weiter, an); else an(); } });
    },
  };
}
