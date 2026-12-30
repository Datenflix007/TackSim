// Auftrag an ein Sprachmodell, das eine TackSim-Karte baut. Die Fahrzeugliste kommt aus TYPEN und bleibt so immer aktuell.
import { TYPEN } from './fahrzeuge.js'; import { REPO } from '../projekt.js';
const ORG = { fw: 'Feuerwehr', hiorg: 'Rettungsdienst und Hilfsorganisationen', thw: 'THW', pol: 'Polizei' };
export const typenListe = () => Object.entries(ORG).map(([o, n]) => `${n}: ${Object.entries(TYPEN).filter(([, T]) => T.org === o).map(([k, T]) => `${k} (${T.name})`).join(', ')}`).join('\n');
const oder = (t, leer) => String(t || '').trim() || leer;
/** Fertiger Prompt. Leere Felder fragt das Modell nach */
export function kartenprompt({ gebiet, quellen, wuensche } = {}) {
  return `Baue mir eine Karte für TackSim, ein Browserspiel über Einsatzleitung und Leitstelle. Ergebnis ist eine Datei „<Gebiet>.tacksim.json“, die ich unter „Karten und Editor → Karte importieren“ lade.

# Auftrag
Gebiet: ${oder(gebiet, '(nicht angegeben, bitte zuerst nachfragen)')}
Quellen für Wachen und Fahrzeuge: ${oder(quellen, '(keine genannt: suche selbst, zuerst auf Seiten der Feuerwehren, Städte, Kreise und Hilfsorganisationen)')}
Meine Angaben und Wünsche: ${oder(wuensche, '(keine)')}
Meine Angaben gehen vor, danach zählt die jüngere Quelle.

# Welcher Weg geht?
Prüfe zuerst, was du kannst, und sag mir in einem Satz, welchen Weg du nimmst.
A) Du kannst Code ausführen und erreichst GitHub und einen Overpass-Server: Baue die Karte aus OpenStreetMap, siehe „Weg A“.
B) Du kannst Code ausführen, aber nicht ins Internet: Bitte mich, das Gebiet in TackSim über „Stadt oder Landkreis aus OpenStreetMap“ zu laden, zu exportieren und dir die Datei zu geben. Ersetze darin per Skript nur wachen und kliniken, alles andere bleibt unverändert.
C) Du kannst keinen Code ausführen: Schreibe keine Kartendatei. Gib mir eine Tabelle mit Wache, Art, Koordinaten, Fahrzeugtyp, Funkrufname und Quelle, die ich im Editor eintragen kann.
Erfinde nie Straßen, Gebäude, Wachen oder Koordinaten eines echten Ortes.

# Weg A
1. git clone --depth 1 https://github.com/${REPO} (Node ab Version 20, keine Pakete nötig). docs/ARCHITEKTUR.md beschreibt das Format.
2. Aus src/karte/osm.js: abfrage(süd, west, nord, ost) liefert die Overpass-Abfrage. wandle(antwort, { s, w, n, e }, name, { einwohner, ags, gebiet }) macht aus der JSON-Antwort die Karte.
3. Sende die Abfrage per POST im Feld data mit eigenem User-Agent, z. B. an https://overpass-api.de/api/interpreter oder https://overpass.private.coffee/api/interpreter. Bei Überlastung warten und später erneut versuchen. Prüfe, ob die Antwort elements enthält und kein „error“ in remark steht.
4. Größe: Bis etwa 8 × 8 km bleibt das Gelände fein genug für die Einsatzleitung. Das Gelände hat höchstens 6 Millionen Zellen, ein ganzer Landkreis wird daher grob und taugt vor allem für die Leitstelle. Frag mich, wenn das offen ist, oder baue beides. Lade große Gebiete in Teilen: Straßen ohne Fuß- und Feldwege, Gebäude nur in den Orten. Ziel sind höchstens etwa 12 MB.
5. wandle setzt eigene Wachen mit geschätzten Fahrzeugen. Ersetze sie durch die belegten. Wo du nichts findest, darf die Schätzung bleiben, dann gehört „(geschätzt)“ in den Namen der Wache.

# Format
JSON mit format: "lagebild-karte", version: 1, id, name, quelle: "osm", nachweis, ursprung: { lat, lon }, grenzen: [x0, y0, x1, y1], strassen, gebaeude, flaechen, linien, orte, wachen, kliniken, veranstaltungen: [], szenarien: [].
Koordinaten sind Meter ab ursprung, x nach Osten, y nach SÜDEN. Mit R = 6378137, k = cos(lat0) und Winkeln im Bogenmaß:
x = (lon − lon0) · R · k
y = −(M(lat) − M(lat0)) · k, wobei M(b) = R · ln(tan(π/4 + b/2))
In Weg A geht das mit projektion(karte.ursprung).zu(lat, lon) aus src/karte/geo.js.

Wache: { "id": "w1", "typ": "rd", "name": "Rettungswache Nord", "x": -376, "y": -2224, "verzug": 80, "fuhrpark": "geaendert", "fahrzeuge": [{ "typ": "RTW", "ruf": "Florian Musterstadt 1/83/1" }] }
- typ: fw, rd (Rettungsdienst), hiorg (SEG, Katastrophenschutz, Wasserrettung), thw oder pol.
- verzug: Sekunden vom Alarm bis zum Ausrücken. Weglassen, wenn unbekannt.
- Wachen außerhalb der grenzen: "extern": true, x und y auf die nächste Straße am Kartenrand in ihrer Richtung setzen, zu verzug die Fahrzeit bis dorthin addieren (Entfernung in m · 1,3 / 22, Hubschrauber Entfernung / 60).
Klinik: { "id": "k1", "name": "…", "x": 0, "y": 0, "betten": { "1": 6, "2": 11, "3": 25 } }, Betten je Sichtungskategorie. Auswärtige zusätzlich mit "extern": true und "fahrzeit" in Sekunden. Nur Häuser mit Notaufnahme.
Auf der Karte brauchst du mindestens je eine eigene Wache fw, rd und pol und eine Klinik (die Klinik darf auswärtig sein).

# Erlaubte Fahrzeugtypen
Nur diese Kürzel, andere löscht das Spiel beim Import:
${typenListe()}

# Regeln für die Daten
- Jedes Fahrzeug nur einmal, auch wenn es in mehreren Quellen oder als Schichtvariante steht. Jeder Funkrufname nur einmal.
- Kennzahlen im Funkrufnamen bedeuten je Bundesland etwas anderes. Leite Typen nur mit der Regel des richtigen Landes ab und nenne sie als abgeleitet.
- Fehlt ein passender Typ, nimm den nächstliegenden und nenne ihn mir, oder lass das Fahrzeug weg.
- Dienstzeiten kennt das Spiel nicht, alle Fahrzeuge sind rund um die Uhr da.
- nachweis nennt „© OpenStreetMap-Mitwirkende (ODbL)“ und alle weiteren Quellen.
- Keine Namen, Telefonnummern oder anderen Daten von Privatpersonen.

# Prüfen, bevor du lieferst
- Die Datei ist gültiges JSON, alle Koordinaten sind endliche Zahlen, eigene Wachen liegen innerhalb der grenzen und höchstens etwa 100 m von einer Straße.
- Vergleiche die Lage von zwei Wachen mit der echten Karte: Liegt Norden oben, also bei kleinerem y?
- In Weg A zusätzlich: pruefeKarte(karte) aus src/ui/editor.js darf keinen Fehler werfen. Dann const s = starteFrei(karte, { seed: 1, auto: { alarm: true } }) aus src/sim/spiel.js, 7200-mal s.schritt(0.5), danach muss s.fehler leer sein.

# Antwort
Gib mir die Datei zum Herunterladen, nicht als Text im Chat. Dazu kurz: Zahl der Wachen und Fahrzeuge, benutzte Quellen mit Stand, was abgeleitet, geschätzt oder weggelassen ist und was ich prüfen soll. Behaupte nur Prüfungen, die du wirklich ausgeführt hast.
`;
}
