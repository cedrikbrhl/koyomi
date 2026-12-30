# Tagein

Ein ruhiger Ort für Aufgaben und Notizen. Jeder Tag hat ein Blatt, und jedes Blatt kommt im nächsten Jahr wieder. Dazu eigene Seiten, die sich miteinander verknüpfen lassen.

- **Web-App** (`site/`): ohne Bauschritt, läuft ohne Netz, lässt sich auf dem iPhone auf den Home-Bildschirm legen
- **Mac-App** (`mac/`): dieselbe App als eigenes Fenster und in der Menüleiste, `./mac/bauen.sh installieren`

Alle Texte bleiben auf dem Gerät.

## Entwickeln

```
node tools/server.mjs          # http://127.0.0.1:4173
npm test                       # Rechenregeln, Speicher, Abgleich
node tools/pruefe.mjs          # bedient die App in Chrome
node tools/pruefe-offline.mjs  # Start ohne Netz
```

Alle Namen und Einträge in den Beispieldaten sind erfunden. Die Schrift ist Wix Madefor (SIL Open Font License, siehe `site/schrift/LIZENZ.txt`).
