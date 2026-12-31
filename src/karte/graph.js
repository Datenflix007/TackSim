// Strassengraph: Knoten entstehen, wo Strassen denselben Stuetzpunkt teilen. A*-Routing.
import { aufStrecke, schnitt, abst } from './geo.js';
export const TEMPO = { autobahn: 40, rampe: 17, haupt: 19, neben: 17.5, wohn: 11.2, zufahrt: 7, weg: 4 }; // m/s mit Sonderrechten, geteilt durch 1,22 fuer Blaulicht mit Horn
/** Ausserhalb geschlossener Ortschaften gilt mehr, siehe legeTempo in ortskunde.js */
export const TEMPO_AUSSEN = { haupt: 34, neben: 29 };
/** Ein Kreisverkehr hat eine Fahrspur, mehrere nur, wenn die Karte sie nennt; alle fuehren in dieselbe Richtung */
export const KREISBREITE = (s) => Math.max(1, Math.min(3, s.spuren || 1)) * 3.6 + 2.2;
export const BREITE = { autobahn: 11, rampe: 6.5, haupt: 9, neben: 7.5, wohn: 6, zufahrt: 4, weg: 2.2 };

/** Fuegt an Kreuzungen gemeinsame Stuetzpunkte ein (fuer eigene/fiktive Karten). Bruecken verbinden nur an den Enden. */
export function verknuepfe(strassen, fang = 7) {
  const seg = []; const Z = 60, H = new Map();
  strassen.forEach((s, i) => { for (let k = 0; k + 1 < s.pkt.length; k++) { const q = { i, k, a: s.pkt[k], b: s.pkt[k + 1], neu: [] }; seg.push(q); const x0 = Math.floor(Math.min(q.a[0], q.b[0]) / Z), x1 = Math.floor(Math.max(q.a[0], q.b[0]) / Z), y0 = Math.floor(Math.min(q.a[1], q.b[1]) / Z), y1 = Math.floor(Math.max(q.a[1], q.b[1]) / Z); for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) { const c = x + ',' + y; (H.get(c) || H.set(c, []).get(c)).push(q); } } });
  // Enden an nahe Strassen heften
  strassen.forEach((s, i) => { for (const e of [0, s.pkt.length - 1]) { const q = s.pkt[e]; let best = null, bd = fang; for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) for (const g of H.get((Math.floor(q[0] / Z) + dx) + ',' + (Math.floor(q[1] / Z) + dy)) || []) { if (g.i === i) continue; const r = aufStrecke(q[0], q[1], g.a, g.b); const ende = r[2] < 0.001 || r[2] > 0.999; if (strassen[g.i].bruecke && !ende) continue; if (r[3] < bd) { bd = r[3]; best = [g, r]; } } if (best) { const [g, r] = best; let v = [r[0], r[1]]; if (abst(v, g.a) < 2) v = g.a; else if (abst(v, g.b) < 2) v = g.b; else g.neu.push([r[2], v]); q[0] = v[0]; q[1] = v[1]; } } });
  const fertig = new Set();
  for (const L of H.values()) for (let m = 0; m < L.length; m++) for (let n = m + 1; n < L.length; n++) { const A = L[m], B = L[n]; if (A.i === B.i || strassen[A.i].bruecke || strassen[B.i].bruecke) continue; const id = A.i + ':' + A.k + '|' + B.i + ':' + B.k; if (fertig.has(id)) continue; fertig.add(id); const t = schnitt(A.a, A.b, B.a, B.b); if (!t) continue; const v = [A.a[0] + (A.b[0] - A.a[0]) * t[0], A.a[1] + (A.b[1] - A.a[1]) * t[0]]; if (t[0] > 0.001 && t[0] < 0.999) A.neu.push([t[0], v]); if (t[1] > 0.001 && t[1] < 0.999) B.neu.push([t[1], v]); }
  const aus = strassen.map((s) => ({ ...s, pkt: [] }));
  for (const q of seg) { const P = aus[q.i].pkt; if (!P.length) P.push(q.a); q.neu.sort((x, y) => x[0] - y[0]); for (const [, v] of q.neu) P.push(v); P.push(q.b); }
  for (const s of aus) s.pkt = s.pkt.map((v) => [Math.round(v[0] * 10) / 10, Math.round(v[1] * 10) / 10]).filter((v, i, L) => !i || v[0] !== L[i - 1][0] || v[1] !== L[i - 1][1]);
  return aus.filter((s) => s.pkt.length > 1);
}

export class Graph {
  constructor(strassen) {
    this.kn = []; this.ka = []; this.adj = []; this.H = new Map(); this.sperr = new Set(); this.zu = new Set(); this.gegen = 420; /* Umweg in Sekunden, bevor eine Fahrt gegen die Richtungsfahrbahn erwogen wird */ /* sperr: nur im Notfall befahrbar, zu: unpassierbar */ const ix = new Map();
    const kn = (q) => { const c = Math.round(q[0] * 10) + ',' + Math.round(q[1] * 10); let i = ix.get(c); if (i === undefined) { i = this.kn.length; ix.set(c, i); this.kn.push(q); this.adj.push([]); } return i; };
    for (const s of strassen) { const v = TEMPO[s.typ] || 8; for (let k = 0; k + 1 < s.pkt.length; k++) { const a = kn(s.pkt[k]), b = kn(s.pkt[k + 1]); if (a === b) continue; const l = abst(this.kn[a], this.kn[b]); const e = this.ka.length; this.ka.push({ a, b, l, v, typ: s.typ, name: s.name, br: s.kreis ? KREISBREITE(s) : BREITE[s.typ] || 5, ...(s.bruecke ? { bruecke: true } : {}), ...(s.tunnel ? { tunnel: true } : {}), ...(s.tempo ? { tempo: s.tempo } : {}), ...(s.kreis ? { kreis: true, ein: 1 } : {}) }); this.adj[a].push([b, e]); this.adj[b].push([a, e]); this._hash(e); } }
    this._netze(); this._bahnen();
  }
  /** Autobahn: jede Richtungsfahrbahn bekommt Nummer (bahn) und Fahrtrichtung (ein: 1 von a nach b, -1 umgekehrt). Rechtsverkehr */
  _bahnen() {
    const B = []; this.ka.forEach((k, e) => { if (k.typ !== 'autobahn') return; const a = this.kn[k.a], b = this.kn[k.b]; B.push({ e, k, x: (a[0] + b[0]) / 2, y: (a[1] + b[1]) / 2, w: Math.atan2(b[1] - a[1], b[0] - a[0]) }); });
    for (const q of B) { let n = null, d = 60; for (const o of B) { if (o === q) continue; const l = Math.hypot(o.x - q.x, o.y - q.y), quer = Math.abs((o.x - q.x) * Math.sin(q.w) - (o.y - q.y) * Math.cos(q.w)); if (quer > 8 && l < d + o.k.l / 2 && quer < 45 && Math.abs(Math.sin(o.w - q.w)) < 0.5) { d = l; n = o; } } if (n) q.k.ein = -(n.x - q.x) * Math.sin(q.w) + (n.y - q.y) * Math.cos(q.w) < 0 ? 1 : -1; }
    let nr = 0; for (const q of B) { if (q.k.bahn !== undefined || !q.k.ein) continue; const S = [q.e]; q.k.bahn = nr; while (S.length) { const k = this.ka[S.pop()]; for (const n of [k.a, k.b]) for (const [, o] of this.adj[n]) { const z = this.ka[o]; if (z.typ === 'autobahn' && z.ein && z.bahn === undefined) { z.bahn = nr; S.push(o); } } } nr++; }
  }
  /** Aufschlag, wenn eine Kante von Knoten u aus gegen die Fahrtrichtung befahren wird */
  _falsch(e, u) { const k = this.ka[e]; return k.ein && (k.a === u ? 1 : -1) !== k.ein ? this.gegen / 4 + k.l / 9 : 0; }
  _hash(e) { const Z = 60, { a, b } = this.ka[e], p = this.kn[a], q = this.kn[b]; for (let x = Math.floor(Math.min(p[0], q[0]) / Z); x <= Math.floor(Math.max(p[0], q[0]) / Z); x++) for (let y = Math.floor(Math.min(p[1], q[1]) / Z); y <= Math.floor(Math.max(p[1], q[1]) / Z); y++) { const c = x + ',' + y; (this.H.get(c) || this.H.set(c, []).get(c)).push(e); } }
  _netze() { // groesstes zusammenhaengendes Netz merken: nur dort wird gefahren
    const n = this.kn.length; this.netz = new Int32Array(n).fill(-1); let best = -1, bg = 0; for (let s = 0, c = 0; s < n; s++) { if (this.netz[s] >= 0) continue; let g = 0; const st = [s]; this.netz[s] = c; while (st.length) { const u = st.pop(); g++; for (const [v] of this.adj[u]) if (this.netz[v] < 0) { this.netz[v] = c; st.push(v); } } if (g > bg) { bg = g; best = c; } c++; } this.haupt = best;
  }
  fang(x, y, { fuss = false } = {}) { const Z = 60, cx = Math.floor(x / Z), cy = Math.floor(y / Z); let best = null, bd = 1e9; for (let r = 0; r < 60; r++) { for (let i = -r; i <= r; i++) for (let j = -r; j <= r; j++) { if (Math.max(Math.abs(i), Math.abs(j)) !== r) continue; for (const e of this.H.get((cx + i) + ',' + (cy + j)) || []) { const k = this.ka[e]; if (this.netz[k.a] !== this.haupt || (!fuss && k.typ === 'weg')) continue; const q = aufStrecke(x, y, this.kn[k.a], this.kn[k.b]); if (q[3] < bd) { bd = q[3]; best = { e, t: q[2], x: q[0], y: q[1], d: q[3] }; } } } if (best && bd < r * Z) break; } return best; }
  route(von, nach, meide, durch) { const nahe = meide ? (k) => { const a = this.kn[k.a], b = this.kn[k.b]; return aufStrecke(meide[0], meide[1], a, b)[3] < meide[2]; } : null;
    const s = this.fang(von[0], von[1]), z = this.fang(nach[0], nach[1]); if (!s || !z) return { pkt: [von, nach], l: abst(von, nach), zeit: abst(von, nach) / 5 };
    const ks = this.ka[s.e], kz = this.ka[z.e]; if (s.e === z.e) return this._fertig([von, [s.x, s.y], [z.x, z.y], nach], [ks.v]);
    const g = new Map(), vor = new Map(), zu = new Set(), heap = []; const h = (i) => Math.hypot(this.kn[i][0] - z.x, this.kn[i][1] - z.y) / 41;
    const push = (f, i) => { heap.push([f, i]); let c = heap.length - 1; while (c) { const p = (c - 1) >> 1; if (heap[p][0] <= heap[c][0]) break; [heap[p], heap[c]] = [heap[c], heap[p]]; c = p; } };
    const pop = () => { const r = heap[0], l = heap.pop(); if (heap.length) { heap[0] = l; let c = 0; for (;;) { let m = 2 * c + 1; if (m >= heap.length) break; if (m + 1 < heap.length && heap[m + 1][0] < heap[m][0]) m++; if (heap[c][0] <= heap[m][0]) break; [heap[c], heap[m]] = [heap[m], heap[c]]; c = m; } } return r; };
    const st = (i, d) => { if (!(g.get(i) <= d)) { g.set(i, d); push(d + h(i), i); } }; st(ks.a, ks.l * s.t / ks.v + (s.t > 0.01 ? this._falsch(s.e, ks.b) : 0)); st(ks.b, ks.l * (1 - s.t) / ks.v + (s.t < 0.99 ? this._falsch(s.e, ks.a) : 0));
    const ez = { [kz.a]: kz.l * z.t / kz.v + (z.t > 0.01 ? this._falsch(z.e, kz.a) : 0) }; ez[kz.b] = kz.l * (1 - z.t) / kz.v + (z.t < 0.99 ? this._falsch(z.e, kz.b) : 0); let ende = null, beste = 1e18;
    while (heap.length) { const [f, u] = pop(); if (f >= beste) break; if (zu.has(u)) continue; zu.add(u); const gu = g.get(u); if (u in ez && gu + ez[u] < beste) { beste = gu + ez[u]; ende = u; } for (const [v, e] of this.adj[u]) { if (!durch && this.zu.has(e)) continue; const k = this.ka[e]; let c = k.l / k.v; if (k.typ === 'weg') c *= 4; if (k.ein) c += this._falsch(e, u); if (this.sperr.has(e)) c += 600; if (nahe && nahe(k)) c += 240; const d = gu + c; if (d < (g.get(v) ?? 1e18)) { g.set(v, d); vor.set(v, u); push(d + h(v), v); } } }
    if (ende === null && !durch && this.zu.size) return this._bisUfer(this.route(von, nach, meide, true)); if (ende === null) return { pkt: [von, nach], l: abst(von, nach), zeit: abst(von, nach) / 5 };
    const P = [nach, [z.x, z.y]]; let u = ende; for (let n = 0; u !== undefined && n < 1e5; n++) { P.push(this.kn[u]); u = vor.get(u); } P.push([s.x, s.y], von); P.reverse(); return this._fertig(P);
  }
  /** Ziel liegt hinter einer gesperrten Bruecke: Fahrt endet davor im Trockenen */
  _bisUfer(R) { const P = [R.pkt[0]]; let trocken = false; for (let i = 1; i < R.pkt.length; i++) { const a = R.pkt[i - 1], b = R.pkt[i], f = this.fang((a[0] + b[0]) / 2, (a[1] + b[1]) / 2); if (f && (this.zu.has(f.e) || (trocken && this.sperr.has(f.e)))) break; if (f && !this.sperr.has(f.e)) trocken = true; P.push(b); } const a = P.at(-2), b = P.at(-1); if (a) { const l = abst(a, b), k = Math.max(0.05, 1 - 16 / Math.max(17, l)); P[P.length - 1] = [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k]; } else P.push([P[0][0] + 0.5, P[0][1]]); return { ...this._fertig(P), ufer: true }; }
  _fertig(P) { const Q = P.filter((q, i) => !i || abst(q, P[i - 1]) > 0.4); if (Q.length < 2) Q.push(P[P.length - 1]); let l = 0, zeit = 0; const v = []; for (let i = 1; i < Q.length; i++) { const d = abst(Q[i - 1], Q[i]); const f = this.fang((Q[i - 1][0] + Q[i][0]) / 2, (Q[i - 1][1] + Q[i][1]) / 2); const t = f && f.d < 2 ? this.ka[f.e].v : 5; v.push(t); l += d; zeit += d / t; } return { pkt: Q, v, l, zeit }; }
  /** Stellplaetze am Strassenrand um einen Punkt, sortiert nach Naehe */
  stellplaetze(x, y, { min = 18, max = 220, abstand = 11 } = {}) { const L = []; const Z = 60; const ges = new Set(); for (let i = Math.floor((x - max) / Z); i <= Math.floor((x + max) / Z); i++) for (let j = Math.floor((y - max) / Z); j <= Math.floor((y + max) / Z); j++) for (const e of this.H.get(i + ',' + j) || []) { if (ges.has(e)) continue; ges.add(e); const k = this.ka[e]; if (this.netz[k.a] !== this.haupt || k.typ === 'weg' || k.typ === 'autobahn' && false) continue; const a = this.kn[k.a], b = this.kn[k.b], w = Math.atan2(b[1] - a[1], b[0] - a[0]); for (let s = abstand / 2; s < k.l; s += abstand) { const t = s / k.l; for (const q of [-1, 1]) { const o = k.br / 2 - 1.1; const px = a[0] + (b[0] - a[0]) * t - Math.sin(w) * o * q, py = a[1] + (b[1] - a[1]) * t + Math.cos(w) * o * q; const d = Math.hypot(px - x, py - y); if (d >= min && d <= max) L.push({ x: px, y: py, w: k.ein ? (k.ein > 0 ? w : w + Math.PI) : q > 0 ? w : w + Math.PI, d, e }); } } } L.sort((a, b) => a.d - b.d); return L; }
}
