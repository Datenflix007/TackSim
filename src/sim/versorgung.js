// Versorgung am Patienten: Massnahmen aus dem Fallbild, dafuer noetiges Material und Zuordnung der Helfer.
// Beladung GW-San nach dem Begleitheft zum Ausstattungssatz GW-San Bund (BBK, 2012). Uebrige Fahrzeuge: Annahmen.
import { FALL } from '../data/tafeln.js';
export const ARTIKEL = {
  verband: ['Verbandpäckchen', 1], tourniquet: ['Tourniquets', 1], brand: ['Brandwundenverbandtücher', 1], infusion: ['Infusionen mit System', 1], hws: ['HWS-Orthesen', 1], schiene: ['Schienensätze', 1], becken: ['Beckenschlingen', 1], decke: ['Rettungs- und Einwegdecken', 1], o2: ['Sauerstoffplätze', 0], beatmung: ['Beatmungsgeräte und -beutel', 0], monitor: ['Monitore und Pulsoxymeter', 0], aed: ['Defibrillatoren', 0], trage: ['Tragen und Spineboards', 0],
}; // zweiter Wert: 1 wird verbraucht, 0 kommt nach dem Abtransport zurueck
export const BELADUNG = {
  ATV: { verband: 4, infusion: 1 },
  GWSAN: { verband: 120, tourniquet: 6, brand: 12, infusion: 45, hws: 30, schiene: 5, becken: 2, decke: 60, o2: 8, beatmung: 7, monitor: 4, aed: 2, trage: 15 },
  RTW: { verband: 10, tourniquet: 2, brand: 2, infusion: 6, hws: 3, schiene: 2, becken: 1, decke: 6, o2: 2, beatmung: 2, monitor: 1, aed: 1, trage: 1 }, NEF: { verband: 5, tourniquet: 2, infusion: 5, becken: 1, o2: 1, beatmung: 2, monitor: 1, aed: 1 },
  KTW: { verband: 6, tourniquet: 1, hws: 1, decke: 3, o2: 1, beatmung: 1, monitor: 1, aed: 1 }, KTWB: { verband: 10, tourniquet: 2, infusion: 4, hws: 2, schiene: 1, decke: 6, o2: 2, beatmung: 1, monitor: 1, trage: 2 }, ARZTKW: { verband: 10, tourniquet: 3, infusion: 10, becken: 1, o2: 2, beatmung: 2, monitor: 2, aed: 1 },
  MTWSAN: { verband: 12, decke: 10, tourniquet: 2 }, HLF20: { verband: 6, tourniquet: 1, decke: 4, trage: 2 }, WLF_MANV: { verband: 150, tourniquet: 12, brand: 18, infusion: 100, hws: 25, schiene: 12, becken: 4, decke: 100, o2: 16, beatmung: 8, monitor: 10, aed: 3, trage: 50 }, UHS: { verband: 40, tourniquet: 3, brand: 3, infusion: 12, hws: 4, schiene: 4, becken: 1, decke: 25, o2: 3, beatmung: 2, monitor: 2, aed: 2, trage: 5 },
};
const MUSTER = [[/tourniquet/i, 'tourniquet'], [/brandwund|steriles abdecken/i, 'brand'], [/druckverband|wundversorgung|fremdkörper belassen|augen abdecken|thoraxverschluss/i, 'verband'], [/beatmung|atemwege frei|absaugen/i, 'beatmung'], [/sauerstoff/i, 'o2'], [/hws|achsengerecht/i, 'hws'], [/becken/i, 'becken'], [/ruhigstellung/i, 'schiene'], [/schockbek|schocklag/i, 'infusion'], [/wärme|nasse kleidung/i, 'decke'], [/reanimation|aed|defibrill/i, 'aed'], [/monitoring|ekg|vitalwerte|blutdruck/i, 'monitor']];
const plan = new Map();
/** Behandlungsschritte eines Fallbilds: [Text, Artikel oder ''] */
export function schritteVon(fid) {
  let L = plan.get(fid); if (L) return L; const f = FALL[fid]; if (!f) return []; const da = new Set(); L = [[f.vital?.gcs < 9 ? 'Ansprache, keine Reaktion' : 'Ansprechen, Beschwerden erfragen', '']];
  for (const m of f.massnahmen) { if (/notarzt|polizei|feuerwehr|hausarzt/i.test(m)) continue; let a = MUSTER.find(([r]) => r.test(m))?.[1] || ''; if (a === 'brand' && !/brand|verbrenn|verbrüh|verätz|ablöschen/i.test(f.titel + f.beschreibung)) a = 'verband'; if (a && da.has(a)) a = ''; if (a) da.add(a); L.push([m, a]); }
  if (f.sk === 1) for (const [a, t] of [['infusion', 'Venöser Zugang, Infusion'], ['o2', 'Sauerstoffgabe'], ['monitor', 'Monitoring']]) if (!da.has(a) && !(a === 'o2' && da.has('beatmung'))) { da.add(a); L.push([t, a]); }
  L.sort((p, q) => (p[1] === 'tourniquet' ? -1 : 0) - (q[1] === 'tourniquet' ? -1 : 0)); plan.set(fid, L); return L;
}
/** Worte zwischen Helfern und Ansprechbaren */
export const SATZ = { frage: ['Hallo, können Sie mich hören?', 'Wo tut es weh?', 'Wie heißen Sie?', 'Bekommen Sie gut Luft?', 'Haben Sie Allergien?', 'Drücken Sie mal meine Hand.', 'Ich bleibe bei Ihnen.', 'Ist Ihnen kalt?'], antwort: ['Mein Bein tut so weh …', 'Mir ist schlecht.', 'Ich bekomme schlecht Luft.', 'Wo ist meine Frau?', 'Was ist passiert?', 'Mir ist kalt.', 'Danke.', 'Muss ich ins Krankenhaus?'] };

export const versorgung = {
  medLage(p) { const l = this.L[p.stelle ? this.S[p.stelle]?.lage : p.lage]; return l?.art === 'sanfall' && this.veranst ? this.L[this.veranst.lage] : l; },
  med(l) { return (l.med ||= {}); },
  ladeMed(l, B, k = 1) { if (!l || !B) return; const M = this.med(l); for (const a in B) { const m = (M[a] ||= { ist: 0, soll: 0 }); m.ist += Math.round(B[a] * k); const weg = Object.values(this.P).reduce((n, p) => n + (this.medLageAlt(p) === l ? (p.bind || []).filter((b) => b === a).length : 0), 0); m.soll = Math.max(m.soll, m.ist + weg); } l.medLeer = null; },
  /** Entnimmt einen Artikel. false: nichts mehr da */
  nimmMed(l, a) {
    if (!a || this.mikro < 2 || !l) return true; const m = l.med?.[a]; if (m?.ist > 0) { m.ist--; m.weg = (m.weg || 0) + 1; return true; }
    if (l.eintreffen && l.art !== 'wachdienst' && this.patienten(l.id).length < 4) return true; // Kleineinsatz: das Fahrzeugmaterial reicht
    if (!(l.medFrage > this.t)) { l.medFrage = this.t + 900; const frei = ARTIKEL[a][1] ? 'verbraucht' : 'alle in Benutzung'; this.anfrage({ von: 'Materialstelle', titel: 'Nachschub', lage: l.id, text: `${ARTIKEL[a][0]} sind ${frei}. Wie kommen wir an Nachschub?`, optionen: [{ text: 'Medizinisches Material nachfordern', funk: 'Material wird nachgefordert', tu: 'fordereMaterial', a: [l.id, 'verband'], lob: 1 }, { text: 'Mit Bordmitteln der Rettungswagen überbrücken', funk: 'Bordmittel der Rettungswagen nutzen', tu: 'medVonFahrzeugen', a: [l.id], lob: 0 }, { text: 'Improvisieren', funk: 'Vorerst improvisieren', lob: -1 }], frist: 120, standard: 0 }); } return false;
  },
  medVonFahrzeugen(lid) { const l = this.L[lid]; if (l) for (const f of Object.values(this.F).filter((q) => q.lage === lid && q.status === 4 && ['RTW', 'KTW', 'KTWB'].includes(q.typ)).slice(0, 4)) this.ladeMed(l, BELADUNG[f.typ], 0.5); },
  /** Schritte werden mit dem Behandlungsfortschritt faellig, jeder braucht sein Material */
  behandlungTick() {
    for (const id in this.P) { const p = this.P[id]; if (p.bind?.length && (['fz', 'klinik', 'entlassen'].includes(p.ort) || p.zustand <= 0)) { const M = this.medLageAlt(p)?.med; for (const a of p.bind) if (M?.[a]) M[a].ist++; p.bind = null; } if (!(p.behandelt > 0) || p.zustand <= 0 || ['klinik', 'entlassen', 'fz'].includes(p.ort)) continue;
      const S = schritteVon(p.fall), n = p.schritt || 0; if (n >= S.length || p.behandelt < (n + 0.35) / (S.length + 0.6)) continue; const [, a] = S[n], l = this.medLage(p); if (a && !this.nimmMed(l, a)) { if (p.fehlt !== a) { p.fehlt = a; p.fehltSeit = this.t; } p.behandelt = Math.max(0, p.behandelt - 0.0008); if (this.t - p.fehltSeit < this.D(500)) continue; (p.ohne ||= []).push(a); } else if (a) { (p.mat ||= []).push(a); if (!ARTIKEL[a][1]) { (p.bind ||= []).push(a); p.medL = l?.id; } } p.fehlt = null; p.schritt = n + 1; }
  },
  medLageAlt(p) { return this.L[p.medL] || this.medLage(p); },
  /** Waehlt den Patienten, um den sich ein Trupp in einer Stelle als Naechstes kuemmert */
  naechsterPatient(q, t) {
    const da = new Set(Object.values(this.T).filter((o) => o !== t && o.auf?.stelle === q.id && o.auf.pat).map((o) => o.auf.pat)); let b = null, w = -1; for (const p of this.patienten(null, (r) => r.stelle === q.id && r.zustand > 0 && r.sk !== 5 && r.ort === 'platz' && !r.res)) { if (da.has(p.id)) continue; const v = ({ 1: 3, 2: 1.6, 3: 0.7, 4: 1 }[p.sk] || 1.2) * (1.15 - (p.behandelt || 0)) * (1 + Math.min(2, (this.t - (p.besuch ?? this.t - 200)) / 200)) * (t.art === 'arzt' && p.sk === 1 ? 1.6 : 1); if (v > w) { w = v; b = p; } } return b;
  },
  amPatienten(t, a, q) { const p = this.naechsterPatient(q, t); if (!p) return false; p.besuch = this.t; a.pat = p.id; a.bis = this.t + { 1: 45, 2: 30, 3: 18 }[p.sk || 2]; t.pfad = null; a.s = [{ g: [p.x, p.y] }, { dauer: 1, txt: 'Patienten versorgen' }]; a.i = 0; return true; },
  /** Was macht der Trupp gerade? Fuer Anzeige und Karte */
  taetigkeit(t) { const p = t.auf?.pat && this.P[t.auf.pat]; if (!p || p.zustand <= 0) return null; const S = schritteVon(p.fall), n = Math.min(S.length - 1, p.schritt || 0); return (p.schritt || 0) >= S.length ? 'betreut und überwacht' : p.fehlt ? `wartet auf ${ARTIKEL[p.fehlt][0]}` : S[n][0]; },
  /** Weg durch Eingang und Ausgang des Behandlungsplatzes */
  bhpRein(s) { return s?.typ === 'bhp' ? [{ g: { s: s.id, u: -24.5, v: 0 } }, { w: 7, txt: 'Eingangssichtung am Behandlungsplatz' }, { g: { s: s.id, u: 0, v: 0 } }] : []; },
  bhpRaus(s, pid) { return s?.typ === 'bhp' ? [{ g: { s: s.id, u: 0, v: 0 } }, { g: { s: s.id, u: 24.5, v: 0 } }, { f: 'ausgang', a: [s.id, pid] }] : []; },
};
