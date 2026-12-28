// Bauplaetze: Ein- und Ausgaenge aller Stellen, Ausrichten bis zum Aufbau und die Zahl der Ladeplaetze am BHP-Ausgang.
import { STELLEN } from '../data/tafeln.js'; import { MASS } from './raum.js';
export const LADEPLAETZE = 6, LADEMIN = 2, LADEMAX = 12;
const PARK = ['rmhp', 'br'];
/** Mitte der Eingangs- und Ausgangsseite im Plan der Stelle. fz: fuer Fahrzeuge */
export const TUEREN = { triage: { ein: [-7, 0], aus: [7, 0] }, pa: { ein: [-10, 0], aus: [9.4, 0] }, bhp: { ein: [-29, 0], aus: [28.6, 0] }, uhs: { ein: [-8.6, 0], aus: [7.4, 0] }, dekon: { ein: [-11.5, 0], aus: [18, 0] }, betreuung: { ein: [-8.6, 0], aus: [8.6, 0] }, unterkunft: { ein: [-14.6, 0], aus: [14.6, 0] }, verpflegung: { ein: [-8.6, 0], aus: [8.6, 0] }, sammel: { ein: [-7.6, 0], aus: [7.6, 0] }, leuchtturm: { ein: [-8.6, 0], aus: [8.6, 0] }, rmhp: { ein: [-20, 0], aus: [20, 0], fz: true }, br: { ein: [-23, 0], aus: [23, 0], fz: true }, psnv: { ein: [-5.6, 0] }, aufenthalt: { ein: [-5.6, 0] }, presse: { ein: [-6.6, 0] }, tot: { ein: [-6.6, 0] }, el: { ein: [0, 6.6] }, eal: { ein: [0, 6.6] }, infopunkt: { ein: [-3.6, 0] } };
/** Kann Einzelplaetze des Ladebereichs unabhaengig von der Gesamtzahl benennen: Mitte zuerst, dann abwechselnd nach aussen */
const versatz = (i) => (i % 2 ? 1 : -1) * (Math.floor(i / 2) + 0.5) * 4.5;
const rund = (v) => Math.round(v * 100) / 100;
export const bauplatz = {
  /** Ein- und Ausgang in Weltkoordinaten: [{ art: 'ein' | 'aus', x, y, w, fz }], w zeigt in Laufrichtung */
  tueren(s) {
    if (PARK.includes(s.typ) && s.park?.gassen?.length) { const g = s.park.gassen[0], w = Math.atan2(g[1][1] - g[0][1], g[1][0] - g[0][0]); return [{ art: 'ein', x: g[0][0], y: g[0][1], w, fz: true }, { art: 'aus', x: g[1][0], y: g[1][1], w, fz: true }]; }
    const T = TUEREN[s.typ]; if (!T) return []; return ['ein', 'aus'].filter((k) => T[k]).map((k) => { const [x, y] = this.lokal(s, ...T[k]); return { art: k, x, y, w: s.w + (T[k][0] ? 0 : -Math.PI / 2), fz: !!T.fz }; });
  },
  /** Bis zum fertigen Aufbau darf gedreht und verschoben werden, Flaechen ohne Aufbau, solange niemand dort ist */
  darfRichten(s) { if (!s || s.geb !== undefined || s.bleibt || !MASS[s.typ]) return false; if (this.patienten(null, (p) => p.stelle === s.id).length) return false; return ['geplant', 'bau'].includes(s.status) || (!STELLEN[s.typ]?.bau && s.status === 'ok' && !Object.values(this.F).some((f) => f.stelle === s.id && f.status === 4)); },
  /** Stelle drehen oder verschieben. x, y duerfen fehlen */
  richteAus(sid, w, x, y) {
    const s = this.S[sid]; if (!this.darfRichten(s)) { this.melde('tipp', { text: 'Gedreht wird nur bis zum fertigen Aufbau. Danach hilft „Versetzen“.' }); return false; } const nw = Number.isFinite(+w) ? Math.atan2(Math.sin(+w), Math.cos(+w)) : s.w, nx = Number.isFinite(x) ? x : s.x, ny = Number.isFinite(y) ? y : s.y;
    if (s.pkt) { const d = nw - s.w, c = Math.cos(d), n = Math.sin(d); s.pkt = s.pkt.map(([a, b]) => { const p = a - s.x, q = b - s.y; return [Math.round((nx + p * c - q * n) * 10) / 10, Math.round((ny + p * n + q * c) * 10) / 10]; }); } s.x = nx; s.y = ny; s.w = nw; s.lade = null; if (PARK.includes(s.typ)) this.legeAus(s); this.hindernisse();
    for (const t of Object.values(this.T)) if (t.auf?.stelle === sid) t.pfad = null; for (const f of Object.values(this.F)) if (f.lage === s.lage && f.status === 3) this.neuesZiel(f); this.melde('stand'); return true;
  },
  /** Wie viele Fahrzeuge duerfen gleichzeitig am Ausgang laden? */
  setzeLadeplaetze(sid, n) { const s = this.S[sid]; if (!s || s.typ !== 'bhp') return; s.ladeSoll = Math.max(LADEMIN, Math.min(LADEMAX, Math.round(+n) || LADEPLAETZE)); if (s.status !== 'ok') { this.melde('stand'); return; } const alt = s.lade || []; s.lade = null; const neu = this.ladezone(s) || []; for (const p of alt) if (!neu.some((q) => q.i === p.i) && this.ladeBelegt(s, p.i)) neu.push({ ...p, zu: true }); s.lade = neu; if (neu.filter((p) => !p.zu).length < s.ladeSoll) this.melde('tipp', { text: `Am Ausgang ist nur Platz für ${neu.filter((p) => !p.zu).length} Fahrzeuge.` }); this.melde('stand'); },
  /** Stellplaetze am Ausgang: zuerst vor Kopf, dann an beiden Seiten, zuletzt an der Strasse. Heck zur Ausgangssichtung */
  ladezone(s) {
    if (!s || s.typ !== 'bhp' || s.status !== 'ok') return null; if (s.lade) return s.lade; const soll = s.ladeSoll || LADEPLAETZE, B = []; const eng = (x, y, w) => B.some((p) => { const d = Math.hypot(p.x - x, p.y - y), g = Math.abs(Math.sin(p.w - w)) < 0.2; return d < (g ? 4.3 : 6.6); });
    const seite = (u0, v0, dw, max, basis) => { for (let i = 0; i < max && B.length < soll; i++) { const q = versatz(i), c = Math.cos(dw), n = Math.sin(dw), an = (a, b) => this.lokal(s, u0 + a * c - b * n, v0 + a * n + b * c); const [x, y] = an(5.6, q), [gx, gy] = an(13.6, q), w = s.w + dw; if (!eng(x, y, w) && !(basis && this.belegt(x, y)) && this.platzFrei(s, x, y, w, gx, gy)) B.push({ x, y, w, gx, gy, e: an(13.6, q + (q < 0 ? -7 : 7)), i: basis + i }); } };
    if (s.geb === undefined) { seite(28, 0, 0, soll, 0); seite(16, 13, Math.PI / 2, 6, 20); seite(16, -13, -Math.PI / 2, 6, 40); }
    if (B.length < Math.min(soll, 4)) { const [ax, ay] = this.lokal(s, 28, 0); this.graph.stellplaetze(ax, ay, { min: 6, max: 130, abstand: 9 }).filter((p) => this.gel.fahrbar(p.x, p.y) && !eng(p.x, p.y, p.w)).slice(0, soll - B.length).forEach((p, i) => { const g = [p.x + Math.cos(p.w) * 5, p.y + Math.sin(p.w) * 5]; B.push({ x: p.x, y: p.y, w: p.w, gx: g[0], gy: g[1], e: g, i: 60 + i }); }); }
    B.forEach((p, k) => { for (const q of ['x', 'y', 'w', 'gx', 'gy']) p[q] = rund(p[q]); p.e = p.e.map((v) => Math.round(v * 10) / 10); p.nr = k + 1; }); return s.lade = B;
  },
  /** Vorschau beim Setzen: passt die Stelle genau hier und so gedreht? */
  passtHier(typ, x, y, w) { const M = MASS[typ]; if (!M) return true; let n = 0, voll = 0; const c = Math.cos(w), q = Math.sin(w), nu = Math.max(2, Math.ceil((M[2] - M[0]) / 4)), nv = Math.max(2, Math.ceil((M[3] - M[1]) / 4)); for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) { const u = M[0] + (M[2] - M[0]) * i / nu, v = M[1] + (M[3] - M[1]) * j / nv; n++; const X = x + u * c - v * q, Y = y + u * q + v * c; if (this.gel.wert(X, Y) !== 1 || ((typ === 'bhp' ? u > 28 : typ === 'rmhp' || typ === 'br') && !this.gel.fahrbar(X, Y))) voll++; } return voll / n < 0.04; },
};
