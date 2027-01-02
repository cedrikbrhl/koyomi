// Koyomi, Hilfe: hier steht alles, was die App kann, damit sie es sonst nirgends erklären muss.
import { CODE, POST } from './config.js';

/** Abschnitte mit [Frage, Antwort]. `finger`: Handy oder Tablet, `mac`: die Mac-App, `fon`: schmales Fenster, dort hängen die Aktionen am Datum. */
export function hilfe({ finger, mac, fon = finger }) {
  const w = (am, sonst) => (finger ? am : sonst);
  return [
    { name: 'Tage', bild: 'kalender', punkte: [
      ['Eine Seite für jeden Tag', 'Was du aufschreibst, bleibt an seinem Tag.'],
      ['Blättern', w(`Wische nach links oder rechts. Oder ziehe an der Leiste unten: Jeder Strich ist ein Tag, die langen haben Inhalt.`, 'Klicke unten in der Leiste auf einen Tag oder ziehe daran. Jeder Strich ist ein Tag, die langen haben Inhalt.')],
      ['Andere Tage', `Unter dem Datum steht in einer Zeile, was zu anderen Tagen gehört: Offenes von vorher und Verschobenes. ${w('Tippe darauf', 'Klicke darauf')}, dann klappt die Liste auf.`],
      ['Was noch kommt', 'Geplantes steht an seinem Tag. Im Kalender sind die Tage markiert, an denen etwas steht.'],
      ['Weit springen', `${w('Tippe', 'Klicke')} auf das Datum oben, dann öffnet sich der Kalender. Noch einmal, und er schließt sich. ${fon ? 'Ein Tipp auf den großen Tag in der Mitte unten' : '„Zu heute“'} bringt dich zurück.${mac ? ' Im kleinen Fenster der Menüleiste ist das ein Klick auf den großen Tag in der Mitte unten.' : ''}`],
      ['Mit dem ganzen Tag', fon ? `${w('Tippe', 'Klicke')} auf das Datum. Unter dem Kalender kannst du Offenes auf morgen schieben, den Tag als Text kopieren, ein Jahr zurückgehen oder eine Seite hierher legen.` : 'Das liegt hinter den drei Punkten oben rechts: Offenes auf morgen schieben, den Tag als Text kopieren, ein Jahr zurückgehen oder eine Seite hierher legen.'],
      ['Jedes Jahr', `Für Jahrestage: ${w('Halte die Zeile gedrückt', 'Klicke mit rechts auf die Zeile')} und wähle „Jedes Jahr“.`],
    ] },
    { name: 'Aufgaben', bild: 'aufgabe', punkte: [
      ['Aufschreiben', `${w('Tippe', 'Klicke')} auf „Neue Aufgabe“ und schreib los. Steht ein Tag dabei, etwa „morgen“, „Zahnarzt Freitag 14 Uhr“ oder „12. März“, erscheint er an der Zeile. ${w('Tippe', 'Klicke')} darauf, dann liegt sie dort. Die Uhrzeit bleibt im Text stehen.`],
      ['Abhaken', w('Tippe auf den Kreis.', 'Klicke auf den Kreis.')],
      ['Reihenfolge', 'Auf einem Tag stehen oben die Aufgaben und unter der Linie die Notizen. Schreib einfach bei „Neue Aufgabe“ oder „Neue Notiz“ weiter. Steht etwas im falschen Bereich, ordnet es sich, sobald du mit dem Schreiben fertig bist. Eingerücktes bleibt bei seiner Aufgabe. Unter einer Überschrift bleibt alles so, wie du es hinschreibst.'],
      ['Umsortieren', w('Halte die Aufgabe kurz gedrückt und ziehe sie nach oben oder unten.', 'Ziehe die Aufgabe am Kreis nach oben oder unten.')],
      ['Tage und Monate blättern', w('Wische nach links für den nächsten Tag und nach rechts für den vorigen. In der Datumsauswahl blätterst du so durch die Monate.', 'Wische mit zwei Fingern auf dem Trackpad nach links für den nächsten Tag und nach rechts für den vorigen. Die Pfeiltasten gehen auch. In der Datumsauswahl blätterst du so durch die Monate.')],
      ['Auf einen anderen Tag', `${w('Halte die Aufgabe gedrückt und ziehe sie an den rechten Rand', 'Ziehe die Aufgabe am Kreis an den rechten Rand')}: Das ist der nächste Tag. Bleibst du dort, geht es Tag für Tag weiter. Links geht es zurück. Losgelassen liegt sie auf dem Tag, der gerade dasteht. Weiter entfernte Tage wählst du über „Wann“. Auf dem alten Tag steht unter dem Datum, wohin etwas verschoben wurde.`],
      ['Gewohnheiten', `Trag sie in den Einstellungen unter „Gewohnheiten“ ein, zum Beispiel „Laufen“, und wähle ein Ziel pro Woche. ${fon ? 'Unten rechts' : 'Auf „Heute“'} erscheint dann ein Ring für alle zusammen. ${w('Halte ihn gedrückt, zieh auf eine Gewohnheit und lass los: für heute abgehakt. Ein Tipp', 'Ein Rechtsklick zeigt alle zum schnellen Abhaken. Ein Klick')} darauf zeigt die ganze Woche, jede Gewohnheit mit ihrem eigenen Ring. Ein Ring ist zu, wenn das Ziel der Woche geschafft ist; montags beginnt er neu. Dann heben sich im Zeitstrahl die Tage, an denen du es getan hast. Sind alle Ziele geschafft, bleibt die Mitte des kleinen Rings bis Sonntag gefüllt. Der Name einer Gewohnheit führt zu den letzten Wochen, dort kannst du auch nachtragen. Ausblenden geht ${fon ? 'mit einem Tipp auf das Datum' : 'über die drei Punkte'}.`],
      ['Journal', `Ein kleiner Punkt am Ring heißt: Gestern ist noch offen. Tippe auf den Ring und dann auf „Wie war gestern?“. Ohne Gewohnheiten steht die Frage unter dem Datum. Koyomi will kurz wissen, wie du geschlafen hast, wie es dir gestern ging und was los war. Alles ist freiwillig; was leer bleibt, zählt nicht als Nein. „Rest: Nein“ füllt den Rest auf einmal. Nach „Fertig“ ist der Punkt bis morgen weg. Unter „Fragen anpassen“ wählst du bis zu acht Fragen aus oder schreibst eigene. Eine Gewohnheit musst du nur einmal eintragen, sie zählt an beiden Stellen. Hinter dem Ring siehst du auch die letzten zwei Wochen; tippe auf einen Tag, um ihn nachzutragen. „Was dir guttut“ vergleicht nach etwa 50 Tagen, was mit gutem Schlaf und gutem Befinden zusammen vorkommt. Ausblenden geht ${fon ? 'mit einem Tipp auf das Datum' : 'über die drei Punkte'} oder in den Einstellungen.`],
      ['Löschen', w('Tippe die Aufgabe an, dann auf den Papierkorb über der Tastatur.', 'Zeige auf die Zeile und klicke rechts auf den Papierkorb.')],
      ['Nicht geschafft', 'Nichts wandert von selbst. Offenes aus den letzten zwei Wochen steht oben auf dem heutigen Tag. Dort legst du es auf heute, auf morgen oder löschst es. Was länger liegt, findest du unter „Später“.'],
      ['Später', `Der Ort für alles ohne Tag. ${w('Er steht oben, wenn du links unten auf die drei Striche tippst.', 'Er steht in der Seitenleiste und unter „Suchen“.')}`],
    ] },
    { name: 'Notizen und Seiten', bild: 'blatt', punkte: [
      ['Notiz statt Aufgabe', `Eine Notiz hat keinen Kreis. ${w('Tippe', 'Klicke')} auf einem Tag auf „Neue Notiz“ und schreib los. Auf einer Seite schreibst du einfach in die freie Fläche.`],
      ['Später ändern', w('Der erste Knopf über der Tastatur wechselt zwischen Aufgabe und Notiz. Überschriften und Listen liegen hinter den drei Punkten.', 'Tippe „/“ und wähle Notiz, Überschrift oder Liste.')],
      ['Alles auf einmal bearbeiten', w('Wähle hinter den drei Punkten „Alles auswählen“. Auf einem Tag steht es im Menü am Datum. Dann ist die ganze Seite ein einziger Text, den du ausschneiden, kopieren und umstellen kannst. Aufgaben beginnen mit „- [ ]“, Überschriften mit „#“. „Fertig“ macht wieder Zeilen daraus.', 'Drücke zweimal ⌘A oder wähle hinter den drei Punkten „Alles auswählen“. Dann ist die ganze Seite ein einziger Text, den du ausschneiden, kopieren und umstellen kannst. Aufgaben beginnen mit „- [ ]“, Überschriften mit „#“. Esc macht wieder Zeilen daraus.')],
      ['Bilder', w('Tippe über der Tastatur auf die drei Punkte und dann auf „Bild einfügen“. Auf einem Tag geht es auch über das Menü am Datum. Antippen zeigt das Bild groß, gedrückt halten verschiebt oder löscht es. Koyomi speichert eine verkleinerte Kopie, das Original bleibt in deiner Fotos-App.', 'Zieh ein Bild ins Fenster, füge es mit ⌘V ein oder tippe „/“ und wähle „Bild einfügen“. Ein Klick zeigt es groß. Am Griff links verschiebst du es. Koyomi speichert eine verkleinerte Kopie, dein Original bleibt, wo es ist.')],
      ['Seiten', `Für alles, was nicht an einem Tag hängt, etwa Reisen, Menschen oder Ideen. ${w('Alle Seiten und „Neue Seite“ findest du über die drei Striche links unten.', 'Alle Seiten und „Neue Seite“ stehen in der Seitenleiste und unter „Suchen“.')}`],
      ...(fon ? [['Seite schließen', 'Das × oben rechts bringt dich zurück zu dem Tag, den du zuletzt offen hattest.']] : []),
      ['Seiten verlinken', `Schreib „@“ und den Namen einer Seite, dann wähle sie aus. Oder nimm im Menü der Zeile „Mit Seite verlinken“; dort kannst du auch gleich eine neue Seite anlegen. Auf der Seite steht dann auch, an welchen Tagen du über sie geschrieben hast. Zum Entfernen ${w('halte den unterstrichenen Namen oder das Zeichen rechts gedrückt', 'klicke mit der rechten Maustaste auf den unterstrichenen Namen oder das Zeichen rechts')}.`],
      ['Ordnen', `Eine Seite kann unter einer anderen liegen, etwa „Reisen › Lissabon“. ${w('Halte sie in der Seitenliste gedrückt und zieh sie auf die andere', 'Zieh sie in der Seitenleiste auf die andere')}. Zwischen zwei Seiten losgelassen ändert sich nur die Reihenfolge. Oder du nimmst auf der Seite „Einordnen unter“ hinter den drei Punkten. Wo sie liegt, steht oben über dem Titel, jedes Stück davon lässt sich antippen.${fon ? ' „Seiten“ öffnet die Seitenliste.' : ''} Soll sie zusätzlich woanders stehen, öffne jene Seite und nimm dort „Seite hierher legen“.`],
      ['Menschen', 'Auf Seiten unter „Menschen“ oder „Freunde“ trägst du mit „+ Treffen“ ein Treffen am heutigen Tag ein.'],
    ] },
    { name: 'Vorlagen', bild: 'blatt', punkte: [
      ['Benutzen', `Eine leere Seite bietet dir Vorlagen an. In einer Zeile findest du sie ${w('hinter den drei Punkten über der Tastatur', 'mit „/“')}.`],
      ['Ändern', 'Unter Einstellungen, Vorlagen. Was du damit schon geschrieben hast, bleibt, wie es ist.'],
      ['Selbst machen', 'Öffne eine fertige Seite und wähle hinter den drei Punkten „Als Vorlage speichern“.'],
    ] },
    { name: 'Geräte und Sicherheit', bild: 'person', punkte: [
      ['Abgleich', 'Melde dich auf jedem Gerät in den Einstellungen an, dann ist überall dasselbe. Ohne Anmeldung bleiben deine Texte und Bilder nur auf diesem Gerät.'],
      CODE && ['Anmeldung mit Code', 'In den Einstellungen unter „Mit Code schützen“. Danach brauchst du beim Anmelden außer dem Passwort einen Code aus der App „Passwörter“. Auf einem angemeldeten Gerät fragt Koyomi nicht danach.'],
      POST && ['Vom iPhone aufschreiben', 'Ein Kurzbefehl schreibt direkt in Koyomi. Einrichten geht in den Einstellungen unter „Vom iPhone aufschreiben“. Danach legst du ihn als Widget „Kurzbefehle“ auf den Home-Bildschirm. Er braucht Internet, und sein Zugang kann nur einwerfen, nichts lesen.'],
      POST && ['Duo und Bücherregal', 'Trainings und fertig gelesene Bücher können von selbst als Notiz in Koyomi stehen. Kopiere dafür in den Einstellungen unter „Vom iPhone aufschreiben“ den Zugang. Füge ihn in Duo unter „Mehr“ und im Bücherregal unter „Verbindung“ ein, auf jedem Gerät einmal. Steht an dem Tag eine Aufgabe „Sport“ oder „Training“, hakt Koyomi sie nach dem Training ab. Löschst du dort später etwas, bleibt die Notiz hier stehen.'],
      ['Ohne Netz', 'Koyomi läuft weiter. Deine Änderungen gehen raus, sobald wieder Verbindung da ist.'],
      ['Papierkorb', 'Gelöschtes liegt dort 30 Tage. Direkt danach hilft auch „Rückgängig“.'],
      ['Sicherung', '„Sicherung speichern“ legt alle Texte in eine Datei. Bilder sind nicht dabei, sie liegen auf deinen Geräten und in deinem Konto. „Sicherung zurückspielen“ holt Gelöschtes wieder. Was du seitdem geändert hast, bleibt, wie es jetzt ist.'],
      !mac && ['Aktualisieren', finger ? 'Ziehe die Seite oben herunter oder tippe in den Einstellungen auf „Koyomi aktualisieren“.' : 'In den Einstellungen auf „Koyomi aktualisieren“.'],
      finger && ['Auf den Home-Bildschirm', 'Tippe in Safari auf Teilen, dann auf „Zum Home-Bildschirm“. Melde dich vorher an oder sichere deine Texte, denn die App dort fängt leer an.'],
      mac && ['In der Menüleiste', 'Ein Klick auf das Zeichen oben zeigt den heutigen Tag, auch mit ⌃⌥N. Tippst du los, landet der Text im Feld „Aufschreiben“. Ein Rechtsklick zeigt weitere Möglichkeiten.'],
    ].filter(Boolean) },
  ];
}
