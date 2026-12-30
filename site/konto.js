// Koyomi, Konto: schaltet den Abgleich zwischen Geräten ein. Ohne freigegebene Verbindung (config.js) sagt es nur, wo die Texte liegen.
import { VERBINDUNG } from './config.js';
import { starteAbgleich } from './abgleich.js';
import { el } from './teile.js';

const MARKE = 'tagein-marke', AN = 'tagein-konto';
export function macheKonto({ lager, beiStatus, beiGehoert = () => {} }) {
  let leitung = null, abgleich = null, status = '', nutzer = null, fehler = '', arbeitet = false;
  const sage = (s) => { status = s; beiStatus(); };
  async function verbinde() { leitung ??= (await import('./verbindung.js')).oeffneVerbindung(VERBINDUNG); return leitung; }
  function los(n) {
    nutzer = n; abgleich?.beende(); abgleich = null; if (!n) { sage(''); return; }
    const schluessel = `${MARKE}-${n.uid}`; localStorage.setItem(AN, '1');
    if (!lager.zeilen().length && !lager.seiten().length) localStorage.removeItem(schluessel); // Hat das Gerät seine Datenbank verloren, holt es alles neu
    if (!localStorage.getItem(schluessel)) lager.allesNeuSenden();
    abgleich = starteAbgleich({ lager, beiGehoert, tor: leitung.tor(n.uid), marke: JSON.parse(localStorage.getItem(schluessel) || 'null'), merkeMarke: (m) => localStorage.setItem(schluessel, JSON.stringify(m)), beiStatus: sage });
  }
  // iOS hält die App kurz nach dem Verlassen an: Was noch wartet, geht deshalb sofort raus.
  document.addEventListener('visibilitychange', () => { if (document.hidden) abgleich?.sende(); else abgleich?.wecke(); }); addEventListener('pagehide', () => abgleich?.sende()); addEventListener('online', () => abgleich?.wecke());
  return {
    get an() { return !!(VERBINDUNG && localStorage.getItem(AN)); },
    wecke: () => abgleich?.wecke(),
    async starte() { if (VERBINDUNG && localStorage.getItem(AN)) { try { (await verbinde()).beiAnmeldung(los); } catch { sage('stockt'); } } },
    kasten() {
      if (!VERBINDUNG) return el('div.kasten', {}, el('b', {}, 'Nur auf diesem Gerät'), el('p', {}, 'Deine Texte liegen hier und nirgends sonst. Der Abgleich zwischen iPhone und Mac ist vorbereitet, aber noch nicht eingeschaltet.'));
      if (nutzer) return el('div.kasten', {}, el('b', {}, 'Abgleich ist an'), el('p', { role: 'status' }, { aktuell: 'Alles ist auf dem neuesten Stand.', sendet: 'Überträgt gerade.', stockt: 'Gerade keine Verbindung. Deine Änderungen warten hier und gehen später raus.', verweigert: 'Dieses Konto darf hier nicht abgleichen.' }[status] || 'Verbindet sich.'), el('button.still', { onclick: async () => { abgleich?.beende(); abgleich = null; localStorage.removeItem(AN); await leitung.abmelden(); nutzer = null; sage(''); } }, 'Abmelden'));
      const mail = el('input', { type: 'email', name: 'email', autocomplete: 'username', placeholder: 'E-Mail', 'aria-label': 'E-Mail', required: true }), wort = el('input', { type: 'password', name: 'password', autocomplete: 'current-password', placeholder: 'Passwort', 'aria-label': 'Passwort', required: true });
      return el('form.kasten', { onsubmit: async (e) => { e.preventDefault(); if (arbeitet) return; arbeitet = true; fehler = ''; try { const l = await verbinde(); await l.anmelden(mail.value.trim(), wort.value); l.beiAnmeldung(los); } catch (x) { fehler = /network|unavailable|import/i.test(`${x?.code} ${x?.message}`) ? 'Keine Verbindung. Versuch es gleich noch einmal.' : 'E-Mail oder Passwort stimmt nicht.'; } arbeitet = false; beiStatus(); } }, el('b', {}, 'Auf allen Geräten'), el('p', {}, 'Melde dich an, dann gleichen sich iPhone, Mac und Browser ab.'), mail, wort, fehler ? el('p.fehler', { role: 'alert' }, fehler) : null, el('button.still', { type: 'submit' }, 'Anmelden'));
    },
  };
}
