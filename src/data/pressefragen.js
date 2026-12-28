// Pressekonferenz: Linien und Fragen der Medien. Antworten: [Text, Wert], 2 gut, 0 schwach, -2 schadet.
// linie: welche Vorgabe zu dieser Antwort passt. Medien und Personen sind erfunden.
export const LINIEN = [
  { id: 'offen', name: 'Offen und sachlich', text: 'Bestätigte Zahlen nennen, Unklares offen als unklar benennen.' },
  { id: 'knapp', name: 'Nur das Nötigste', text: 'Kurze Fakten, keine Zahlen zu Verletzten, nächster Termin.' },
  { id: 'schutz', name: 'Schutz der Bevölkerung', text: 'Verhaltenshinweise, Umleitungen und Bürgertelefon zuerst.' },
];
export const FRAGEN = [
  { id: 'zahl', von: 'Auenkurier', linie: 'offen', text: 'Wie viele Verletzte gibt es, und wie schwer sind sie verletzt?', antworten: [['Bestätigt ist der aktuelle Stand der Sichtung. Einzelheiten zu Personen nennen wir nicht.', 2], ['Es sind sehr viele, genauer weiß ich es auch nicht.', -1], ['Kein Kommentar.', 0]] },
  { id: 'tote', von: 'Radio Aue', linie: 'knapp', text: 'Im Netz ist von Toten die Rede. Stimmt das?', antworten: [['Zu Todesfällen informiert die Polizei, zuerst immer die Angehörigen.', 2], ['Davon müssen wir leider ausgehen.', -2], ['Alles Unsinn, das ist frei erfunden.', -1]] },
  { id: 'schuld', von: 'Kanal 7', linie: 'knapp', text: 'Wer ist schuld? Hat da jemand geschlampt?', antworten: [['Zur Ursache ermittelt die Polizei. Wir konzentrieren uns auf die Hilfe.', 2], ['Das sieht ganz nach menschlichem Versagen aus.', -2], ['Das müssen Sie die Betreiber fragen.', 0]] },
  { id: 'gefahr', von: 'Auenkurier', linie: 'schutz', text: 'Besteht Gefahr für die Menschen in der Nachbarschaft?', antworten: [['Aktuelle Hinweise geben wir über Warn-App und Radio. Bitte meiden Sie das Gebiet.', 2], ['Nein, niemals, völlig ausgeschlossen.', -1], ['Fahren Sie lieber alle weg.', -2]] },
  { id: 'dauer', von: 'Radio Aue', linie: 'schutz', text: 'Wie lange bleibt die Straße gesperrt?', antworten: [['Mindestens bis zum Abend. Umleitungen sind ausgeschildert.', 2], ['Keine Ahnung.', -1], ['In einer Stunde ist alles vorbei.', -1]] },
  { id: 'spaet', von: 'Kanal 7', linie: 'offen', text: 'Anwohner sagen, die Rettungskräfte kamen viel zu spät. Was sagen Sie dazu?', antworten: [['Die Zeiten sind dokumentiert, wir werten sie nach dem Einsatz aus und berichten.', 2], ['Die Anwohner haben keine Ahnung.', -2], ['Wir waren schnell genug.', 0]] },
  { id: 'foto', von: 'Bildagentur Nord', linie: 'knapp', text: 'Können wir für ein paar Bilder an die Patientenablage?', antworten: [['Nein, dort werden Menschen behandelt. Einen Fototermin bieten wir am Sammelpunkt an.', 2], ['Ja, aber nur kurz.', -2], ['Fragen Sie die Polizei.', 0]] },
  { id: 'angehoerige', von: 'Auenkurier', linie: 'schutz', text: 'Wohin können sich Angehörige wenden?', antworten: [['An das Bürgertelefon und die Betreuungsstelle. Beides wird jetzt eingeblendet.', 2], ['Am besten kommen sie her.', -1], ['An die 112.', -2]] },
  { id: 'helden', von: 'Radio Aue', linie: 'offen', text: 'Wie geht es Ihren Leuten nach diesem Einsatz?', antworten: [['Sie leisten viel, werden abgelöst und auf Wunsch seelsorglich begleitet.', 2], ['Die sind das gewohnt.', -1], ['Dazu sage ich nichts.', 0]] },
  { id: 'kliniken', von: 'Kanal 7', linie: 'offen', text: 'In welche Krankenhäuser kommen die Verletzten?', antworten: [['Auf mehrere Häuser verteilt. Welche, sagen wir nur den Angehörigen.', 2], ['Alle ins Klinikum, Sie können dort drehen.', -2], ['Das wissen wir nicht.', -1]] },
  { id: 'wasser', von: 'Auenkurier', linie: 'schutz', text: 'Darf man noch Wasser trinken und Fenster öffnen?', antworten: [['Es gilt nur, was in der amtlichen Warnung steht. Wir lesen sie Ihnen vor.', 2], ['Ich würde es lieber lassen.', -1], ['Klar, da passiert nichts.', -1]] },
  { id: 'kosten', von: 'Wirtschaftsdienst Mitte', linie: 'knapp', text: 'Was kostet dieser Einsatz den Steuerzahler?', antworten: [['Das ist heute nicht unser Thema. Jetzt zählt die Hilfe.', 2], ['Bestimmt Millionen.', -2], ['Fragen Sie das Landratsamt.', 1]] },
  { id: 'geruecht', von: 'Netzkanal Direkt', linie: 'offen', text: 'Ein Video zeigt eine zweite Explosion. Verschweigen Sie etwas?', antworten: [['Eine zweite Schadenstelle ist nicht bekannt. Das Video prüft die Polizei.', 2], ['Solche Videos sind alle gefälscht.', -1], ['Kann sein, dass da noch etwas war.', -2]] },
  { id: 'naechster', von: 'Radio Aue', linie: 'knapp', text: 'Wann hören wir wieder von Ihnen?', antworten: [['In einer Stunde an gleicher Stelle, bei Lageänderung früher.', 2], ['Wenn es etwas gibt, merken Sie es schon.', -1], ['Gar nicht mehr.', -2]] },
];
