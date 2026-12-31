// Laufbahn: eigener Dienst ueber viele Schichten mit Stufen, Aufgaben, Budget, Auszeichnungen und Dienstbuch. Reine Rechnung
// ohne DOM. Der Endlosdienst laeuft auch ohne Laufbahn unveraendert. Schwellen und Preise sind Annahmen.
export const STUFEN = [
  { name: 'In der Einarbeitung', text: 'Ruhiger Dienst, die Automatik hilft mit.', dichte: 600, mikro: 1, budget: 20, auf: { schichten: 1, einsaetze: 5 } },
  { name: 'Disponentin oder Disponent', text: 'Du nimmst Notrufe selbst an.', dichte: 480, mikro: 2, budget: 30, auf: { schichten: 3, einsaetze: 25, gerettet: 15 } },
  { name: 'Schichtleitung', text: 'Mehr Betrieb und Einspielungen.', dichte: 380, mikro: 2, budget: 40, auf: { schichten: 7, einsaetze: 70, gerettet: 50, quote: 0.9 } },
  { name: 'Lagedienst', text: 'Dichte Schichten, Großlagen möglich.', dichte: 230, mikro: 2, budget: 55, auf: { schichten: 13, einsaetze: 150, gerettet: 120, quote: 0.92, gross: 2 } },
  { name: 'Leitung der Leitstelle', text: 'Alle Einsätze, alle Freiheiten.', dichte: 160, mikro: 2, budget: 70, auf: null },
];
export const AUFGABE = { schichten: 'Schichten geleistet', einsaetze: 'Einsätze bearbeitet', gerettet: 'Patienten versorgt', quote: 'Anteil versorgter Patienten', gross: 'Großlagen bewältigt' };
/** Was sich vom Budget anschaffen laesst. max: wie oft */
export const KAUF = {
  ausbildung: ['Fortbildung der Besatzungen', 60, 3, 'Alle Besatzungen arbeiten je Stufe zwei Prozent zügiger.'], rtw: ['Weiterer Rettungswagen', 120, 2, 'Steht ab der nächsten Schicht auf einer Rettungswache.'], ktw: ['Weiterer Krankenwagen', 70, 2, 'Entlastet die Rettungswagen bei leichten Fällen.'], hlf: ['Weiteres Löschfahrzeug', 150, 1, 'Mehr Kräfte für Brand und Technische Hilfe.'], buerger: ['Tag der offenen Tür', 40, 3, 'Das Vertrauen der Bevölkerung startet höher.'],
};
export const ORDEN = {
  erste: ['Erster Dienst', 'eine Schicht abgeschlossen', (L) => L.stat.schichten >= 1], fuenfzig: ['Fünfzig Einsätze', '50 Einsätze bearbeitet', (L) => L.stat.einsaetze >= 50], zweihundert: ['Zweihundert Einsätze', '200 Einsätze bearbeitet', (L) => L.stat.einsaetze >= 200], alle: ['Niemand verloren', 'eine Schicht mit mindestens acht Patienten ohne Verstorbene', (L, d) => d && d.gerettet >= 8 && !d.tote], nacht: ['Nachteule', 'eine Schicht nach 22 Uhr beendet', (L, d) => d && (d.stunde >= 22 || d.stunde < 5)], gross: ['Großlage geführt', 'einen Massenanfall abgeschlossen', (L) => L.stat.gross >= 1], serie: ['Verlässlich', 'fünf gute Schichten in Folge', (L) => L.serie >= 5], winter: ['Winterdienst', 'eine Schicht bei Schnee oder Glätte', (L, d) => d && ['schnee', 'glatt'].includes(d.strasse)], sparsam: ['Gut gewirtschaftet', '300 Budgetpunkte angespart', (L) => L.budget >= 300],
};
export const neueLaufbahn = (name = '') => ({ v: 1, name, stufe: 0, budget: 50, stat: { schichten: 0, einsaetze: 0, gerettet: 0, tote: 0, gross: 0, punkte: 0 }, serie: 0, kauf: {}, orden: {}, buch: [] });
export const wert = (L, k) => k === 'quote' ? (L.stat.gerettet + L.stat.tote ? L.stat.gerettet / (L.stat.gerettet + L.stat.tote) : 1) : L.stat[k];
/** Aufgaben der Stufe: [Schluessel, Stand, Ziel, erfuellt] */
export const aufgaben = (L) => Object.entries(STUFEN[L.stufe].auf || {}).map(([k, z]) => [k, wert(L, k), z, wert(L, k) >= z]);
/** Eine Schicht verbuchen. anteil: Teil einer vollen Schicht bei vorzeitigem Ende. Liefert, was neu ist */
export function verbuche(L, d, datum = new Date().toISOString().slice(0, 10), anteil = 1) {
  const S = L.stat, neu = { orden: [], stufe: null, budget: 0 }, tot = d.tote || 0, gut = d.einsaetze > 0 && tot <= Math.max(1, d.gerettet * 0.1), voll = anteil > 0.5; if (voll) S.schichten++; S.einsaetze += d.einsaetze || 0; S.gerettet += d.gerettet || 0; S.tote += tot; S.gross += d.gross || 0; S.punkte += d.punkte || 0; if (voll) L.serie = gut ? L.serie + 1 : 0;
  neu.budget = Math.max(0, Math.round(STUFEN[L.stufe].budget * anteil + (d.gerettet || 0) * 2 + (d.gross || 0) * 15 - tot * 3)); L.budget += neu.budget; L.buch.push({ datum, stufe: L.stufe, einsaetze: d.einsaetze || 0, gerettet: d.gerettet || 0, tote: tot, gut, voll, budget: neu.budget, merk: (d.praegend || []).slice(0, 3).map((q) => `${q.titel}, ${q.ort}`) }); if (L.buch.length > 200) L.buch.shift();
  while (STUFEN[L.stufe].auf && aufgaben(L).every((a) => a[3])) { L.stufe++; neu.stufe = L.stufe; } for (const k in ORDEN) if (!L.orden[k] && ORDEN[k][2](L, voll ? d : null)) { L.orden[k] = datum; neu.orden.push(k); } return neu;
}
export function kaufe(L, k) { const K = KAUF[k], n = L.kauf[k] || 0; if (!K || n >= K[2] || L.budget < K[1]) return false; L.budget -= K[1]; L.kauf[k] = n + 1; return true; }
/** Startwerte fuer den Dienst aus Stufe und Anschaffungen */
export function richteEin(sim, L) {
  sim.ausbildung = L.kauf.ausbildung || 0; sim.vertrauen = Math.min(100, (sim.vertrauen ?? 70) + (L.kauf.buerger || 0) * 4); const dazu = (typ, n, W, vor) => { for (let i = 0; i < n; i++) { const w = sim.wachen.filter((q) => !q.extern && W.includes(q.typ))[i % Math.max(1, sim.wachen.filter((q) => !q.extern && W.includes(q.typ)).length)]; if (w) sim.neuesFahrzeug(typ, `${vor} ${w.name.replace(/^(Rettungswache|Feuerwache|Hauptwache)\s*/, '') || w.name} Zusatz ${i + 1}`, w.id); } };
  dazu('RTW', L.kauf.rtw || 0, ['rd', 'hiorg'], 'Rettung'); dazu('KTW', L.kauf.ktw || 0, ['rd', 'hiorg'], 'Rettung'); dazu('HLF20', L.kauf.hlf || 0, ['fw'], 'Florian'); return sim;
}
/** Eingelesene Datei pruefen, unbekannte Felder fallen weg */
export function pruefeLaufbahn(o) {
  if (!o || typeof o !== 'object' || o.v !== 1 || typeof o.stat !== 'object') throw new Error('Das ist keine gespeicherte Laufbahn.'); const L = neueLaufbahn(String(o.name || '').slice(0, 40)), zahl = (v) => Math.max(0, Math.round(Number(v) || 0)); L.stufe = Math.min(STUFEN.length - 1, zahl(o.stufe)); L.budget = Math.min(1e5, zahl(o.budget)); L.serie = zahl(o.serie); for (const k in L.stat) L.stat[k] = zahl(o.stat[k]); for (const k in KAUF) if (o.kauf?.[k]) L.kauf[k] = Math.min(KAUF[k][2], zahl(o.kauf[k])); for (const k in ORDEN) if (o.orden?.[k]) L.orden[k] = String(o.orden[k]).slice(0, 10);
  L.buch = (Array.isArray(o.buch) ? o.buch : []).slice(-200).map((b) => ({ datum: String(b.datum || '').slice(0, 10), stufe: Math.min(STUFEN.length - 1, zahl(b.stufe)), einsaetze: zahl(b.einsaetze), gerettet: zahl(b.gerettet), tote: zahl(b.tote), gut: !!b.gut, voll: b.voll !== false, budget: zahl(b.budget), merk: (Array.isArray(b.merk) ? b.merk : []).slice(0, 3).map((m) => String(m).slice(0, 120)) })); return L;
}
