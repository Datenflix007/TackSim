// Geprüfte Fuhrparks einzelner Wachen und Regeln für alle anderen. Reine Fakten, von Hand aus den genannten Seiten übernommen.
// Eintrag: osm = OSM-Objekte der Wache, fz = [Typ im Spiel, wirkliche Bezeichnung], ohne = im Spiel nicht abbildbar,
// quellen = [Seite, Stand], luecke = was die Quelle offen lässt. Ohne Beleg kein Eintrag, dann gilt die Regel.
const JENA = 'https://feuerwehr.jena.de/de/feuerwehren/', NEU = ['https://rathaus.jena.de/en/node/10224', '22.10.2025'], UND = 'undatiert, abgerufen 30.12.2026';
export const GEPRUEFT = [
  { osm: ['way/301839112'], name: 'Feuerwehr Naumburg', quellen: [['https://feuerwehrnaumburg.de/index.php?option=com_content&view=article&id=121&Itemid=313', '10.09.2024']],
    fz: [['KDOW', 'KdoW'], ['LF20', 'LF 20'], ['TLF', 'TLF 3000'], ['DLK', 'DLK 23/12'], ['RW', 'RW'], ['SW', 'SW 2000'], ['GWLOG', 'GW'], ['MTW', 'MTF']], ohne: ['MZF Hochdruck', 'MZF Tier'] },
  { osm: ['way/301839606'], name: 'Feuerwehr Bad Kösen', quellen: [['https://feuerwehrnaumburg.de/einsaetze/einsaetze-2025/einsatzbericht/702/f3-gebaeude', '23.11.2024'], ['https://feuerwehrnaumburg.de/einsaetze/einsaetze-2024/einsatzbericht/1102/f3-explosion-geldautomat-rauchentwicklung-im-gebaeude', '16.05.2025']],
    fz: [['HLF20', 'HLF 20'], ['TLF', 'TLF 4000'], ['DLK', 'DLK 39'], ['ELW1', 'ELW KatS']], luecke: 'Aus Einsatzberichten, weitere Fahrzeuge sind möglich.' },
  { osm: ['way/1250377901'], name: 'Feuerwehr Schellsitz', quellen: [['https://feuerwehrnaumburg.de/einsaetze/einsaetze-2024/einsatzbericht/1102/f3-explosion-geldautomat-rauchentwicklung-im-gebaeude', '16.05.2025']],
    fz: [['TSFW', 'KLF']], luecke: 'Aus einem Einsatzbericht, weitere Fahrzeuge sind möglich.' },
  { osm: ['way/762205913'], name: 'Feuerwache Nord, Jena', quellen: [[JENA + 'berufsfeuerwehr/fahrzeuge/690044', UND], NEU],
    fz: [['ELW1', 'ELW 1'], ['HLF20', 'HLF (2025)'], ['DLK', 'DLA(K) 23/12'], ['RW', 'RW (2025)'], ['GWG', 'GW-G 1'], ['WLF_LOG', 'WLF mit AB Schlauch']], ohne: ['MZF Führungsunterstützung', 'GW Wasserrettung', 'GW Höhenrettung', 'GW-Mess', 'GW-Haus', 'MZF Winterdienst und Waldbrand'], luecke: 'Die Fahrzeugliste der Stadt ist älter als die Neuzugänge von 2025.' },
  { osm: ['way/253262155', 'way/38320835'], name: 'Feuerwache Süd, Jena', quellen: [[JENA + 'berufsfeuerwehr/fahrzeuge/690044', UND], NEU],
    fz: [['HLF20', 'HLF (2025)'], ['TLF', 'TLF 4000'], ['GWG', 'GW-G 3'], ['GWLOG', 'GW-L2'], ['WLF_LOG', 'WLF mit AB Atemschutz'], ['WLF_LOG', 'WLF mit Ladekran']], luecke: 'Die Fahrzeugliste der Stadt ist älter als die Neuzugänge von 2025.' },
  { osm: ['way/258779047'], name: 'Feuerwehr Jena-Lobeda', quellen: [['https://feuerwehr-lobeda.de/ausruestung-fahrzeuge', UND]], fz: [['LF10', 'HLF 10'], ['DLK', 'DLA(K) 23/12']] },
  { osm: ['way/322963816'], name: 'Feuerwehr Jena-Lichtenhain', quellen: [[JENA + 'freiwillige_feuerwehren/ff_lichtenhain/690047', UND]], fz: [['LF10', 'HLF 10']] },
  { osm: ['way/231709948'], name: 'Feuerwehr Jena-Isserstedt', quellen: [[JENA + 'freiwillige_feuerwehren/ff_isserstedt/690051', UND]], fz: [['LF10', 'HLF 10']], luecke: 'Die Seite nennt nur dieses Fahrzeug.' },
  { osm: ['way/1068590303', 'way/1338925001'], name: 'Pro Life Ambulance Jena', quellen: [['https://prolifeambulance.de/', UND]], fz: [['RTW', 'RTW, 24 Stunden'], ['RTW', 'RTW, 12 Stunden im Wechsel'], ['NEF', 'NEF, 12 Stunden im Wechsel'], ['KTW', 'KTW'], ['KTW', 'KTW']], ohne: ['Baby-Notarztwagen'] },
];
const NACH = new Map(GEPRUEFT.flatMap((g) => g.osm.map((i) => [i, g])));
/** Geprüfter Eintrag zu einem OSM-Objekt, z. B. way/301839112 */
export const geprueft = (osm) => NACH.get(osm) || null;
/** Fuhrpark ohne Beleg. Zusammenstellungen sind Annahmen, keine Vorgaben des Landesrechts */
export const FUHRPARK = {
  fw: ['ELW1', 'HLF20', 'LF20', 'DLK', 'RW', 'WLF_MANV'], fwKlein: ['LF10', 'TSFW', 'MTW'], fwMittel: ['HLF20', 'LF20', 'TLF', 'MTW'], fwKleinstadt: ['ELW1', 'HLF20', 'TLF', 'DLK', 'MTW'], fwDorf: ['LF10', 'TSFW', 'MTW'],
  fwBeruf: ['ELW1', 'HLF20', 'LF20', 'DLK', 'TLF', 'RW', 'GWG', 'WLF_MANV', 'WLF_LOG'], fwBerufZweit: ['HLF20', 'DLK', 'TLF', 'WLF_LOG'], fwWerk: ['ELW1', 'HLF20', 'TLF', 'GWG'],
  rd: ['RTW', 'RTW', 'NEF', 'KTW'], hiorg: ['GWSAN', 'KTWB', 'KTWB', 'MTWSAN', 'GWBT', 'ELWSAN'], hiorgZweit: ['KTWB', 'MTWSAN'], hiorgWasser: ['GWWR', 'BOOTKW', 'MTWWR'], hiorgBerg: ['UTV', 'ATV', 'MTWSAN'],
  thw: ['MTWTHW', 'GKW', 'MZGW', 'NEA', 'LMK'], thwZweit: ['MTWTHW', 'GKW'], pol: ['FUSTW', 'FUSTW', 'GRUKW'], polZweit: ['FUSTW', 'FUSTW'],
};
/** Art der Feuerwehr aus OSM: bf, werk, mix oder ff. „Feuerwache …“ gilt nur in kreisfreien und größeren Städten als Berufsfeuerwehr */
export function feuerwehrArt(t, ew = 0, kreisfrei = false) {
  const n = `${t.name || ''} ${t.operator || ''}`, a = t['fire_station:type'] || '';
  if (/werks?feuerwehr|betriebsfeuerwehr|flughafenfeuerwehr/i.test(n) || /^(plant|industrial|company|airport)$/.test(a)) return 'werk';
  if (a === 'professional' || /berufsfeuerwehr/i.test(n)) return 'bf'; if (a === 'mixed') return 'mix'; if (a === 'voluntary' || /freiwillig|^ff\b|ortsfeuerwehr/i.test(n)) return 'ff';
  return (ew >= 80000 || kreisfrei) && /feuerwache|hauptwache|feuer- und rettungswache/i.test(t.name || '') ? 'bf' : 'ff';
}
/** Vorlage für die nächste Feuerwache. vor = Arten der Wachen, die schon stehen */
export function feuerwehrRegel(art, vor, ew = 0) {
  if (art === 'werk') return 'fwWerk'; const V = vor.filter((a) => a !== 'werk'); if (art === 'bf') return V.includes('bf') ? 'fwBerufZweit' : 'fwBeruf'; if (V.includes('bf')) return art === 'mix' ? 'fwMittel' : 'fwKlein';
  if (!V.length) return !ew || ew >= 20000 || art === 'mix' ? 'fw' : ew >= 5000 ? 'fwKleinstadt' : 'fwDorf'; return V.length === 1 && (!ew || ew >= 20000) ? 'fwMittel' : 'fwKlein';
}
/** Woher die Fahrzeuge einer Wache stammen, für die Anzeige */
export const herkunft = (w) => { const g = w.fuhrpark === 'geprueft' && geprueft(w.osm); return g ? { stand: 'geprueft', text: 'geprüft', g } : w.fuhrpark === 'geaendert' ? { stand: 'geaendert', text: 'selbst geändert' } : { stand: 'geschaetzt', text: 'geschätzt' }; };
/** Quellen der geprüften Fuhrparks einer Karte als Hostnamen */
export const fuhrparkQuellen = (k) => [...new Set(k.wachen.map(herkunft).filter((q) => q.g).flatMap((q) => q.g.quellen.map(([u]) => new URL(u).hostname.replace(/^www\./, ''))))];
