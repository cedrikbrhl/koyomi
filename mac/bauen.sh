#!/bin/zsh
# Baut Tagein.app ohne Xcode-Projekt (nur Command Line Tools nötig).
# ./bauen.sh               bauen nach build/
# ./bauen.sh probe         bauen und mit Beispieldaten selbst prüfen (rührt echte Notizen nicht an)
# ./bauen.sh installieren  bauen, nach /Programme kopieren und starten
set -euo pipefail
cd "$(dirname "$0")"
APP=build/Tagein.app
rm -rf "$APP"; mkdir -p "$APP/Contents/MacOS" "$APP/Contents/Resources"
cp Info.plist "$APP/Contents/Info.plist"
iconutil -c icns symbol.iconset -o "$APP/Contents/Resources/AppIcon.icns"
ditto ../site "$APP/Contents/Resources/site"
swiftc -O -parse-as-library -target arm64-apple-macos14.0 Sources/App.swift -framework AppKit -framework WebKit -framework ServiceManagement -framework Carbon -o "$APP/Contents/MacOS/Tagein"
codesign --force --sign - "$APP"
echo "Fertig: $APP"
if [[ "${1:-}" == "probe" ]]; then
  # Läuft außerhalb von „Dokumente“, sonst fragt macOS nach dem Zugriff auf den Ordner. Über „open“, wie im Finder: Nur so bekommt das Fenster wirklich den Fokus.
  ORT=$(mktemp -d "${TMPDIR:-/tmp}/tagein-probe.XXXX"); ditto "$APP" "$ORT/Tagein.app"; mkdir -p build/probe
  ORT="$ORT" node --input-type=module -e "
    import { beispiel } from '../tools/chrome.mjs'; import { heute } from '../site/kern.js'; import { writeFileSync } from 'node:fs';
    writeFileSync(process.env.ORT + '/daten.js', 'window.fehler=[];addEventListener(\"error\",e=>fehler.push(e.message));addEventListener(\"unhandledrejection\",e=>fehler.push(String(e.reason)));if(!localStorage.da){localStorage.da=1;localStorage.setItem(\"tagein-notiz-beispiel\",' + JSON.stringify(JSON.stringify(beispiel(heute()))) + ')}');"
  open -n -W --env TAGEIN_PROBE="$ORT" --stdout "$ORT/bericht.txt" "$ORT/Tagein.app"
  cat "$ORT/bericht.txt"; cp "$ORT"/*.png build/probe/; rm -rf "$ORT"
elif [[ "${1:-}" == "installieren" ]]; then
  pkill -x Tagein || true; sleep 1
  rm -rf /Applications/Tagein.app; ditto "$APP" /Applications/Tagein.app; open /Applications/Tagein.app
  echo "Installiert: /Applications/Tagein.app"
fi
