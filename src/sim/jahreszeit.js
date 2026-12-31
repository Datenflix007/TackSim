// Jahreszeit und Strassenzustand: Sonnenstand, Temperatur, Naesse, Schnee und Eis. Der Zustand der Strasse folgt dem Wetter
// verzoegert. Ohne sim.monat gilt die alte feste Dunkelheit. Alle Raten sind Annahmen.
import { steigung } from '../karte/relief.js'; import { inPoly, rahmen } from '../karte/geo.js'; import { streu } from './streu.js';
export const MONATE = ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'];
export const SAISON = { fruehling: ['Frühling', 4], sommer: ['Sommer', 7], herbst: ['Herbst', 10], winter: ['Winter', 1] };
export const saisonVon = (m) => !m ? null : m < 3 || m === 12 ? 'winter' : m < 6 ? 'fruehling' : m < 9 ? 'sommer' : 'herbst';
const MITTEL = [1, 2, 6, 10, 15, 18, 20, 20, 15, 10, 5, 2], WAND = Math.PI / 180;
/** Sonnenauf- und -untergang in Ortszeit, Sommerzeit von April bis Oktober */
export function sonne(monat, breite = 51) {
  const d = -23.44 * Math.cos(2 * Math.PI * (monat * 30.4 - 15 + 10) / 365) * WAND, f = Math.max(-60, Math.min(60, breite)) * WAND, c = (Math.sin(-0.83 * WAND) - Math.sin(f) * Math.sin(d)) / (Math.cos(f) * Math.cos(d));
  const h = Math.acos(Math.max(-1, Math.min(1, c))) / WAND / 15, mittag = 12.2 + (monat > 3 && monat < 11 ? 1 : 0); return { auf: mittag - h, unter: mittag + h };
}
const GEHOERT = { winter: /advent|weihnacht|christbaum|silvester|glatteis|glätte|schnee|eisfl|rodel|kamin|eingefroren/i, sommer: /wald|flächenbrand|böschung|wiese|stroh|mähdrescher|ernte|acker|feld|bad\b|schwimm|badesee|wespe|hitze|grill/i, herbst: /laub|pilz|sturm|nebel|wild/i, fruehling: /osterfeuer|motorrad|krad|hochwasser/i };
export const jahreszeit = {
  dunkelNach(h) { const { auf, unter } = this._sonne?.m === this.monat ? this._sonne : (this._sonne = { m: this.monat, ...sonne(this.monat, this.karte.ursprung?.lat) }); const k = (a) => Math.max(0, Math.min(1, a)); return h < 12 ? k((auf + 0.15 - h) / 0.85) : k((h - unter + 0.15) / 0.85); },
  temperatur() {
    const w = this.wetter; if (!this.monat) return { hitze: 34, schnee: -2 }[w] ?? 14; const h = this.stunde, tag = Math.floor((this.uhr + this.t) / 86400), klar = w === 'heiter' || w === 'hitze';
    const t = MITTEL[this.monat - 1] + (streu(`${this.seed}|${tag}`) - 0.5) * 5 + Math.cos((h - 15) / 12 * Math.PI) * (klar ? 5 : 2.5) + ({ hitze: 9, regen: -1.5, gewitter: -2, sturm: -1 }[w] || 0); return w === 'schnee' ? Math.min(-0.5, t - 3) : w === 'hitze' ? Math.max(28, t) : t;
  },
  /** Wetterwechsel passend zur Jahreszeit: im Winter schneit es, Hitze gibt es nur im Sommer */
  saisonWetter(w) { const s = saisonVon(this.monat); if (!s) return w; if (s === 'winter' && ['regen', 'gewitter'].includes(w)) return streu(`${this.seed}w${Math.round(this.t)}`) < 0.55 ? 'schnee' : 'regen'; if (w === 'hitze' && s !== 'sommer') return 'heiter'; if (w === 'schnee' && s !== 'winter') return 'regen'; if (s === 'herbst' && w === 'heiter' && streu(`${this.seed}h${Math.round(this.t)}`) < 0.4) return 'nebel'; return w; },
  /** Wie gut passt ein Einsatzbild zur Jahreszeit? Faktor auf die Haeufigkeit */
  saisonFaktor(v) { const s = saisonVon(this.monat); if (!s) return 1; const t = `${v.name || ''} ${v.text || ''}`; for (const k in GEHOERT) if (GEHOERT[k].test(t)) return k === s ? 2.6 : (k === 'winter' && s !== 'winter') || (k === 'sommer' && s === 'winter') ? 0.06 : 0.6; return 1; },

  /* ---------- Strasse ---------- */
  strassenStart() { const w = this.wetter; return { n: ['regen', 'gewitter'].includes(w) ? 1 : 0, s: w === 'schnee' ? 1 : 0, e: 0, r: 0, wd: 0, stufe: null }; },
  strassenTick() {
    const S = this.strasse ||= this.strassenStart(), w = this.wetter, T = this.temperatur(), k = this.real ? 1 : 2, b = (v) => Math.max(0, Math.min(1, v));
    if (w === 'schnee') { S.s = b(S.s + k / 1500); S.n = b(S.n + k / 4000); } else if (w === 'regen' || w === 'gewitter') { S.n = b(S.n + k / (w === 'regen' ? 420 : 200)); if (T < 0) S.e = b(S.e + k / 700); }
    else S.n = b(S.n - k / 3600 * (0.5 + Math.max(0, T) / 14) * (w === 'sturm' ? 1.8 : w === 'nebel' ? 0.3 : 1));
    if (T > 1 && S.s) { const d = Math.min(S.s, k * T / 26000); S.s -= d; S.n = b(S.n + d); } if (T < 0 && S.n > 0.12) { S.e = b(S.e + k * S.n / 1800); S.n = b(S.n - k / 6000); } else if (T > 0.8 && S.e) { const d = Math.min(S.e, k * T / 9000); S.e -= d; S.n = b(S.n + d); }
    /* Winterdienst raeumt und streut zuerst die Hauptstrassen, von selbst erst nach einer halben Stunde */
    const schlimm = Math.max(S.s, S.e) > 0.3; if (schlimm && !S.wd) S.wd = this.t + this.D(5400); if (!schlimm && S.r < 0.02) S.wd = 0; if (S.wd && this.t > S.wd) S.r = b(S.r + k / 1500); else S.r = b(S.r - k / 5000); if (w === 'schnee') S.r = b(S.r - k / 7000);
    if (this.leben && this.t % 2 < 1) for (const id in this.F) { const f = this.F[id]; if (!f.weg || this.typ(f).luft) { if (f.griff !== undefined) f.griff = undefined; continue; } if (S.s < 0.05 && S.e < 0.05 && !(T < 2 && S.n > 0.2)) { f.griff = undefined; continue; } const q = this.graph.fang(f.x, f.y); f.griff = q ? Math.round(this.kantenGriff(q.e) * 100) / 100 : undefined; }
    const art = this.strassenArt(), alt = S.stufe; if (alt !== art) { S.stufe = art; if (alt !== null && this.t > 5 && ['glatt', 'schnee'].includes(art)) this.sprich('Leitstelle', art === 'glatt' ? 'Achtung, überfrierende Nässe. Brücken, Waldstücke und Steigungen sind zuerst glatt. Fahrweise anpassen.' : 'Geschlossene Schneedecke auf Nebenstraßen. Längere Bremswege einplanen, der Winterdienst räumt zuerst die Hauptstraßen.', { rolle: 'lst', prio: 2, klar: true }); this.melde('stand'); }
  },
  strassenArt() { const S = this.strasse || this.strassenStart(); return S.e > 0.22 ? 'glatt' : S.s > 0.25 ? 'schnee' : S.n > 0.3 ? 'nass' : 'trocken'; },
  /** Kanten, die zuerst ueberfrieren: Bruecken, Waldstuecke, Steigungen */
  glattKanten() {
    if (this._glattK) return this._glattK; const g = this.graph, W = this.karte.flaechen.filter((f) => f.typ === 'wald').map((f) => ({ p: f.pkt, b: rahmen(f.pkt) })), M = new Map(); g.ka.forEach((k, e) => { if (['weg', 'zufahrt'].includes(k.typ) || k.tunnel) return; const a = g.kn[k.a], b = g.kn[k.b], x = (a[0] + b[0]) / 2, y = (a[1] + b[1]) / 2; if (k.bruecke) M.set(e, 'Brücke'); else if (W.some((w) => x > w.b[0] - 12 && x < w.b[2] + 12 && y > w.b[1] - 12 && y < w.b[3] + 12 && [[0, 0], [12, 0], [-12, 0], [0, 12], [0, -12]].some(([u, v]) => inPoly(x + u, y + v, w.p)))) M.set(e, 'Waldstück'); else if (this.karte.hoehen && Math.abs(steigung(this.karte, x, y, Math.atan2(b[1] - a[1], b[0] - a[0]))) > 0.06) M.set(e, 'Steigung'); }); Object.defineProperty(this, '_glattK', { value: M, enumerable: false, configurable: true }); return M;
  },
  /** Haftung 1 trocken bis 0,25 Glatteis */
  griffBei(typ = 'neben', spot = false) { const S = this.strasse || this.strassenStart(), r = ['haupt', 'autobahn', 'rampe'].includes(typ) ? S.r : S.r * 0.35, T = spot ? this.temperatur() : 9, e = Math.min(1, S.e * (spot ? 1.7 : 1) + (T < 2 && S.n > 0.2 ? 0.3 : 0)); return Math.max(0.25, 1 - 0.18 * S.n - (0.45 * S.s + 0.62 * e) * (1 - r)); },
  kantenGriff(e) { return this.griffBei(this.graph.ka[e]?.typ, this.glattKanten().has(e)); },
  griffVon(f) { if (!this.leben) return 1; return f.griff ?? this.griffBei('haupt'); },
  /** Tempo aus Sicht und Strasse. Bei frischem Regen und Schnee gleich den frueheren festen Werten */
  wetterTempo() { if (!this.leben) return { schnee: 0.6, regen: 0.88, sturm: 0.85, nebel: 0.75 }[this.wetter] || 1; const S = this.strasse || this.strassenStart(); return ({ sturm: 0.85, nebel: 0.75, gewitter: 0.92 }[this.wetter] || 1) * (1 - 0.12 * S.n) * (1 - 0.4 * S.s * (1 - 0.6 * S.r)) * (1 - 0.35 * S.e * (1 - 0.6 * S.r)); },
  /** Zuegig bei Glaette ist riskant, Unfaelle eigener Fahrzeuge bleiben trotzdem selten */
  glaetteRisiko(f) { if (!this.leben) return this.wetter === 'schnee' ? 2.5 : 1; const g = this.griffVon(f); return 1 + (1 - g) * 2.2 * ((f.fahrweise ?? 1) > 1 ? 1.8 : 1); },
  fordereWinterdienst() { const S = this.strasse ||= this.strassenStart(); if (Math.max(S.s, S.e) < 0.1) { this.melde('tipp', { text: 'Die Straßen sind frei, der Winterdienst hat nichts zu tun.' }); return; } if (S.wd && this.t > S.wd - this.D(700)) { this.melde('tipp', { text: 'Der Winterdienst ist schon unterwegs.' }); return; } S.wd = this.t + this.D(700); this.sprich('Leitstelle', 'Winterdienst ist verständigt, er räumt und streut zuerst die Hauptstraßen.', { rolle: 'lst', prio: 1 }); this.melde('stand'); },

  /* ---------- Licht der Stadt ---------- */
  stromAus(x, y) { if (this.kats?.art === 'blackout' && !this.kats.strom) return true; for (const id in this.L) { const l = this.L[id]; if (l.status !== 'beendet' && !l.verdeckt && /stromausfall/i.test(l.titel) && Math.hypot(l.x - x, l.y - y) < 330) return true; } return false; },
  /** Reicht eine Strassenlaterne bis hierher? */
  laterneBei(x, y) { if (!this.monat) return false; const M = this._lat || (Object.defineProperty(this, '_lat', { value: new Map(), enumerable: false, configurable: true }), this._lat), k = Math.round(x / 8) + ',' + Math.round(y / 8); let v = M.get(k); if (v === undefined) { const q = this.graph.fang(x, y); v = !!q && q.d < 13 && ['haupt', 'neben', 'wohn'].includes(this.graph.ka[q.e].typ); if (M.size > 4000) M.clear(); M.set(k, v); } return v && !this.stromAus(x, y); },
};
