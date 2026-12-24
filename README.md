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
  Uhrzeit, Wetter, Unfallort und Patientenzahl wechseln bei jedem Start.
- **Endlosdienst** mit Schichten und wachsendem Aufkommen aus mehr als 370 Meldebildern, dazu freies Spiel und **Sanitätswachdienst** mit RTW, KTW, UTV, Feuerwehr und Polizei auf dem Gelände.
- **Raumordnung:** eigene Anfahrten für Feuerwehr, Rettungsdienst und Polizei, Bereitstellungsräume je Fachdienst, frei aufgespannte Flächen mit Stellplätzen im Fischgrätmuster, Laufwege, Patientenkette in einer Achse, Nutzung von Schulen, Hallen und Lokalen.
- **Führung:** Stabsfunktionen S1 bis S6 je nach Führungsfahrzeug, bis zu fünf Einsatzabschnitte, über 100 Entscheidungen, Materialhaushalt, Medienlage, Leichenschau, überregionale Kräfte. Der Umfang ist in drei Stufen wählbar.
- **Einzelführung:** Trupps und Fahrzeuge beziehen Position und halten sie, bis du sie freigibst.
- **Umwelt:** wechselndes Wetter, Besucherandrang, belastetes Funknetz, getrennte Funkkreise von Polizei und nichtpolizeilicher Gefahrenabwehr.
- **Mehrspieler** über Supabase mit Sitzungscode.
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
| Rechtsklick | Befehl an die Auswahl, sonst Menü (auch auf Gebäude) |
| Enter | Fläche oder Linie abschließen |
| Umschalt + Ziehen | mehrere Fahrzeuge wählen |
| Leertaste, 1 bis 5 | Pause, Tempo |
| L / F | nächste Lage / Kamera folgt |

## Mehrspieler einrichten

1. Auf [supabase.com](https://supabase.com) ein kostenloses Projekt anlegen. Tabellen sind nicht nötig, es wird nur Realtime Broadcast genutzt.
2. Projekt-URL und **öffentlichen** Schlüssel (anon oder publishable) aus den Projekteinstellungen kopieren.
3. Im Spiel unter *Mehrspieler* eintragen, Raum eröffnen, Code weitergeben. Alle brauchen dieselben Zugangsdaten. Wer das Spiel veröffentlicht, trägt sie in `src/netz/zugang.js` ein, dann genügt der Code.

Die Leitung rechnet die Simulation und muss ihr Fenster geöffnet halten. Der Raum ist nur durch den Code geschützt, gib dort keine echten Einsatz- oder Personendaten ein. Den geheimen Schlüssel (`service_role`, `sb_secret_`) weist das Spiel ab. Zum Ausprobieren ohne Supabase gibt es die Verbindung zwischen Fenstern desselben Browsers.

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
- Die Fallsammlungen in `src/data/faelle.js` und `faelle2.js` sind **nicht ärztlich geprüft**. Vor dem Einsatz in der Ausbildung fachlich gegenlesen lassen.
- Örtliche Einsatzkonzepte gehen immer vor.

## Lizenz

Code: MIT. Schrift Barlow: SIL OFL 1.1. Importierte Karten: © OpenStreetMap-Mitwirkende, ODbL. Auenstadt ist frei erfunden.
