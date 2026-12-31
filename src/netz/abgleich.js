// Zustandsabgleich: Die Leitung rechnet, Mitspielende erhalten nur geaenderte Felder und bewegen Figuren dazwischen weiter.
import { Sim } from '../sim/spiel.js';
import { BEFEHLE } from '../sim/bedienung.js';
const TABELLEN = ['F', 'T', 'P', 'L', 'S', 'G', 'B'];
const EINZELN = ['uhr', 'wind', 'wetter', 'anfragen', 'veranst', 'beendet', 'kliniken', 'zeichnung', 'auto', 'mikro', 'getrennt', 'wetterAuto', 'einspielAuto', 'uebergang', 'dmo', 'endlos', 'entscheidungen', 'wachen', 'ueberUnterwegs', 'mensch', 'lstBelegt', 'planung', 'staus', 'kats', 'bezirke', 'warnungen', 'notrufAn', 'anrufe', 'stopp', 'notizen', 'post', 'konferenz', 'zuege', 'schranken', 'baustelle', 'aao', 'postAuto', 'fristFaktor', 'nachbarWeg', 'nachbarFragt', 'leben', 'monat', 'strasse', 'spuren', 'rueck', 'unfallorte', 'praegend', 'ausbildung', 'funkDichte', 'bahnstoer', 'bahnsteig', 'personenunfall', 'bahnDichte'];
/** Nur fuer die Leitung noetig, spart Bandbreite */
const OHNE = { T: ['pfad', '_pf', 'leer', 'strapaze', 'pause', 'akku', 'heimat'], P: ['pfad', 'verfall', 'versorg', 'bind', 'medL', 'fehltSeit', 'besuch'], F: ['frei', 'vakt', 'km', 'zielP', 'dann', 'haengt', 'raus', 'ladung', 'wartetUfer', 'griff', 'zuletztLage'], L: ['redeMerk', 'posten', 'nach', 'ruhe', 'unruhe', 'gefordert', '_gaffer'], S: ['last'], G: ['fort', 'dicht'], B: [] };
const zahl = (v) => typeof v === 'number' ? Math.round(v * 100) / 100 : v;
/** Fahrplan mit Ampeln, Kurven und Schranken rechnet nur die Leitung */
const schlank = (k, v) => k === 'weg' && v?.ab ? { ...v, ab: undefined, halte: undefined, kurven: undefined, bue: undefined } : v;
const text = (v) => JSON.stringify(v, (_, w) => zahl(w)) ?? 'null';
export class Sender {
  constructor(sim) { this.sim = sim; this.alt = {}; this.einzeln = {}; this.funk = []; this.status = []; }
  voll() { const o = this.sim.speichern(); o.funk = o.funk.slice(-60); o.status = []; o.plan = []; return o; }
  /** Unterschiede seit dem letzten Aufruf */
  unterschied(tempo) {
    const d = { t: zahl(this.sim.t), tempo, v: zahl(this.sim.vertrauen), n: zahl(this.sim.netz) }; for (const k of TABELLEN) { const jetzt = this.sim[k], alt = this.alt[k] ||= new Map(); const ohne = OHNE[k]; let neu = null; for (const id in jetzt) { const o = jetzt[id]; let a = alt.get(id); if (!a) alt.set(id, a = {}); let dd = null; for (const f in o) { if (ohne.includes(f)) continue; const s = text(schlank(f, o[f])); if (a[f] !== s) { a[f] = s; (dd ||= {})[f] = JSON.parse(s); } } for (const f in a) if (!(f in o)) { delete a[f]; (dd ||= {})[f] = null; } if (dd) (neu ||= {})[id] = dd; } const weg = []; for (const id of alt.keys()) if (!(id in jetzt)) { alt.delete(id); weg.push(id); } if (neu) d[k] = neu; if (weg.length) (d.weg ||= {})[k] = weg; }
    for (const k of EINZELN) { const s = text(this.sim[k]); if (this.einzeln[k] !== s) { this.einzeln[k] = s; (d.x ||= {})[k] = JSON.parse(s); } } if (this.funk.length) { d.funk = this.funk; this.funk = []; } if (this.status.length) { d.st = this.status; this.status = []; } return d;
  }
}
/** Spiegel der laufenden Simulation bei Mitspielenden: rechnet nicht, schickt Befehle an die Leitung */
export function baueSpiegel(karte, stand, sende) {
  const s = Sim.laden(karte, stand); s.spiegel = true; s.tempoFern = 1; for (const b in BEFEHLE) s[b] = (...a) => { sende(b, a); return undefined; };
  s.schritt = (dt) => { const g = dt * s.tempoFern; s.t += g; const k = Math.min(1, dt * 2.6); for (const T of [s.F, s.T, s.P]) for (const id in T) { const o = T[id]; if (o.zx === undefined) continue; const dx = o.zx - o.x, dy = o.zy - o.y; if (Math.abs(dx) + Math.abs(dy) > 160) { o.x = o.zx; o.y = o.zy; } else { o.x += dx * k; o.y += dy * k; } if (o.zd !== undefined) o.w += Math.atan2(Math.sin(o.zd - o.w), Math.cos(o.zd - o.w)) * Math.min(1, k * 1.6); } };
  s.uebernimm_ = (d) => {
    if (Math.abs(d.t - s.t) > 3) s.t = d.t; else s.t += (d.t - s.t) * 0.5; s.tempoFern = d.tempo; s.vertrauen = d.v; s.netz = d.n; for (const k of TABELLEN) { for (const id in d[k] || {}) { const q = d[k][id], o = s[k][id]; if (!o) { s[k][id] = q; if (q.x !== undefined) { q.zx = q.x; q.zy = q.y; } continue; } const bewegt = ['F', 'T', 'P'].includes(k); for (const f in q) { if (bewegt && f === 'x') { o.zx = q.x; o.zy ??= o.y; } else if (bewegt && f === 'y') { o.zy = q.y; o.zx ??= o.x; } else if (bewegt && f === 'w') o.zd = q.w; else o[f] = q[f]; } } for (const id of d.weg?.[k] || []) delete s[k][id]; }
    const vor = new Set(s.anfragen.map((a) => a.id)); for (const k in d.x || {}) s[k] = d.x[k]; if (d.x?.kats) { s.graph.zu = new Set(Object.entries(s.kats.bruecken || {}).filter((q) => q[1]).map((q) => +q[0])); s.graph.sperr = new Set(s.kats.gesperrt || []); s.baustellenLaden(); s._teile = null; } if (d.x?.anfragen) for (const a of s.anfragen) if (!vor.has(a.id)) s.melde('anfrage', a); if (d.S || d.weg?.S || d.B || d.weg?.B) s.hindernisse(); for (const m of d.funk || []) { if (m.intern) { (s.innen ||= []).push(m); if (s.innen.length > 240) s.innen.splice(0, 60); s.melde('funk', m); continue; } s.funk.push(m); s.notiere(m); s.melde('funk', m); } for (const m of d.st || []) s.melde('fms', m); if (s.funk.length > 400) s.funk.splice(0, 100);
  };
  return s;
}
const LST = new Set(['fordereWinterdienst', 'ordneRuf', 'rufNeu', 'beendeRuf', 'trenneRuf', 'legeZusammen', 'setzeFunkdichte', 'wiederhole', 'frageNachbar', 'setzeMeldung', 'hoertZu', 'stationiere', 'loeseGebiet', 'setzeGebietsraum', 'entferneGebietsraum', 'setzeFahrweise', 'alarmiereKlinik', 'klinikNormal', 'schreibeTagebuch', 'setzeStopp', 'brichAb', 'brichAlleAb', 'alarmiere', 'einruecken', 'rueckeEin', 'versetzeZu', 'setzeAnfahrt', 'setzeSignal', 'setzeSignalLage', 'sendeStatus', 'tanke', 'fordereExtern', 'fordereUeberregional', 'fordereMaterial', 'schalteUebergang', 'direktTransport', 'antworte', 'zeigeHin', 'meldeText', 'warne', 'durchsageFahrt', 'busse', 'setzeNotruf', 'nimmAn', 'frage', 'freieFrage', 'wiederholeAnruf', 'beruhige', 'legeAn', 'telefonhilfe', 'verweise', 'auflegen', 'richteEin', 'setzeEa', 'richteKrisenstab', 'setzeKrisenstab', 'ergaenzeLeuchtturm', 'katsStelle']);
const NURLST = new Set(['ordneRuf', 'rufNeu', 'beendeRuf', 'trenneRuf', 'legeZusammen', 'setzeMeldung', 'alarmiere', 'sendeStatus', 'direktTransport', 'schalteUebergang', 'setzeNotruf', 'nimmAn', 'frage', 'freieFrage', 'wiederholeAnruf', 'beruhige', 'legeAn', 'telefonhilfe', 'verweise', 'auflegen']);
/** Darf diese Funktion den Befehl geben? null heisst ja. rolle: beide | lst | el | fw | rd | pol | zu */
export function darf(sim, rolle, name, args) {
  if (!Object.hasOwn(BEFEHLE, name) || !Array.isArray(args) || args.length > 8 || JSON.stringify(args).length > 20000) return 'unbekannt'; if (rolle === 'zu' && !['zeigeHin', 'meldeText'].includes(name)) return 'nur Zuschauen'; const art = BEFEHLE[name]; if (rolle === 'lst' && !LST.has(name)) return 'nur für die Einsatzleitung'; if (rolle === 'el' && sim.mensch.lst && NURLST.has(name)) return 'nur für die Leitstelle';
  if (name === 'antworte') { const a = sim.anfragen.find((q) => q.id === args[0]); if (a && !sim.sieht(a, rolle)) return 'nicht deine Anfrage'; }
  if (art && ['fw', 'rd', 'pol'].includes(rolle)) { for (const id of [].concat(args[0])) if (sim.dienstVon(id) !== rolle) return 'nicht dein Fachdienst'; } if (['fw', 'rd', 'pol'].includes(rolle) && ['ordneRueckbau', 'busAbfahrt', 'setzeBusGruen', 'setzeSprechgruppe', 'fordereTbz', 'schliesseKonferenz', 'funkVorschlag', 'schreibePost', 'beantwortePost', 'legePostAb', 'waehleLinie', 'antworteKonferenz', 'uebergibKonferenz', 'setzeSprecher', 'rufeKonferenz', 'setzeStopp', 'brichAb', 'brichAlleAb', 'stelleEin', 'einspielung', 'lageHier', 'zufallslage', 'setzeWetter', 'stelleTor', 'starteDienst', 'verschiebeAufbau', 'baueEinrichtung', 'entferneEinrichtung', 'legeRettungsweg', 'entferneRettungsweg', 'baueStandpunkt', 'entferneStandpunkt', 'setzeTransport', 'setzeZufahrt', 'setzeSchritt', 'raeume', 'absuche', 'setzePendel', 'abtransport'].includes(name)) return 'nur für die Einsatzleitung'; return null;
}
/** Prueft einen eingehenden Befehl und fuehrt ihn aus */
export function fuehreBefehlAus(sim, rolle, name, args) {
  const nein = darf(sim, rolle, name, args); if (nein) return nein; if (name === 'einspielung') args = args.slice(0, 1);
  try { return sim[name](...args); } catch (e) { console.error('Befehl fehlgeschlagen', name, e); return 'fehlgeschlagen'; }
}
