# TackSim

Strategiespiel rund um kleine und große Einsatzlagen. Du führst vor Ort, disponierst in der Leitstelle oder machst beides: erkunden, Stellen einrichten, Kräfte einsetzen, auf Lageänderungen reagieren.

**[Im Browser spielen](https://datenflix007.github.io/TackSim/)**

[![Film: vom Überblick über die Einsatzabschnitte hinein bis zur Sichtung, Patientenablage und zum Behandlungsplatz 50](docs/film/tacksim.webp)](https://datenflix007.github.io/TackSim/film/tacksim.mp4)

Die Vorschau läuft von selbst, ein Klick öffnet das [Video in voller Qualität](https://datenflix007.github.io/TackSim/film/tacksim.mp4) (38 Sekunden).

## Vom Überblick bis zum einzelnen Patienten

Dieselbe Lage, dreimal gezoomt. Je näher du herangehst, desto mehr löst sich die Zusammenfassung in Stellen, Fahrzeuge, Trupps und Patienten auf.

**Weit draußen** fassen Tafeln die Einsatzabschnitte zusammen: Stellen, Belegung, Fahrzeuge und Stärke.

![Tafeln mit Kräften und Stärke je Einsatzabschnitt auf der Stadtkarte](docs/bilder/zoom-1.jpg)

**Näher dran** hängen die Verbände an ihren Stellen, Schadenstelle und Bereitstellungsraum werden sichtbar.

![Schadenstelle, Einsatzleitung und Bereitstellungsraum mit ihren Verbänden](docs/bilder/zoom-2.jpg)

**Ganz nah** liegt die Kette aus Sichtung, Patientenablage, Behandlungsplatz 50 und Halteplatz in einer Achse.

![Sichtung, Patientenablage, Behandlungsplatz und Halteplatz in einer Reihe](docs/bilder/zoom-3.jpg)

### Die Kette im Detail

| Sichtung | Patientenablage |
|---|---|
| ![Sichtungsstelle mit Notarzt und Patienten auf Tragen](docs/bilder/sichtung.jpg) | ![Patientenablage mit zwei Reihen Liegen, Material und Leichtverletzten](docs/bilder/patientenablage.jpg) |

| Behandlungsplatz 50 | Ausgang und Abtransport |
|---|---|
| ![Behandlungsplatz 50 mit sechs Bereichen, Eingang und Ausgang](docs/bilder/behandlungsplatz.jpg) | ![Ausgang des Behandlungsplatzes mit Ladeplätzen und Halteplatz](docs/bilder/bhp-ausgang.jpg) |

## Starten

- **Windows:** `start.bat` doppelklicken. Der Browser öffnet sich von selbst.
- **macOS/Linux:** `./start.sh`
- **Ohne Node und Python:** `dist/tacksim.html` doppelklicken. Diese eine Datei enthält das ganze Spiel. Hintergrundkacheln von OpenStreetMap können dort fehlen, der Rest läuft.

Keine Installation, keine Laufzeit-Abhängigkeiten, keine Anmeldung. Internet braucht nur der Import eigener Städte.

## Neu hier?

„Erste Schritte“ im Hauptmenü beginnt bei null: sieben bebilderte Grundlagen mit kurzen Fragen, dann drei geführte Einsätze vom Verkehrsunfall bis zum Unfall mit Behörden und Presse. Unterstrichene Begriffe erklären sich beim Anklicken, das Lexikon ist auch im Spiel offen.

## Was drin ist

- **Tableaus:** Übersicht, Einsatz, Sprechfunk, Sprechgruppen, E-Mail und Fax sowie Presse lassen sich verschieben, in der Größe ziehen, einklappen und als fertige Anordnung abrufen. Der Browser merkt sie sich.
- **Sprechgruppen:** Alle beginnen auf F_AUE_ILS, R_AUE_ILS oder K_AUE_ILS. Die Einsatzleitung teilt Diensten, Abschnitten und Stellen die Gruppen 1 bis 4 und je einen Führungskanal zu. Mit der Polizei spricht man über TBZ-Gruppen, die erst die Leitstelle freigibt. Disponenten aus ELW 1 und ELW 2 hören mit, entscheiden Alltägliches und melden nur Wichtiges. Jede Gruppe lässt sich mithören: Dann hörst du auch Aufträge, Quittungen und Rückmeldungen der Trupps. In der Einsatzleitung sprechen die Leute über das, was gerade ansteht, ein Klick auf die Sprechblase führt zur Anfrage.
- **E-Mail und Fax:** Lagezentrum, Gesundheitsamt, Bahn, Stadtwerke und andere schreiben. Antworten klickst du aus Bausteinen zusammen, bis die Einsatzleitung das übernimmt.
- **Pressesprecher und Pressekonferenz:** Er beantwortet Medien selbst. In der Konferenz gibst du die Linie vor, die schnellen Fragen übernimmt er oder du. Danach geht das Protokoll auf Wunsch zur Digitalisierung an die EDV.
- **Stellen mit Vorschau:** Eingang und Ausgang sind beim Setzen sichtbar, gedreht wird mit R oder am Griff, bis die Stelle steht.
- **Drei Funktionen:** Leitstelle, Einsatzleitung oder beides. Die unbesetzte Seite übernimmt die Automatik, im Mehrspieler verteilt die Leitung die Aufgaben.
- **Stufenloser Zoom:** weit weg steht nur die wichtigste Stelle auf der Karte, Verbände hängen als Gliederung daneben. Ganz nah erkennst du Trupps, Patienten, Zelte und Schläuche.
- **Versorgung am Patienten:** Helfer gehen einzeln an die Patienten, sprechen sie an und arbeiten Maßnahmen ab. Verbände, Infusionen, Schienen, Monitore und Sauerstoff sind am Patienten zu sehen und gehen vom Bestand ab.
- **Leitstelle:** Status 1 bis 0 von den Fahrzeugen, Buchstaben zurück (Sammelruf, Einrücken, Sprechaufforderung, Transportziel und weitere), Vorhalteübersicht, falsche Statusfolgen.
- **Lebendige Stadt:** Fußgänger und Radfahrer nach Uhrzeit und Wetter, Tageslänge nach Jahreszeit, beleuchtete Fenster und Laternen, Laub und Schnee, nasse und glatte Straßen, dazu Verkehr, Vögel, Donner und Glocken zum Hören.
- **Menschen mit Eigenheiten:** Ersthelfende vor dem Eintreffen, Patienten mit Angst oder Sprachbarriere, Besatzungen mit Namen, Erfahrung und Schichtwechsel, mehrere Anrufe zum selben Ereignis.
- **Bahn mit Fahrgästen:** Züge fahren nach Takt, Bahnsteige füllen sich bei Verspätung. Kleine Zwischenfälle gehen oft gut aus, selten werden Einsätze daraus. Personenunfälle werden sachlich behandelt und lassen sich abschalten.
- **Atemschutz und Notaufnahme:** Druck, Rückzug und Sicherheitstrupp im Innenangriff, Wartezeiten und Rückfragen an der Klinik.
- **Gedächtnis und Laufbahn:** Brandschäden bleiben eine Weile sichtbar, Rückmeldungen kommen später. In der Laufbahn steigst du über fünf Stufen auf und führst ein Dienstbuch.
- **Zeitraffer:** Der Einsatz lässt sich danach auf der Karte ansehen, mit Ereignissen, Wegen und eigenen Notizen, auch als Datei.
- **Lesbarkeit:** Schriftgröße, Farben für Rot-Grün-Schwäche, Ziffern auf der Sichtung, Untertitel, ruhiges Bild ohne Blitze, Bedienung mit der Tastatur und eine Ansicht für den Beamer.
- **Alltag:** Tanken, Besorgungsfahrten zu Wache und Supermarkt, Infektionsschutz mit unterschiedlich langer Desinfektion, Abschleppdienst, Bestatter, ärztlicher Bereitschaftsdienst, Stadtwerke, Bauhof und Linienbus.
- **Alarmstufen:** ohne Sondersignal, Warnblinker, Blaulicht, Blaulicht mit Martinshorn. Sie ändern Tempo und Unruhe in der Menge.
- **Festgelände mit Toren:** Ordner öffnen Zufahrten für Einsatzfahrzeuge oder halten sie als Rettungszufahrt frei.
- **MANV-Kette in Stufen:** Die Feuerwehr sammelt Verletzte an einer Ablagestelle und bleibt bei ihnen. Der erste Notarzt sichtet mit Anhängekarten oder Stift, der erste RTW legt eine behelfsmäßige Ablage für 8 an, der GW-San baut sie auf 25 aus oder errichtet einen BHP 20, der AB-MANV bringt den BHP 50. Gebaut wird nur mit Material, das da ist: Der Abrollbehälter wird abgesetzt, der Maschinist gibt aus, erst stehen die Zelte, dann kommt die Einrichtung. Dazu Rettungsmittelhalteplatz, Transport und Klinik.
- **Behandlungsplatz 50 nach Schema:** genau 50 Tragegestelle in Fischgräte, dazwischen Platz für die Fahrtrage. Am Eingang stehen die Tragetrupps an, werden registriert und bekommen erst dann ihren Platz. Ausgangssichtung mit Dokumentation, vier Ladeplätze nebeneinander.
- **Dokumentation live:** Einsatztagebuch je Lage mit eigenen Einträgen, Bögen für Bereitstellungsraum, Halteplatz, Sichtung, Ablage und Behandlungsplatz, Patientenverbleib, Leitfaden für Ersteintreffende. Jeder Bogen lässt sich als CSV speichern.
- **Gesamtstärke** in Lage, Führungsansicht und je Einsatzabschnitt auf der Karte.
- **Klinikum als Maximalversorger:** Bei einem MANV ruft es Personal außer Dienst, die Aufnahmefähigkeit wächst in drei Stufen.
- **27 Szenarien:** vier Großlagen mit 100 bis 150 Verletzten (Zugkollision, Tribüneneinsturz, Massenkarambolage, Hotelbrand in den Bergen), dazu Verkehrsunfall (geführt), Volksfest, Open Air, Weinfest mit 10.000 Gästen, Metal-Festival mit 35.000 Besuchern, Brandsicherheitswache, Zimmerbrand, Bus, Zug, Chlorgas, Großbrand, Gebäudeeinsturz, Bedrohungslage, Explosion, Unwetter, Stromausfall, Hochwasser, Bombenfund, Vermisstensuche.
  Uhrzeit, Wetter, Unfallort und Patientenzahl wechseln bei jedem Start.
- **Brandmeldeanlagen:** Schlüsseldepot, Anzeige, Laufkarte, Melder. Meist ist es ein Fehlalarm. Brennt es im Pflegeheim, im Krankenhaus oder in der Schule, folgen Nachalarm und die Entscheidung über die Räumung.
- **Führung sichtbar:** Führungskräfte tragen Funktionswesten. Der Behandlungsplatz hat eine Leitung, die ihre Runde geht, Einsatzabschnitte bekommen von selbst eine Führungskraft. Der ELW 2 fährt seine Seiten aus, beim Heranzoomen siehst du Stabsraum und Disponenten.
- **Bus für Leichtverletzte:** Gehfähige Verletzte steigen selbst ein, Sanitätstrupps versorgen sie dort, danach fährt der Bus alle gemeinsam in eine Klinik. Bis zu drei Busse melden sich in der Bereitstellung und werden am Behandlungsplatz eingeplant.
- **Rückbau:** Sind alle Patienten weg, fragt der Abschnitt nach. Erst nach dem Abbau rücken die Kräfte ein. Danach stehen weder Einsatzleitung noch Bereitstellungsraum, Abschnitte oder Absperrungen.
- **Führung wächst mit:** Stehkreis, Kommandowagen, ELW 1, ELW 2. Das größte Führungsfahrzeug vor Ort übernimmt die Einsatzleitung, das abgelöste führt einen Abschnitt oder den Meldekopf am Bereitstellungsraum. Dazu Lagebesprechungen im Stehkreis und Leben im ELW 2, auch rund um den Kaffee. Im ELW 2 bleibt der Stab sitzen, nur Einsatzleiter und Führungsassistent gehen hinaus. Besprochen wird am Heck vor dem Lagebildschirm.
- **Verstorbene** kommen erst nach Rückfrage bei der Polizei hinter Sichtschutz an die Totenablage. Die Spurensicherung arbeitet am Unfallort, Zeugen und Einsatzkräfte bekommen Betreuung.
- **Autobahn:** getrennte Richtungsfahrbahnen, Anfahrt nur in Fahrtrichtung, nach der Vollsperrung auch von vorn. Die Polizei bremst den Verkehr herunter und stellt sich quer. Rettungsgasse, Falschfahrer in der Gasse und Folgeunfälle am Stauende inklusive.
- **Schläuche und Kabel** liegen auf dem Boden: Hydrant, B-Leitung, Verteiler, C-Leitungen, Hydraulikschläuche, Stromkabel mit Trommel und Kabelbrücke. Reicht der B-Schlauch nicht, müssen Schlauchwagen und Verstärkerpumpen her. Nach dem Feuer rollen die Trupps Länge für Länge auf und legen die Rollen in Körbe. In eigenen Städten kommen die Hydranten aus OpenStreetMap.
- **Tragehilfe in Stufen:** Erst fährt nur der Rettungsdienst. Vor Ort zeigt sich, ob Tragehilfe reicht, die Drehleiter kommt oder ganz selten THW und Feuerwehrkran durchs Dach helfen.
- **Störungen:** Gaffer im Arbeitsbereich, Griffe in offene Fahrzeuge, Angriffe auf Einsatzkräfte. Presse meldet sich nur bei größeren Lagen.
- **Auenstadt:** eine erfundene Stadt mit Umland, angelehnt an die Gegend um Naumburg: Altstadt mit Dom, Markt und Stadtmauer, gewachsene Vorstädte, Weinberge, Dörfer und der Kurort Bad Auental. Beim Hineinzoomen erscheinen Namen von Läden, Praxen, Gasthäusern und Behörden, noch näher die Hausnummern. Sechsgleisiger Hauptbahnhof, zwei weitere Bahnhöfe, Güterbahnhof, Industriepark mit Gleisanschluss, Autobahn mit drei Anschlussstellen, Rastanlage und Tunnel.
- **Bahn:** Regional-, Fern- und Güterzüge fahren nach Zufallstakt, Schranken schließen und kosten Zeit auf der Anfahrt. Bei Einsätzen am Gleis lässt die Leitstelle die Strecke sperren, der Notfallmanager der Bahn erdet die Oberleitung. Am Hauptbahnhof Auenstadt sitzen Bundespolizei, Zoll und Veterinäramt.
- **Rauchsäulen** wachsen mit dem Brand, drehen mit dem Wind und ziehen über die Karte.
- **Bahn:** über 20 Zugtypen von der S-Bahn bis zur Stopfmaschine. Signal, Weiche, Stellwerk, Oberleitung oder ein Zug können gestört sein. Stehen Züge lange, bittet die Bahn um Betreuung, bei Hitze gibt es Patienten.
- **Kreisverkehre** haben eine Fahrspur in eine Richtung, mehrere nur, wenn OpenStreetMap sie nennt.
- **Baustellen:** halbseitige und volle Sperrungen, eingerüstete Häuser. Sie bremsen die Anfahrt und sind selbst Unfallstellen.
- **Gebietsabsicherung:** freie Fahrzeuge vorübergehend auf eine leere Wache verlegen (höchstens vier) oder in einem Bereitstellungsraum ohne Einsatz vorhalten (höchstens zehn, sofort abrufbar).
- **Nachbarleitstellen:** Fehlen Fahrzeuge, fragst du bei angrenzenden Kreisen an. Jede Leitstelle hat einen eigenen Bestand, behält eine Reserve und sagt ab, was sie nicht entbehren kann.
- **Eigene Stadt:** alle Kreise und Gemeinden Deutschlands zur Auswahl. Feuerwachen, Rettungswachen, THW, Polizei und Kliniken kommen aus OpenStreetMap, auch aus dem Umland. Eine Mindestzahl an Fahrzeugen nach Einwohnern ist immer da. Für mehrere Wachen in Naumburg und Jena sind die echten Fahrzeuge mit Quelle hinterlegt, sonst richtet sich der Fuhrpark nach Berufs-, freiwilliger oder Werkfeuerwehr und Ortsgröße. Der Editor zeigt, was belegt und was geschätzt ist.
- **Bitte wiederholen:** Kam ein Spruch unverständlich an, forderst du ihn mit „Wiederholen“ am Funkspruch oder mit W noch einmal an, am Telefon mit „Nicht verstanden, bitte wiederholen“. Die Wiederholung kommt langsamer, vollständig und mit besserem Empfang.
- **Sprechfunk auf Klick:** Sprüche spielst du ab, indem du sie anklickst (umstellbar). Solange du zuhörst oder telefonierst, laufen keine Fristen. Jeder Sprecher behält seine Stimme.
- **Bühnenmusik** ist im Programm berechnet, ohne fremde Vorlage. Vor der Bühne übertönt sie den Funk, dann wird der Spruch abseits wiederholt.
- **Alarm- und Ausrückeordnung:** je Stichwort einsehbar und änderbar. Einzelne Fahrzeugtypen findest du über ein Suchfeld, im Landkreis und überregional.
- **Straßenverkehr:** Autos halten mit Warnblinker vor brennenden Fahrzeugen, rufen an und wenden. Unter Brücken verschwinden sie. Morgens und abends ist Berufsverkehr, dann passiert auch mehr. Autos, Lieferwagen, Lkw und Busse mit Ampeln, Rückstau und Vorfahrt. Sie machen Einsatzfahrzeugen Platz, manchmal zu spät. Wer hinter einer Sperre festsitzt, wird hinausgeleitet. Die Fahrweise wählst du selbst: zügig ist schneller, führt aber öfter zu Unfällen.
- **Krisenstab:** führt die Gesamtlage mit S1 bis S6 und Verbindung zum Landkreis. Örtliche Abschnitte, etwa nördlich und südlich des Flusses, bekommen eigene Leitung, Meldestelle, Bereitstellungsraum und Behandlungsplatz und arbeiten auf Wunsch selbstständig. Überflutete Brücken sind unpassierbar.
- **Katastrophenlagen:** Leuchttürme mit angeschlossenen Infopunkten und Notunterkünften, eingerichtet in Schulen, Hallen und anderen Gebäuden und auf Wunsch nach draußen erweitert, Warnung über Cell Broadcast, Warn-App, Sirene, Radio und Lautsprecherwagen, Evakuierung mit Linienbussen, steigender Pegel und Deichverteidigung.
- **Notrufannahme** (abschaltbar) in der Bildmitte: Links läuft das Gespräch weiter, rechts legst du den Einsatz an, alarmierst und schreibst die Meldung für die Kräfte. Neun Arten von Anrufenden vom gefassten Zeugen bis zum Kind, Nachfragen passend zum Notfall. Gute Fragen schließen falsche Stichworte aus. In Katastrophen passen Fragen und Antworten zur Lage, und du kannst an die nächste Anlaufstelle verweisen.
- **Notruf in eigenen Worten:** Tippe deine Frage oder sprich sie (Taste **M** antippen oder gedrückt halten, auf Wunsch Freisprechen). Der Wortlaut ist frei, auch Nebenfragen nach Name, Klingel, Stockwerk oder Hund werden beantwortet. Mehr dazu unter [Notruf mit der Stimme](#notruf-mit-der-stimme).
- **Regeleinsätze laufen von selbst:** Bis etwa zehn Betroffene wird direkt am Patienten versorgt, ohne Patientenablage. Der Fahrer des NEF übernimmt als OrgL die medizinische Führung und teilt den Transport ein, die Polizei nimmt Unfälle auf und bestellt den Abschleppdienst. Eine Einsatzleitung brauchst du dafür nicht.
- **Zeitraffer mit Taktik:** Die Aufzeichnung enthält Fahrzeuge, Trupps, Patienten, alle Aufbauten (Stellen, Sperren, Abschnitte, Zeichnungen) und deine Führungsbefehle. Mit „Planung üben“ hältst du den Einsatz an, zeichnest deine eigene Ordnung des Raumes und vergleichst sie mit dem, was wirklich stand. Als Datei gesichert taugt das für den Unterricht.
- **Einsätze im Gebäude** zeigen einen erfundenen Grundriss mit Räumen und Möbeln.
- **Wasserrettung und Suchhunde:** Bootstrupp, Strömungsrettung und Taucher, überregionaler Wasserrettungszug, Mantrailer und Flächensuchhunde.
- **Endlosdienst** mit Schichten und wachsendem Aufkommen aus mehr als 390 Meldebildern, dazu freies Spiel und **Sanitätswachdienst** in fünf Größen vom Sportfest über Stadtfest und Weinfest bis zum Metal-Festival: Vorplanung mit Kräften und ELW (EL oder EAL Sanität), Anmeldung bei der Leitstelle, Streife und Bereitschaft, Zeltleitung, Abtransport wahlweise nur über den Regelrettungsdienst, Räumung über die Ausgänge.
- **Lebendiges Gelände:** Budengassen, Karussells, Bühnenprogramm mit Lichtkegeln, Moshpit, Circle Pit und Wall of Death, eingezäunte Zeltplätze. Freigehaltene Rettungswege machen Fahrten schneller, Standpunkte verteilen die Sanitätstrupps über das Gelände, ATV und UTV kommen dort durch, wo der RTW nicht hinkommt.
- **Patienten nah dran:** 18 Lagerungen von der stabilen Seitenlage bis zur Schocklage, Verbände, Schienen und Schlingen passend zu Verletzung und Behandlungsstand.
- **Raumordnung:** eigene Anfahrten für Feuerwehr, Rettungsdienst und Polizei, Bereitstellungsräume je Fachdienst, frei aufgespannte Flächen mit Stellplätzen im Fischgrätmuster, Laufwege, Patientenkette in einer Achse, Nutzung von Schulen, Hallen und Lokalen.
- **Führung:** Stabsfunktionen S1 bis S6 je nach Führungsfahrzeug, bis zu fünf Einsatzabschnitte, über 100 Entscheidungen, Materialhaushalt, Medienlage, Todesermittlung mit Kriminaldauerdienst, Notarzt und Bestatter, überregionale Kräfte. Der Umfang ist in drei Stufen wählbar.
- **Einzelführung:** Trupps und Fahrzeuge beziehen Position und halten sie, bis du sie freigibst.
- **Umwelt:** wechselndes Wetter, Besucherandrang, belastetes Funknetz, getrennte Funkkreise von Polizei und nichtpolizeilicher Gefahrenabwehr.
- **Mehrspieler** über Supabase mit Sitzungscode.
- **13 Einspielungen**, zufällig oder über die Übungsleitung: Stromerzeuger defekt, Sauerstoff knapp, Winddrehung, Klinik abgemeldet, Mayday, Gewitter und mehr.
- **Sprechfunk** mit Sprechwunsch, Entscheidungen und Sprachausgabe. Jeder Sprecher hat seine Stimme, der gesprochene Spruch leuchtet im Tableau, andere Gruppen laufen als Gemurmel mit. Dazu Martinhorn, Presslufthorn, Feuer und Löschwasser, je nach Zoom leiser oder lauter und einzeln regelbar.
- **Symbol im Browser-Tab** blinkt, sobald etwas auf dich wartet.
- **Handgriffe:** Rechtsklick auf Patient, Fahrzeug oder Stelle. Nächste Kraft schicken, Stromerzeuger auf- und abbauen, Lichtmast, Blaulicht, Material, Auftrag für die eigene Besatzung.
- **Bauzaun** mit Zufahrt und Personalzugang: Besucher bleiben draußen, Ordner fragen bei Zweifelsfällen nach.
- **Übungsleitung** mit Einsatzstopp, Abbruch einzelner oder aller Einsätze.
- **Fehler oder Wunsch melden:** öffnet im Menü und im Spiel einen ausgefüllten Vordruck auf GitHub, bei Fehlern auf Wunsch mit Sitzungsprotokoll. Bilder fügst du mit Strg+V ein, sie reisen über die Zwischenablage mit. Abgeschickt wird erst dort (Ziel in `src/projekt.js`, Vordrucke in `.github/ISSUE_TEMPLATE`).
- **Karteneditor:** eigene Stadt aus OpenStreetMap laden oder selbst zeichnen, Wachen mit Fuhrpark, Veranstaltungsgelände mit Ständen, eigene Szenarien mit Zeitplan. Karten lassen sich als Datei weitergeben. Ein fertiger Prompt lässt ein Sprachmodell eine Karte mit echten Wachen und Fahrzeugen bauen.
- **384 taktische Zeichen** als SVG in [`zeichen/`](zeichen/README.md), dazu Zeichentrainer und Sichtungstrainer nach mSTaRT.
- **Nachbesprechung** mit Kennzahlen, Hinweisen und Funkprotokoll zum Speichern.

![Lagerungen und Verbände der Patientenfiguren](docs/bilder/patienten.jpg)

![Führungsansicht mit Gesamtstärke, Stab und Stellfläche der Führungsfahrzeuge](docs/bilder/fuehrung.jpg)

![Hochwasser mit Leuchtturm und Notunterkunft](docs/bilder/hochwasser.jpg)

![Metal-Festival bei Nacht](docs/bilder/festival.jpg)

![Weinfest Rebental mit Ausläufern in Weinberge und Weingüter](docs/bilder/weinfest.jpg)

![Großbrand mit Rauchsäule im Wind](docs/bilder/grossbrand.jpg)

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

## Notruf mit der Stimme

1. Nimm den Anruf an. Unter der Abfrage steht das Feld „Frag, was du willst“.
2. Tippe und drücke Enter, oder sprich: **M** antippen, reden, kurze Pause. Oder **M** gedrückt halten und loslassen, wenn du fertig bist. Der Knopf „Sprechen“ tut dasselbe.
3. Mit **Freisprechen** öffnet sich das Mikrofon nach jeder Antwort von selbst. Kopfhörer verhindern, dass es die Antwort mithört.
4. Unter dem Feld steht, was verstanden wurde. Passt nichts sicher, schlägt TackSim die nächstliegenden Fragen vor.

„Bleiben Sie ruhig“ beruhigt, „Drücken Sie auf die Wunde“ leitet zur Hilfe an, „Wie bitte?“ lässt wiederholen.

**Klappt es nicht?** Prüfe das Mikrofonsymbol in der Adresszeile und das Standardmikrofon des Rechners. Spracherkennung haben Chrome, Edge und Safari, Firefox nicht. Je nach Browser geht die Aufnahme an dessen Hersteller, TackSim speichert nichts.

**Sprachmodell für freie Fragen** (Einstellungen, Notruf, freiwillig): Es antwortet auf Fragen, die in keine Liste passen.

- *Eingebautes Modell des Browsers:* Chrome bringt auf leistungsfähigen Rechnern eines mit, bei Edge hängt es von der Version ab. Kein Download durch TackSim.
- *Qwen3.5-2B laden:* einmalig etwa 1,4 GB, danach im Speicher des Browsers. Braucht eine Grafikkarte mit WebGPU.

Beide rechnen auf deinem Gerät. Ort, Befund und Zustand kommen immer aus dem Fall. Antworten mit erfundenen Zahlen oder Straßen werden verworfen, trotzdem kann sich ein Modell irren. Kleinere Modelle (0,6 bis 1,2 Milliarden Parameter) waren im Versuch auf Deutsch zu unzuverlässig.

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
npm run build     # dist/tacksim.html
npm run stadt     # Auenstadt neu erzeugen
npm run zeichen   # SVG-Dateien neu schreiben
```

Aufbau und Datenformate: [docs/ARCHITEKTUR.md](docs/ARCHITEKTUR.md)

## Fachliche Grundlagen und Grenzen

- Zeichen nachgezeichnet nach den [Empfehlungen für Taktische Zeichen im Bevölkerungsschutz](https://www.bildungsinstitut-rlp.drk.de/fileadmin/Download/Fuehrungskraefte/Ausbildung/ZF-Ausbildung/Empfehlungen_Takt_Zeichen_im_BevSch.pdf) (SKK). Das Dokument enthält keine Sichtungskategorien; solche Zeichen sind mit „E.“ als Ergänzung gekennzeichnet.
- Sichtung nach mSTaRT. Aufbauzeiten, Patientenverläufe und Punkte sind Annahmen für ein Übungsmodell.
- Die Fallsammlungen in `src/data/faelle.js` und `faelle2.js` sind **nicht ärztlich geprüft**. Vor dem Einsatz in der Ausbildung fachlich gegenlesen lassen.
- Beladung des GW-San nach dem [Begleitheft zum Ausstattungssatz GW-San Bund](https://hmdis.hessen.de/sites/innen.hessen.de/files/2021-09/begleitheft_gw_san_bund_2012_0.pdf) (BBK, 2012); Tourniquets und Beckenschlingen sind ergänzt. Die Beladung aller anderen Fahrzeuge, die Desinfektionszeiten und der Materialbedarf je Verletzung sind Annahmen.
- Statusbuchstaben und CBRN-Raumordnung folgen Schulungsunterlagen aus einem DRK-Lehrgang. Belegung und Bedeutung sind je Leitstelle verschieden.
- Leuchttürme folgen dem in der brandwacht 4/2023 beschriebenen Prinzip und dem BBK-Bericht „Katastrophenschutz-Leuchttürme“ (Stand Januar 2025): Notrufe weiterleiten, informieren, Erste Hilfe, Selbsthilfe koordinieren, Betreuung an eigenen Stellen. Infopunkte in der Nachbarschaft betreuen Anwohnende ohne eigene Funkanbindung, deshalb laufen dort Boten. Entfernungen und Personalzahlen sind für die kleine Karte angepasst. Pegel, Reichweite der Warnmittel, Ausfallzeiten und Räumdauer sind Annahmen, Einzelheiten in [docs/ARCHITEKTUR.md](docs/ARCHITEKTUR.md).
- Schlauchlängen (B 20 m, C 15 m) nach DIN 14811, 2000 m B-Schlauch auf dem Schlauchwagen KatS. Der Schlauchvorrat der übrigen Fahrzeuge und 20 m Hydraulikschlauch sind Annahmen, ebenso Tageskurve des Verkehrs, Unfallhäufigkeit und die Reihenfolge bei der Übernahme der Einsatzleitung.
- **Zusatzstimmen** (Einstellungen, freiwillig): bis zu 33 deutsche Computerstimmen, die der Browser selbst rechnet, mit Funkfilter, Netzaussetzern und Hintergrund passend zum Ort des Sprechers (Presslufthorn auf Anfahrt, Rufe an der Einsatzstelle, Musik vor der Bühne). Einmaliger Download von etwa 175 oder 575 MB, danach gespeichert. Der Text verlässt das Gerät nicht. Der Funkklang ist eine Annäherung.
- Ohne Zusatzstimmen nutzt die Sprachausgabe die Stimmen des Browsers. Onlinestimmen (in Edge „Natural“) klingen am besten, senden den gesprochenen Text aber an den Anbieter. In den Einstellungen lässt sich das auf Stimmen des eigenen Geräts beschränken. Browser sprechen immer nur mit einer Stimme zugleich.
- Örtliche Einsatzkonzepte gehen immer vor.

## Lizenz

Code: MIT. Schrift Barlow: SIL OFL 1.1. Importierte Karten: © OpenStreetMap-Mitwirkende, ODbL. Auenstadt ist frei erfunden.

Zusatzstimmen werden nicht mitgeliefert, sondern auf Wunsch von Hugging Face und jsDelivr geladen: [Supertonic 3](https://huggingface.co/Supertone/supertonic-3) (Supertone Inc., OpenRAIL-M mit [Nutzungsbeschränkungen](https://huggingface.co/Supertone/supertonic-3/raw/main/LICENSE), Beispielcode MIT), [Piper-Stimmen](https://huggingface.co/rhasspy/piper-voices) MLS (Multilingual LibriSpeech, CC BY 4.0) und Thorsten emotional (CC0), [vits-web](https://github.com/diffusionstudio/vits-web) (MIT) mit eSpeak NG (GPL-3.0), ONNX Runtime Web (MIT). Das freiwillige Sprachmodell ist [Qwen3.5-2B](https://huggingface.co/Qwen/Qwen3.5-2B) (Apache-2.0) in der [ONNX-Fassung](https://huggingface.co/onnx-community/Qwen3.5-2B-ONNX-OPT) mit [Transformers.js](https://github.com/huggingface/transformers.js) (Apache-2.0). Die Rufe und Gespräche in `src/data/hintergruende.js` sind mit diesen Stimmen erzeugt.
