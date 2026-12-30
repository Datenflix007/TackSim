/* Gebietsabsicherung: Fahrzeuge auf fremden Wachen und Bereitstellungsraeume ohne Einsatz */
import { TYPEN } from '../data/fahrzeuge.js';
export const GASTPLATZ = 4, GBRPLATZ = 10, GBRMAX = 3;
const abst = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

export const gebiet = {
  /** Fahrzeuge, die zur Absicherung auf dieser Wache oder in diesem Raum stehen oder dorthin unterwegs sind */
  gaeste(id) { return Object.values(this.F).filter((f) => f.gbr === id || (f.heimat && f.wache === id)); },
  gebietPlatz(id) { return ((this.gebiete || []).some((g) => g.id === id) ? GBRPLATZ : GASTPLATZ) - this.gaeste(id).length; },
  gebietFrei(id) { return this.verfuegbar().filter((f) => !f.veranst && !f.ueber && !f.defekt && !TYPEN[f.typ].luft && f.wache !== id && f.gbr !== id && f.heimat !== id); },
  /** Verlegt freie Fahrzeuge auf eine Wache oder in einen Gebietsraum. Ueberzaehlige bleiben, wo sie sind */
  stationiere(fids, id) {
    const g = (this.gebiete || []).find((q) => q.id === id), w = !g && this.wachen.find((q) => q.id === id && !q.extern); if (!g && !w) return; const frei = new Set(this.gebietFrei(id).map((f) => f.id)); let n = this.gebietPlatz(id); const L = [];
    for (const fid of [].concat(fids)) { if (n <= 0) break; if (!frei.has(fid)) continue; const f = this.F[fid], heim = f.heimat || f.wache; if (g) { const p = this.gebietStellplatz(g); if (!p) break; this._gebietLos(f); f.gbr = g.id; f.standort = [p.x, p.y, p.w]; } else { this._gebietLos(f); f.wache = w.id; f.heimat = heim; } this.heim(f); L.push(f); n--; }
    if (L.length) this.sprich('Leitstelle', `${L.length > 3 ? `${L.length} Fahrzeuge` : L.map((f) => f.ruf).join(', ')}: Gebietsabsicherung, ${g ? g.name : `Wache ${w.name}`} anfahren und dort einsatzbereit melden.`, { an: 'alle', rolle: 'lst', prio: 1 }); if (L.length < [].concat(fids).length) this.melde('tipp', { text: `Nur ${L.length} von ${[].concat(fids).length} Fahrzeugen verlegt. ${g ? g.name : w.name} nimmt höchstens ${g ? GBRPLATZ : GASTPLATZ} auf.` }); this.melde('stand');
  },
  /** Setzt das Fahrzeug auf die eigene Wache zurueck, ohne es zu bewegen */
  _gebietLos(f) { if (f.gbr) { f.gbr = null; f.standort = null; } if (f.heimat) { f.wache = f.heimat; f.heimat = null; } },
  loeseGebiet(fids) {
    const L = [].concat(fids).map((i) => this.F[i]).filter((f) => f && (f.gbr || f.heimat)); if (!L.length) return; for (const f of L) { this._gebietLos(f); if ([1, 2].includes(f.status) && f.ab === null && !f.pause && !f.dienst) this.heim(f); }
    this.sprich('Leitstelle', `${L.length > 3 ? `${L.length} Fahrzeuge` : L.map((f) => f.ruf).join(', ')}: Gebietsabsicherung aufgehoben, zurück zur eigenen Wache.`, { an: 'alle', rolle: 'lst', prio: 0 }); this.melde('stand');
  },
  setzeGebietsraum(x, y) {
    const G = this.gebiete ||= []; if (G.length >= GBRMAX) { this.melde('tipp', { text: `Mehr als ${GBRMAX} Bereitstellungsräume ohne Einsatz sind nicht zu führen.` }); return; } const q = this.graph.fang(x, y); if (!q || q.d > 150) { this.melde('tipp', { text: 'Hier führt keine Straße hin.' }); return; }
    const nr = [1, 2, 3].find((n) => !G.some((g) => g.nr === n)), s = this.graph.ka[q.e]?.name, g = { id: this.id('g'), nr, x: q.x, y: q.y, name: `Bereitstellungsraum Gebiet ${nr}`, ort: s || '' }; G.push(g); this.sprich('Leitstelle', `${g.name} eingerichtet${s ? ', ' + s : ''}.`, { an: 'alle', rolle: 'lst', prio: 1 }); this.melde('stand');
  },
  entferneGebietsraum(id) { const g = (this.gebiete || []).find((q) => q.id === id); if (!g) return; this.loeseGebiet(this.gaeste(id).map((f) => f.id)); this.gebiete = this.gebiete.filter((q) => q !== g); this.melde('stand'); },
  /** Freier Platz am Fahrbahnrand, lieber in der Nebenstrasse als auf der Hauptstrasse */
  gebietStellplatz(g) {
    const da = Object.values(this.F).filter((f) => f.standort).map((f) => ({ x: f.standort[0], y: f.standort[1] })), last = { autobahn: 1e4, rampe: 1e4, haupt: 90, neben: 15 }; let best = null, bv = 1e9;
    for (const p of this.graph.stellplaetze(g.x, g.y, { min: 0, max: 240, abstand: 13 })) { if (p.d > bv) break; const k = this.graph.ka[p.e], v = p.d + (last[k.typ] || 0); if (v >= bv || v >= 1e4 || da.some((q) => abst(q, p) < 11.5) || [k.a, k.b].some((n) => Math.hypot(this.graph.kn[n][0] - p.x, this.graph.kn[n][1] - p.y) < 12) || this.bahnBei(p.x, p.y)) continue; bv = v; best = p; } return best;
  },
  /** Einmaliger Hinweis, wenn eine groessere Wache leer gefahren ist */
  gebietTick() { if (this.t % 30 >= 1 || this.hinweise.gebiet || this.modus !== 'endlos') return; for (const w of this.wachen) { if (w.extern) continue; const F = Object.values(this.F).filter((f) => f.wache === w.id); if (F.length >= 4 && !F.some((f) => [1, 2].includes(f.status) && f.ab === null)) return this.tipp('gebiet', `${w.name} hat kein freies Fahrzeug mehr. Klick auf die Wache, um Fahrzeuge anderer Wachen zur Gebietsabsicherung dorthin zu verlegen.`); } },
};
