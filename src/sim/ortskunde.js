// Ortskunde: In welchem Ort liegt ein Punkt, wie schnell darf man dort fahren, wie schnell faehrt diese Besatzung?
import { mitte } from '../karte/geo.js'; import { TEMPO_AUSSEN } from '../karte/graph.js'; import { streu } from './streu.js';
/** Hoechsttempo in m/s: [klein ohne, klein mit Sondersignal, gross ohne, gross mit Sondersignal]. Annahmen nach Bauart */
export const DECKEL = [36, 42, 24, 29];
/** Spanne der Fahrstile: vorsichtig bis wagemutig */
export const STIL = [0.9, 1.16];
export const ortskunde = {
  /** Name der Stadt oder des Dorfs, zu dem der Punkt gehoert. Staedte reichen weiter als Doerfer */
  ortsname(x, y) { let b = null, bd = 1e12; for (const o of this.karte.orte || []) { if (!['stadt', 'dorf'].includes(o.typ)) continue; const d = Math.hypot(o.x - x, o.y - y) / (o.typ === 'stadt' ? 2.2 : 1); if (d < bd) { bd = d; b = o.name; } } return b || this.karte.name || ''; },
  /** Auf Karten mit mehreren Staedten gehoert der Ort zur Adresse */
  adresse(l) { if (!l) return ''; const viele = this._viele ??= (this.karte.orte || []).filter((o) => o.typ === 'stadt').length > 1; if (!viele || l.x === undefined) return l.ort; const n = this.ortsname(l.x, l.y); return !n || String(l.ort).includes(n) ? l.ort : `${l.ort}, ${n}`; },
  /** Landstrassen erkennen: kein Haus in der Naehe. OpenStreetMap nennt teils das zulaessige Tempo, das geht vor */
  legeTempo() {
    const Z = 70, H = new Set(); for (const g of this.karte.gebaeude || []) { const [x, y] = mitte(g.pkt), i = Math.floor(x / Z), j = Math.floor(y / Z); for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) H.add(`${i + a},${j + b}`); }
    for (const k of this.graph.ka) { if (!['haupt', 'neben', 'wohn'].includes(k.typ) || k.kreis) continue; if (k.tempo) { k.v = Math.round(k.tempo * 1.5 / 3.6 / 1.22 * 10) / 10; k.ao = k.tempo >= 70; continue; } if (!TEMPO_AUSSEN[k.typ]) continue; const a = this.graph.kn[k.a], b = this.graph.kn[k.b], n = Math.max(1, Math.ceil(k.l / Z)); let frei = true; for (let i = 0; i <= n && frei; i++) frei = H.size > 0 && !H.has(`${Math.floor((a[0] + (b[0] - a[0]) * i / n) / Z)},${Math.floor((a[1] + (b[1] - a[1]) * i / n) / Z)}`); if (frei) { k.ao = true; k.v = TEMPO_AUSSEN[k.typ]; } }
  },
  /** Fahrstil der Besatzung auf dieser Anfahrt. Wer schneller faehrt, verunglueckt eher */
  fahrstil(f) { return !this.leben || !(this.sosi(f)) ? 1 : STIL[0] + (STIL[1] - STIL[0]) * streu(`${this.seed}|${f.id}|${f.lage || ''}|stil`); },
  sosi(f) { return [3, 7].includes(f.status) && (f.signal ?? 3) > 1; },
  /** Unfallrisiko nach Fahrstil: vorsichtig ein Viertel, wagemutig gut das Dreifache */
  stilRisiko(f) { const k = (this.fahrstil(f) - STIL[0]) / (STIL[1] - STIL[0]); return this.leben ? 0.25 + 3 * k * k : 1; },
  /** Wunschtempo auf einer Strecke, noch ohne Verkehr, Kurven und Ampeln */
  tempoAuf(f, grund) { const T = this.typ(f), v = grund * (f.weg?.k ?? 1) * this.signalFaktor(f); if (T.luft) return v; const s = this.sosi(f), g = T.l > 8; return Math.min(v * this.fahrstil(f), DECKEL[(g ? 2 : 0) + (s ? 1 : 0)] * (g ? 1 : 0.98)); },
};
