# Architektur

TackSim ist eine statische Web-App ohne Laufzeit-Abhängigkeiten: ES-Module, Canvas 2D, kein Build-Zwang.
Code, Kommentare und Bezeichner sind deutsch (ASCII-Umlaute: ae/oe/ue/ss in Bezeichnern, echte Umlaute in Texten).

| Ordner | Inhalt | Darf benutzen |
|---|---|---|
| `src/sim/` | Simulationskern, **kein DOM**, läuft in Node (Tests) | `src/data`, `src/karte/geo.js`, `src/karte/graph.js` |
| `src/karte/` | Geometrie, Straßengraph/Routing, OSM-Import, Kartenrenderer | – |
| `src/zeichen/` | Taktische Zeichen als SVG-Baukasten + Katalog | – |
| `src/ui/` | Oberfläche, Editor, Trainer, Ton | alles |
| `src/data/` | Kleinstadt Auenstadt, Fahrzeugtypen, Fälle, Szenarien | – |

## Koordinaten
Meter relativ zum Kartenursprung, **x nach Osten, y nach Süden** (Bildschirmrichtung).

## Karte (`lagebild-karte`, Version 1)
```
{ format:'lagebild-karte', version:1, id, name, ursprung:{lat,lon}, grenzen:[x0,y0,x1,y1], quelle:'fiktiv'|'osm'|'eigen',
  strassen:[{name,typ:'autobahn|haupt|neben|wohn|zufahrt|weg',pkt:[[x,y],…],bruecke?,einbahn?}],
  gebaeude:[{pkt,typ:'wohn|gewerbe|industrie|oeffentlich|kirche|schule|klinik|wache|bahnhof|halle',name?}],
  flaechen:[{typ:'wald|wiese|park|wasser|acker|platz|industrie|wohn|sport|friedhof|bahn|parkplatz|schule|klinik',pkt,name?}],
  linien:[{typ:'fluss|bach|gleis',pkt,breite?,name?}],
  orte:[{typ,name,x,y}],
  wachen:[{id,typ:'fw|rd|hiorg|thw|pol|klinik',name,x,y,extern?,verzug?,fahrzeuge:[{typ,ruf?}]}],
  kliniken:[{id,name,x,y,extern?,fahrzeit?,betten:{1:n,2:n,3:n}}],
  veranstaltungen:[…], szenarien:[…] }
```

Optional `hoehen: { basis, berge: [[x, y, Radius, Höhe], …] }`. `src/karte/relief.js` rechnet daraus Höhe, Steigung, Höhenlinien und Schummerung. Fahrzeuge werden ab 5 % Steigung langsamer.

Freiwillig: `hydranten` als `[x, y, art, nennweite]` mit Art `u` Unterflur, `o` Überflur, `s` Saugstelle, und `bahnuebergaenge` als `[x, y]`. Außerdem möglich: `hausnummern` stehen als `nr` am Gebäude, `art` am Gebäude wählt das Kartensymbol, `linien` vom Typ `mauer` zeichnen die Stadtmauer, Straßen tragen `tunnel` oder `kreis`. `fahrwege` sind durchgehende Linienzüge für Züge, `punkte` benannte Orte für Szenarien und `stand` die Ausgabe der Karte. Spielstände merken sich `kartenStand` und lassen sich nur auf derselben Ausgabe laden.

### Auenstadt erzeugen (`tools/karte/`, `npm run stadt`)
`auenstadt.mjs` legt Fluss, Bahn, Autobahn und Hauptstraßen fest und lässt die Viertel dazwischen wachsen. `werkzeug.mjs` enthält dafür `Stadtbau` (Straßen als Stromlinien eines Richtungsfelds, Kreisverkehre) und `Hausbau` (Häuser entlang der Straßen, ohne Überschneidung). `namen.mjs` hält erfundene Namen, `wein.mjs` die Weinberge, `wachen.mjs` Wachen und Kliniken. Der Zufall ist fest gesetzt, derselbe Quelltext ergibt dieselbe Karte. Wer die Karte sichtbar ändert, erhöht `stand`.

### Tunnel und Kreisverkehr
Kanten mit `tunnel` sind im Kostengitter nur an den Portalen offen, Fahrzeuge darin werden blass gezeichnet. Kreisverkehre (`kreis`, in OSM `junction=roundabout`) sind Einbahnkanten gegen den Uhrzeigersinn. Sie haben eine Spur, mehrere nur, wenn OSM `lanes` nennt, dann alle in dieselbe Richtung.

## Patient
`befund` ist die Grundlage für mSTaRT:
`{gehfaehig:bool, atmung:bool, atmungNachFreimachen:bool, af:int, radialis:bool, rekap:number, spritzendeBlutung:bool, befolgtAnweisungen:bool, stridor:bool, toedlicheVerletzung:bool}`
Sichtungskategorie `sk`: 1 rot, 2 gelb, 3 grün, 4 blau, 5 schwarz (tot), 0 ungesichtet.

## Einsatzmuster (`src/data/einsaetze-*.js`)
Jede Datei exportiert ein Array von Zeilen `{id, name, gruppe, stichwort, ort, aao, text, anruf:[…], gewicht, pat?, ursache?, arbeit?, feuer?, gas?, klemm?, radius?, objekte?, zeit?, wetter?, betroffene?}`.
- `gruppe`: `Brand|Technische Hilfe|CBRN|Polizeilage|Wasser|Unwetter|Betreuung|MANV`
- `ort`: `gebaeude|gross|industrie|schule|platz|bad|strasse|hauptstrasse|autobahn|gleis|wald|wasser|acker|sport|bahnhof|klinik`
- `aao`: Schlüssel aus `src/data/fahrzeuge.js` (TYPEN)
- `pat`: `{1:n,2:n,3:n,4:n,5:n}`; `ursache`: `verkehr|zug|explosion|brand|einsturz|cbrn|gewalt|panik`
- `arbeit`: `{name, sek (120–2400, reale Sekunden), kann? (th|leiter|pumpen|raeumen|loeschen|messen), text (Abschlussmeldung)}`
- `feuer`: `{n (1–9 Brandstellen), i (20–70), max (3–30), wachs? (0.06–0.14)}`; `gas`: `{stoff, staerke (15–60), un, kemler}` (dann `kontam:true`, `abstand:90`)
- `objekte`: `pkw1|pkw2|bus|lkw|baum|truemmer|traktor|krad|boot|keins`
- `gewicht`: relative Häufigkeit (alltäglich 3–6, selten 0.2–1); `zeit`: `tag|nacht`; `wetter`: `regen|sturm|schnee|heiter`; `betroffene`: Zahl Unverletzter, die Betreuung brauchen

## Module des Simulationskerns
`Sim` in `sim.js` hält den Zustand und den Takt. Fachliche Teile hängen als Methodensammlungen am Prototyp:
`auftraege.js` (Auftragstaktik, Transport, Wachdienst), `raum.js` (Anfahrten, Fahrwege, Flächen, Gebäudenutzung), `parken.js` (Fischgrätmuster), `fuehrung.js` (Stab, Abschnitte, Entscheidungen, Material, Einzelbefehle), `abschluss.js` (Einrücken, Medien, Sperren, Nachforderungen), `leiche.js` (Todesermittlung), `bauplatz.js` (Ausrichten, Ein- und Ausgänge, Ladeplätze), `rueckbau.js` (Rückbau, Vorrücken aus der Bereitstellung), `bus.js` (Bus für Leichtverletzte), `funktionen.js` (Westen, Leitungsposten, Abschnitte, ELW 2), `leitungen.js` (Schläuche), `kette.js` (Patientenkette, Totenablage, Spurensicherung, Nachsorge), `autobahn.js` (Richtungsfahrbahnen, Sperrung, Stauende), `fuehrungsorte.js` (Führungsmittel, Meldekopf, Lagebesprechung), `bma.js` (Brandmeldeanlage), `funkplan.js` (Sprechgruppen, Disponenten), `post.js` (E-Mail und Fax), `presse.js` (Pressesprecher, Konferenz), `funkwesen.js` (Funkkreise, FMS-Status, Netzlast), `umwelt.js` (Wetter, Besucher, Betreuung, Endlosdienst, überregionale Kräfte), `bedienung.js` (Eingriffe der Oberfläche, Liste `BEFEHLE`), `tore.js` (Zaun, Zufahrtstore, Alarmstufen), `logistik.js` (Tanken, Besorgungen, externe Dienste), `infektion.js` (Schutzstufen, Desinfektion), `leitstelle.js` (Statusbuchstaben, Funktionen, Automatik), `versorgung.js` (Behandlungsschritte, Material am Patienten).

## Ordnung an den Stellen (`ordnung.js`, `src/ui/szene-ordnung.js`, `src/ui/doku-ansicht.js`)
- **Bettenplan:** `bettOrt(s, nr)` rechnet Platznummern in lokale Koordinaten um. BHP: Bereich = nr / 18 nach `BHPZONE`. Ablage: 0–9 je Modul liegend, ab 100 sitzend. `freiesBett` sucht den nächsten freien Platz.
- **Ladezone:** `ladezone(s)` in `bauplatz.js` legt `s.ladeSoll` Plätze an (Vorgabe sechs, zwei bis zwölf), erst vor Kopf, dann seitlich, zuletzt an der Straße. Plätze mit `zu` verschwinden nach der Abfahrt. `bestelle` vergibt nur freie Plätze, sonst merkt sich das Fahrzeug den Auftrag in `f.wunschLaden` und `ladeTick` zieht es nach. `f.slot.n` ab 1000 sind Ladeplätze, ab 2000 Stellreihen für Betriebsfahrzeuge.
- **Ausgangssichtung:** `f_ausgang` reiht die Trupps am Tisch hintereinander (`s.tischBis`), `f_ausgecheckt` schreibt Zeit und Rettungsmittel in den Bogen.
- **Bögen:** `s.bogen` je Stelle, `bogenTick` führt Ein- und Ausgang nach. `this.etb` sammelt Funksprüche je Lage, `this.notizen` eigene Einträge.
- **Klinik:** `alarmiereKlinik` erhöht die Betten in drei Stufen auf das 1,4-, 1,9- und 2,5-Fache. Zeiten und Faktoren sind Annahmen.

## Funktionen und Automatik
`sim.mensch = {lst, el}` sagt, welche Funktion ein Mensch besetzt. `rollenTick` beantwortet Anfragen der unbesetzten Seite und ruft `lstKi` oder `elKi`. `sim.sieht(anfrage, rolle)` entscheidet, wem eine Anfrage gezeigt wird. Die Spielansicht ruft Befehle über eine Hülle auf (`zentrale.js`, `huelle`), die mit `darf` aus `abgleich.js` prüft; `simRoh` ist die ungeprüfte Simulation und wird vom Netz benutzt.

## Versorgung
`schritteVon(fall)` leitet aus den Maßnahmen eines Fallbilds Schritte mit Artikel ab. `behandlungTick` arbeitet sie mit dem Fortschritt `p.behandelt` ab und bucht aus `lage.med`. Artikel mit Kennung 0 in `ARTIKEL` sind Geräte und kommen nach dem Abtransport zurück. `p.mat` steuert, was am Patienten gezeichnet wird.

## Fahrwege
`Gelaende.fz` ist ein Kostengitter (0 gesperrt, 1 Straße, 2 befestigt, 3 Hof, 4 Wiese, 7 Acker). `fahrroute` verbindet Straßenrouting mit Gitterwegsuche für Anfang und Ende. Häuser, Wasser, Wald und Gleise bleiben gesperrt, Stände und Zelte kommen über `setzeHindernisse` dazu. Um Veranstaltungsgelände liegt ein Zaun (`setzeZaun`), `torroute` wählt das günstigste Tor.

## Notruf, Fristen und Nachbarn (Version 5.4)
- **Gespräch:** `amTelefon(a)` gilt für `gespraech` und `angelegt`, Fragen und Telefonhilfe gehen nach dem Alarmieren weiter. Nach dem Eintreffen steht der Anruf kurz auf `ende`. `setzeMeldung` schreibt `l.meldertext`, nach der Alarmierung geht nur das Neue als Ergänzung hinaus. Das Eingabefeld (`rufFeld`) bleibt beim Neuzeichnen dasselbe Element.
- **Fristen:** `fristVon(a)` rechnet mit `fristFaktor` (0: läuft nicht ab, Dringendes nach fünffacher Zeit). `hoertZu()` hält alle Fristen zwölf Sekunden an, die Oberfläche ruft es beim Zuhören, Telefonieren und bei offenem Sprechwunsch.
- **Nachbarleitstellen (`nachbarn.js`):** `karte.leitstellen` als `{name, rx, ry, km, groesse}`, sonst erfundene. `nachbarStand` leitet Bestand und Bindung aus Startwert und Zeit ab, `nachbarWeg` hält Abgegebenes. Bestand, Reserve (35 %) und Fahrzeiten sind Annahmen.
- **Import (`osm.js`, `umland.js`):** `dienst(tags)` erkennt Wachen, `setzeUmland` setzt echte Wachen im Umkreis von 28 km als auswärtige Kräfte an den Kartenrand, `mindestKraefte` füllt nach Einwohnern auf. `src/data/orte-deutschland.js` entsteht mit `tools/orte.mjs` aus Overpass-Antworten. Leitstellen heißen nach dem Nachbarkreis, wirkliche Leitstellenbereiche weichen teils ab.
- **Aufkommen:** `tragbar()` begrenzt gleichzeitige Lagen nach eigenen RTW, außer bei der Stufe Ausnahmezustand.
- **Streifen:** `wegNetz()` verbindet Budengassen, Rettungswege und Wege, `streifenPfad` läuft darauf. Etwa ein Viertel der Trupps geht auf Streife, höchstens vier. Standpunkte werden nur ab zwölf Trupps von selbst besetzt.
- **Musik (`musik.js`):** `komponiere` erzeugt Noten aus Stil und Nummer, `rechne` den Klang in Häppchen. `musikQuellen` sagt, wo gespielt wird, `musikAm` ob ein Sprechender davorsteht.
- **Druckkammer:** `coTick` erinnert bei schwerer Kohlenmonoxidvergiftung, `p.klinikWunsch` legt das Ziel fest. Die Empfehlung ist ein Übungsinhalt und nicht ärztlich geprüft.

## Wege, Bahn und Funk (Version 5.9)
- **Feines Raster:** Auf großen Karten sind die Zellen von `Gelaende` gröber als 3,4 m und übersehen Häuser und Stellen. `fein(x, y)` baut dann Ausschnitte von 1,1 km mit 3-m-Zellen (höchstens 20 im Speicher). `setzeHindernisse`, `legeWege`, `sperre` und `zusatz` (Zäune) wirken auch dort, `stand` zählt die Änderungen. Fußwege meiden Häuser ganz, solange es einen anderen Weg gibt.
- **Fahrten:** `umfahre` legt die Strecke um aufgebaute Stellen, `pruefeFahrten` plant laufende Fahrten neu, `leuteVorn` bremst vor Menschen. `landeStelle` vergibt Landeplätze, gemerkt in `f.landung`.
- **Bahn:** `ZUGTYP` in `zugverkehr.js` nennt die Bauarten, `zugArt(z)` führt sie mit `ZUGART` zusammen, gezeichnet wird nach `LOOK` in `szene-bahn.js`. `bahnlage.js` macht aus Störungen (`s.bahnstoer`) stehende Züge und daraus höchstens zwei Betreuungseinsätze zugleich. Eine Lage mit `l.zug` hält nur ihren eigenen Zug fest. Häufigkeit und Auslastung sind Annahmen.
- **Abschnittsfunk (`abschnittsfunk.js`):** `innenTick` beobachtet, welche Aufgabe ein Trupp beginnt und beendet, und macht daraus Auftrag, Quittung und Rückmeldung. Die Sprüche liegen in `s.innen` (nicht in `s.funk`), tragen `intern` und verlangen nie eine Antwort. Wer mithört, steht je Spieler in `ansicht.mithoer`.
- **Gespräche der Einsatzleitung (`stabsgespraech.js`):** `l.reden` ist das laufende Gespräch, `l.redeLog` der Verlauf. Reihenfolge: gefallene Entscheidung, neue Anfrage, liegen gebliebene Anfrage, wichtige Meldung, sonst ein Satz aus dem Gebiet der Funktion. Alle Zahlen kommen aus der Simulation.
- **Wortlaut (`wortlaut.js`):** `sprich` schickt jeden Text durch `formuliere`. Neue Regeln brauchen mindestens fünf Varianten, Zahlen und Namen bleiben erhalten.
- **Eigener Zufall:** Bahn, Abschnittsfunk, Gespräche und Wortlaut haben je einen eigenen Zufallsgeber, damit bestehende Abläufe gleich bleiben.
- **Gerüstzelt:** Schritte nach der Aufbauanleitung der SG-Zelte von Lanco (Rohre, Dachgerüst, Zelthaut, Beine je Seite, Erdnägel), gezeichnet in `_geruestzelt`.

## Lebendiger Alltag (Version 6.0)
- **Schalter:** `s.leben` (Vorgabe im Menü an, in `new Sim` aus) erlaubt alles, was Ereignisse erzeugt oder Zeiten ändert. `s.monat` (1 bis 12 oder null) schaltet die Jahreszeit ein. Ohne beide rechnet die Simulation wie bis 5.9, darauf verlassen sich die älteren Tests.
- **Fester Zufall (`streu.js`):** Namen, Wesen, Andrang und Laternen folgen aus einem Schlüssel wie `seed|id`. Sie werden weder gespeichert noch übertragen und sind im Mehrspieler trotzdem gleich.
- **Jahreszeit und Straße (`jahreszeit.js`):** `dunkelNach` rechnet mit dem Sonnenstand, `s.strasse` hält Nässe `n`, Schnee `s`, Eis `e` und Räumung `r` von 0 bis 1. `griffBei` macht daraus die Haftung, `fahrLage` Bremsweg und Kurventempo. Im Bild: `szene-jahr.js`, `Kartenbild.setzeJahr`.
- **Menschen (`menschen.js`, `besatzung.js`):** Ersthelfende stehen in `l.eh`, Patienten speichern nur Ruhe und Entscheidungen. Besatzungen folgen aus Fahrzeug und Schichtnummer (`f.crew`), Erfahrung ändert das Tempo um höchstens zwölf Prozent.
- **Weitere Anrufe (`mehranrufe.js`):** Ein Folgeanruf hängt an der Lage und trägt `zusatz`. Zugeordnete Anrufe stehen in `l.rufe`, eine Doppelmeldung hat `l.doppelt`.
- **Atemschutz (`atemschutz.js`):** `t.pa` hält Druck, Hinweg und Kontrollen. Grundsätze nach FwDV 7 (Kontrolle nach einem und zwei Dritteln, doppelte Luft für den Rückweg, Sicherheitstrupp, Ruhepause), Verbrauch und Reserve sind Annahmen und keine Ausbildungsunterlage.
- **Notaufnahme (`notaufnahme.js`):** `andrang(k)` aus Uhrzeit, Welle, Belegung und wartenden Fahrzeugen, daraus `wartezeit`. Fahrzeuge bekommen an der Klinik eigene Standplätze.
- **Gedächtnis (`gedaechtnis.js`):** `merkeEinsatz` legt Spuren (`s.spuren`), Folgeeinsätze, Rückmeldungen (`s.rueck`) und Unfallorte an, alle mit Obergrenze.
- **Straßenbild (`szene-stadtleben.js`):** Fußgänger und Radfahrer, reine Darstellung, höchstens 260 Personen. Jeder Wegpunkt wird gegen die Umrisse der Häuser geprüft. `M.quert` sagt den Autos, wo jemand die Straße überquert.
- **Bewegung der Trupps (`szene-menschen.js`):** `_truppBild` liefert ein Abbild des Trupps mit weichem Ort, dazu Aussteigen und Ausrüsten. Die Simulation bleibt unberührt, ab Tempo 10 entfällt es.
- **Klang (`klangkulisse.js`):** `kulisse(art, rate)` rechnet jede Schleife, `kulissenTakt` wählt nach Ort, Uhrzeit und Wetter aus. Bei Funk und Telefon wird abgesenkt.
- **Lesbarkeit (`zugang.js`):** ein Stand für das ganze Programm. Farben der Sichtung immer aus `SK[k].farbe` oder `--sk1` bis `--sk5` nehmen, nie fest eintragen.
- **Laufbahn (`laufbahn.js`, `laufbahn-ansicht.js`):** Rechnung und Anzeige getrennt. `verbuche` nimmt den Schichtbericht, `pruefeLaufbahn` liest Dateien.
- **Zeitraffer (`aufzeichnung.js`, `zeitraffer.js`):** alle fünf Sekunden ein Bild aus ganzen Zahlen, über 3000 Bildern halbiert sich die Dichte. Die Aufzeichnung gehört zur Sitzung und steht nicht im Spielstand.
- **Fahrgäste und Zwischenfälle (`bahnereignis.js`, 6.1):** `fahrplanTick` ersetzt im Endlosdienst den Zufallsverkehr durch einen Takt. `wartende(i)` wächst mit der Zeit seit dem letzten Zug, `szene-bahnsteig.js` zeigt davon einen Teil. `BAHNEREIGNIS` nennt Gewicht, Halt und den Anteil, der ohne Einsatz endet. Die Muster stehen in `src/data/einsaetze-bahn.js` mit Gewicht 0.
- **Personenunfall:** `l.pu` führt durch Suche, Befund, Sichtschutz, Betreuung, Presse und Freigabe. Regeln: keine Beweggründe, keine Darstellung der Person (`p.neutral`), keine Punkte, keine Spuren oder Briefe danach. Vor dem ersten Mal fragt das Spiel nach, ohne Antwort bleibt es aus. Der Hinweis auf Hilfsangebote (`HILFE_TELEFON`) muss erhalten bleiben.
- **Bahnübergänge:** Steht ein Zug länger, öffnet die Schranke. Steht er auf dem Übergang, setzt er im Schritt zurück. Auf gesperrte Gleise rückt kein Zug nach.

## Echte und geschätzte Fuhrparks (Version 5.5)
- **Reihenfolge in `wandle`:** belegter Fuhrpark zum OSM-Objekt (`GEPRUEFT` in `src/data/fuhrparks.js`), sonst Regel nach Art und Ortsgröße (`feuerwehrArt`, `feuerwehrRegel`), sonst die Vorlage der Organisation in `FUHRPARK`. Die Vorlagen sind Annahmen und nicht aus dem Landesrecht übernommen.
- **Eintrag in `GEPRUEFT`:** `osm` (z. B. `way/301839112`), `fz` als `[Typ, wirkliche Bezeichnung]`, `quellen` als `[Adresse, Stand]`, dazu `ohne` (im Spiel nicht abbildbar) und `luecke`. Nur aufnehmen, was die Quelle nennt. Ein HLF 10 wird als LF 10 geführt, ein KLF als TSF-W. Neue Einträge prüft `test/version17.test.mjs`.
- **Wache:** `w.osm` und `w.fuhrpark` (`geprueft`, `geaendert` oder leer für geschätzt), am Fahrzeug `echt` und `ergaenzt`. Die Quelle liest der Editor immer aus der eigenen Liste, nie aus der Kartendatei.
- **`mindestKraefte`:** füllt bei der Feuerwehr nur größere Wachen auf. Belegte Wachen bekommen nur etwas dazu, wenn es keine andere gibt, dann markiert. Werkfeuerwehr, Wasser- und Bergrettung (`w.sonder`) zählen nicht als Grundschutz.
- **Ortsgröße:** Einwohner aus der Ortsliste, sonst `population` aus OSM. „Feuerwache …“ ohne weitere Angabe gilt nur in kreisfreien Städten und ab 80 000 Einwohnern als Berufsfeuerwehr.
- **Nicht verwendet:** Open Emergency Data. Das Impressum erlaubt Kopien nur privat, eine Datenlizenz war nicht zu finden (30.12.2026).

## Festgelände (`fest.js`, `src/data/fest.js`, `src/ui/szene-fest.js`)

`festStaende` legt Budengassen auf jede Fläche, `meilenAufbau` reiht Stände und Weingüter an einer Straße und ihren Weinpfaden auf (`karte.weinfest` mit `arme` und `gueter`, sonst ein passender Straßenzug), `umriss` legt das Gebiet um Straße, Pfade, Höfe und Weinberge, `festivalAufbau` nutzt die Koordinaten aus `FESTIVAL` und gilt nur für die Karte Auenstadt. Andere Karten bekommen für das Festival ihren Festplatz. `V.wege` sind Rettungswege: Sie werden in `gelaende.js` als Platten eingetragen, `tore.js` gibt ihnen mehr Tempo und lässt im Innenzaun Lücken. `V.posten` sind Standpunkte. Trupps in Bereitschaft warten dort, `t.stand` legt einen Standpunkt oder `'uhs'` fest, sonst verteilt `standVon` automatisch. Das Programm (`V.programm`) steuert Durchsagen, Zulauf und die Bewegung des Publikums.

Die Masse vor den Festivalbühnen (`_masse`) besteht aus vorgezeichneten Gruppen in Kacheln. Aus der Ferne liegen sie in zwei fertigen Ebenen, die gegeneinander wippen.

## Feuer und Patienten im Bild
`_rauchfahne` zeichnet die weithin sichtbare Säule: Jeder Schwaden behält den Wind, der seit seinem Entstehen geweht hat, Länge, Breite und Schwärze folgen der Summe der Brandzellen. Lebensdauer (40 bis 230 s) und Ausbreitung sind Annahmen fürs Bild, keine Ausbreitungsrechnung. `szene-feuer.js` rechnet Flammen, Rauchballen und verkohlten Boden einmal aus Rauschen vor und setzt sie danach nur noch als Bilder. Die Stärke jeder Brandzelle steuert Flammen, Funken und Rauchfarbe, der Wind die Rauchsäule. `patient.js` leitet Haltung (`haltung`) und Verletzungsorte (`verletzung`) aus Fall und Versorgungsstand ab und zeichnet Verbände dorthin.

Die Szenenmodule teilen sich einen Prototyp. Gleiche Methodennamen in zwei Modulen überschreiben sich gegenseitig, `test/version10.test.mjs` prüft das.

## Wachdienst (`wachdienst.js`, `verkehr.js`)
`sim.planung` hält die Zeit an, bis `starteDienst` kommt. Besetzt kein Mensch die Einsatzleitung, startet der Dienst sofort. Trupps haben `modus` `streife|bereit|trage`. `veranst.transport` steuert, ob eigene Fahrzeuge in die Klinik fahren.

## Handgriffe und Bauzaun (`handgriffe.js`)
`naechsteFuer(pid)` liefert je Art die nächste freie Kraft, `truppZu` und `fzZu` führen aus. `auftraegeFuer(f)` leitet aus `bedarf(l)` ab, was eine Besatzung gerade tun könnte. Strom: `f.stromAn` merkt den Einsatzort des Geräts, `s.quelleFz` und `s.reserveFz` die Quelle, `s.ausfall` ob die eigene Versorgung defekt ist. `f.mast` ist `true`, `false` oder leer (selbsttätig bei Dunkelheit).

Der Zaun ist eine Barriere vom Typ `zaun` mit Polygon und `zugang` (`fz`, `fuss`). `zaunGitter` sperrt ihn im Fahrzeuggitter bis auf die Zufahrt. Im Fußweggitter ist er nur sehr teuer, damit niemand eingeschlossen werden kann. Der Vorteil von 12 Prozent bei der Behandlung und die Aufbauzeiten sind Annahmen.

## Übungsleitung und Zuordnung (`uebung.js`)
`setzeStopp` verschiebt alle Zeitpunkte, zu denen Neues entsteht, laufende Einsätze bleiben unberührt. `brichAb` löscht Patienten, Gefahren, Stellen, Aufträge und offene Fragen eines Einsatzes und schickt die Kräfte heim, `l.abgebrochen` nimmt ihn aus der Wertung. Neue Stellen bekommen ihren Einsatz über `lageFuer`: Entfernung, aber mit Vorrang für Massenanfälle und Einsätze mit vielen Kräften. `halteplatzTick` lässt freie Rettungsmittel laufend umparken. `fehlerbericht` enthält nur Spieldaten.

## Notrufannahme (`notruf.js`)
Ist `sim.notrufAn` gesetzt, bleibt eine neue Lage mit `l.verdeckt` unsichtbar und ein Eintrag in `sim.anrufe` klingelt. `frage` liefert Antworten, `legeAn` macht daraus einen Einsatz. Bei falschem Stichwort merkt sich `l.richtig` das zutreffende, bis die ersten Kräfte eintreffen. Nicht angenommene Anrufe übernimmt der zweite Platz. Personen, Nachfragen und Antworten stehen in `src/data/notrufdialog.js`: `werRuft` legt die Person fest, `NACHFRAGEN[k].wann` entscheidet, ob eine Frage zum Notfall passt, `wichtig` schließt über `grenzeEin` ein falsches Stichwort aus. `a.panik` bestimmt Antwortzeit und Ton, `beruhige` senkt sie. Ruft die kranke Person selbst an, gelten nur Fragen aus `SELBST`, bei Kindern nur `DU`. In Katastrophen liefern `LAGEFRAGEN`, `lageAnruf` und `lageAntwort` passende Texte. `verweise` schickt Anrufende zur nächsten offenen Anlaufstelle, der Einsatz entfällt nur, wenn niemand schwer betroffen ist.

## Katastrophenlagen (`katastrophe.js`, `suche.js`)
Stellen im Gebäude tragen `geb`, `lageImGebaeude` passt sie in den Grundriss ein. `erweitereStelle` legt mit `aussen` zusätzliche Zelte davor und verdoppelt die Plätze (Annahme). `sim.bezirke` enthält Ortsteile mit Einwohnern, Informationsstand (`info`), Zugang zu Hilfe und Räumstand. `sim.kats` hält Art, Phase und Bilanz. Notfälle ohne Telefon liegen in `kats.dunkel`, bis ein Leuchtturm, eine Streife oder ein Bote sie meldet.

Annahmen, keine Messwerte: Reichweite der Warnmittel (angelehnt an die Umfrage des BBK zum Warntag 2025, Warn-Apps im Spiel niedriger), Zeitpunkt des Mobilfunkausfalls, Pegelverlauf, Haltbarkeit der Deiche, Radius der Anlaufstellen, Räumdauer, Zahl der Menschen ohne eigenes Fahrzeug, Fahrzeiten zu überregionalen Kliniken. Einwohnerzahlen sind verkleinert.

## Gesamtlage und Krisenstab (`krisenstab.js`)
`graph.zu` enthält unpassierbare Kanten (überflutete Brücken), `graph.sperr` nur sehr teure. Liegt ein Ziel hinter `zu`, endet die Route mit `ufer: true` davor, und `amUfer` fragt nach Ersatz. `teilVon` und `erreichbar` prüfen, ob zwei Orte noch verbunden sind; `vorschlag` und `waehleKlinik` nutzen das. `kats.ea` hält die örtlichen Abschnitte, die Seite eines Punktes liefert `seiteVon`. Mit `selbst` alarmiert `eaTick` nur Kräfte dieser Seite.

Stellen mit `s.gesamt` gehören zur Gesamtlage: Fahrzeuge im Bereitstellungsraum bleiben im Status 1 verfügbar (`f.brGesamt`), der Behandlungsplatz steht als Eintrag mit `stelle` in `kliniken`. `kats.stab.fkt` nennt die besetzten Stabsfunktionen. `s.verbund` verbindet Infopunkte und Unterkünfte mit ihrem Leuchtturm, `s.freiwillig` heißt ohne Einsatzkräfte betrieben.

Annahmen: Höhe der Brückenrampen, Wirkung der Stabsfunktionen, Kapazität des Behandlungsplatzes, Aufbauzeit der Infopunkte.

## Straßenverkehr (`verkehr.js`, `src/ui/szene-autos.js`)
Ampeln, Kurven, Fahrweise, blockierter Verkehr und Unfälle rechnet der Kern (`fahrLage`). Die sichtbaren Autos gibt es nur im Bild rund um den Ausschnitt. Sie folgen einem einfachen Abstandsmodell und wirken nicht zurück. Damit sich Fahrzeuge nicht überlagern, versetzt `_versatz` Einsatzfahrzeuge nur in der Darstellung, `fzOrt` liefert diesen Ort. Unfallrisiko und Verkehrsdichte sind Annahmen.

Hinter Sperren bestimmt `_auswege` die abgeschnittenen Straßenstücke (`tasche`) und den kürzesten Weg hinaus. Autos mit `raus` dürfen dafür gesperrte Kanten befahren, neue entstehen dort nicht.

## Autobahn und Sperrung (`autobahn.js`)
`graph.js` erkennt parallele Autobahnzüge als Richtungsfahrbahnen (`ka.bahn`, `ka.ein`). `l.bahn` nennt die betroffene. `legeBahn` prüft Fahrwege, gegen die Fahrtrichtung geht es erst nach `gegenFrei`. `bahnZu` und `stauKanten` halten gesperrte und gestaute Kanten. Eine Sperre mit Fahrzeug hat `b.fz` und `b.phase`: 1 abbremsen, 2 querstellen, 3 Warnzeichen.

## Tragehilfe und Störungen (`tragehilfe.js`, `stoerer.js`)
`l.trage` hält Stufe (`st`) und Ende (`bis`). Solange `p.oben` gilt, ist der Patient nicht transportfähig. Muster mit `trage: true` baut `baueLage` als Rettungsdiensteinsatz. `l.stoerer` enthält Gaffer, Diebe und Angreifer, `stoerBremse` verlangsamt Arbeiten vor Ort. `medienlage(l)` entscheidet, ob Medien sich melden. Häufigkeiten sind Annahmen.

## Führungsorte (`fuehrungsorte.js`, `src/ui/szene-fuehrung.js`)
`s.elFz` ist das Fahrzeug an der Einsatzleitung, `null` bedeutet Stehkreis. `elAbloesen` tauscht nur gegen ein ranghöheres. `s.mkFz` führt den Meldekopf, `s.register` die Anmeldungen. `l.besprechung` hält Ort, Ende und Teilnehmende. Wege, Funkwellen und Gespräche im ELW 2 sind reine Darstellung.

## Patientenkette und Verstorbene (`kette.js`)
Solange ein Behandlungsplatz entsteht, baut sich die Ablage nur nach Rückfrage aus (`darfAusbau`). `bergungOffen` fragt nach der Totenablage erst, wenn draußen niemand mehr lebend wartet. `l.spusi` hält den Stand der Spurensicherung.

## Aufbau in Stufen (`aufbau.js`, `src/ui/szene-ordnung.js`)
- `baustand(s)` sagt, ob gerade die Ersteinrichtung (`bau`) oder die nächste Stufe (`ausbau`) möglich ist. Material holt jeder Trupp einzeln: `matAnstehen` → `matHaben` → `matStellen`. Erst wächst `s.bau` bis 0,4 mit den Zelthüllen, danach mit der Einrichtung.
- `s.betten === 20` kennzeichnet den BHP 20 aus dem GW-San. Trifft der AB-MANV ein, wird er auf 50 erweitert. `f.abroll` (0 bis 1) ist der abgesetzte Behälter.
- Platznummern am Behandlungsplatz: `Zone * 12 + k`, Zahl je Zone in `BHPBETT` und `BHPBETT20`.
- `s.schlange` enthält die Tragetrupps am Eingang. Höchstens vier sind gleichzeitig unterwegs (`ZUG`). `p.bett` reserviert den zugewiesenen Platz.
- `l.ablage` ist die Ablagestelle der Feuerwehr. Steht nach etwa 15 Minuten keine Stelle des Rettungsdienstes, wird direkt von dort gefahren.
- Annahmen: Anzahl der Handgriffe, Ausgabezeit, Reihenfolge der Zelte, vier Trupps im Zulauf.

## Gebietsabsicherung (`gebiet.js`, `src/ui/gebiet-ansicht.js`)

- Gast auf einer Wache: `f.wache` zeigt auf die fremde Wache, `f.heimat` auf die eigene. Raum ohne Einsatz: `sim.gebiete`, das Fahrzeug trägt `f.gbr` und `f.standort` und bleibt in Status 1.
- Annahmen: Zahl der Plätze (4 und 10), höchstens drei Räume, besetzte Gastfahrzeuge rücken in höchstens 75 Sekunden aus.

## Bahn und Baustellen (`zugverkehr.js`, `baustellen.js`, `src/ui/szene-bahn.js`)
- `zugNetz()` setzt Strecken, Übergänge und Halte allein aus der Karte zusammen. Kreuzungen mit `bruecke` zählen nicht. In OpenStreetMap-Karten gelten nur Punkte mit `railway=level_crossing`.
- Gespeichert werden `zuege`, `schranken` und `baustelle`. Fahrzeuge kennen die Übergänge ihrer Route aus `w.bue`.
- `l.gleis.st`: `frei` → `angefragt` → `gesperrt` → `geerdet`. Bis zur Erdung arbeiten die Kräfte langsamer.
- Annahmen: Zugtakt, Geschwindigkeiten, Schließzeiten, Vorlauf des Notfallmanagers, Zahl der Baustellen.

## Alarm- und Ausrückeordnung (`aao.js`, `src/ui/aao-ansicht.js`)
- `sim.aao` enthält nur Abweichungen, Schlüssel ist das Stichwort. Der Browser merkt sie sich unter `werte/aao`. Typen ohne freies Fahrzeug kommen als `nachbarDa` aus dem Nachbarkreis.

## Zusatzstimmen (Version 5.7, `stimmen.js`, `stimmen-motor.js`, `klangweg.js`, `sprechort.js`)
- **Ablauf:** `ton.funk` reiht ein, `gerechnet` holt mit `stimmen.hole` die Sprache, `sprechort` sagt, wo der Sprecher steht, `klangweg` filtert. Kommt nichts, spricht der Browser wie bisher. Beim Klickbetrieb rechnet `ton.bereite` wichtige Sprüche schon beim Eintreffen.
- **Motor:** je Paket ein Web Worker. `motor` wird als Quelltext gestartet und darf deshalb nichts von außerhalb benutzen, so läuft er auch in `dist/tacksim.html`. Modelle liegen in IndexedDB (`tacksim-stimmen`). Beim Spielstart wird nur Gespeichertes geladen, aus dem Netz erst auf Knopfdruck.
- **Rollen:** `Rollen.fuer` verteilt die Stimmen aus `AUSWAHL`. Supertonic rechnet auf dem Prozessor fast in Echtzeit, Piper etwa viermal schneller. Ist Supertonic nach 2,6 s nicht fertig, springt eine Funkstimme ein. Rechnet Supertonic beim Laden schneller als mit 0,45 der Sprechzeit, sprechen auch Fahrzeuge und Trupps damit.
- **Verständlichkeit (5.8):** Piper verschluckt kurze Einzelsätze, deshalb bleibt ein Spruch in einem Zug und einzelne Wörter bekommen den Rufnamen davor. `klangweg` bringt jede Stimme auf gleiche Lautheit und senkt den Hintergrund auf 30 %, solange jemand spricht.
- **Wiederholen:** `wiederhole(nr)` im Funk und `wiederholeAnruf(id)` am Telefon. Der neue Spruch trägt `besser` (1, 2 …), `m.voll` hält den Text ohne Netzlücken. `sprechort` und `stimmen.hole` verbessern damit Empfang, Hintergrund, Tempo und beim zweiten Mal auch die Stimme.
- **Hintergrund:** nur mit Grund am Ort. Rufe, Gespräche, Fahrgeräusch und Mikrofonstörungen liegen in `hintergruende.js`, Horn und Musik kommen aus `ton.js` und `musik.js`. Empfang folgt aus `sim.netz`, Tunnel und Atemschutz. Paketlänge und Schwellen sind Annahmen.

## Licht, Wasser, Ton (`src/ui/szene-licht.js`, `szene-wasser.js`, `ton.js`, `klangbild.js`)
Sondersignale leuchten nach der Nachtabdeckung additiv, `signalLicht` entscheidet über Blau, Gelb oder nichts. `lichtfeld` schneidet Licht an der ersten Hauswand ab, je Fahrzeug zwischengespeichert. `unterFahrbahn` blendet Fahrzeuge unter Brückenplatten aus. Pfützen und Schaum liegen in `this.nass` und wirken nicht zurück. Sprüche verfallen nach `VERFALL`, damit der Ton nicht hinter den Text fällt. Hörner sind vorgerechnete Schleifen (`schleife`).

## Grundrisse (`src/ui/grundriss.js`)
Räume und Möbel entstehen aus der Nummer des Gebäudes, bleiben also bei jedem Aufruf gleich. Sie sind frei erfunden und beeinflussen die Simulation nicht. Eigene Karten aus OpenStreetMap bekommen ebenfalls nur erfundene Räume.

## Rückbau und Vorrücken (`rueckbau.js`)
`rueckbaubar(l)` nennt Stellen ohne Aufgabe: erst Sichtung, Ablage, Behandlungsplatz und Betreuung, zuletzt Einsatzleitung und Bereitstellungsraum. `l.rueckbau` ist `frage`, `ja` oder `bleibt`. Der Stand steht in `s.status = 'rueckbau'` und `s.ab`. Solange `rueckbauOffen(l)` gilt, rücken Feuerwehr und Rettungsdienst nicht ein. `vorrueckTick` schickt ein Fahrzeug aus dem Bereitstellungsraum an die Arbeitsstelle, wenn vorn Gerät fehlt.

## Führungsfunktionen (`funktionen.js`, `src/ui/szene-innen.js`)
`funktionVon(t)` liefert Bezeichnung und Westenfarbe. Die Farben sind eine verbreitete Form, keine Vorschrift. `leiten` ist die Aufgabe einer Leitung am Behandlungsplatz oder im Abschnitt. Abschnitte mit `auto` bildet und löst `abschnittTick`, abschaltbar über `auto.abschnitte`. `f.aus` (0 bis 1) sagt, wie weit der ELW 2 ausgefahren ist, wer mit `auf.elw` führt, sitzt darin. Wie viele Personen im Bild sitzen, richtet sich nach Trupps, Stabsfunktionen und Disponenten.

## Brandmeldeanlage (`bma.js`, `src/data/bma.js`)
`l.bma` hält Melder, Eingang, Ergebnis und `schritt` (0 bis 4). Das Feuer als Gefahr entsteht erst, wenn ein Trupp den Melder kontrolliert. Die Häufigkeit echter Brände ist eine Annahme.

## Schläuche und Kabel (`leitungen.js`, `src/ui/szene-leitungen.js`)
`l.leitungen` enthält Endpunkte und Weg jeder Leitung, solange das Fahrzeug dort steht. Buchten und Kupplungen entstehen nur im Bild. Kabel sind reine Darstellung. Beides bremst niemanden. `BMETER` nennt den B-Vorrat je Fahrzeug, reicht er nicht, fragt `wasserTick` nach Schlauchwagen und Pumpen (`l.wasser`).

## Todesermittlung (`leiche.js`)
`l.kripo` läuft über `gefragt`, `spaeter`, `ja` und `fertig` (oder `arzt` bei natürlichem Tod). Je Person folgen `p.spuren`, `p.freigabe` und `ort: 'entlassen'`. `leichenAufsicht` teilt Trupps direkt ein und holt Ersatz: erst einen freien Notarzt, sonst den ärztlichen Bereitschaftsdienst (`l.kvdRuf`). Solange `haeltArzt` gilt, rückt der letzte Notarzt nicht ein. Ist `abgearbeitet(l)`, entstehen keine neuen Verletzten und Entscheidungen.

## Sprechgruppen, Schriftverkehr, Presse
`l.funkplan` ordnet Gruppen (`F1` bis `F4`, `FF`, ebenso `R`, `K` und `P`, dazu `Z1` und `Z2` für TBZ nach `l.tbz`) einem Zweck zu: `alle`, `ea<Nr>`, `s<Stelle>` oder `fuehr`. `sprich` und `anfrage` tragen den Kanal ein. `l.dispoN` zählt Disponenten, jeder hört zwei Gruppen ab. Routine bekommt `m.still`, Fragen beantwortet `funkplanTick`, ausgenommen `chefsache`. `fuStufe` (0 bis 3) steuert, wie viel Post die Einsatzleitung selbst erledigt. Vorlagen stehen in `src/data/post.js`, Fragen der Medien in `src/data/pressefragen.js`. Diese Teile nutzen den Zufall `rp`, damit sich Szenarien mit gleichem Startwert nicht verschieben. Zahl der Disponenten je Fahrzeug, Bearbeitungszeiten und Wirkungen sind Annahmen.

## Tableaus, Lernen, Meldungen (`src/ui/`)
`fenster.js` macht aus einer Tafel ein Tableau, Vorgaben ohne eigene Anordnung stehen im Stylesheet. `lernen.js` spielt die Schritte aus `src/data/lektionen.js` ab; `[[Begriff]]` verweist auf `src/data/lexikon.js`. `protokoll.js` hält die letzten 400 Ereignisse im Speicher, `melde-ansicht.js` baut daraus die Adresse des Vordrucks. Feldnamen müssen zu `.github/ISSUE_TEMPLATE` passen, `test/lernen.test.mjs` prüft das. `test/bauplatz.test.mjs` prüft, dass sich Methoden der Simulation nicht gegenseitig überschreiben.

## Karte mit KI bauen (`src/data/kartenprompt.js`, `src/ui/kartenprompt-ansicht.js`)
`kartenprompt({gebiet, quellen, wuensche})` liefert den Prompt auf der Seite „Karten und Editor“. Die Liste der Fahrzeugtypen entsteht aus `TYPEN`. Der Prompt nennt `abfrage`, `wandle`, `projektion`, `pruefeKarte` und `starteFrei` sowie das Kartenformat: Ändert sich davon etwas, muss der Text mit. `test/version18.test.mjs` prüft Namen und Umrechnung.

## Mehrspieler (`src/netz/`)
- `kanal.js`: Übertragungswege. `SupabaseKanal` spricht das Realtime-Protokoll (Phoenix, vsn 1.0.0) direkt, `TabKanal` nutzt BroadcastChannel. Große Nachrichten werden mit gzip verdichtet und gestückelt.
- `abgleich.js`: `Sender` bildet feldweise Unterschiede (etwa 2 KB/s), `baueSpiegel` ersetzt bei Mitspielenden alle `BEFEHLE` durch Nachrichten an die Leitung. `fuehreBefehlAus` prüft Name, Umfang und Rolle.
- `sitzung.js`: Räume, Rollen, Beitritt, Neustart.

Regel für die Oberfläche: Zustand nie direkt ändern, immer eine Methode aus `BEFEHLE` mit einfachen Werten aufrufen. Sonst wirkt die Änderung im Mehrspieler nicht.

## Meldungen, Ortskunde und Streifen (Version 6.2)
- **Meldewesen (`meldewesen.js`):** `ansprech(lid)` sagt, wen eine Einheit anspricht: die Leitstelle, solange `leitungDa(l)` verneint. Anfragen tragen das Ziel in `a.an`. `vonAussen(l)` nennt nur, was man beim Heranfahren sieht. `lagemeldung` und `abschlussmeldung` folgen dem Melden-Schema, je Dienst gibt es eine Abschlussmeldung (`l.abgemeldet`). Im Regelrettungsdienst reicht der Status.
- **Ortskunde (`ortskunde.js`):** `ortsname(x, y)` findet den nächsten Ort, `adresse(l)` hängt ihn auf Karten mit mehreren Städten an. `legeTempo` erkennt Landstraßen (kein Haus in der Nähe) oder nimmt `tempo` aus OpenStreetMap (`maxspeed`). `tempoAuf` rechnet Sondersignal, Bauart und `fahrstil` zusammen, `stilRisiko` das Unfallrisiko. Grenzen und Spannen sind Annahmen.
- **Streifen (`polizeistreife.js`):** `f.streife` ist der Auftrag, `auto.polstreife` lässt je Polizeiwache höchstens die Hälfte der Streifenwagen von selbst fahren.
- **Notruf:** Mit `leben` nennen viele die Adresse im ersten Satz (`a.vorweg`), `a.vorab` hält schon Beantwortetes. `schilderung.js` enthält je Fallbild die zweite Antwort. `s.pausiert` setzt die Oberfläche, dann entfällt die Sprechpause. `fragenerkennung.js` ordnet eigene Worte einer Frage zu, `sprachabfrage.js` nutzt dafür die Spracherkennung des Browsers.
- **Bahnsteige (`bahnsteige.js`):** Jedes Gleis gehört zu einer Bahnsteigkante, Wege werden längs und quer zum Gleis gerechnet. Bahnsteige ohne ebenerdigen Zugang bekommen eine Unterführung.
- **Züge im Bild:** `_zugLauf` rechnet zwischen den Sekundentakten weiter und dämpft Ort und Tempo.

## Regeleinsätze, freie Notruffragen, Taktik im Zeitraffer (Version 6.3)
- **Regelrettung (`regelrettung.js`):** `regelEinsatz(l)` ist wahr ohne Massenanfall, medizinische Stelle und Einsatzleitung. Dann läuft `verteile()` für diese Lage auch bei `auto.transport = false` (abschaltbar über `auto.regeltransport`), `l.medLeitung` nennt das führende Fahrzeug, NEF vor RTW. `direktAmPatienten(l)` gilt bei fünf bis neun Betroffenen ohne Stelle und steckt in `ketteWeg`. Die Schwelle `ABLAGE_AB` ist eine Annahme.
- **Unfallaufnahme:** `l.aufnahme` mit Stand 0 bis 1, Auftrag `aufnahme` für Polizeitrupps. Vorher fragt niemand nach dem Abschleppdienst, im Regeleinsatz bestellt die Polizei ihn selbst.
- **Behandlung ohne Ziel:** `uebernimm` bringt Patienten nur weg, wenn es eine Stelle gibt. Sonst `versorgeVorOrt`: Rettungsdienst `versorgen`, alle anderen `ersthilfe`.
- **Notrufsätze (`notrufsaetze.js`):** `ZWEITRUF` (zweiter erster Satz je Fallbild), `ANDERS` (andere Worte, gleiche Tatsache), `NEBENFRAGEN` (Stichworte, Beispiele, Antwort aus dem Fall). Neue Sätze müssen Person, Geschlecht und Zahlen des Fallbilds behalten, das prüft `version24.test.mjs`.
- **Erkennung (`fragenerkennung.js`):** Stichworte, Wortstämme und Ähnlichkeit über Dreierfolgen von Buchstaben. `besteLesart` wählt unter bis zu fünf Lesarten, `naechste` liefert Vorschläge. Satzvergleich mit Einbettungsmodellen (multilingual-e5-small, MiniLM) wurde geprüft und war schlechter als die Regeln.
- **Sprachmodell (`sprachhirn.js`, `sprachhirn-motor.js`):** springt nur ein, wenn die Regeln nichts finden. `wissenFuer(a)` stellt zusammen, was die Person weiß, `pruefeAntwort` verwirft erfundene Zahlen und Straßen. Das Ergebnis geht als Text über `freieFrage(id, text, k, antwort)` in den Zustand, damit Mehrspieler und Spielstand gleich bleiben. Der Motor ist wie bei den Zusatzstimmen ein Web Worker aus Quelltext.
- **Aufzeichnung, Format 2:** `aufbau` enthält je Aufbau und Ort einen Eintrag mit `von`, `ok`, `bis`, `ev` der Art `taktik` tragen mit `v` den Ausgangsort. `Aufzeichnung.befehl` läuft vor jedem eigenen Befehl, Befehle von Mitspielenden fehlen darin, ihre Aufbauten nicht. Dateien im Format 1 bleiben lesbar.
- **Planungsübung (`zeitraffer-plan.js`):** `plaene` liegen in der Aufzeichnung, `vergleichePlan` ist rein rechnend. Gleich heißt höchstens 40 m entfernt, auch das ist eine Annahme.
