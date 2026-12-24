# LAGEBILD

Taktische Einsatzsimulation für Katastrophenschutz, Sanitätsdienst und Feuerwehr. Du führst vor Ort statt in der Leitstelle: erkunden, Stellen einrichten, Kräfte einsetzen, auf Lageänderungen reagieren.

![Behandlungsplatz 50 bei einer Zugentgleisung](docs/bilder/behandlungsplatz.jpg)

## Starten

- **Windows:** `start.bat` doppelklicken. Der Browser öffnet sich von selbst.
- **macOS/Linux:** `./start.sh`
- **Ohne Node und Python:** `dist/lagebild.html` doppelklicken. Diese eine Datei enthält das ganze Spiel. Hintergrundkacheln von OpenStreetMap können dort fehlen, der Rest läuft.

Keine Installation, keine Laufzeit-Abhängigkeiten, keine Anmeldung. Internet braucht nur der Import eigener Städte.

## Was drin ist

- **Stufenloser Zoom:** weit weg Züge und Gruppen mit Stärkeangabe, näher Einzelfahrzeuge, ganz nah Trupps, Patienten, Zelte und Schläuche.
- **MANV-Kette:** Schadenstelle → Sichtung → Patientenablage (RTW: 8, GW-San: 25) → Behandlungsplatz 50 mit vier Zelten (AB-MANV) → Rettungsmittelhalteplatz → Klinik. Feuerwehrtrupps retten selbstständig, sobald eine Ablage steht.
- **13 Szenarien:** Verkehrsunfall (geführt), Volksfest, Open Air, Brandsicherheitswache, Zimmerbrand, Bus, Zug, Chlorgas, Großbrand, Gebäudeeinsturz, Bedrohungslage, Explosion, Unwetter.
- **Freies Spiel** mit zufälligen Einsätzen und **Sanitätswachdienst**, bei dem Standbetreiber anrufen.
- **13 Einspielungen**, zufällig oder über die Übungsleitung: Stromerzeuger defekt, Sauerstoff knapp, Winddrehung, Klinik abgemeldet, Mayday, Gewitter und mehr.
- **Sprechfunk** mit Sprechwunsch, Entscheidungen und Sprachausgabe.
- **Karteneditor:** eigene Stadt aus OpenStreetMap laden oder selbst zeichnen, Wachen mit Fuhrpark, Veranstaltungsgelände mit Ständen, eigene Szenarien mit Zeitplan. Karten lassen sich als Datei weitergeben.
- **376 taktische Zeichen** als SVG in [`zeichen/`](zeichen/README.md), dazu Zeichentrainer und Sichtungstrainer nach mSTaRT.
- **Nachbesprechung** mit Kennzahlen, Hinweisen und Funkprotokoll zum Speichern.

## Bedienung

| Eingabe | Wirkung |
|---|---|
| Magnet aus der Leiste ziehen | Stelle einrichten |
| Klick | auswählen |
| Rechtsklick | Befehl an die Auswahl, sonst Menü |
| Umschalt + Ziehen | mehrere Fahrzeuge wählen |
| Leertaste, 1 bis 5 | Pause, Tempo |
| L / F | nächste Lage / Kamera folgt |

## Auf GitHub Pages stellen

1. Leeres Repository anlegen und diesen Ordner auf den Branch `main` pushen.
2. Unter *Settings → Pages* als Quelle *GitHub Actions* wählen.
3. Der Workflow `.github/workflows/pages.yml` testet, baut und veröffentlicht.

## Entwickeln

```
npm ci            # nur für den Build (esbuild)
npm test          # Einheitentests, alle Szenarien werden automatisch durchgespielt
npm run build     # dist/lagebild.html
npm run stadt     # Auenstadt neu erzeugen
npm run zeichen   # SVG-Dateien neu schreiben
```

Aufbau und Datenformate: [docs/ARCHITEKTUR.md](docs/ARCHITEKTUR.md)

## Fachliche Grundlagen und Grenzen

- Zeichen nachgezeichnet nach den [Empfehlungen für Taktische Zeichen im Bevölkerungsschutz](https://www.bildungsinstitut-rlp.drk.de/fileadmin/Download/Fuehrungskraefte/Ausbildung/ZF-Ausbildung/Empfehlungen_Takt_Zeichen_im_BevSch.pdf) (SKK). Das Dokument enthält keine Sichtungskategorien; solche Zeichen sind mit „E.“ als Ergänzung gekennzeichnet.
- Sichtung nach mSTaRT. Aufbauzeiten, Patientenverläufe und Punkte sind Annahmen für ein Übungsmodell.
- Die Fallsammlung in `src/data/faelle.js` ist **nicht ärztlich geprüft**. Vor dem Einsatz in der Ausbildung fachlich gegenlesen lassen.
- Örtliche Einsatzkonzepte gehen immer vor.

## Lizenz

Code: MIT. Schrift Barlow: SIL OFL 1.1. Importierte Karten: © OpenStreetMap-Mitwirkende, ODbL. Auenstadt ist frei erfunden.
