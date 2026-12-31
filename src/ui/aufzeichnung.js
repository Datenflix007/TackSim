// Aufzeichnung fuer den Zeitraffer: alle paar Sekunden ein schmales Bild der Lage aus ganzen Zahlen, dazu Ereignisse und
// Notizen. Ohne DOM, laeuft auch im Mehrspieler, weil nur gelesen wird. Wird sie zu lang, halbiert sich die Zahl der Bilder.
import { TYPEN } from '../data/fahrzeuge.js';
export const TAKT = 5, MAXBILD = 3000, FORMAT = 'tacksim-zeitraffer';
const r = Math.round, ORT = { feld: 0, wartet: 1, platz: 2, getragen: 3, fz: 4, klinik: 5, entlassen: 6 };
export class Aufzeichnung {
  constructor(sim) { this.titel = sim.titel; this.karte = sim.karte.id; this.karteName = sim.karte.name; this.uhr = sim.uhr; this.takt = TAKT; this.F = []; this.T = []; this.L = []; this.bilder = []; this.ev = []; this.notizen = []; this._f = new Map(); this._t = new Map(); this._l = new Map(); this._p = new Map(); this.naechst = sim.t; }
  _nr(M, id, L, neu) { let n = M.get(id); if (n === undefined) { n = M.size; M.set(id, n); L?.push(neu()); } return n; }
  schau(s) {
    if (s.t < this.naechst || s.planung) return false; this.naechst = s.t + this.takt; const f = [], t = [], p = [], l = [], g = [];
    for (const id in s.F) { const q = s.F[id]; if (q.status === 2 || (q.ab !== null && q.status !== 1)) continue; f.push(this._nr(this._f, id, this.F, () => [q.typ, q.ruf]), r(q.x), r(q.y), q.defekt ? 6 : q.status, q.pat?.length || 0); }
    for (const id in s.T) { const q = s.T[id]; if (!q.im) t.push(this._nr(this._t, id, this.T, () => [q.art, q.name]), r(q.x), r(q.y)); } for (const id in s.P) { const q = s.P[id]; if (!q.entdeckt || q.neutral || ['fz', 'klinik', 'entlassen'].includes(q.ort)) continue; p.push(this._nr(this._p, id), r(q.x), r(q.y), q.zustand <= 0 ? 5 : q.sk || 0, ORT[q.ort] ?? 0); }
    for (const id in s.L) { const q = s.L[id]; if (q.art === 'wachdienst' || q.verdeckt) continue; const n = this._nr(this._l, id, this.L, () => [q.titel, r(q.x), r(q.y), q.ort, r(q.beginn)]); if (q.status !== 'beendet') l.push(n, q.alarmZeit == null ? 0 : q.eintreffen ? 2 : 1); } for (const id in s.G) { const q = s.G[id]; if (q.typ === 'feuer' && !q.aus) for (const c of q.zellen) if (c.i > 8) g.push(r(c.x), r(c.y), r(c.i)); }
    this.bilder.push({ t: r(s.t), f, t2: t, p, l, g }); if (this.bilder.length > MAXBILD) { this.bilder = this.bilder.filter((_, i) => i % 2 === 0); this.takt *= 2; } return true;
  }
  merke(t, art, text, o = {}) { if (this.ev.length > 1500) return; const l = this.ev.at(-1); if (l && l.text === text && t - l.t < 20) return; this.ev.push({ t: r(t), art, text: String(text).slice(0, 180), ...(o.x !== undefined ? { x: r(o.x), y: r(o.y) } : {}) }); }
  datei() { return JSON.stringify({ format: FORMAT, v: 1, titel: this.titel, karte: this.karte, karteName: this.karteName, uhr: this.uhr, takt: this.takt, F: this.F, T: this.T, L: this.L, bilder: this.bilder, ev: this.ev, notizen: this.notizen }); }
}
/** Datei lesen und streng pruefen: sie kann von anderen stammen */
export function liesAufzeichnung(text) {
  let o; try { o = JSON.parse(text); } catch { throw new Error('Die Datei ist beschädigt oder keine Aufzeichnung.'); } if (o?.format !== FORMAT || o.v !== 1 || !Array.isArray(o.bilder) || !o.bilder.length) throw new Error('Das ist keine Aufzeichnung aus TackSim.'); const zahlen = (L) => (Array.isArray(L) ? L : []).slice(0, 6000).map((v) => Number(v) || 0), text2 = (v, n = 180) => String(v ?? '').slice(0, n), paar = (L, f) => (Array.isArray(L) ? L : []).slice(0, 4000).map(f);
  return { titel: text2(o.titel), karte: text2(o.karte, 60), karteName: text2(o.karteName, 80), uhr: Number(o.uhr) || 0, takt: Math.max(1, Number(o.takt) || TAKT), F: paar(o.F, (q) => [TYPEN[q?.[0]] ? q[0] : 'MTW', text2(q?.[1], 60)]), T: paar(o.T, (q) => [text2(q?.[0], 12), text2(q?.[1], 60)]), L: paar(o.L, (q) => [text2(q?.[0]), Number(q?.[1]) || 0, Number(q?.[2]) || 0, text2(q?.[3], 80), Number(q?.[4]) || 0]), bilder: o.bilder.slice(0, MAXBILD + 1).map((b) => ({ t: Number(b?.t) || 0, f: zahlen(b?.f), t2: zahlen(b?.t2), p: zahlen(b?.p), l: zahlen(b?.l), g: zahlen(b?.g) })).sort((a, b) => a.t - b.t), ev: paar(o.ev, (e) => ({ t: Number(e?.t) || 0, art: ['alarm', 'funk', 'wahl', 'lage', 'gefahr'].includes(e?.art) ? e.art : 'funk', text: text2(e?.text), ...(Number.isFinite(e?.x) ? { x: e.x, y: Number(e.y) || 0 } : {}) })), notizen: paar(o.notizen, (e) => ({ t: Number(e?.t) || 0, text: text2(e?.text, 300), ...(Number.isFinite(e?.x) ? { x: e.x, y: Number(e.y) || 0 } : {}) })) };
}
/** Bild zum Zeitpunkt t: Index und Anteil bis zum naechsten */
export function stelle(B, t) { let a = 0, b = B.length - 1; while (a < b) { const m = (a + b + 1) >> 1; if (B[m].t <= t) a = m; else b = m - 1; } const n = B[a + 1]; return [a, n ? Math.max(0, Math.min(1, (t - B[a].t) / Math.max(1, n.t - B[a].t))) : 0]; }
/** Lage zum Zeitpunkt t, Orte zwischen zwei Bildern geglaettet. Springt etwas weit, wird nicht geglaettet */
export function lageBei(B, t) {
  const [i, k] = stelle(B, t), a = B[i], n = B[i + 1]; const misch = (L, M, br) => { const Z = new Map(); if (M) for (let j = 0; j < M.length; j += br) Z.set(M[j], j); const aus = []; for (let j = 0; j < L.length; j += br) { const q = L.slice(j, j + br), z = Z.get(q[0]); if (z !== undefined && Math.hypot(M[z + 1] - q[1], M[z + 2] - q[2]) < 400) { q[1] += (M[z + 1] - q[1]) * k; q[2] += (M[z + 2] - q[2]) * k; } aus.push(q); } return aus; }; return { i, f: misch(a.f, n?.f, 5), t: misch(a.t2, n?.t2, 3), p: misch(a.p, n?.p, 5), l: a.l, g: a.g };
}
/** Weg eines Fahrzeugs in den letzten sek Sekunden */
export function spur(B, nr, t, sek = 240) { const [i] = stelle(B, t), aus = []; for (let j = i; j >= 0 && B[j].t > t - sek; j--) { const F = B[j].f; let da = false; for (let q = 0; q < F.length; q += 5) if (F[q] === nr) { aus.push([F[q + 1], F[q + 2]]); da = true; break; } if (!da) break; } return aus.reverse(); }
