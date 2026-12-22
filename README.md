# US-GRID

Interaktive USA-Karte als App für das iPhone: 50 Staaten mit je 2 bis 14 Städten, die großen Interstates (Nummern auf 0 oder 5, dazu die I-94) und alle 64 Nationalparks mit ihrem Gebiet. Gestaltet im Stil des Neobrutalismus in gedecktem Rot und Blau auf Beige.

## Auf GitHub veröffentlichen

1. ZIP-Datei entpacken. Alle Dateien liegen auf einer Ebene, es gibt keine Unterordner.
2. Auf GitHub ein neues Repository anlegen. Mit einem kostenlosen Konto muss es öffentlich („Public“) sein, damit GitHub Pages funktioniert.
3. Im Repository „Add file“ und dann „Upload files“ wählen, **alle entpackten Dateien** hochladen und mit „Commit changes“ speichern. Nicht die ZIP-Datei selbst hochladen.
4. „Settings“ und dann „Pages“ öffnen. Unter „Branch“ den Eintrag `main` und den Ordner `/ (root)` wählen, dann „Save“.
5. Nach ein bis zwei Minuten ist die App erreichbar unter `https://DEIN-NAME.github.io/DEIN-REPOSITORY/`.

## Auf dem iPhone installieren

1. Die Adresse in Safari öffnen.
2. Auf „Teilen“ tippen und „Zum Home-Bildschirm“ wählen.
3. Die App über das neue Symbol starten. Nach dem ersten Laden funktioniert sie auch ohne Internet.

## Von einer früheren Version aktualisieren

Alle Dateien im Repository durch die neuen ersetzen. `michroma.woff2`, `chakra-400.woff2` und `chakra-600.woff2` können gelöscht werden. Die App auf dem iPhone danach zweimal starten. Das Logbuch bleibt erhalten.

## Bedienung

- **Karte:** mit einem Finger verschieben, mit zwei Fingern zoomen.
- **Popup-Fenster:** auf einen Staat, eine Stadt, eine Interstate oder einen Park tippen. Liegen mehrere Dinge übereinander, stehen sie im Fenster unter „Auch an dieser Stelle“.
- **Fenster:** an der Titelleiste nach oben ziehen für mehr Platz, nach unten zum Schließen.
- **Logbuch:** Besuchtes markieren. Die Einträge bleiben nur auf dem Gerät.
- **Standort:** zeigt, wo du bist und was in der Nähe liegt. Der Standort wird nicht übertragen.

## Inhalte ändern

Alle Texte, Städte und Parks stehen in `inhalte.js`. Neue Städte und Parks bitte am Ende der jeweiligen Liste ergänzen. Geänderte Dateien erscheinen auf dem iPhone beim übernächsten Start der App.

## Dateien

| Datei | Zweck |
| --- | --- |
| `index.html`, `style.css`, `app.js` | Aufbau, Gestaltung und Funktionen |
| `inhalte.js` | Texte zu Staaten, Städten und Parks |
| `kartendaten.js` | Staatsgrenzen, Interstates und Parkgebiete |
| `sw.js`, `manifest.webmanifest` | Installation und Offline-Betrieb |
| `icon-*.png`, `*.woff2` | App-Symbole und Schriften |

## Quellen und Lizenzen

- Staatsgrenzen: US Census Bureau, Kartengrenzen 1:500.000, vereinfacht (gemeinfrei)
- Interstates: [TravelMapping](https://travelmapping.net), [HighwayData](https://github.com/TravelMapping/HighwayData), Koordinaten © [OpenStreetMap-Mitwirkende](https://www.openstreetmap.org/copyright). Das Repository HighwayData nennt keine eigene Lizenz. Wer die App kommerziell nutzen möchte, sollte vorher dort nachfragen.
- Parkgrenzen: [National Park Service](https://github.com/nationalparkservice/data), vereinfacht, in Alaska ohne die angrenzenden Preserves. Bei New River Gorge zeigt der Umriss Park und Preserve zusammen. Neuere Grenzänderungen können fehlen.
- Einwohnerzahlen: US-Zensus 2020, gerundet
- Parkdaten: National Park Service, zusammengestellt von [worldstats.io](https://worldstats.io/us/lists/national-parks-by-state), Stand Dezember 2026
- Schriften: Overpass (SIL Open Font License 1.1)

Straßen und Grenzen sind vereinfacht. Die App ist nicht zur Navigation gedacht und steht in keiner Verbindung zu US-Behörden.
