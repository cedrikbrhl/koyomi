# Koyomi

Ein ruhiger Ort für Aufgaben und Notizen. Jeder Tag hat ein Blatt, und jedes Blatt kommt im nächsten Jahr wieder. Dazu eigene Seiten, die sich ineinander legen und verknüpfen lassen, und Vorlagen für alles, was wiederkommt. Der Name ist japanisch für Kalender (暦). Am Anfang hieß die App „Tagein“; so heißen intern noch Speicher und Ordner.

- **Web-App** (`site/`, https://cedrikbrhl.github.io/koyomi/): ohne Bauschritt, läuft ohne Netz, lässt sich auf dem iPhone auf den Home-Bildschirm legen
- **Mac-App** (`mac/`): dieselbe App als eigenes Fenster und in der Menüleiste, `./mac/bauen.sh installieren`
- **Abgleich** (freiwillig): nach der Anmeldung in den Einstellungen gleichen sich die Geräte über ein eigenes Firebase-Projekt ab (`firestore.rules`). Ohne Anmeldung bleiben alle Texte auf dem Gerät.

## Entwickeln

```
node tools/server.mjs          # http://127.0.0.1:4173
npm test                       # Rechenregeln, Speicher, Abgleich
node tools/pruefe.mjs          # bedient die App in Chrome
node tools/pruefe-offline.mjs  # Start ohne Netz
node tools/pruefe-regeln.mjs   # wer an welche Daten kommt (Emulator)
node tools/pruefe-abgleich.mjs # zwei Geräte gegen die Firebase-Testprogramme (Emulator)
node tools/pruefe-post.mjs     # Briefkasten für den Kurzbefehl (Emulator)
```

Alle Namen und Einträge in den Beispieldaten sind erfunden. Die Schrift ist Wix Madefor (SIL Open Font License, siehe `site/schrift/LIZENZ.txt`).
