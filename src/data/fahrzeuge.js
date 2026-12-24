// Fahrzeugtypen: Besatzung als Trupps, Faehigkeiten, Masse (m) und taktisches Zeichen.
const FW = '#c8102e', W = '#f4f1e6', TB = '#123f8c', PO = '#1f5fa8';
const k = (name, kurz, org, trupps, kann, l, b, farbe, z, extra = {}) => ({ name, kurz, org, trupps: trupps.split(' ').filter(Boolean).map((s) => { const [art, n] = s.split(':'); return { art, n: +n }; }), kann: kann.split(' ').filter(Boolean), l, b, farbe, z, platz: 0, ...extra });
const r = 'kfz', g = 'gelaende';
export const TYPEN = {
  KDOW: k('Kommandowagen', 'KdoW', 'fw', 'fuehr:2', 'fuehrung', 4.8, 1.9, FW, { rad: r, text: 'KdoW', tg: 19 }),
  ELW1: k('Einsatzleitwagen 1', 'ELW 1', 'fw', 'fuehr:3', 'fuehrung', 6, 2.1, FW, { rad: r, text: 'ELW 1', tg: 19 }),
  ELW2: k('Einsatzleitwagen 2', 'ELW 2', 'fw', 'fuehr:3 fuehr:3', 'fuehrung licht', 9.5, 2.5, FW, { rad: r, text: 'ELW 2', tg: 19 }),
  HLF20: k('Hilfeleistungslöschgruppenfahrzeug 20', 'HLF 20', 'fw', 'fw:3 fw:2 fw:2 fw:2', 'loeschen th strom licht', 8.6, 2.5, FW, { rad: r, fach: 'brand', ecke2: 'HLF 20' }),
  LF20: k('Löschgruppenfahrzeug 20', 'LF 20', 'fw', 'fw:3 fw:2 fw:2 fw:2', 'loeschen strom licht', 8.2, 2.5, FW, { rad: r, fach: 'brand', ecke2: 'LF 20' }),
  LF10: k('Löschgruppenfahrzeug 10', 'LF 10', 'fw', 'fw:3 fw:2 fw:2 fw:2', 'loeschen strom', 7.4, 2.5, FW, { rad: r, fach: 'brand', ecke2: 'LF 10' }),
  TSFW: k('Tragkraftspritzenfahrzeug-Wasser', 'TSF-W', 'fw', 'fw:2 fw:2 fw:2', 'loeschen', 6.3, 2.3, FW, { rad: r, fach: 'brand', ecke2: 'TSF-W' }),
  TLF: k('Tanklöschfahrzeug 4000', 'TLF 4000', 'fw', 'fw:3', 'loeschen wasser', 8.4, 2.5, FW, { rad: g, fach: 'brand', ecke2: 'TLF' }),
  DLK: k('Drehleiter mit Korb 23/12', 'DLK 23/12', 'fw', 'fw:3', 'leiter', 10.2, 2.5, FW, { rad: r, fach: 'leiter', ecke: 'DLK 23/12' }),
  RW: k('Rüstwagen', 'RW', 'fw', 'fw:3', 'th strom licht', 8.4, 2.5, FW, { rad: g, fach: 'th', ecke2: 'RW' }),
  SW: k('Schlauchwagen 2000', 'SW 2000', 'fw', 'fw:3', 'wasser', 7.2, 2.5, FW, { rad: g, fach: 'brandwasser', ecke2: 'SW 2000' }),
  GWG: k('Gerätewagen Gefahrgut', 'GW-G', 'fw', 'cbrn:3 cbrn:3', 'cbrn messen', 8, 2.5, FW, { rad: r, fach: 'cbrn', ecke2: 'GW-G' }),
  DEKONP: k('Dekon-P', 'Dekon-P', 'fw', 'cbrn:3 cbrn:3', 'dekon cbrn', 8, 2.5, FW, { rad: g, fach: 'dekonp' }),
  ERKKW: k('CBRN-Erkundungswagen', 'CBRN-ErkW', 'fw', 'cbrn:2 cbrn:2', 'messen cbrn', 5.9, 2.1, FW, { rad: r, fach: 'messen' }),
  WLF_MANV: k('Wechsellader mit AB-MANV (Behandlungsplatz 50)', 'WLF AB-MANV', 'fw', 'fw:3', 'bhp strom licht', 9, 2.5, FW, { rad: 'wechsellader', text: 'AB-MANV', ty: 58, tg: 15 }),
  WLF_LOG: k('Wechsellader mit AB-Logistik', 'WLF AB-Log', 'fw', 'fw:3', 'strom logistik sauerstoff', 9, 2.5, FW, { rad: 'wechsellader', text: 'AB-Log', ty: 58, tg: 17 }),
  MTW: k('Mannschaftstransportwagen', 'MTW', 'fw', 'fw:2 fw:2 fw:2 fw:2', '', 5.6, 2, FW, { rad: r, text: 'MTW', tg: 20 }),
  RTW: k('Rettungswagen', 'RTW', 'hiorg', 'san:2', 'transport pa5', 6.6, 2.2, W, { rad: r, fach: 'rettkfz', ecke: 'RTW' }, { platz: 1, sk: [1, 2, 3, 4], rd: true }),
  KTW: k('Krankentransportwagen', 'KTW', 'hiorg', 'san:2', 'transport', 5.9, 2, W, { rad: r, fach: 'rettkfz', ecke: 'KTW' }, { platz: 1, sk: [2, 3], rd: true }),
  KTWB: k('Krankentransportwagen Typ B (KatS)', 'KTW-B', 'hiorg', 'san:2', 'transport', 6.2, 2.1, W, { rad: r, fach: 'rettkfz', ecke: 'KTW-B' }, { platz: 2, sk: [2, 3], rd: true }),
  NEF: k('Notarzteinsatzfahrzeug', 'NEF', 'hiorg', 'arzt:2', 'arzt', 4.9, 1.9, W, { rad: r, fach: 'arztkfz', ecke: 'NEF' }, { rd: true }),
  LNA: k('Leitender Notarzt', 'LNA', 'hiorg', 'arzt:1', 'arzt lna', 4.7, 1.9, W, { rad: r, fach: 'arztkfz', ecke: 'LNA' }, { rd: true }),
  ORGL: k('Organisatorischer Leiter Rettungsdienst', 'OrgL', 'hiorg', 'fuehr:1', 'fuehrung orgl', 4.7, 1.9, W, { rad: r, fach: 'rettkfz', ecke: 'OrgL' }, { rd: true }),
  GWSAN: k('Gerätewagen Sanität (Patientenablage 25)', 'GW-San', 'hiorg', 'san:2 san:2 san:2', 'pa25 strom0 licht', 7.4, 2.4, W, { rad: r, fach: 'rettkfz', ecke: 'GW-San' }),
  MTWSAN: k('Mannschaftswagen Sanitätsdienst', 'MTW-San', 'hiorg', 'san:2 san:2 san:2 san:2', '', 5.6, 2, W, { rad: r, fach: 'rettkfz', ecke: 'MTW' }),
  GWBT: k('Betreuungskombi', 'BtKombi', 'hiorg', 'bt:2 bt:2 bt:2', 'betreuung', 5.8, 2.1, W, { rad: r, fach: 'betreuung' }),
  ELWSAN: k('Einsatzleitwagen Sanitätsdienst', 'ELW San', 'hiorg', 'fuehr:3', 'fuehrung', 5.6, 2, W, { rad: r, fach: 'rettkfz', ecke: 'ELW' }),
  ARZTKW: k('Arzttruppkraftwagen', 'ArztTrKW', 'hiorg', 'arzt:3', 'arzt', 5.6, 2, W, { rad: r, fach: 'arztkfz', ecke: 'ATrKW' }, { rd: true }),
  KTW4: k('Krankentransportwagen, vier Tragen', 'KTW 4', 'hiorg', 'san:2', 'transport', 6.4, 2.2, W, { rad: g, fach: 'rettkfz', ecke: 'KTW 4' }, { platz: 4, sk: [2, 3], rd: true }),
  ITW: k('Intensivtransportwagen', 'ITW', 'hiorg', 'arzt:3', 'transport arzt', 7.4, 2.4, W, { rad: r, fach: 'arztkfz', ecke: 'ITW' }, { platz: 1, sk: [1, 2], rd: true }),
  SRTW: k('Schwerlast-Rettungswagen', 'S-RTW', 'hiorg', 'san:3', 'transport', 7.6, 2.5, W, { rad: r, fach: 'rettkfz', ecke: 'S-RTW' }, { platz: 1, sk: [1, 2, 3], rd: true }),
  UTV: k('Geländefahrzeug mit Trage (UTV)', 'UTV', 'hiorg', 'san:2', 'transport shuttle', 3.3, 1.6, W, { rad: g, fach: 'rettkfz', ecke: 'UTV' }, { platz: 1, sk: [1, 2, 3], gelaende: true }),
  BTLKW: k('Betreuungs-Lkw (Betten, Decken, Hygiene)', 'Bt-Lkw', 'hiorg', 'bt:3 bt:3', 'betreuung unterkunft logistik', 8, 2.5, W, { rad: r, fach: 'betreuung', ecke: 'Lkw' }),
  FKH: k('Feldkochherd mit Zugfahrzeug', 'FKH', 'hiorg', 'kueche:2 kueche:2', 'verpflegung', 9.2, 2.3, W, { rad: r, fach: 'verpflegung' }),
  KIT: k('Kriseninterventionsteam (PSNV)', 'KIT', 'hiorg', 'psnv:2 psnv:2', 'psnv', 5, 1.9, W, { rad: r, text: 'PSNV', tg: 18 }),
  GWLOG: k('Gerätewagen Logistik', 'GW-L', 'fw', 'fw:2 fw:2', 'logistik strom sauerstoff', 7.6, 2.5, FW, { rad: r, fach: 'logistik', ecke2: 'GW-L' }),
  HUND: k('Rettungshundestaffel', 'RHS', 'hiorg', 'hund:2 hund:2', 'hund', 5.4, 2, W, { rad: r, fach: 'hund' }),
  RTH: k('Rettungshubschrauber', 'RTH', 'hiorg', 'arzt:2', 'transport luft arzt', 12, 2.4, '#f2b705', { form: 'formation', fach: 'hubschrauber' }, { platz: 1, sk: [1, 2], luft: true, rd: true }),
  ITH: k('Intensivtransporthubschrauber', 'ITH', 'hiorg', 'arzt:2', 'transport luft arzt', 13, 2.6, '#d9362b', { form: 'formation', fach: 'hubschrauber' }, { platz: 1, sk: [1, 2], luft: true, rd: true }),
  MTWTHW: k('Mannschaftstransportwagen Zugtrupp', 'MTW ZTr', 'thw', 'fuehr:2 thw:2', 'fuehrung', 5.6, 2, TB, { rad: r, text: 'ZTr', traeger: 'THW', ty: 56, tg: 18 }),
  GKW: k('Gerätekraftwagen (Bergungsgruppe)', 'GKW', 'thw', 'thw:3 thw:2 thw:2 thw:2', 'th bergung strom licht', 8.6, 2.5, TB, { rad: g, text: 'GKW', traeger: 'THW', ty: 56, tg: 18 }),
  MZGW: k('Mehrzweckgerätewagen (Fachgruppe N)', 'MzGW', 'thw', 'thw:2 thw:2 thw:2', 'raeumen pumpen strom', 8.4, 2.5, TB, { rad: g, text: 'MzGW', traeger: 'THW', ty: 56, tg: 17 }),
  NEA: k('Netzersatzanlage 50 kVA', 'NEA 50', 'thw', 'thw:3', 'strom nea licht', 7.6, 2.4, TB, { rad: r, text: 'NEA', traeger: 'THW', ty: 56, tg: 18 }),
  LMK: k('Lichtmast-Kraftwagen', 'LMK', 'thw', 'thw:3', 'licht nea', 7.2, 2.4, TB, { rad: r, text: 'BelKW', traeger: 'THW', ty: 56, tg: 16 }),
  FUSTW: k('Funkstreifenwagen', 'FuStW', 'pol', 'pol:2', '', 4.8, 1.9, PO, { rad: r, text: 'FuStW', tg: 18 }),
  GRUKW: k('Gruppenkraftwagen', 'GruKW', 'pol', 'pol:3 pol:3 pol:3', '', 6.4, 2.2, PO, { rad: r, text: 'GruKW', tg: 17 }),
  VBEAMT: k('Verbindungsbeamter Polizei', 'VB Pol', 'pol', 'pol:1', 'verbindung', 4.7, 1.9, PO, { rad: r, text: 'VB', tg: 22 }),
  POLBUS: k('Halbgruppenkraftwagen Bereitschaftspolizei', 'HGruKW', 'pol', 'pol:3 pol:3', '', 5.9, 2.1, PO, { rad: r, text: 'HGruKW', tg: 14 }),
  KDD: k('Kriminaldauerdienst', 'KDD', 'pol', 'pol:2', 'kripo', 4.8, 1.9, '#59636e', { rad: r, text: 'KDD', tg: 21 }),
  VUD: k('Verkehrsdienst mit Sperrmaterial', 'VerkD', 'pol', 'pol:2 pol:2', 'verkehr', 5.4, 2, PO, { rad: r, text: 'VerkD', tg: 17 }),
  DHF: k('Diensthundführer', 'DHF', 'pol', 'pol:1 pol:1', '', 5.2, 2, PO, { rad: r, text: 'DHF', tg: 21 }),
  SEK: k('Spezialkräfte', 'SEK', 'pol', 'sek:4 sek:4', '', 5.4, 2.1, '#2a2f36', { rad: r, text: 'SEK', tg: 20 }),
  ABSCHLEPP: k('Abschleppwagen mit Plateau', 'Abschlepp', 'ext', 'ext:1', '', 8.4, 2.5, '#f0a800', { rad: r, text: 'ABSCHL', tg: 15 }),
  BESTATTER: k('Bestattungswagen', 'Bestatter', 'ext', 'ext:2', '', 5.6, 1.95, '#1c1d21', { rad: r, text: 'BEST', tg: 18 }),
  KVD: k('Ärztlicher Bereitschaftsdienst', 'KVD', 'ext', 'ext:1', '', 4.4, 1.8, '#dfe5ea', { rad: r, text: 'KVD', tg: 21 }),
  STADTWERKE: k('Entstörwagen der Stadtwerke', 'Stadtwerke', 'ext', 'ext:2', '', 5.6, 2, '#f4f6f7', { rad: r, text: 'SWA', tg: 21 }),
  BAUHOF: k('Bauhof mit Sperrmaterial', 'Bauhof', 'ext', 'ext:3', '', 6.6, 2.3, '#ef7a10', { rad: r, text: 'BAUH', tg: 18 }),
  TAXI: k('Taxi', 'Taxi', 'ext', 'ext:1', '', 4.8, 1.85, '#ead9ae', { rad: r, text: 'TAXI', tg: 20 }),
  BUS: k('Linienbus', 'Bus', 'ext', 'ext:1', '', 12, 2.55, '#2b7f9e', { rad: r, text: 'BUS', tg: 21 }),
};
export const staerke = (typ) => { const T = TYPEN[typ]; const n = T.trupps.reduce((s, q) => s + q.n, 0); if (T.org === 'ext') return [0, 0, n, n]; if (T.org === 'hiorg' && T.rd && !T.kann.includes('fuehrung')) return T.kann.includes('arzt') ? [1, 0, n - 1, n] : [0, 0, n, n]; if (n < 2) return [1, 0, 0, n]; return T.kann.includes('fuehrung') ? [1, 1, Math.max(0, n - 2), n] : [0, 1, n - 1, n]; };
export const ALARM = [
  { id: 'rtw', name: 'Rettungswagen', typen: ['RTW'] }, { id: 'nef', name: 'RTW und Notarzt', typen: ['RTW', 'NEF'] }, { id: 'lz', name: 'Löschzug', typen: ['ELW1', 'HLF20', 'LF20', 'DLK'] }, { id: 'th', name: 'Technische Hilfe', typen: ['ELW1', 'HLF20', 'RW'] },
  { id: 'm1', name: 'MANV 10', typen: ['ELW1', 'HLF20', 'RTW', 'RTW', 'RTW', 'NEF', 'LNA', 'ORGL', 'GWSAN'] }, { id: 'm2', name: 'MANV 25', typen: ['ELW1', 'HLF20', 'LF20', 'LF20', 'RTW', 'RTW', 'RTW', 'RTW', 'RTW', 'KTWB', 'KTWB', 'NEF', 'NEF', 'LNA', 'ORGL', 'GWSAN', 'MTWSAN', 'ELWSAN', 'FUSTW'] },
  { id: 'm3', name: 'MANV 50', typen: ['ELW1', 'ELW2', 'HLF20', 'HLF20', 'LF20', 'LF20', 'LF10', 'MTW', 'WLF_MANV', 'RTW', 'RTW', 'RTW', 'RTW', 'RTW', 'RTW', 'KTWB', 'KTWB', 'KTWB', 'KTWB', 'NEF', 'NEF', 'LNA', 'ORGL', 'GWSAN', 'GWSAN', 'MTWSAN', 'MTWSAN', 'ELWSAN', 'GWBT', 'RTH', 'FUSTW', 'GRUKW'] },
  { id: 'cbrn', name: 'Gefahrstoffzug', typen: ['ELW1', 'HLF20', 'LF20', 'GWG', 'DEKONP', 'ERKKW'] }, { id: 'seg', name: 'SEG Sanität', typen: ['GWSAN', 'MTWSAN', 'KTWB', 'KTWB', 'ELWSAN'] }, { id: 'bt', name: 'Betreuung', typen: ['GWBT', 'BTLKW'] }, { id: 'vpf', name: 'Verpflegung', typen: ['FKH'] }, { id: 'psnv', name: 'PSNV', typen: ['KIT'] }, { id: 'vb', name: 'Verbindung Polizei', typen: ['VBEAMT'] }, { id: 'tz', name: 'Technischer Zug THW', typen: ['MTWTHW', 'GKW', 'MZGW'] }, { id: 'strom', name: 'Strom und Licht', typen: ['NEA', 'LMK'] }, { id: 'hund', name: 'Rettungshunde', typen: ['HUND'] }, { id: 'rth', name: 'Rettungshubschrauber', typen: ['RTH'] }, { id: 'pol', name: 'Polizei Streife', typen: ['FUSTW', 'FUSTW'] }, { id: 'polv', name: 'Verkehrsdienst', typen: ['VUD'] }, { id: 'kdd', name: 'Kripo (KDD)', typen: ['KDD'] }, { id: 'polg', name: 'Polizei geschlossen', typen: ['GRUKW', 'SEK', 'SEK'] },
];

/** Fachdienst fuer Anfahrt, Bereitstellung und Funk */
export const DIENST = { fw: 'fw', thw: 'fw', hiorg: 'rd', pol: 'pol', ext: 'ext' }; export const DIENSTE = { fw: 'Feuerwehr und THW', rd: 'Rettungsdienst', pol: 'Polizei' };
/** Mitgefuehrtes Verbrauchsmaterial je Fahrzeug */
export const VORRAT = { RTW: { pak: 5, o2: 8, verband: 8, decken: 4 }, KTW: { decken: 4, verband: 3, o2: 3 }, KTWB: { decken: 6, verband: 6, o2: 4 }, NEF: { verband: 4, o2: 3 }, ARZTKW: { verband: 10, o2: 5 }, GWSAN: { technik: 6, pak: 20, o2: 30, verband: 40, decken: 50, sprit: 20 }, ELWSAN: { pak: 80, akku: 20 }, MTWSAN: { decken: 10, verband: 12 }, WLF_MANV: { technik: 20, pak: 50, o2: 50, verband: 60, decken: 60, sprit: 30 }, WLF_LOG: { o2: 60, sprit: 60, wasser: 60, decken: 40, akku: 30, verband: 40 }, GWLOG: { technik: 25, o2: 30, sprit: 40, wasser: 40, akku: 20 }, GWBT: { decken: 50, wasser: 50, essen: 20 }, BTLKW: { decken: 120, wasser: 60 }, FKH: { essen: 250, wasser: 120 }, ELW1: { akku: 8, pak: 10 }, ELW2: { akku: 30, sprit: 10, technik: 10 }, HLF20: { technik: 4, sprit: 10, wasser: 6, decken: 4 }, LF20: { sprit: 8, wasser: 6 }, GKW: { sprit: 25, technik: 15 }, NEA: { sprit: 60 }, MZGW: { sprit: 40 } };
/** Ueberregionale Kraefte: Vorlauf in realen Sekunden */
export const UEBERREGIONAL = [
  { id: 'rd', name: 'Überörtlicher Rettungsdienst', text: '4 RTW, 2 KTW, 1 NEF aus den Nachbarkreisen', vorlauf: 1100, typen: ['RTW', 'RTW', 'RTW', 'RTW', 'KTW', 'KTW', 'NEF'] },
  { id: 'mtf', name: 'Medizinische Task Force', text: 'Arztgruppe, GW-San, vier KTW-B und Führung des Bundes', vorlauf: 2400, typen: ['ELWSAN', 'GWSAN', 'GWSAN', 'ARZTKW', 'KTWB', 'KTWB', 'KTWB', 'KTWB', 'MTWSAN'] },
  { id: 'bhp', name: 'Zweiter Behandlungsplatz', text: 'AB-MANV, GW-San, zwei Mannschaftswagen', vorlauf: 1800, typen: ['WLF_MANV', 'GWSAN', 'MTWSAN', 'MTWSAN', 'ARZTKW'] },
  { id: 'btz', name: 'Betreuungszug Nachbarkreis', text: 'Unterkunft, Feldküche und PSNV für 200 Menschen', vorlauf: 1900, typen: ['ELWSAN', 'GWBT', 'BTLKW', 'BTLKW', 'FKH', 'KIT'] },
  { id: 'fwb', name: 'Feuerwehrbereitschaft', text: 'Zwei Löschzüge mit Führung und Logistik', vorlauf: 1700, typen: ['ELW2', 'HLF20', 'LF20', 'LF20', 'DLK', 'TLF', 'TLF', 'SW', 'GWLOG'] },
  { id: 'thw', name: 'Technischer Zug THW Nachbarort', text: 'Zugtrupp, Bergung, Notversorgung, Strom', vorlauf: 2000, typen: ['MTWTHW', 'GKW', 'GKW', 'MZGW', 'NEA', 'LMK'] },
  { id: 'pol', name: 'Bereitschaftspolizei', text: 'Ein Zug mit sechs Halbgruppen', vorlauf: 1500, typen: ['GRUKW', 'POLBUS', 'POLBUS', 'POLBUS', 'POLBUS', 'POLBUS', 'POLBUS'] },
  { id: 'luft', name: 'Weitere Luftrettung', text: 'Zwei zusätzliche Rettungshubschrauber', vorlauf: 900, typen: ['RTH', 'ITH'] },
];
