// Infektionsschutz: Verdacht erkennen, Schutzstufe festlegen, Fahrzeug je nach Erreger unterschiedlich lange desinfizieren.
import { FALL } from '../data/tafeln.js';
export const SCHUTZ = [
  { name: 'Basishygiene', text: 'Handschuhe, Wischdesinfektion', anlegen: 0, desinf: 0 },
  { name: 'Kontaktschutz', text: 'Schutzkittel, Handschuhe', anlegen: 45, desinf: 900 },
  { name: 'Tröpfchenschutz', text: 'FFP2, Schutzbrille, Kittel', anlegen: 70, desinf: 1200 },
  { name: 'Aerosolschutz', text: 'FFP3, Schutzanzug, Schutzbrille', anlegen: 130, desinf: 2400 },
];
const V = { r279: ['Norovirus', 1, 0.9], r262: ['Norovirus', 1, 0.7], r282: ['MRSA', 1, 0.6], r23: ['multiresistenter Keim', 1, 0.4], r281: ['Meningokokken', 2, 1], r280: ['Influenza', 2, 0.9], r220: ['Influenza', 2, 0.6], r260: ['Virusinfekt der Atemwege', 2, 0.7], s44: ['Influenza', 2, 0.6], r14: ['Virusinfekt', 2, 0.4], r267: ['Virusinfekt', 2, 0.5] };
const wurf = (id, k) => { let h = 2166136261; for (const c of id + k) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return ((h ^ (h >>> 15)) >>> 0) % 1000 / 1000; };

export const infektion = {
  /** Eigener Wurf ohne Zufallsgenerator, damit Szenarien reproduzierbar bleiben */
  pruefeInfekt(p) {
    if (p.quelleFall === 'trauma') return; const q = V[p.fall], w = wurf(p.id + this.seed, 'inf'); if (p.fall === 'r220' && w > 0.86) p.infekt = { name: 'offene Tuberkulose', stufe: 3 }; else if (q && w < q[2]) p.infekt = { name: q[0], stufe: q[1] }; else if (!q && p.alter > 74 && w < 0.09) p.infekt = { name: 'MRSA-Besiedlung', stufe: 1 };
  },
  infektVerdacht(t, p) {
    if (!p.infekt || p.schutz !== undefined) return; const s = p.infekt.stufe; if (this.mikro < 2 || this.szenario?.anleitung) { this.setzeSchutz(p.id, s, true); return; }
    this.anfrage({ von: t.name, titel: 'Infektionsschutz', lage: p.lage, pat: p.id, text: `${FALL[p.fall].titel}, ${p.alter} Jahre. Verdacht auf ${p.infekt.name}. Welche Schutzstufe legen wir an?`, optionen: [1, 2, 3, 0].map((n) => ({ text: `${SCHUTZ[n].name}: ${SCHUTZ[n].text}`, funk: `${SCHUTZ[n].name} anlegen`, tu: 'setzeSchutz', a: [p.id, n], lob: n === s ? 2 : n > s ? 0 : -2 })), frist: 75, standard: s - 1 });
  },
  setzeSchutz(pid, n, still) { const p = this.P[pid]; if (!p) return; p.schutz = n; if (p.infekt && n < p.infekt.stufe) p.exposition = true; if (!still) this.melde('stand'); },
  f_psa(t, pid) { const n = this.P[pid]?.schutz || 0; const f = this.F[t.fz]; for (const i of f?.trupps || [t.id]) this.T[i].psa = n; },
  psaSchritte(p) { const n = p.schutz || 0; return n ? [{ w: SCHUTZ[n].anlegen, txt: `${SCHUTZ[n].name} anlegen` }, { f: 'psa', a: [p.id] }] : []; },
  /** Nach der Uebergabe: Sekunden ausser Dienst und Grund, 0 wenn sofort wieder frei */
  desinfektionNach(P) {
    let n = 0, exp = false, name = ''; for (const p of P) { const s = Math.max(p.infekt?.stufe || 0, p.schutz || 0); if (s > n) { n = s; name = p.infekt?.name || ''; } if (p.exposition) exp = true; } if (!n) return null; return { sek: this.D(SCHUTZ[n].desinf + (exp ? 1500 : 0)), stufe: n, name, exp };
  },
};
