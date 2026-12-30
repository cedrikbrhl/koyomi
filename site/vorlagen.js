// Koyomi, Vorlagen: was die App mitbringt. Wer eine ändert, legt damit eine eigene Fassung als Seite an (gleiche Kennung, Feld `vorlage`). Zurücksetzen löscht sie wieder.
//   fuer: „seite“ füllt eine neue Seite, „tag“ kommt mit „/“ an die Schreibstelle · unter: Titel der Seite, unter der neue Seiten landen
import { leseText } from './kern.js';

export const MITGEBRACHT = [
  { id: 'vorlage-treffen', titel: 'Treffen', zeichen: 'person', fuer: 'tag', text: `Treffen mit
    -
    Nächstes Mal:` },
  { id: 'vorlage-mensch', titel: 'Mensch', zeichen: 'person', fuer: 'seite', unter: 'Menschen', text: `# Daten
Geburtstag:
Adresse:
# Mag
-
# Geschenkideen
-
# Aktuelles
-` },
  { id: 'vorlage-hochzeit', titel: 'Hochzeit', zeichen: 'kamera', fuer: 'seite', unter: 'Hochzeiten', text: `# Eckdaten
Paar:
Datum:
Trauung:
Feier:
Gäste:
Empfohlen von:
# Wünsche
-
# Ablauf
-
# Angebot
Paket:
Anfahrt:
Extras:
# Vorher
[] Angebot schicken
[] Vertrag und Anzahlung
[] Vorgespräch
[] Ablauf bestätigen
[] Akkus laden, Karten leeren
# Danach
[] Bilder doppelt sichern
[] Erste Vorschau schicken
[] Auswählen und bearbeiten
[] Galerie freigeben
[] Rechnung schreiben` },
  { id: 'vorlage-reise', titel: 'Reise', zeichen: 'koffer', fuer: 'seite', unter: 'Reisen', text: `Zeitraum:
Anreise:
Unterkunft:
Kosten:
# Vorher
[] Ausweise prüfen
[] Unterkunft buchen
# Ablauf
-
# Orte
-
# Einpacken
[]` },
  { id: 'vorlage-packliste', titel: 'Packliste', zeichen: 'koffer', fuer: 'seite', unter: 'Listen', text: `## Dokumente
[] Ausweis
[] Geld und Karten
## Kleidung
[] Unterwäsche und Socken
[] Jacke
[] Schlafsachen
## Bad
[] Zahnbürste
[] Medikamente
## Technik
[] Ladegeräte
[] Kopfhörer
[] Kamera` },
];
/** Der Text einer mitgebrachten Vorlage als Zeilen. „Angabe:“ bekommt ein Leerzeichen, damit man gleich weiterschreibt. */
export const zeilenAus = (v) => leseText(v.text).map(({ art, text, einzug }) => ({ art, einzug, text: art === 'text' && text ? `${text} ` : text }));
