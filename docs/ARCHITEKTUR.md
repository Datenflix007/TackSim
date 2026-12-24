# Architektur

LAGEBILD ist eine statische Web-App ohne Laufzeit-Abhängigkeiten: ES-Module, Canvas 2D, kein Build-Zwang.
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

## Patient
`befund` ist die Grundlage für mSTaRT:
`{gehfaehig:bool, atmung:bool, atmungNachFreimachen:bool, af:int, radialis:bool, rekap:number, spritzendeBlutung:bool, befolgtAnweisungen:bool, stridor:bool, toedlicheVerletzung:bool}`
Sichtungskategorie `sk`: 1 rot, 2 gelb, 3 grün, 4 blau, 5 schwarz (tot), 0 ungesichtet.
