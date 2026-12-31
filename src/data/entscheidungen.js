// Fuehrungsentscheidungen im Einsatz: Funksprueche mit Antwortoptionen, je Stabsfunktion.
const P = (l) => l?.nPat || 0;
const K = (l) => l?.nKraefte || 0;
const B = (l) => l?.betroffene || 0;
const off = (s, l) => s?.offenePatienten?.(l) || 0;
const hat = (s, l, t) => !!s?.hat?.(l, t);
const gef = (s, l, t) => !!s?.gefahr?.(l, t);
const da = (s, l, o) => s?.vorOrt?.(l, o) || 0;
const lg = (s, k) => s?.lager?.[k] ?? 100;
const wet = (s, ...w) => w.includes(s?.wetter);
const nacht = (s) => (s?.dunkel || 0) > 0.5;
const fest = (s) => !!s?.veranst;
const grp = (l, ...g) => g.includes(l?.gruppe);
const immer = () => true;
/** Steht dort ueberhaupt ein Gebaeude? */
const bau = (l) => l?.haus >= 0 || (l?.objekte || []).some((q) => ['ruine', 'stall', 'scheune'].includes(q.typ)) || /halle|gebäude|dachstuhl|keller|wohnung/i.test(`${l?.titel} ${l?.lagetext}`);
/** Grosslage: viele Kraefte oder Massenanfall, und der Funk ist wirklich dicht */
const grossfunk = (s, l) => (K(l) >= 9 || !!l?.manv || fest(s)) && (s?.netz ?? 1) > 0.6;
const medial = (s, l) => s.medienlage(l);

// o(text, funk, lob, wirkung, folge)
const o = (text, funk, lob, wirkung = [], folge) => ({ text, funk, lob, wirkung, ...(folge ? { folge } : {}) });
const L = [];
// Standard (Option ohne Antwort) ist die neutralste: lob 0, sonst -1, 1, -2, -3.
// Die Optionen werden je Eintrag gedreht, damit die beste nicht immer an derselben Stelle steht.
const NEUTRAL = [0, -1, 1, -2, -3];
const e = (stufe, stab, phase, gewicht, wenn, von, titel, text, frist, liste) => {
  const n = L.length, dreh = (n * 7 + (n >> 2)) % liste.length;
  const optionen = [...liste.slice(dreh), ...liste.slice(0, dreh)];
  const lobe = optionen.map((q) => q.lob);
  const standard = lobe.indexOf(NEUTRAL.find((w) => lobe.includes(w)));
  L.push({ id: 'e' + String(n + 1).padStart(3, '0'), stufe, stab, phase, gewicht, wenn: (s, l) => !!wenn(s, l), von, titel, text, frist, standard, optionen });
};
const A = [0, 99999];

// ---------------- S1 Personal und innerer Dienst ----------------
e(2, 'S1', [300, 99999], 1.2, (s, l) => K(l) >= 6, 'Zugführer', 'Trupps unter Atemschutz', 'Zwei Trupps sind seit fast einer Stunde im Einsatz und bauen merklich ab. Sollen wir die Ablösung jetzt organisieren?', 150, [
  o('Vollständige Ablösung durch frische Kräfte alarmieren', 'Ablösung wird alarmiert.', 2, [['alarm', ['LF10', 'MTW']], ['belastung', -15]], 'Ablösung ist eingetroffen, die Übergabe läuft.'),
  o('Erst in zwanzig Minuten erneut prüfen', 'Wir prüfen später nochmal.', 0, [['belastung', 8]]),
  o('Trupps reihum kurz pausieren lassen', 'Pausen rotieren, einer nach dem anderen.', 1, [['tempo', 0.88, 600], ['belastung', -8]]),
  o('Weitermachen, bis die Lage steht', 'Weitermachen.', -2, [['tempo', 1.1, 240], ['belastung', 20]], 'Ein Truppmann klagt über Schwindel und muss aus dem Einsatz.'),
]);
e(1, 'S1', [60, 2400], 1.5, (s, l) => K(l) >= 4, 'Führungsassistent', 'Kräfteübersicht fehlt', 'Ich habe keinen Überblick mehr, wer alles an der Einsatzstelle ist. Sollen wir eine Registrierung aufmachen?', 120, [
  o('Meldekopf mit Personalerfassung an der Zufahrt einrichten', 'Meldekopf wird aufgebaut.', 3, [['tempo', 0.95, 240], ['vertrauen', 2]], 'Meldekopf steht, alle Neuankommenden werden erfasst.'),
  o('Jeder Fahrzeugführer meldet Stärke per Funk', 'Stärkemeldungen per Funk.', 1, [['netz', 0.12, 420]]),
  o('Das holen wir nach Einsatzende nach', 'Später.', -2, [['belastung', 4]], 'Bei einer Personensuche fehlt die Übersicht, wer im Gefahrenbereich ist.'),
]);
e(1, 'S1', [240, 5400], 1.3, (s, l) => P(l) >= 3 || B(l) >= 10, 'Absperrposten', 'Spontanhelfer bieten an', 'Hier stehen mehrere Passanten, darunter angeblich eine Krankenschwester, die helfen wollen. Was sollen wir mit denen machen?', 120, [
  o('Namen und Qualifikation erfassen, gezielt einteilen', 'Erfassen und einteilen.', 2, [['tempo', 1.1, 600], ['netz', 0.05, 180]], 'Zwei Helfer mit Sanitätsausbildung unterstützen jetzt an der Ablage.'),
  o('Freundlich bedanken und hinter die Absperrung bitten', 'Höflich abweisen.', 0, []),
  o('Alle sofort mit anpacken lassen', 'Die sollen mithelfen.', -2, [['tempo', 1.1, 300], ['vertrauen', -6]], 'Ein Helfer filmt nebenbei Patienten und muss weggeschickt werden.'),
  o('Nur für Trage- und Betreuungsdienste einsetzen', 'Nur Tragehilfe und Betreuung.', 1, [['tempo', 1.05, 600]]),
]);
e(2, 'S1', [900, 99999], 0.9, (s, l) => K(l) >= 3 && nacht(s), 'Fahrer KTW', 'Fahrer ist übermüdet', 'Ich bin seit über achtzehn Stunden wach, mir fallen fast die Augen zu. Soll ich trotzdem noch den Transport fahren?', 120, [
  o('Sofort ablösen, Beifahrer übernimmt das Steuer', 'Sie fahren nicht mehr, Tausch.', 2, [['belastung', -6]]),
  o('Noch eine Fahrt, danach Ruhe', 'Eine Fahrt noch, dann Schluss.', -1, [['belastung', 8]]),
  o('Fahrzeug stilllegen und Ersatzbesatzung alarmieren', 'Ersatz wird alarmiert.', 2, [['alarm', ['KTW']], ['belastung', -8]], 'Ersatzbesatzung ist eingetroffen.'),
  o('Zähne zusammenbeißen, wir brauchen jeden', 'Weiterfahren.', -3, [['belastung', 18], ['vertrauen', -5]], 'Der Wagen streift beim Rangieren einen Pfosten.'),
]);
e(1, 'S1', [200, 99999], 0.8, (s, l) => da(s, l, 'fw') > 0 && da(s, l, 'hiorg') > 0, 'Gruppenführer', 'Streit zwischen Trupps', 'Mein Trupp und der Sanitätsdienst streiten, wer die Tragen holt, und es wird laut. Wie regeln wir das?', 120, [
  o('Kurz trennen und Aufgaben schriftlich festlegen lassen', 'Aufgaben neu verteilen.', 1, [['tempo', 0.95, 180]]),
  o('Beide Führer zu mir, Zuständigkeit klar ansagen', 'Führungskräfte zu mir.', 2, [['belastung', -5]], 'Die Aufgaben sind geklärt, die Arbeit läuft ruhig weiter.'),
  o('Ignorieren, die regeln das selbst', 'Sollen die klären.', -2, [['tempo', 0.85, 420], ['belastung', 8]]),
]);
e(3, 'S1', [1200, 99999], 0.7, (s, l) => K(l) >= 5, 'Führungsassistent', 'Verzeichnis wird lang', 'Ein Teil der Kräfte fährt schon wieder ab, ohne sich abzumelden. Sollen wir eine Abmeldepflicht durchsetzen?', 150, [
  o('Abmeldung am Meldekopf verbindlich anordnen', 'Abmeldepflicht gilt ab sofort.', 2, [['netz', 0.05, 200]]),
  o('Fahrzeugführer erinnern', 'Erinnerung geht raus.', 0, []),
  o('Meldekopf schriftlich per Melder abklappern lassen', 'Melder gleicht die Listen ab.', 1, [['tempo', 0.95, 240]]),
  o('Egal, Hauptsache die Einsatzstelle läuft', 'Lassen wir so.', -2, [['belastung', 4]]),
]);
e(2, 'S1', [600, 99999], 1.0, (s, l) => wet(s, 'hitze') && K(l) >= 3, 'Sicherheitsassistent', 'Hitzestress bei Kräften', 'Mehrere Einsatzkräfte stehen in voller Schutzkleidung in der Sonne und sehen rot aus. Trinkpause anordnen?', 120, [
  o('Feste Pausen im Schatten mit Trinken anordnen', 'Pausenplan steht.', 2, [['tempo', 0.9, 600], ['belastung', -15], ['lager', 'wasser', -10]]),
  o('Leichtere Kleidung nur außerhalb des Gefahrenbereichs erlauben', 'Außerhalb darf abgelegt werden.', 2, [['belastung', -8]]),
  o('Wasser hinstellen, jeder nimmt sich selbst', 'Wasser steht bereit.', 0, [['lager', 'wasser', -6], ['belastung', 4]]),
  o('Durchhalten, Pause erst später', 'Weitermachen.', -3, [['belastung', 20]], 'Eine Einsatzkraft bricht mit Kreislaufproblemen zusammen.'),
]);
e(1, 'S1', [300, 99999], 0.8, (s, l) => (l?.manv || P(l) >= 5), 'Teamleiter Sanität', 'Helferin angeschlagen', 'Eine junge Sanitäterin hat nach dem Anblick eines verletzten Kindes die Fassung verloren. Was tun wir mit ihr?', 150, [
  o('An eine leichtere Aufgabe versetzen', 'Neue Aufgabe zuweisen.', 1, [['belastung', -5]]),
  o('Aus dem Einsatz nehmen und PSNV für Kräfte anfordern', 'Raus aus dem Einsatz, PSNV kommt.', 2, [['alarm', ['GWBT']], ['belastung', -12], ['tempo', 0.95, 300]], 'Die PSNV-Kraft führt ein erstes Gespräch.'),
  o('Zusammenreißen lassen, wir sind zu wenige', 'Bleibt dran.', -3, [['belastung', 15]], 'Sie macht Fehler beim Dokumentieren.'),
  o('Erfahrenen Kollegen als Paten zur Seite stellen', 'Wir stellen ihr jemanden zur Seite.', 2, [['belastung', -7], ['tempo', 0.96, 300]]),
]);
e(3, 'S1', [1800, 99999], 0.8, (s, l) => K(l) >= 8, 'Führungsassistent', 'Schichtplan für die Nacht', 'Der Einsatz zieht sich. Wir brauchen einen Schichtplan, sonst bricht die Mannschaft heute Nacht weg.', 180, [
  o('Ablöseplan grob skizzieren und an Leitstelle melden', 'Plan geht an die Leitstelle.', 1, [['netz', 0.05, 200], ['belastung', -5]]),
  o('Abschnittsleiter planen ihre Ablösung selbst', 'Abschnitte planen selbst.', 0, [['belastung', 3]]),
  o('Personalreserve schriftlich für in vier Stunden vorbestellen', 'Reserve wird vorgemerkt.', 3, [['belastung', -10], ['vertrauen', 2]], 'Die Kreisbereitschaft sagt Ablösung in Staffeln zu.'),
  o('Abwarten, bis jemand meckert', 'Abwarten.', -2, [['belastung', 15]]),
]);
e(1, 'S1', [120, 1800], 0.9, (s, l) => da(s, l, 'hiorg') >= 2, 'Fahrer KTW', 'Unklarer Auftrag', 'Wir stehen seit zehn Minuten ohne Auftrag im Bereitstellungsraum. Sollen wir nach vorne fahren?', 90, [
  o('Nein, im Bereitstellungsraum auf Abruf warten', 'Bitte im Bereitstellungsraum bleiben.', 2, []),
  o('Ich melde mich gleich', 'Ich melde mich.', 0, [['belastung', 3]]),
  o('Ja, fahrt mal vor und schaut euch um', 'Fahrt vor.', -2, [['tempo', 0.9, 300]], 'Die Zufahrt ist jetzt durch zwei zusätzliche Fahrzeuge verstopft.'),
  o('Konkreten Ersatzauftrag am Verletztensammelplatz geben', 'Ihr unterstützt an der Ablage.', 1, [['tempo', 1.08, 420]]),
]);
e(2, 'S1', [300, 99999], 0.6, (s, l) => K(l) >= 4, 'Gruppenführer', 'Ehrenamtler will gehen', 'Ein Kamerad muss in einer halben Stunde zur Arbeit. Lassen wir ihn gehen?', 120, [
  o('Ja, vorher sauber abmelden und Ersatz einteilen', 'Abmelden, Ersatz übernimmt.', 2, [['belastung', -3]]),
  o('Nein, erst wenn die Ablösung da ist', 'Bitte noch bleiben.', -1, [['belastung', 8]]),
  o('Gehen lassen, Trupp arbeitet zu zweit weiter', 'Ist in Ordnung.', 0, [['tempo', 0.92, 600]]),
]);
e(3, 'S1', [600, 99999], 0.6, (s, l) => da(s, l, 'thw') > 0 || K(l) >= 7, 'Zugtruppführer', 'Verpflegung für Helfer', 'Meine Leute haben seit dem Mittag nichts gegessen. Dürfen wir selbst etwas organisieren oder kommt was?', 150, [
  o('Zentral Verpflegung bestellen und Ausgabeplan festlegen', 'Zentrale Versorgung kommt.', 2, [['lager', 'essen', -15], ['belastung', -12]]),
  o('Jede Einheit versorgt sich selbst', 'Jeder kümmert sich selbst.', 0, [['lager', 'essen', -5], ['tempo', 0.92, 600]]),
  o('Essen erst nach Einsatzende', 'Später.', -2, [['belastung', 14]]),
]);
e(2, 'S1', [200, 99999], 0.7, (s, l) => P(l) >= 2, 'Sanitäter', 'Unfall im eigenen Team', 'Ein Kollege hat sich beim Tragen den Rücken verrissen. Er will aber weitermachen.', 120, [
  o('Aus dem Trageeinsatz nehmen, Unfallmeldung aufnehmen', 'Er bleibt draußen, wir dokumentieren.', 2, [['tempo', 0.95, 400], ['belastung', -4]]),
  o('Er soll selbst entscheiden', 'Seine Entscheidung.', -1, [['belastung', 6]]),
  o('Ärztlich ansehen lassen und Ersatz aus der Reserve holen', 'Ansehen lassen, Ersatz kommt.', 3, [['alarm', ['MTWSAN']], ['belastung', -8]]),
  o('Zurück an die Trage, Personal ist knapp', 'Weiter geht es.', -3, [['belastung', 16]], 'Er fällt kurz darauf vollständig aus.'),
]);
e(3, 'S1', [900, 99999], 0.5, (s, l) => fest(s) || K(l) >= 6, 'Funktisch', 'Helfer ohne Ausweis', 'Am Absperrband will jemand in unserer Jacke ohne Ausweis durch und sagt, die Einheit wisse Bescheid.', 90, [
  o('Zurückhalten, bei der genannten Einheit rückfragen', 'Wir prüfen das.', 2, [['netz', 0.05, 120]]),
  o('Durchlassen, die Jacke reicht', 'Lasst ihn durch.', -2, [['vertrauen', -5]], 'Er war kein Mitglied und hat Fotos gemacht.'),
  o('Abweisen und erst nach Identitätsprüfung am Meldekopf zulassen', 'Erst zum Meldekopf.', 1, []),
]);

// ---------------- S2 Lage ----------------
e(1, 'S2', [30, 900], 2.0, (s, l) => P(l) >= 2 || l?.manv, 'Erstmelder', 'Zwei Lagemeldungen', 'Der Anrufer spricht von drei Verletzten, die Polizei vor Ort von mindestens zehn. Wovon gehen wir aus?', 120, [
  o('Von der höheren Zahl ausgehen und entsprechend nachfordern', 'Wir planen mit dem höheren Wert.', 2, [['alarm', ['RTW', 'RTW', 'ORGL']], ['vertrauen', 1]], 'Die Sichtung bestätigt, dass mehr Rettungsmittel nötig waren.'),
  o('Selbst erkunden lassen, bevor nachalarmiert wird', 'Trupp erkundet, dann entscheiden wir.', 2, [['tempo', 0.95, 240]], 'Erkundung meldet belastbare Zahlen.'),
  o('Erst mal die kleinere Zahl nehmen', 'Wir bleiben bei drei.', -1, []),
  o('Auf Rückfrage der Leitstelle warten', 'Wir warten.', -2, [['tempo', 0.85, 300], ['netz', 0.05, 200]]),
]);
e(2, 'S2', [200, 3600], 1.2, (s, l) => !wet(s, 'sturm') && (l?.manv || gef(s, l, 'feuer')), 'Drohnenführer', 'Drohne startklar', 'Unsere Drohne ist startklar, Sicht gut. Sollen wir das Gelände überfliegen?', 120, [
  o('Ja, Übersichtsaufnahmen und Wärmebild fliegen', 'Start frei, Bilder an den ELW.', 2, [['lager', 'akku', -15], ['tempo', 1.1, 600]], 'Das Luftbild zeigt eine weitere verletzte Person am Rand.'),
  o('Nein, keine Kapazität für die Auswertung', 'Drohne bleibt am Boden.', 0, []),
  o('Fliegen lassen, aber Aufnahmen speichern für die Presse', 'Fliegen und für die Medien sichern.', -3, [['vertrauen', -8], ['lager', 'akku', -10]]),
  o('Nur kurzer Kontrollflug, Akku schonen', 'Kurzer Flug, dann landen.', 1, [['lager', 'akku', -6], ['tempo', 1.05, 300]]),
]);
e(1, 'S2', [300, 5400], 1.4, (s, l) => B(l) > 0 || P(l) >= 3, 'Befragungstrupp', 'Vermisstenzahl unklar', 'Angehörige sagen, zwei Personen fehlen noch, andere sagen, die sind nach Hause gegangen. Wie gehen wir vor?', 180, [
  o('Namen notieren und bei Gelegenheit prüfen', 'Liste wird aufgenommen.', 0, []),
  o('Suchtrupps bilden und parallel telefonisch abklären', 'Suchtrupps raus, Telefonate laufen.', 3, [['belastung', 8], ['tempo', 0.95, 400]], 'Eine Person ist zu Hause erreicht, die andere wird noch gesucht.'),
  o('Rettungshundestaffel nachfordern', 'Hunde werden alarmiert.', 2, [['alarm', ['HUND']]], 'Die Staffel ist auf der Anfahrt.'),
  o('Das übernimmt die Polizei, wir nicht', 'Ist Polizeisache.', -1, []),
]);
e(1, 'S2', [0, 99999], 1.1, (s) => wet(s, 'bedeckt', 'regen', 'sturm', 'hitze'), 'Leitstelle', 'Wetterwarnung', 'Der Wetterdienst warnt für die nächste Stunde vor kräftigen Böen und Gewitter. Haben Sie das für Ihre Aufbauten berücksichtigt?', 150, [
  o('Zelte zusätzlich sichern und Rückfallraum in Gebäude festlegen', 'Sicherung läuft, Rückfallraum benannt.', 3, [['tempo', 0.9, 420], ['vertrauen', 3]], 'Die erste Böe zieht durch, die Zelte halten.'),
  o('Zur Kenntnis genommen, wir beobachten den Himmel', 'Verstanden, wir beobachten.', 0, []),
  o('Aufbau fortsetzen wie geplant', 'Wir machen weiter.', -2, [['tempo', 1.05, 300]], 'Ein Pavillon hebt ab und muss eingefangen werden.'),
  o('Offene Flächen räumen und in die Turnhalle wechseln', 'Wir ziehen nach innen.', 1, [['tempo', 0.8, 600], ['betroffene', -5]]),
]);
e(2, 'S2', [200, 2400], 1.3, (s, l) => bau(l) && (gef(s, l, 'feuer') || grp(l, 'Brand', 'CBRN')), 'Angriffstrupp', 'Gebäudeplan fehlt', 'Im Keller ist alles verwinkelt, wir haben keinen Plan. Sollen wir beim Hausmeister nachfragen oder direkt rein?', 100, [
  o('Hausmeister und Feuerwehrplan beschaffen, dann vorgehen', 'Plan kommt, wartet kurz.', 2, [['tempo', 0.9, 300]], 'Der Plan zeigt einen zweiten Ausgang im Hof.'),
  o('Mit Leine und Sicherungstrupp sofort vorgehen', 'Vorgehen mit Sicherung.', 1, [['tempo', 1.1, 240], ['belastung', 10]]),
  o('Außen warten, bis alles geklärt ist', 'Warten.', -1, [['verschlechtern', 1]]),
  o('Ohne Sicherung schnell reingehen', 'Rein, Zeit zählt.', -3, [['tempo', 1.2, 180], ['belastung', 20]], 'Der Trupp verliert kurz die Orientierung.'),
]);
e(1, 'S2', [240, 7200], 1.0, (s, l) => l?.manv || grp(l, 'Unwetter', 'Polizeilage'), 'Polizei', 'Zweite Schadenstelle', 'Ein Passant meldet, etwa 300 Meter weiter gäbe es noch eine zweite Unfallstelle mit Verletzten. Schaut jemand nach?', 120, [
  o('Sofort ein Fahrzeug zur Erkundung schicken', 'Erkunder ist unterwegs.', 2, [['tempo', 0.95, 300]], 'Die zweite Stelle ist bestätigt, ein leicht Verletzter wird übernommen.'),
  o('Eigene Kräfte nachalarmieren und gleich hinschicken', 'Kräfte werden alarmiert.', 1, [['alarm', ['RTW']], ['patienten', { 3: 1 }]]),
  o('Ungeprüft an die Leitstelle abgeben', 'Leitstelle soll übernehmen.', 0, [['netz', 0.05, 200]]),
  o('Gerüchten gehen wir nicht nach', 'Wird nicht verfolgt.', -3, [['vertrauen', -8], ['patienten', { 2: 1 }]], 'Die Meldung war korrekt, eine Person wird erst spät gefunden.'),
]);
e(2, 'S2', [300, 5400], 1.0, (s, l) => gef(s, l, 'gas') || grp(l, 'CBRN'), 'Messtrupp', 'Messwerte schwanken', 'Unsere Messwerte springen und die beiden Geräte zeigen Verschiedenes. Welchem glauben wir?', 120, [
  o('Den höheren Wert annehmen, Absperrgrenze erweitern', 'Grenze wird erweitert.', 2, [['vertrauen', -2], ['betroffene', 8]]),
  o('Mittelwert bilden und Grenze beibehalten', 'Grenze bleibt.', -1, []),
  o('Geräte nachprüfen und Erkunder nachfordern', 'Nachprüfung, Erkunder kommt.', 3, [['alarm', ['ERKKW']], ['tempo', 0.93, 400]], 'Ein Gerät war defekt, der niedrigere Wert stimmt.'),
  o('Niedrigeren Wert nehmen und weiterarbeiten', 'Niedriger Wert gilt.', -3, [['verschlechtern', 2]]),
]);
e(3, 'S2', [600, 99999], 0.8, (s, l) => K(l) >= 4, 'Führungsassistent', 'Lagekarte veraltet', 'Die Lagekarte im ELW ist seit zwanzig Minuten nicht aktualisiert. Wer soll das übernehmen?', 150, [
  o('Einen Lageführer fest abstellen', 'Lageführung ist besetzt.', 3, [['tempo', 1.07, 900]]),
  o('Ich mache es zwischendurch', 'Ich kümmere mich.', 0, []),
  o('Die Abschnitte melden alle zehn Minuten', 'Feste Meldezeiten.', 1, [['netz', 0.1, 600], ['tempo', 1.04, 600]]),
  o('Wird nicht gebraucht', 'Ohne Karte.', -2, [['tempo', 0.9, 600]]),
]);
e(1, 'S2', [100, 3600], 0.9, (s, l) => gef(s, l, 'taeter') || grp(l, 'Polizeilage'), 'Polizei', 'Gefahr nicht ausgeschlossen', 'Die Lage ist noch nicht sicher, wir können keine Freigabe für euren Zugang geben. Bitte bestätigen.', 120, [
  o('Zurückhalten, Verletztenablage außer Sicht einrichten', 'Verstanden, wir warten außer Sicht.', 3, [['tempo', 0.9, 300]], 'Die Polizei bringt den ersten Verletzten zur Ablage.'),
  o('Sofort hineingehen, die Verletzten warten nicht', 'Wir gehen rein.', -3, [['belastung', 25], ['vertrauen', -5]], 'Die Polizei stoppt euren Trupp und bricht den Zugang ab.'),
  o('Verbindungsbeamten anfordern für laufende Updates', 'Bitte Verbindungsbeamten schicken.', 2, [['netz', 0.05, 200]]),
]);
e(2, 'S2', [200, 2400], 1.0, (s, l) => bau(l) && (grp(l, 'Brand', 'Technische Hilfe') || gef(s, l, 'feuer')), 'Sicherungstrupp', 'Statik fraglich', 'Die Giebelwand hat einen deutlichen Riss, der war vorhin kleiner. Sollen wir den Bereich sperren?', 90, [
  o('Trümmerschatten sperren und Fachberater THW anfordern', 'Gesperrt, Fachberater kommt.', 3, [['alarm', ['MTWTHW']], ['tempo', 0.9, 420]]),
  o('Sperren und von der anderen Seite weiterarbeiten', 'Sperren, Seite wechseln.', 2, [['tempo', 0.93, 420]]),
  o('Mit Beobachtungsposten weiterarbeiten', 'Posten beobachtet die Wand.', 0, [['belastung', 6]]),
  o('Ein Riss ist kein Grund zum Aufhören', 'Weiter.', -3, [['belastung', 15], ['verschlechtern', 1]], 'Mauersteine brechen herab, knapp am Trupp vorbei.'),
]);
e(1, 'S2', [0, 1200], 1.0, (s, l) => nacht(s), 'Erkunder', 'Einsatzstelle dunkel', 'Ich sehe hier fast nichts, hinter dem Bahndamm könnten noch Leute liegen. Wie weiter?', 120, [
  o('Mit Handlampen systematisch in Ketten absuchen', 'Absuchen in Ketten.', 1, [['tempo', 0.92, 300], ['belastung', 5]]),
  o('Lichtmast anfordern und Fläche ausleuchten', 'Licht wird alarmiert.', 2, [['alarm', ['LMK']], ['lager', 'sprit', -8]], 'Das Licht steht, die Fläche ist gut einzusehen.'),
  o('Absuchen erst bei Tageslicht', 'Morgen früh.', -3, [['verschlechtern', 2], ['vertrauen', -8]]),
]);
e(3, 'S2', [400, 7200], 0.7, (s, l) => grp(l, 'Wasser', 'Unwetter'), 'Pegelbeobachter', 'Pegel steigt', 'Der Wasserstand ist in zehn Minuten um fast eine Handbreite gestiegen. Anwohner unten wollen nicht weg.', 150, [
  o('Vorsorgliche Räumung der unteren Häuser mit Polizei', 'Räumung wird vorbereitet.', 3, [['betroffene', 15], ['vertrauen', -3]]),
  o('Alle zehn Minuten messen und Anwohner warnen', 'Warnen und messen.', 1, [['netz', 0.05, 300]]),
  o('Wird schon nicht so schlimm', 'Wir warten ab.', -3, [['patienten', { 2: 2 }], ['vertrauen', -8]], 'Eine Wohnung im Erdgeschoss läuft voll.'),
  o('Sandsäcke bringen lassen', 'Sandsäcke werden angefordert.', 1, [['lager', 'sprit', -10], ['belastung', 8]]),
]);
e(2, 'S2', [200, 99999], 0.8, (s, l) => l?.manv, 'Zugführer', 'Patientenzahl kippt', 'Die Sichtung zählt jetzt deutlich mehr Verletzte als gemeldet. Sollen wir die Alarmstufe erhöhen?', 120, [
  o('MANV-Stufe erhöhen, Kräfte und Kliniken informieren', 'Stufe wird erhöht.', 3, [['alarm', ['RTW', 'RTW', 'KTWB', 'NEF']], ['netz', 0.1, 300]], 'Die Kliniken aktivieren ihre Aufnahmepläne.'),
  o('Nur gezielt zwei RTW nachfordern', 'Zwei RTW kommen.', 1, [['alarm', ['RTW', 'RTW']]]),
  o('Stufe lassen, Patienten strecken', 'Wir kommen klar.', -3, [['verschlechtern', 3]]),
  o('Erst die Sichtung abschließen', 'Sichtung zuerst.', 0, []),
]);

// ---------------- S3 Einsatz ----------------
e(1, 'S3', [60, 1200], 2.0, (s, l) => gef(s, l, 'feuer') && off(s, l) > 0, 'Zugführer', 'Schwerpunkt festlegen', 'Ich habe nur Kräfte für eines sofort: Brand eindämmen oder die Personen im Obergeschoss holen. Was hat Vorrang?', 90, [
  o('Menschenrettung zuerst, Brandbekämpfung nur abschirmend', 'Menschenrettung hat Vorrang.', 3, [['tempo', 0.95, 300]]),
  o('Trupps teilen, beides halb', 'Teilen und beides angehen.', 0, [['tempo', 0.9, 420], ['belastung', 8]]),
  o('Erst Feuer aus, dann retten', 'Feuer zuerst.', -2, [['verschlechtern', 2]]),
  o('Nachfordern und derweil Außenrettung über Leiter', 'Nachfordern, außen retten.', 2, [['alarm', ['LF10']], ['tempo', 0.93, 300]]),
]);
e(2, 'S3', [200, 3600], 1.0, (s, l) => K(l) >= 8, 'Abschnittsleiter', 'Abschnittsgrenze unklar', 'Ist die Grenze zwischen unserem Abschnitt und dem anderen der Parkplatz oder die Straße? Beide wollen dort arbeiten.', 120, [
  o('Straße als klare Grenze festlegen und allen mitteilen', 'Grenze ist die Straße.', 2, [['netz', 0.05, 180]]),
  o('Klärt das untereinander', 'Stimmt euch ab.', -1, [['tempo', 0.9, 300]]),
  o('Den Parkplatz einem Abschnitt ganz zuschlagen', 'Parkplatz gehört zu eurem Abschnitt.', 1, []),
  o('Grenze über die Lagekarte mit Skizze per Melder verteilen', 'Skizze kommt per Melder.', 3, [['tempo', 0.95, 200], ['belastung', -3]], 'Die Abschnitte arbeiten jetzt ohne Überschneidung.'),
]);
e(1, 'S3', [90, 1500], 1.5, (s, l) => bau(l) && (gef(s, l, 'feuer') && da(s, l, 'fw') >= 2), 'Angriffstrupp', 'Leiter oder Treppe', 'Die Person im zweiten Stock kann nicht selbst gehen. Treppe ist verraucht, Drehleiter wäre in wenigen Minuten einsatzbereit.', 90, [
  o('Über die Treppe mit Fluchthaube retten', 'Treppe mit Haube.', 1, [['belastung', 10], ['tempo', 1.05, 180]]),
  o('Drehleiter abwarten und Korbrettung', 'Korbrettung vorbereiten.', 1, [['alarm', ['DLK']], ['tempo', 0.9, 240]]),
  o('Person zum Abwarten am offenen Fenster betreuen', 'Am Fenster betreuen.', -1, [['verschlechtern', 1]]),
  o('Sprungrettungsgerät aufbauen und gleichzeitig Treppe prüfen', 'Sprunggerät steht, Treppe wird geprüft.', 2, [['belastung', 6]]),
]);
e(1, 'S3', [120, 3600], 1.4, (s, l) => K(l) >= 4, 'Maschinist', 'Zufahrt verstopft', 'Die Zufahrt ist mit Fahrzeugen zugeparkt, der nächste RTW kommt nicht durch. Was tun?', 90, [
  o('Einbahnregelung einführen und Posten an die Einfahrt', 'Einbahn gilt, Posten steht.', 3, [['tempo', 0.95, 200]], 'Die Rettungsmittel rollen jetzt ohne Gegenverkehr.'),
  o('Abschleppen der Privatfahrzeuge über die Polizei', 'Polizei räumt die Zufahrt.', 1, [['vertrauen', -5], ['tempo', 0.95, 300]]),
  o('RTW soll außen warten, Trage wird getragen', 'Tragen zu Fuß.', 0, [['belastung', 12], ['tempo', 0.88, 420]]),
  o('Jeder sucht sich selbst einen Weg', 'Selber schauen.', -3, [['tempo', 0.8, 420]], 'Zwei Fahrzeuge stehen sich Nase an Nase gegenüber.'),
]);
e(1, 'S3', [120, 2400], 1.3, (s, l) => gef(s, l, 'feuer') || gef(s, l, 'gas'), 'Gruppenführer', 'Rückzug befehlen?', 'Die Lage verschlechtert sich schnell, ich habe noch einen Trupp drin. Ich kann noch zwei Minuten versuchen oder sofort raus.', 90, [
  o('Sofortiger Rückzug, Signal an alle', 'Rückzug, sofort raus.', 3, [['belastung', -5], ['tempo', 0.9, 240]], 'Der Trupp ist vollzählig draußen.'),
  o('Sie sollen selbst entscheiden', 'Lage vor Ort entscheidet.', 0, [['belastung', 5]]),
  o('Zwei Minuten noch, dann raus', 'Zwei Minuten, dann Schluss.', -2, [['belastung', 18]], 'Ein Truppmann meldet Atemluft fast leer.'),
]);
e(1, 'S3', [300, 7200], 1.6, (s, l) => P(l) >= 6 || (l?.manv && P(l) >= 4), 'Leitender Notarzt', 'Klinikverteilung', 'Die nächste Klinik ist mit drei Patienten schon voll belegt. Sollen wir weiter dorthin fahren oder auf die anderen Häuser verteilen?', 150, [
  o('Gleichmäßig auf mehrere Kliniken verteilen, auch weiter weg', 'Verteilung über die Leitstelle.', 3, [['lager', 'sprit', -10], ['tempo', 0.96, 400]], 'Die Kliniken melden stabile Aufnahmekapazität.'),
  o('Schwerstverletzte nah, Leichtverletzte in entfernte Häuser', 'Rot nah, Grün weit.', 2, [['lager', 'sprit', -8]]),
  o('Jeder fährt zum vertrauten Haus', 'Fahrer entscheiden.', -1, [['netz', 0.1, 300]]),
  o('Alles in die nächste Klinik', 'Nächstes Haus.', -3, [['verschlechtern', 3], ['vertrauen', -5]], 'Die Notaufnahme staut sich, ein Fahrzeug steht vor der Tür.'),
]);
e(1, 'S3', [300, 7200], 1.5, (s, l) => P(l) >= 3 && da(s, l, 'hiorg') > 0, 'RTW-Besatzung', 'Notarztbegleitung', 'Patient kritisch, aber gerade stabil. Soll der Notarzt mitfahren oder hier bei der Ablage bleiben?', 100, [
  o('Notarzt begleitet, Ersatzarzt nachfordern', 'Begleitet, Ersatz kommt.', 2, [['alarm', ['NEF']], ['stabilisieren', 1]]),
  o('Notarzt entscheidet nach eigener Einschätzung', 'Arzt entscheidet.', 0, []),
  o('Ohne Arzt transportieren, Arzt bleibt an der Ablage', 'Ohne Arzt los.', 1, [['tempo', 1.05, 300]]),
  o('Transport zurückstellen, bis alle versorgt sind', 'Warten mit dem Transport.', -2, [['verschlechtern', 2]]),
]);
e(1, 'S3', [300, 7200], 1.4, (s, l) => P(l) >= 4, 'Fahrer KTW-B', 'KTW-B doppelt belegen', 'Wir haben zwei Tragen. Sollen wir zwei Patienten der gelben Kategorie zusammen mitnehmen oder einzeln fahren?', 120, [
  o('Zwei stabile Gelbe zusammen in dieselbe Klinik', 'Doppelbelegung, gleiches Haus.', 2, [['tempo', 1.08, 600]]),
  o('Doppelt, aber nur wenn die Klinik beide aufnimmt', 'Erst Klinik fragen, dann doppelt.', 3, [['tempo', 1.05, 600], ['netz', 0.05, 200]], 'Die Klinik bestätigt beide Aufnahmen.'),
  o('Ein Roter und ein Gelber gemeinsam', 'Rot und Gelb zusammen.', -3, [['verschlechtern', 1]], 'Der rote Patient braucht die ganze Aufmerksamkeit der Besatzung.'),
  o('Jeden Patienten einzeln fahren', 'Einzeltransporte.', 0, [['lager', 'sprit', -10], ['tempo', 0.93, 600]]),
]);
e(1, 'S3', [120, 5400], 1.6, (s, l) => off(s, l) >= 3, 'Sichtungsteam', 'Rot vor Gelb?', 'Ein Gelber jammert lautstark und seine Angehörigen machen Druck, ein Roter liegt still daneben. Wer kommt als nächstes dran?', 90, [
  o('Rot zuerst, den Gelben ruhig erklären und überwachen', 'Rot zuerst.', 3, [['stabilisieren', 1], ['vertrauen', -2]]),
  o('Zweites Team für den Gelben abstellen und den Roten behandeln', 'Zwei Teams parallel.', 2, [['lager', 'verband', -10], ['belastung', 8], ['stabilisieren', 1]]),
  o('In Reihenfolge des Eintreffens', 'Wer zuerst kam.', -1, []),
  o('Den Lauten zuerst, damit Ruhe einkehrt', 'Erst der Laute.', -3, [['verschlechtern', 1], ['vertrauen', -4]], 'Der rote Patient verschlechtert sich unbemerkt.'),
]);
e(1, 'S3', [120, 3600], 1.0, (s, l) => B(l) > 0, 'Betreuer', 'Kinder und Eltern trennen?', 'Das verletzte Kind muss in die Kinderklinik, die Mutter hat selbst Prellungen. Fahren sie zusammen?', 100, [
  o('Gemeinsam transportieren, Mutter mitversorgen', 'Beide in ein Fahrzeug.', 2, [['tempo', 0.96, 300], ['vertrauen', 3]]),
  o('Kind zuerst, Mutter mit dem nächsten Fahrzeug ins gleiche Haus', 'Mutter folgt ins gleiche Haus.', 2, [['lager', 'sprit', -5]]),
  o('Zuweisung allein nach medizinischem Bedarf ohne Absprache', 'Getrennt nach Bedarf.', -2, [['vertrauen', -6]], 'Die Mutter will die Versorgung verlassen, um das Kind zu suchen.'),
  o('Kind einer Betreuerin anvertrauen und Mutter benachrichtigen', 'Betreuerin begleitet.', 0, []),
]);
e(2, 'S3', [300, 3600], 1.2, (s, l) => P(l) >= 4 || fest(s), 'Pilot RTH', 'Landeplatz nahe Zelten', 'Ich sehe als Landefläche nur die Wiese direkt neben euren Zelten. Sollen wir dort landen oder weiter weg?', 100, [
  o('Landen auf dem Sportplatz, RTW übernimmt den Zubringer', 'Ihr landet am Sportplatz, RTW holt ab.', 3, [['tempo', 0.95, 300]], 'Der Hubschrauber steht sicher, der Zubringer rollt.'),
  o('Wiese nutzen, vorher Zelte sichern und Umkreis räumen', 'Wiese, wir sichern.', 1, [['tempo', 0.9, 420], ['lager', 'akku', -3]]),
  o('Sofort auf der Wiese landen', 'Landung frei.', -3, [['patienten', { 3: 2 }], ['vertrauen', -6]], 'Der Rotorwind reißt ein Zelt los.'),
  o('Hubschrauber abdrehen, bodengebunden transportieren', 'Wir verzichten auf den Heli.', 0, [['lager', 'sprit', -5]]),
]);
e(2, 'S3', [200, 3600], 0.9, (s, l) => l?.manv && K(l) >= 4, 'Gruppenführer', 'Ablage verlegen?', 'Die Patientenablage liegt am Hang in praller Sonne. Verlegen kostet Zeit, hier bleiben kostet Kraft.', 150, [
  o('Jetzt verlegen, in den Schatten neben die Zufahrt', 'Verlegung läuft.', 2, [['tempo', 0.82, 420], ['belastung', -8], ['stabilisieren', 1]]),
  o('Hier bleiben, Sonnenschutz aufbauen', 'Schutz kommt, bleiben.', 1, [['tempo', 0.95, 200]]),
  o('Alles so lassen', 'Bleibt so.', -2, [['verschlechtern', 2], ['belastung', 8]]),
]);
e(1, 'S3', [180, 3600], 1.0, (s, l) => off(s, l) > 1 && !hat(s, l, 'bhp'), 'OrgL', 'Behandlungsplatz aufbauen?', 'Sollen wir einen Behandlungsplatz aufbauen oder die Verletzten direkt aus der Ablage transportieren?', 150, [
  o('Behandlungsplatz aufbauen, wir haben genügend Zeit', 'Behandlungsplatz wird aufgebaut.', 1, [['alarm', ['WLF_MANV', 'MTWSAN']], ['tempo', 0.92, 600]]),
  o('Direkttransport, Ablage als Zwischenstation', 'Direkt aus der Ablage.', 1, [['netz', 0.05, 300], ['tempo', 1.07, 400]]),
  o('Alles gleichzeitig starten', 'Beides parallel.', -1, [['belastung', 15], ['tempo', 0.88, 420]]),
  o('Lage beurteilen: Aufbau erst ab Zahl und Transportwartezeit', 'Wir bewerten nach Zahl und Wartezeit.', 2, [['tempo', 0.97, 200]]),
]);
e(3, 'S3', [600, 99999], 0.8, (s, l) => da(s, l, 'thw') > 0 || gef(s, l, 'feuer'), 'THW-Fachberater', 'Trümmer räumen', 'Wir könnten die Trümmer maschinell räumen, das ginge schneller. Es ist aber noch unklar, ob jemand darunter liegt.', 150, [
  o('Erst mit Hunden und Horchen absuchen, dann räumen', 'Absuchen vor Räumen.', 3, [['alarm', ['HUND']], ['tempo', 0.88, 420]]),
  o('Manuell räumen und parallel rufen', 'Von Hand räumen.', 1, [['belastung', 12], ['tempo', 0.92, 420]]),
  o('Mit dem Bagger sofort loslegen', 'Räumen.', -3, [['verschlechtern', 2], ['vertrauen', -8]], 'Ein Rufen unter den Trümmern wird erst spät gehört.'),
  o('Räumung zurückstellen, bis Vermisstenlage klar ist', 'Zurückstellen.', 0, []),
]);
e(2, 'S3', [200, 3600], 0.8, (s, l) => grp(l, 'Technische Hilfe') && off(s, l) > 0, 'Rettungstrupp', 'Sofortrettung?', 'Die eingeklemmte Person wird unruhiger. Schonende Rettung dauert zwanzig Minuten, Sofortrettung geht in fünf.', 90, [
  o('Nach Rücksprache mit dem Notarzt entscheiden', 'Erst Notarzt fragen.', 3, [['stabilisieren', 1], ['tempo', 0.97, 120]]),
  o('Sofortrettung, Zustand ist wichtiger als Schonung', 'Sofortrettung.', 1, [['tempo', 1.15, 180], ['verschlechtern', 1]]),
  o('Schonend weiter, Rettung nach Plan', 'Schonend weiter.', 1, []),
  o('Person selbst mithelfen und herausziehen lassen', 'Sie soll mithelfen.', -3, [['verschlechtern', 2]]),
]);
e(3, 'S3', [900, 99999], 0.7, (s, l) => K(l) >= 6, 'Zugführer', 'Kräfte freisetzen', 'Bei uns ist es ruhig, der Nachbarkreis hätte gerade dringend Kräfte nötig. Geben wir ein Fahrzeug ab?', 150, [
  o('Ein Fahrzeug abgeben und Reserve am Bereitstellungsraum halten', 'Ein Fahrzeug geht, Reserve bleibt.', 2, [['vertrauen', 4], ['belastung', 3]]),
  o('Nichts abgeben, bevor die Einsatzstelle geräumt ist', 'Wir behalten alles.', 0, []),
  o('Alles abgeben, was nicht gerade arbeitet', 'Alle gehen.', -2, [['tempo', 0.85, 600]]),
  o('Erst nach Lagebild der Leitstelle und Risikoabschätzung', 'Nach Abstimmung.', 1, [['netz', 0.05, 200]]),
]);

// ---------------- S4 Versorgung ----------------
e(1, 'S4', [120, 3600], 1.6, (s, l) => l?.manv || P(l) >= 5, 'Sichtungsteam', 'Anhängekarten fehlen', 'Uns gehen die Patientenanhängekarten aus. Was nehmen wir stattdessen?', 100, [
  o('Karten vom nächsten ELW und GW-San holen lassen', 'Melder holt Karten.', 2, [['tempo', 0.95, 200]]),
  o('Kategorie mit Klebeband und Stift markieren', 'Behelfsmarkierung.', 0, [['tempo', 1.02, 300]]),
  o('Ohne Dokumentation weitersichten', 'Weiter ohne Karten.', -3, [['verschlechtern', 1], ['vertrauen', -4]], 'Zwei Patienten werden doppelt gesichtet.'),
  o('Ersatzblätter nummeriert führen und Liste schreiben', 'Nummerierte Liste anlegen.', 2, [['belastung', 4]]),
]);
e(1, 'S4', [200, 7200], 1.5, (s, l) => lg(s, 'o2') < 50 || P(l) >= 4, 'Helfer Ablage', 'Sauerstoffvorrat niedrig', 'Wir haben nur noch zwei volle Flaschen an der Ablage. Bitte schnell Nachschub oder Anweisung.', 120, [
  o('Nachschub anfordern und bis dahin nur gezielt einsetzen', 'Nachschub kommt, sparsam bleiben.', 2, [['alarm', ['WLF_LOG']], ['lager', 'o2', 30]], 'Der Nachschub ist angekommen.'),
  o('Flaschen aus den anwesenden RTW zusammenziehen', 'Flaschen umverteilen.', 1, [['lager', 'o2', 15], ['tempo', 0.93, 300]]),
  o('Wie gehabt weiter, Nachschub später', 'Später.', -3, [['lager', 'o2', -30], ['verschlechtern', 2]], 'Die letzte Flasche läuft leer.'),
  o('Ärztliche Priorisierung: nur vom Arzt freigegebene Patienten', 'Arzt gibt frei.', 1, [['lager', 'o2', -8]]),
]);
e(1, 'S4', [300, 99999], 1.1, (s) => wet(s, 'schnee', 'regen', 'nebel', 'sturm') || nacht(s), 'Helfer Ablage', 'Decken reichen nicht', 'Die Leute frieren, wir haben zu wenig Decken. Rettungsdecken allein reichen auf dem kalten Boden nicht.', 120, [
  o('Isoliermatten und Wolldecken vom Betreuungsdienst anfordern', 'Decken kommen.', 3, [['alarm', ['GWBT']], ['lager', 'decken', 30], ['stabilisieren', 1]]),
  o('Wärmeraum im nächsten Gebäude öffnen', 'Umzug in den Wärmeraum.', 2, [['tempo', 0.9, 420], ['lager', 'decken', -5]]),
  o('Rettungsdecken verteilen und abwarten', 'Rettungsdecken raus.', 0, [['lager', 'decken', -10]]),
  o('Die Decken nur an Rot, der Rest wartet', 'Nur Rot bekommt Decken.', -2, [['verschlechtern', 2]]),
]);
e(2, 'S4', [900, 99999], 1.2, (s) => lg(s, 'sprit') < 60, 'Maschinist', 'Diesel wird knapp', 'Die Stromerzeuger und Pumpen haben noch eine halbe Stunde. Wie kommen wir an Kraftstoff?', 120, [
  o('Tankwagen und Kanister über Leitstelle anfordern', 'Kraftstoff wird organisiert.', 2, [['lager', 'sprit', 40], ['netz', 0.05, 200]], 'Der Kraftstoff ist eingetroffen.'),
  o('Mit eigenem Fahrzeug Kanister an der Tankstelle holen', 'Fahrer holt Kanister.', 1, [['lager', 'sprit', 20], ['tempo', 0.96, 400]]),
  o('Erst reagieren, wenn die Maschinen ausgehen', 'Abwarten.', -2, [['lager', 'sprit', -30]], 'Der Beleuchtung geht kurz der Saft aus.'),
  o('Nicht zwingende Verbraucher abschalten', 'Verbraucher reduzieren.', 1, [['tempo', 0.95, 600], ['lager', 'sprit', 8]]),
]);
e(1, 'S4', [1200, 99999], 1.0, (s, l) => K(l) >= 4 || B(l) >= 10, 'Betreuungshelfer', 'Verpflegung für alle', 'Die Betroffenen und unsere Leute haben Hunger. Wer versorgt wen?', 150, [
  o('Feldküche des Betreuungsdienstes anfordern', 'Feldküche wird alarmiert.', 2, [['alarm', ['GWBT']], ['lager', 'essen', 40], ['belastung', -8]], 'Die Feldküche gibt die ersten Portionen aus.'),
  o('Lunchpakete vom Großhandel bestellen lassen', 'Pakete werden bestellt.', 1, [['lager', 'essen', 25], ['netz', 0.05, 150]]),
  o('Nur unsere Kräfte versorgen, Betroffene sollen warten', 'Erst die Kräfte.', -2, [['vertrauen', -10], ['lager', 'essen', -10]]),
  o('Essen aus Spenden der Anwohner annehmen', 'Spenden werden angenommen.', 0, [['lager', 'essen', 15], ['vertrauen', 4]]),
]);
e(1, 'S4', [900, 99999], 0.9, (s, l) => wet(s, 'hitze') || B(l) >= 15, 'Betreuungshelfer', 'Trinkwasser ausgehend', 'Unser Trinkwasser ist fast leer, die Schlange wird länger. Brauche Nachschub.', 100, [
  o('Stadtwerke um Standrohr und Zapfstelle bitten', 'Zapfstelle wird angefragt.', 3, [['lager', 'wasser', 40], ['netz', 0.05, 200]], 'Die Zapfstelle ist geprüft und liefert Wasser.'),
  o('Kisten beim Getränkemarkt holen', 'Wir holen Kisten.', 1, [['lager', 'wasser', 20], ['tempo', 0.97, 300]]),
  o('Wasser rationieren, ein Becher pro Person', 'Rationierung.', 0, [['lager', 'wasser', -5], ['vertrauen', -3]]),
  o('Aus dem Löschwasserhydranten ungeprüft ausgeben', 'Wir zapfen den Hydranten.', -3, [['verschlechtern', 2], ['vertrauen', -8]]),
]);
e(2, 'S4', [1500, 99999], 0.8, (s, l) => B(l) >= 10 || fest(s), 'Betreuungshelfer', 'Toiletten fehlen', 'Bei uns stehen viele Menschen ohne Toilette, einige verlassen das Gelände. Wie regeln wir das?', 180, [
  o('Mobile Toiletten über die Kommune bestellen', 'Toiletten werden bestellt.', 2, [['vertrauen', 3], ['netz', 0.05, 150]]),
  o('Auf die Geschäfte der Nachbarschaft verweisen', 'Nachbarschaft verweisen.', 0, []),
  o('Turnhalle mit Sanitäranlagen öffnen', 'Turnhalle wird geöffnet.', 3, [['betroffene', -8], ['tempo', 0.94, 300]], 'Die Halle ist offen, die Schulleitung hat aufgeschlossen.'),
  o('Ist nicht unser Problem', 'Darum kümmern wir uns nicht.', -3, [['vertrauen', -12]]),
]);
e(1, 'S4', [600, 99999], 1.1, (s, l) => B(l) >= 5 && !hat(s, l, 'unterkunft'), 'Ordnungsamt', 'Unterkunft in Turnhalle?', 'Die Schule würde die Turnhalle öffnen, Heizung läuft aber erst in einer Stunde. Nehmen wir das an?', 150, [
  o('Annehmen, Betreuungsdienst bereitet die Halle vor', 'Halle wird vorbereitet.', 3, [['alarm', ['GWBT']], ['lager', 'decken', -15], ['betroffene', -5]], 'Die ersten Betroffenen beziehen die Halle.'),
  o('Erst auf einen geheizten Bus als Zwischenlösung setzen', 'Bus als Wärmeraum.', 2, [['lager', 'sprit', -12]]),
  o('Betroffene sollen bei Bekannten unterkommen', 'Privat unterkommen.', 0, [['vertrauen', -3]]),
  o('Ablehnen, Aufwand zu groß', 'Halle nicht nötig.', -2, [['vertrauen', -8], ['verschlechtern', 1]]),
]);
e(2, 'S4', [600, 99999], 0.8, (s, l) => B(l) >= 3 || K(l) >= 5, 'Führungsassistent', 'Imbiss bietet Essen an', 'Das Schnellrestaurant an der Ecke bietet kostenlos Burger und Kaffee für alle an. Sollen wir zugreifen?', 150, [
  o('Dankend annehmen und über eine feste Ausgabestelle verteilen', 'Annehmen, feste Ausgabe.', 2, [['lager', 'essen', 25], ['belastung', -6]]),
  o('Zurückhaltend ablehnen wegen Vorschriften', 'Danke, aber nein.', 0, []),
  o('Annehmen, Zutaten und Allergene erfragen und dokumentieren', 'Annehmen mit Allergeninfo.', 3, [['lager', 'essen', 25], ['vertrauen', 4], ['tempo', 0.97, 200]]),
  o('Jede Einheit holt sich einzeln etwas ab', 'Holt euch selbst.', -2, [['tempo', 0.88, 500]], 'Fahrzeuge verlassen die Einsatzstelle für Essen.'),
]);
e(2, 'S4', [300, 99999], 0.8, (s, l) => K(l) >= 3, 'Maschinist', 'Stromerzeuger defekt', 'Ein Stromerzeuger springt nicht mehr an. Reparieren wir, tauschen wir oder leihen wir?', 120, [
  o('Kurz selbst prüfen, Fehlersuche höchstens zehn Minuten', 'Zehn Minuten Fehlersuche.', 1, [['tempo', 0.95, 300]]),
  o('Bauhof um ein Leihgerät bitten', 'Bauhof wird gefragt.', 1, [['lager', 'sprit', -5], ['netz', 0.05, 200]]),
  o('Gerät eines anderen Fahrzeugs umsetzen', 'Gerät wird umgesetzt.', 2, [['tempo', 0.97, 240]], 'Das Licht an der Ablage brennt wieder.'),
  o('Gerät weiterlaufen lassen wie es ist', 'Kein Handlungsbedarf.', -2, [['tempo', 0.85, 420]]),
]);
e(1, 'S4', [200, 7200], 1.0, (s, l) => lg(s, 'verband') < 60 || P(l) >= 6, 'Sanitäter', 'Verbandmaterial knapp', 'Verbandpäckchen und Infusionssets werden knapp, wir haben noch Material für drei Patienten. Nachschub?', 100, [
  o('Materialcontainer nachfordern, Vorrat zentral ausgeben', 'Nachschub ist angefordert.', 2, [['alarm', ['WLF_LOG']], ['lager', 'verband', 35]]),
  o('Material aus den anwesenden Fahrzeugen zentral bündeln', 'Fahrzeugmaterial bündeln.', 2, [['lager', 'verband', 20], ['tempo', 0.95, 300]]),
  o('Jedes Team behält, was es hat', 'Jeder für sich.', -1, [['tempo', 0.94, 300]]),
  o('Sparen und nur noch das Nötigste versorgen', 'Nur noch Nötigstes.', -2, [['verschlechtern', 1]]),
]);
e(3, 'S4', [1800, 99999], 0.6, (s, l) => K(l) >= 5, 'Gerätewart', 'Ausrüstung vermisst', 'Ein Funkgerät und ein Satz Tragen sind nicht auffindbar. Suchen wir jetzt oder später?', 180, [
  o('In der Nachbereitung mit Liste suchen', 'Später mit Liste.', 1, []),
  o('Sofort alle Einheiten abfragen', 'Alle melden sich.', 0, [['netz', 0.15, 300]]),
  o('Gezielt letzte Nutzer befragen und Verlust dokumentieren', 'Letzte Nutzer befragen.', 2, [['netz', 0.05, 150]]),
  o('Stillschweigend aus Reserve ersetzen', 'Ersatz aus Reserve.', -2, [['vertrauen', -2], ['lager', 'akku', -10]]),
]);
e(1, 'S4', [0, 99999], 0.9, (s) => wet(s, 'schnee', 'nebel') || wet(s, 'regen'), 'Sanitäter', 'Glätte an der Ablage', 'Der Boden an der Ablage ist rutschig, gerade wäre fast eine Trage gekippt. Was machen wir?', 100, [
  o('Streusalz und Sand beim Bauhof anfordern', 'Bauhof wird angefragt.', 2, [['netz', 0.05, 150]]),
  o('Gehwege mit Matten auslegen', 'Matten werden gelegt.', 2, [['lager', 'decken', -10], ['tempo', 0.97, 200]]),
  o('Ablage in den Hausflur verlegen', 'Ablage zieht um.', 1, [['tempo', 0.85, 420]]),
  o('Vorsichtig weiterarbeiten', 'Vorsicht walten lassen.', -1, [['belastung', 5]]),
]);
e(2, 'S4', [300, 99999], 0.8, (s) => wet(s, 'schnee') || (nacht(s) && wet(s, 'bedeckt', 'regen', 'nebel')), 'Helfer Ablage', 'Unterkühlung droht', 'Mehrere Verletzte liegen auf dem Boden und kühlen aus. Wir haben nur Rettungsdecken und ein paar Matten.', 90, [
  o('Sofort in beheizte Fahrzeuge verteilen', 'In die Fahrzeuge.', 2, [['lager', 'sprit', -15], ['stabilisieren', 2]]),
  o('Rettungsdecken nutzen und Matten darunter legen', 'Decken und Matten.', 1, [['lager', 'decken', -10], ['stabilisieren', 1]]),
  o('Heizung für das Zelt bestellen', 'Zeltheizung kommt.', 2, [['alarm', ['GWSAN']], ['lager', 'sprit', -10]], 'Die Zeltheizung läuft.'),
  o('Warten, der Transport kommt ohnehin gleich', 'Gleich Transport.', -3, [['verschlechtern', 3]]),
]);

// ---------------- S5 Presse und Medien ----------------
e(1, 'S5', [300, 7200], 1.4, (s, l) => medial(s, l) && (P(l) >= 2 || gef(s, l, 'feuer')), 'Absperrposten', 'Presse am Band', 'Zwei Reporter wollen ein Statement und ein Foto von den Verletzten. Was antworte ich?', 120, [
  o('Pressesprecher benennen, Sammelpunkt mit festem Termin', 'Pressesprecher kommt, Sammelpunkt steht.', 3, [['vertrauen', 8]], 'Die Berichterstattung ist sachlich.'),
  o('Sie sollen später noch einmal kommen', 'Bitte später wiederkommen.', 0, []),
  o('Kurz erzählen, was man weiß, mit Zahlen', 'Ich sage, was ich weiß.', -2, [['vertrauen', -6]], 'Eine falsche Opferzahl steht im Netz.'),
  o('Näher heranlassen, damit sie ein gutes Bild bekommen', 'Lasst sie ran.', -3, [['vertrauen', -10], ['belastung', 6]]),
]);
e(1, 'S5', [200, 3600], 1.3, (s, l) => B(l) > 0 || fest(s) || P(l) >= 2, 'Sanitäter', 'Handyvideos der Zuschauer', 'Viele Zuschauer filmen mit dem Handy direkt auf die Verletzten. Was sollen wir tun?', 90, [
  o('Sichtschutz mit Decken aufbauen und Polizei um Platzverweis bitten', 'Sichtschutz kommt, Polizei informiert.', 3, [['vertrauen', 4], ['lager', 'decken', -10], ['tempo', 0.96, 200]]),
  o('Höflich um Unterlassung bitten', 'Bitte nicht filmen.', 1, []),
  o('Weiterarbeiten und ignorieren', 'Einfach weitermachen.', 0, [['vertrauen', -4]]),
  o('Handys selbst abnehmen', 'Wir nehmen die Geräte.', -3, [['vertrauen', -12]], 'Es kommt zu einer lautstarken Auseinandersetzung.'),
]);
e(1, 'S5', [600, 7200], 1.0, (s, l) => medial(s, l) && (l?.manv || P(l) >= 4 || grp(l, 'CBRN', 'Brand')), 'Bürgertelefon', 'Gerüchte im Netz', 'Im Netz heißt es, es habe Tote gegeben und die Luft sei giftig. Die Anrufe häufen sich.', 150, [
  o('Sachliche Kurzmeldung mit gesicherten Fakten herausgeben', 'Meldung geht raus.', 3, [['vertrauen', 10], ['netz', 0.05, 200]], 'Die Anrufzahl geht zurück.'),
  o('Gerüchte nicht kommentieren', 'Keine Stellungnahme.', -1, [['vertrauen', -5]]),
  o('Alles abstreiten, um die Leute zu beruhigen', 'Wir dementieren alles.', -3, [['vertrauen', -14]], 'Die Aussage wird widerlegt, das Vertrauen leidet.'),
  o('Auf Rücksprache mit Leitstelle und Polizei warten', 'Wir stimmen uns erst ab.', 1, [['vertrauen', -2]]),
]);
e(2, 'S5', [600, 7200], 1.0, (s, l) => medial(s, l) && (P(l) >= 3 || B(l) >= 10), 'Führungsassistent', 'Bürgermeister vor Ort', 'Der Bürgermeister steht hinter dem Absperrband und möchte mit nach vorne. Wie verfahren wir?', 150, [
  o('Im Führungsfahrzeug briefen, kein Zutritt zur Gefahrenzone', 'Er bekommt ein Briefing am ELW.', 3, [['vertrauen', 6], ['tempo', 0.97, 200]]),
  o('Sofort zurückschicken', 'Bitte draußen bleiben.', -1, [['vertrauen', -5]]),
  o('Mitnehmen und durch die Einsatzstelle führen', 'Kommen Sie mit.', -2, [['tempo', 0.85, 400], ['belastung', 8]]),
  o('Einen Verbindungsbeamten der Verwaltung benennen', 'Die Verwaltung bekommt eine Kontaktperson.', 2, [['netz', 0.05, 200], ['vertrauen', 4]]),
]);
e(2, 'S5', [600, 7200], 0.9, (s, l) => l?.manv || B(l) >= 10, 'Leitstelle', 'Bürgertelefon einrichten?', 'Die Notrufleitung wird mit Angehörigenfragen blockiert. Richten wir ein Bürgertelefon ein?', 120, [
  o('Ja, Nummer über Warn-App und Rundfunk bekanntgeben', 'Bürgertelefon wird geschaltet.', 3, [['netz', -0.15, 900], ['vertrauen', 6]], 'Die Notrufleitung entlastet sich spürbar.'),
  o('Angehörige an die Polizei verweisen', 'Über die Polizei.', 1, [['vertrauen', -2]]),
  o('Leitstelle soll das nebenbei abwickeln', 'Läuft über die Leitstelle.', 0, [['netz', 0.1, 600]]),
  o('Gar nicht reagieren', 'Keine Auskunft.', -3, [['vertrauen', -12]], 'Angehörige fahren selbst zur Einsatzstelle.'),
]);
e(2, 'S5', [300, 5400], 0.6, (s, l) => medial(s, l) && (P(l) >= 3), 'Sichtungsteam', 'Bekannte Person verletzt', 'Unter den Verletzten ist jemand, den hier viele aus dem Fernsehen kennen. Schaulustige drängen schon.', 100, [
  o('Sichtschutz, keine Namensnennung, Transport wie alle nach Priorität', 'Gleiche Priorität, mit Sichtschutz.', 3, [['vertrauen', 5], ['lager', 'decken', -5]]),
  o('Sie bevorzugt und als Erstes transportieren', 'Die Person zuerst.', -3, [['vertrauen', -10], ['verschlechtern', 1]], 'Andere Verletzte und Angehörige protestieren.'),
  o('Wie alle behandeln, keine besonderen Maßnahmen', 'Ganz normal.', 1, []),
  o('Management der Person telefonisch benachrichtigen', 'Wir rufen das Management an.', -2, [['vertrauen', -6]]),
]);
e(1, 'S5', [400, 7200], 1.1, (s, l) => B(l) > 0 || l?.manv, 'Betreuungsdienst', 'Angehörige suchen', 'Immer mehr Angehörige fragen nach Namen. Wo sollen wir sie sammeln und was dürfen wir sagen?', 150, [
  o('Angehörigensammelstelle abseits, Auskunft nur über die Polizei', 'Sammelstelle wird eingerichtet.', 3, [['alarm', ['GWBT']], ['vertrauen', 6]], 'Die Angehörigen warten ruhig und werden betreut.'),
  o('Angehörige warten an der Absperrung', 'Bitte warten.', -1, [['vertrauen', -4]]),
  o('Namen auf Nachfrage vorlesen', 'Wir lesen Namen vor.', -3, [['vertrauen', -10]], 'Ein Name wird falsch zugeordnet.'),
  o('Liste führen und im Betreuungsraum sammeln, PSNV dazu', 'Liste und PSNV.', 2, [['belastung', -3], ['tempo', 0.96, 300]]),
]);
e(3, 'S5', [900, 99999], 0.7, (s, l) => medial(s, l) && (P(l) >= 2), 'Pressesprecher', 'Interview anfragen', 'Ein Radiosender will ein Liveinterview vom Einsatzleiter, fünf Minuten. Sagen wir zu?', 120, [
  o('Zusagen, sobald die Lage stabil ist, sonst Vertretung', 'Später oder Vertretung.', 2, [['vertrauen', 5]]),
  o('Sofort zusagen', 'Ja, sofort.', -1, [['vertrauen', 3], ['tempo', 0.9, 300]]),
  o('Ablehnen ohne Begründung', 'Nein.', -1, [['vertrauen', -4]]),
  o('Kurzes schriftliches Statement schicken', 'Statement geht raus.', 1, [['vertrauen', 2]]),
]);
e(2, 'S5', [600, 99999], 0.7, (s, l) => B(l) > 0, 'Nachbarn', 'Anwohner verunsichert', 'Die Leute im Nachbarhaus wollen wissen, ob sie heute Nacht noch heim dürfen. Was sagen wir?', 120, [
  o('Feste Infozeiten nennen und ehrlich den offenen Stand erklären', 'Wir informieren jede halbe Stunde.', 3, [['vertrauen', 8]]),
  o('Sagen, dass es bald wieder geht', 'Gleich geht es wieder.', -2, [['vertrauen', -6]], 'Zwei Stunden später warten sie noch immer.'),
  o('Keine Aussage ohne Freigabe', 'Kommen Sie später wieder.', 0, [['vertrauen', -3]]),
]);
e(3, 'S5', [900, 99999], 0.6, (s, l) => l?.manv, 'Führungsassistent', 'Fotos der Kräfte', 'Ein Helfer will Einsatzfotos für die Vereinsseite machen. Erlauben wir das?', 180, [
  o('Nur Dokumentation durch benannte Person ohne Patientenbilder', 'Nur benannte Person, keine Patienten.', 3, [['vertrauen', 2]]),
  o('Nach eigenem Ermessen', 'Mach mal, aber vorsichtig.', -1, [['vertrauen', -3]]),
  o('Generelles Fotoverbot für alle Einsatzkräfte', 'Keine Fotos.', 1, []),
  o('Ja, gern auch mit Verletzten im Hintergrund', 'Kein Problem.', -3, [['vertrauen', -14]], 'Das Bild verbreitet sich, die Betroffenen beschweren sich.'),
]);
e(2, 'S5', [300, 7200], 0.7, (s, l) => B(l) > 0, 'Betreuungsdienst', 'Sprachbarriere', 'Eine Familie versteht kein Deutsch und wird unruhig. Wir wissen nicht, wer noch fehlt.', 120, [
  o('Sprachmittler über Leitstelle oder Dolmetscherdienst holen', 'Sprachmittler wird organisiert.', 3, [['vertrauen', 5], ['netz', 0.05, 200]], 'Die Familie meldet, ein Kind fehlt noch.'),
  o('Zeigetafeln und Bildkarten nutzen', 'Mit Bildkarten.', 2, [['tempo', 0.97, 200]]),
  o('Mit Übersetzungs-App der Helfer versuchen', 'Wir probieren die App.', 1, [['lager', 'akku', -5]]),
  o('Lauter und langsamer reden', 'Wir reden deutlicher.', -2, [['vertrauen', -5], ['belastung', 4]]),
]);
e(2, 'S5', [300, 99999], 0.6, (s, l) => B(l) > 0 || P(l) >= 2, 'Sanitäterin', 'Religiöse Bedürfnisse', 'Eine verletzte Frau möchte nur von einer Frau untersucht werden. Es sind gerade nur Männer frei.', 100, [
  o('Sobald möglich eine Kollegin holen, bis dahin mit Sichtschutz', 'Kollegin wird geholt.', 2, [['tempo', 0.95, 250], ['vertrauen', 4]]),
  o('Dringliches sofort versorgen, Wünsche erklären und dabei achten', 'Dringendes zuerst, mit Rücksicht.', 3, [['vertrauen', 3], ['stabilisieren', 1]]),
  o('Darauf kann keine Rücksicht genommen werden', 'Das geht nicht.', -3, [['vertrauen', -8]]),
  o('Sie warten lassen, bis Personal da ist', 'Bitte warten.', -1, [['verschlechtern', 1]]),
]);
e(2, 'S5', [300, 99999], 0.6, (s, l) => B(l) > 0, 'Betreuungsdienst', 'Gehörlose Betroffene', 'Zwei Betroffene sind gehörlos und bekommen unsere Durchsagen nicht mit. Wie informieren wir sie?', 150, [
  o('Schriftliche Infos und eine feste Ansprechperson', 'Zettel und Ansprechperson.', 3, [['vertrauen', 4]]),
  o('Gebärdendolmetscher anfordern', 'Dolmetscher wird angefragt.', 2, [['netz', 0.05, 150], ['vertrauen', 3]]),
  o('Ein Angehöriger soll das übernehmen', 'Die Familie übersetzt.', 0, []),
  o('Nichts extra, sie sehen ja, was passiert', 'Läuft schon.', -3, [['vertrauen', -8]]),
]);

// ---------------- S6 Information und Kommunikation ----------------
e(1, 'S6', [300, 7200], 1, grossfunk, 'Funktisch', 'Funkkreis überlastet', 'Der Funkkreis ist komplett voll, wichtige Meldungen gehen unter. Was machen wir?', 100, [
  o('Zweite Rufgruppe für die Abschnitte einrichten', 'Neue Gruppe für Abschnitte.', 3, [['netz', -0.25, 1200], ['tempo', 0.96, 200]], 'Der Funkverkehr ist wieder verständlich.'),
  o('Funkdisziplin anmahnen: nur dringende Meldungen', 'Funkdisziplin, bitte kurz.', 1, [['netz', -0.1, 600]]),
  o('Weiterlaufen lassen', 'Kein Eingriff.', -2, [['netz', 0.2, 600]]),
  o('Kurze Meldungen an Melder übergeben', 'Melder übernehmen Routine.', 2, [['netz', -0.15, 900], ['belastung', 4]]),
]);
e(2, 'S6', [200, 7200], 1.1, (s, l) => K(l) >= 7 || !!l?.manv, 'Führungsassistent', 'DMO oder Netz?', 'An der Einsatzstelle reicht Direktbetrieb. Wollen wir für den Nahbereich eine DMO-Rufgruppe öffnen?', 150, [
  o('Ja, DMO für die Trupps, TMO nur für die Führung', 'DMO für die Trupps.', 3, [['netz', -0.2, 900]]),
  o('Alle bleiben im Netzbetrieb', 'Netzbetrieb bleibt.', 0, [['netz', 0.05, 600]]),
  o('Jede Einheit wählt selbst', 'Freie Wahl.', -3, [['netz', 0.1, 600], ['tempo', 0.88, 400]], 'Zwei Trupps erreichen sich nicht mehr.'),
  o('Rufgruppen wechseln, sobald Melder alle informiert haben', 'Wechsel nach Melder.', 2, [['netz', -0.12, 900], ['tempo', 0.95, 240]]),
]);
e(1, 'S6', [120, 5400], 1.2, (s, l) => da(s, l, 'pol') > 0 && (da(s, l, 'fw') + da(s, l, 'hiorg') > 0), 'Polizei', 'Verbindungsbeamter?', 'Eure Rufgruppe hören wir nicht. Sollen wir euch einen Verbindungsbeamten ans Führungsfahrzeug stellen?', 120, [
  o('Ja, sofort an den ELW', 'Ja, schickt ihn zum ELW.', 3, [['netz', -0.1, 900], ['tempo', 1.05, 600]], 'Der Verbindungsbeamte ist am ELW, Absprachen laufen direkt.'),
  o('Absprachen nur bei Bedarf per Handy', 'Wir rufen bei Bedarf an.', 0, [['netz', 0.05, 300]]),
  o('Nicht nötig, wir haben genug Leute', 'Brauchen wir nicht.', -2, [['tempo', 0.92, 600]]),
  o('Gemeinsame Lagebesprechung alle zwanzig Minuten', 'Feste Besprechungen.', 1, [['tempo', 0.98, 600], ['vertrauen', 2]]),
]);
e(1, 'S6', [200, 7200], 1.2, (s, l) => B(l) > 0 || fest(s) || l?.manv, 'Führungsassistent', 'Mobilfunk überlastet', 'Das Handynetz ist völlig überlastet, die Kliniken erreiche ich nicht mehr. Ausweichweg?', 100, [
  o('Voranmeldung der Kliniken über die Leitstelle per Funk', 'Über die Leitstelle.', 2, [['netz', 0.1, 600]]),
  o('Weiter probieren, irgendwann klappt es', 'Ich versuche es weiter.', -2, [['tempo', 0.9, 400]]),
  o('Melder mit Liste zur Leitstelle schicken', 'Melder fährt.', 1, [['tempo', 0.95, 300], ['lager', 'sprit', -5]]),
  o('Festnetz im nahen Gebäude nutzen', 'Festnetz im Haus nutzen.', 3, [['netz', -0.05, 600]], 'Die Kliniken sind jetzt zuverlässig erreichbar.'),
]);
e(2, 'S6', [120, 7200], 1.0, (s, l) => grp(l, 'Brand', 'Technische Hilfe') || nacht(s), 'Trupp im Keller', 'Funkloch', 'Wir haben unten keinen Empfang mehr und hören euch nur abgehackt. Wie halten wir Verbindung?', 90, [
  o('Sicherungstrupp als Funkbrücke an der Treppe', 'Funkbrücke wird gesetzt.', 3, [['tempo', 0.96, 300]]),
  o('Melder pendelt zwischen Trupp und Führung', 'Melder wird eingesetzt.', 2, [['belastung', 4], ['tempo', 0.94, 300]]),
  o('Trupp arbeitet bis zur Rückkehr ohne Verbindung weiter', 'Weiterarbeiten.', -3, [['belastung', 15]], 'Ein Lagewechsel erreicht den Trupp nicht.'),
  o('Trupp bitte rauskommen, bis die Verbindung steht', 'Kommt hoch.', 1, [['tempo', 0.88, 300]]),
]);
e(1, 'S6', [600, 99999], 1.3, (s) => lg(s, 'akku') < 60, 'Funkwart', 'Akkus leer', 'Die ersten Funkgeräte melden leere Akkus. Haben wir Ersatz oder Ladegeräte?', 120, [
  o('Ersatzakkus vom ELW ausgeben, Ladestation aufbauen', 'Ladestation steht.', 3, [['lager', 'akku', 40], ['tempo', 0.97, 240]], 'Alle Geräte sind wieder einsatzbereit.'),
  o('Pro Trupp nur noch ein Funkgerät', 'Nur ein Gerät pro Trupp.', 0, [['netz', -0.05, 600]]),
  o('Geräte im Fahrzeug laden lassen', 'Laden in den Fahrzeugen.', 1, [['lager', 'akku', 15], ['lager', 'sprit', -4]]),
  o('Ohne Funk weiter und Meldungen rufen', 'Ohne Funk.', -3, [['tempo', 0.82, 600]]),
]);
e(2, 'S6', [300, 7200], 0.9, (s, l) => K(l) >= 6, 'Führungsassistent', 'Melder einsetzen', 'Die Abschnitte schreien sich gegenseitig auf Funk nieder. Setze ich einen Melder ein?', 120, [
  o('Ja, Melder für schriftliche Aufträge zwischen Abschnitten', 'Melder übernimmt Aufträge.', 2, [['netz', -0.12, 900]]),
  o('Funksprechprobe und Rufnamenliste verteilen', 'Rufnamenliste kommt.', 2, [['netz', -0.08, 900], ['tempo', 0.98, 200]]),
  o('Nein, Funk ist schneller', 'Nur Funk.', -1, [['netz', 0.1, 600]]),
  o('Jeder spricht wann er will', 'Keine Regeln.', -3, [['netz', 0.25, 600], ['belastung', 6]]),
]);
e(3, 'S6', [900, 99999], 0.8, (s, l) => K(l) >= 5, 'Funktisch', 'Funktagebuch', 'Ich komme mit dem Mitschreiben nicht nach, es fehlen Zeiten. Verzichten wir aufs Tagebuch?', 150, [
  o('Zweite Person zum Protokollieren abstellen', 'Protokoll wird zu zweit geführt.', 3, [['tempo', 0.98, 300], ['vertrauen', 2]]),
  o('Nur wichtige Entscheidungen festhalten', 'Nur das Wichtige.', 1, []),
  o('Tagebuch später aus dem Gedächtnis schreiben', 'Nachtragen.', -2, [['vertrauen', -4]]),
  o('Tagebuch ganz einstellen', 'Kein Protokoll.', -3, [['vertrauen', -8]]),
]);
e(3, 'S6', [600, 99999], 0.7, (s, l) => l?.manv || grp(l, 'Unwetter', 'Wasser'), 'Leitstelle', 'Zweite Leitstellenlinie', 'Hier laufen parallel viele Anrufe auf. Schickt uns bitte nur noch Sammelmeldungen.', 150, [
  o('Feste Sammelmeldung alle zehn Minuten', 'Sammelmeldung alle zehn Minuten.', 3, [['netz', -0.15, 900]]),
  o('Weiter wie bisher jede Kleinigkeit melden', 'Wie gehabt.', -2, [['netz', 0.2, 600]]),
  o('Nur Lageänderungen melden', 'Nur Änderungen.', 2, [['netz', -0.1, 900]]),
  o('Leitstelle selbst anrufen lassen', 'Ruft bei Bedarf an.', 0, []),
]);
e(2, 'S6', [200, 5400], 0.8, (s, l) => B(l) > 0 || P(l) >= 3, 'Funktisch', 'Namen über Funk', 'Ein Trupp nennt gerade Namen und Diagnosen offen über Funk. Unterbinden wir das?', 90, [
  o('Sofort Funkdisziplin, nur Kategorie und Nummern', 'Keine Namen über Funk.', 3, [['vertrauen', 4]]),
  o('Nach dem Einsatz ansprechen', 'Später besprechen.', -1, [['vertrauen', -2]]),
  o('Ist ja Digitalfunk, das hört keiner', 'Kein Problem.', -3, [['vertrauen', -6]]),
  o('Patientendaten nur noch schriftlich per Melder übergeben', 'Daten nur schriftlich.', 2, [['tempo', 0.95, 400], ['netz', -0.08, 600]]),
]);
e(3, 'S6', [300, 7200], 0.7, (s, l) => da(s, l, 'thw') > 0 || K(l) >= 8, 'Zugtruppführer', 'Rufnamen verwechselt', 'Zwei Einheiten benutzen denselben Kurzrufnamen, Aufträge gehen an die falsche. Wie lösen wir das?', 120, [
  o('Vollständige Rufnamen mit Organisation verlangen', 'Ab sofort volle Rufnamen.', 2, [['netz', 0.05, 600], ['tempo', 1.04, 600]]),
  o('Kommunikationsplan neu ausgeben', 'Neuer Plan kommt.', 2, [['tempo', 0.96, 240]]),
  o('Das gibt sich', 'Wird schon.', -2, [['tempo', 0.9, 600]]),
]);
e(1, 'S6', [0, 600], 1.0, immer, 'Leitstelle', 'Rufgruppe zuweisen', 'Für diesen Einsatz können wir Ihnen eine eigene Rufgruppe zuweisen. Wollen Sie sie sofort haben?', 120, [
  o('Ja, sofort und alle anfahrenden Kräfte informieren', 'Ja, Rufgruppe bitte.', 3, [['netz', -0.2, 1800]]),
  o('Vorerst im Anrufkanal bleiben', 'Wir bleiben vorerst.', 0, [['netz', 0.05, 600]]),
  o('Jeder bleibt, wo er ist', 'Kein Wechsel.', -2, [['netz', 0.15, 900]]),
  o('Sobald der ELW steht, umstellen', 'Umstellung mit dem ELW.', 1, [['netz', -0.1, 1200]]),
]);
e(2, 'S6', [200, 7200], 0.8, (s, l) => wet(s, 'sturm', 'regen', 'schnee'), 'Funkwart', 'Antenne ausgefallen', 'Am ELW hat die Böe die Zusatzantenne beschädigt, der Empfang ist schlecht. Umsetzen?', 120, [
  o('ELW an einen höheren Standort verlegen', 'ELW wird versetzt.', 2, [['netz', -0.15, 1200], ['tempo', 0.93, 300]]),
  o('Ersatzantenne von einem anderen Fahrzeug holen', 'Ersatz wird geholt.', 2, [['netz', -0.1, 900], ['belastung', 4]]),
  o('Handfunkgeräte mit Melder als Relais', 'Relais über Handfunk.', 1, [['netz', 0.05, 600]]),
  o('Mit schlechtem Empfang weiter', 'Muss gehen.', -2, [['netz', 0.2, 900]]),
]);

// ---------------- Veranstaltungen, Betreuung, PSNV, Sonderthemen ----------------
e(1, 'S3', [0, 99999], 2.0, (s) => fest(s), 'Veranstalter', 'Einlassstopp?', 'Vor der Hauptbühne ist es sehr eng, am Einlass warten noch hunderte. Sollen wir den Einlass stoppen?', 90, [
  o('Sofort stoppen und per Lautsprecher um Geduld bitten', 'Einlassstopp, Durchsage folgt.', 3, [['vertrauen', -3], ['betroffene', -10]]),
  o('Langsam dosiert weiter einlassen', 'Nur noch dosiert.', 1, [['vertrauen', 1]]),
  o('Erst mal weiter beobachten', 'Wir schauen.', -1, [['patienten', { 3: 2 }]]),
  o('Alle reinlassen, sonst gibt es Ärger', 'Durchlassen.', -3, [['patienten', { 2: 3, 3: 4 }], ['vertrauen', -10]], 'Vor der Bühne kollabieren mehrere Besucher.'),
]);
e(1, 'S3', [300, 99999], 1.3, (s) => fest(s), 'Sanitätstrupp', 'Alkoholisierte Gruppe', 'Eine Gruppe ist stark betrunken, einer kann nicht mehr stehen, die anderen wollen ihn selbst mitnehmen.', 100, [
  o('Zur Ablage bringen, Freunde mitkommen lassen', 'Bringt ihn zur Ablage.', 2, [['patienten', { 3: 1 }], ['belastung', 3]]),
  o('Freunden mitgeben mit Verhaltenshinweisen', 'Freunde übernehmen.', -2, [['vertrauen', -3]], 'Er wird eine halbe Stunde später bewusstlos gemeldet.'),
  o('Polizei und Ordner dazuholen', 'Polizei kommt dazu.', 1, [['alarm', ['FUSTW']], ['vertrauen', -2]]),
  o('Vor Ort überwachen und Trage holen', 'Trage kommt.', 2, [['tempo', 0.95, 300], ['patienten', { 2: 1 }]]),
]);
e(1, 'S3', [0, 99999], 1.6, (s) => fest(s) && wet(s, 'hitze', 'heiter'), 'Sanitätsdienst', 'Kreislauffälle häufen', 'In der letzten Viertelstunde kamen sechs Kreislauffälle. Die Sonne brennt, Schatten gibt es kaum.', 120, [
  o('Wassersprüher der Feuerwehr und Schattenzelte aufstellen', 'Kühlung wird aufgebaut.', 3, [['alarm', ['LF10', 'GWSAN']], ['lager', 'wasser', -10], ['vertrauen', 6]], 'Die Zahl der Kreislauffälle geht zurück.'),
  o('Nur mehr Personal in die Zelte', 'Mehr Personal.', 0, [['alarm', ['MTWSAN']]]),
  o('Gratis Wasser ausgeben und Durchsagen machen', 'Wasser und Durchsagen.', 2, [['lager', 'wasser', -25], ['vertrauen', 4]]),
  o('Auf kühleres Wetter am Abend warten', 'Wird schon.', -3, [['patienten', { 2: 3, 3: 4 }]]),
]);
e(1, 'S4', [0, 99999], 1.2, (s) => fest(s) && (wet(s, 'hitze', 'heiter') || lg(s, 'wasser') < 60), 'Ordnerdienst', 'Wasserausgabe am Stand', 'Die Stände wollen für jeden Becher Geld, die Leute stehen lange an und es wird aggressiv.', 120, [
  o('Mit Veranstalter eine kostenlose Wasserstelle vereinbaren', 'Wasserstelle wird eingerichtet.', 3, [['lager', 'wasser', -15], ['vertrauen', 8]]),
  o('Wasser aus unseren Vorräten ausgeben', 'Aus unseren Vorräten.', 1, [['lager', 'wasser', -30], ['vertrauen', 4]]),
  o('Veranstalter soll das selbst regeln', 'Sache des Veranstalters.', -1, [['vertrauen', -4]]),
  o('Ordner sollen Drängler zurückschicken', 'Ordner regeln das.', -2, [['vertrauen', -8], ['patienten', { 3: 2 }]]),
]);
e(1, 'S3', [0, 99999], 1.0, (s) => fest(s), 'Sanitätstrupp', 'Verdacht auf Drogen', 'Mehrere junge Leute wirken verwirrt, angeblich gab es eine unbekannte Pille. Was melden wir weiter?', 100, [
  o('Notarzt nachfordern und Polizei informieren, ohne Strafverfolgungsdruck', 'Notarzt kommt, Polizei informiert.', 3, [['alarm', ['NEF']], ['stabilisieren', 1]]),
  o('Nur überwachen und abwarten', 'Wir beobachten.', 0, [['verschlechtern', 1]]),
  o('Veranstalter soll auf der Bühne warnen', 'Durchsage zur Pille.', 2, [['vertrauen', 3], ['tempo', 0.97, 200]]),
  o('Verschweigen, um keine Panik zu machen', 'Nicht weitergeben.', -3, [['patienten', { 1: 1, 2: 2 }], ['vertrauen', -8]]),
]);
e(1, 'S3', [0, 99999], 1.1, (s) => fest(s), 'Technikleiter', 'Problem an der Bühne', 'An der Seitenbühne wackelt ein Lautsprecherturm, wir wollen weiterspielen. Sehen Sie das als Gefahr?', 90, [
  o('Bereich sofort sperren und Statik prüfen lassen', 'Sperren und prüfen.', 3, [['vertrauen', 2], ['betroffene', -5]]),
  o('Konzert unterbrechen und Fläche räumen', 'Unterbrechung.', 2, [['vertrauen', -5], ['betroffene', -15]]),
  o('Technik soll es im Auge behalten', 'Ihr beobachtet.', -1, []),
  o('Weiterspielen, die Stimmung ist gut', 'Weitermachen.', -3, [['patienten', { 1: 1, 2: 2 }]], 'Ein Lautsprecher stürzt neben der Menge ab.'),
]);
e(1, 'S3', [0, 99999], 1.4, (s) => fest(s), 'Ordnerdienst', 'Kind vermisst', 'Eine Mutter sucht ihr sechsjähriges Kind, seit zwanzig Minuten weg. Was soll ich tun?', 100, [
  o('Beschreibung an alle Streifen, Sammelpunkt am Info-Stand', 'Alle Streifen informiert.', 2, [['netz', 0.1, 300]]),
  o('Zuerst die Mutter an die Polizei verweisen', 'Wenden Sie sich an die Polizei.', 0, []),
  o('Beschreibung sofort weitergeben, Polizei und Bühnendurchsage', 'Suche läuft mit Polizei und Durchsage.', 3, [['netz', 0.1, 300], ['tempo', 0.95, 300]], 'Das Kind wurde am Spielzelt gefunden.'),
  o('Erst abwarten, Kinder tauchen oft wieder auf', 'Warten Sie noch.', -3, [['vertrauen', -12]]),
]);
e(2, 'S3', [0, 99999], 0.9, (s) => fest(s), 'Ordnerdienst', 'Zaun wird gedrückt', 'Am Bauzaun drängen Leute und er kippt schon nach innen. Wir sind nur zu zweit hier.', 90, [
  o('Zaun gezielt öffnen und Menschen ableiten', 'Zaun öffnen und ableiten.', 2, [['betroffene', 10], ['vertrauen', 2]]),
  o('Mehr Ordner und Polizei an den Zaun', 'Verstärkung kommt.', 2, [['alarm', ['FUSTW']], ['netz', 0.05, 200]]),
  o('Gegenhalten und Zaun zusätzlich verankern', 'Zaun verstärken.', -1, [['belastung', 8], ['patienten', { 3: 2 }]]),
  o('Ignorieren, der Zaun hält', 'Passt schon.', -3, [['patienten', { 2: 3, 3: 5 }]], 'Der Zaun kippt und mehrere Menschen stürzen.'),
]);
e(1, 'S3', [0, 99999], 1.3, (s) => fest(s), 'Fahrer RTW', 'Rettungsweg zugestellt', 'Der Rettungsweg ist mit Lieferwagen und Buden zugestellt. Ich komme nicht zur Ablage.', 90, [
  o('Veranstalter sofort zur Räumung auffordern, Polizei dazu', 'Weg wird geräumt.', 3, [['alarm', ['FUSTW']], ['vertrauen', -2]], 'Der Rettungsweg ist wieder frei.'),
  o('Ersatzweg über den Hintereingang festlegen', 'Umweg über hinten.', 2, [['tempo', 0.93, 600], ['lager', 'sprit', -3]]),
  o('Patienten zu Fuß entgegentragen', 'Tragen wir entgegen.', 0, [['belastung', 12], ['tempo', 0.9, 400]]),
  o('Geduld, es wird gleich frei', 'Kurz warten.', -2, [['verschlechtern', 2]]),
]);
e(2, 'S5', [0, 99999], 0.8, (s) => fest(s) && wet(s, 'bedeckt', 'regen', 'sturm'), 'Veranstalter', 'Absage durchsagen?', 'Der Wetterradar sieht schlecht aus. Wie sollen wir die Gäste informieren, ohne Panik auszulösen?', 120, [
  o('Ruhige Durchsage mit klaren Ausgängen und Sammelorten', 'Ruhig und mit Ausgängen.', 3, [['vertrauen', 6], ['betroffene', -10]]),
  o('Nur Ordner informieren, Gäste merken es selbst', 'Nur Ordner.', -2, [['vertrauen', -6], ['patienten', { 3: 2 }]]),
  o('Bildschirme und Stände nutzen, ohne Lautsprecher', 'Über Bildschirme.', 1, []),
  o('Dramatisch warnen, damit alle schnell gehen', 'Unwetter, sofort raus.', -3, [['patienten', { 2: 2, 3: 3 }], ['vertrauen', -5]], 'Es kommt zu Gedränge an den Ausgängen.'),
]);
e(2, 'S4', [0, 99999], 0.6, (s) => fest(s) && nacht(s), 'Sanitätsdienst', 'Nachtbetrieb Ablage', 'Die Ablage ist im Dunkeln kaum zu finden, Besucher irren umher. Was machen wir?', 150, [
  o('Leuchtbanner und Lotsen zur Sanitätsstation', 'Beschilderung wird aufgebaut.', 3, [['lager', 'akku', -10], ['vertrauen', 3]]),
  o('Lichtmast aufstellen', 'Lichtmast kommt.', 2, [['alarm', ['LMK']], ['lager', 'sprit', -8]]),
  o('Ordner sollen den Weg erklären', 'Ordner helfen.', 1, []),
  o('Wer uns braucht, findet uns', 'Keine Maßnahme.', -3, [['verschlechtern', 1], ['vertrauen', -6]]),
]);
e(2, 'S2', [0, 99999], 0.8, (s) => fest(s), 'Veranstalter', 'Besucherzahl unsicher', 'Am Einlass zählt keiner mehr richtig, die Schätzungen liegen um die Hälfte auseinander. Womit planen Sie?', 150, [
  o('Mit der höheren Zahl planen und Sanitätsdienst verstärken', 'Wir planen mit der höheren Zahl.', 2, [['alarm', ['MTWSAN', 'KTW']]]),
  o('Nach Gefühl weiter', 'Bleibt wie geplant.', -1, []),
  o('Zählstellen an allen Zugängen einrichten lassen', 'Zählung wird nachgeholt.', 3, [['tempo', 0.96, 300], ['vertrauen', 2]]),
  o('Die niedrigere Zahl annehmen', 'Wir rechnen mit acht.', -2, [['patienten', { 3: 3 }]]),
]);
e(2, 'S3', [600, 99999], 1.0, (s, l) => B(l) >= 8 || grp(l, 'Betreuung'), 'Betreuungsdienst', 'Alte Menschen betroffen', 'Im Sammelraum sitzen Bewohner eines Pflegeheims, einige sind verwirrt und brauchen ihre Medikamente.', 150, [
  o('Pflegekräfte und Medikamentenpläne aus dem Heim holen', 'Heimpersonal und Pläne werden geholt.', 3, [['stabilisieren', 2], ['tempo', 0.95, 300]]),
  o('Ärztlich sichten und Krankentransporte anfordern', 'Arzt sichtet, KTW kommt.', 2, [['alarm', ['KTWB', 'NEF']]]),
  o('Gemeinsam mit allen anderen betreuen', 'Zusammen betreuen.', -1, [['belastung', 8]]),
  o('Sie sollen warten, die Verletzten gehen vor', 'Die warten.', -3, [['verschlechtern', 3]]),
]);
e(1, 'S3', [600, 99999], 0.7, (s, l) => B(l) > 0 && (grp(l, 'Brand', 'Unwetter', 'Wasser', 'Betreuung')), 'Betroffene', 'Haustiere zurückgelassen', 'Meine Katze ist noch in der Wohnung! Darf ich kurz rein?', 100, [
  o('Nein, aber Trupp unter Schutz prüft bei Gelegenheit', 'Wir schauen, sobald möglich.', 3, [['vertrauen', 6], ['belastung', 3]]),
  o('Tierrettung oder Tierheim einschalten', 'Tierrettung wird verständigt.', 2, [['netz', 0.05, 150], ['vertrauen', 3]]),
  o('Nein, Tiere sind jetzt nicht wichtig', 'Das geht nicht.', -2, [['vertrauen', -8]]),
  o('Kurz selbst reingehen lassen', 'Zwei Minuten.', -3, [['patienten', { 2: 1 }]], 'Die Person muss selbst gerettet werden.'),
]);
e(2, 'S3', [600, 99999], 0.6, (s, l) => grp(l, 'Brand', 'Unwetter', 'Wasser'), 'Pfarrer', 'Kulturgut bergen', 'Im Anbau lagern alte Kirchenbücher und ein Altarbild. Können Ihre Leute das rausholen?', 150, [
  o('Bergung nach Objektplan, wenn Sicherheit gewährleistet ist', 'Nach Objektplan und erst wenn sicher.', 3, [['belastung', 6], ['vertrauen', 6]]),
  o('Erst Menschen und Brand, Kulturgut zurückstellen', 'Später.', 1, []),
  o('Helfer und Anwohner sofort alles raustragen lassen', 'Alle mit anpacken.', -3, [['patienten', { 3: 2 }], ['vertrauen', -3]]),
  o('Notfallverbund und Restaurator benachrichtigen', 'Notfallverbund informiert.', 2, [['netz', 0.05, 150], ['vertrauen', 4]]),
]);
e(1, 'S3', [600, 99999], 1.0, (s, l) => l?.manv || P(l) >= 5, 'Betreuer', 'PSNV anfordern?', 'Mehrere Unverletzte stehen unter Schock und schreien. Brauchen wir Notfallseelsorge?', 120, [
  o('PSNV-Team und Notfallseelsorge sofort alarmieren', 'PSNV wird alarmiert.', 3, [['alarm', ['GWBT']], ['belastung', -8], ['vertrauen', 5]], 'Das Kriseninterventionsteam ist da und übernimmt.'),
  o('Eigene Helfer setzen sich dazu', 'Wir betreuen selbst.', 1, [['tempo', 0.92, 600]]),
  o('Die beruhigen sich wieder', 'Abwarten.', -2, [['vertrauen', -5]]),
  o('Zuerst nur das Nötigste, Seelsorge später', 'Seelsorge später.', 0, []),
]);
e(2, 'S3', [600, 99999], 0.6, (s, l) => B(l) >= 5, 'Betreuungsdienst', 'Rollstuhlfahrer im OG', 'Zwei Bewohner im Rollstuhl können die Treppe nicht nehmen, der Aufzug ist gesperrt.', 120, [
  o('Mit Tragetuch und zwei Trupps evakuieren', 'Tragen runter.', 2, [['belastung', 12], ['tempo', 0.95, 300]]),
  o('Im sicheren Bereich mit Betreuer warten lassen', 'Sie bleiben betreut oben.', 1, []),
  o('Drehleiter für die Rettung anfordern', 'Drehleiter wird alarmiert.', 2, [['alarm', ['DLK']], ['tempo', 0.95, 300]]),
  o('Sie sollen sich mit Nachbarn behelfen', 'Nachbarn helfen.', -3, [['patienten', { 3: 2 }], ['vertrauen', -8]]),
]);
e(3, 'S1', [1200, 99999], 0.6, (s, l) => K(l) >= 4, 'Gruppenführer', 'Nachbesprechung planen', 'Einige Helfer sind nach dem Einsatz sehr still. Sollen wir eine Einsatznachbesprechung ansetzen?', 180, [
  o('Kurzes Gespräch vor Abfahrt mit PSNV-Angebot', 'Gespräch mit Angebot.', 3, [['belastung', -20]]),
  o('Freiwilliges Treffen in ein paar Tagen', 'Termin folgt.', 2, [['belastung', -8]]),
  o('Jeder verarbeitet das selbst', 'Keine Nachbesprechung.', -2, [['belastung', 8]]),
  o('Nur technische Auswertung', 'Nur Technik.', 0, []),
]);
e(3, 'S1', [1800, 99999], 0.5, (s, l) => K(l) >= 6, 'Kamerad', 'Arbeitgeber anrufen', 'Wir sind noch lange gebunden, einige brauchen eine Bescheinigung für den Arbeitgeber. Wer macht das?', 180, [
  o('Führungsassistent erfasst Einsatzzeiten und Bescheinigungen', 'Zeiten werden erfasst.', 2, [['belastung', -4]]),
  o('Jeder kümmert sich selbst', 'Selbst regeln.', -1, [['belastung', 4]]),
  o('Am Einsatzende zentral ausstellen lassen', 'Sammelbescheinigung später.', 1, []),
]);

export const ENTSCHEIDUNGEN = L;
