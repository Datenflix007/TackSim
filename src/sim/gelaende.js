// Fussgaenger-Wegsuche auf einem Raster: Gebaeude kosten viel, Gewaesser sind gesperrt, Bruecken frei.
import { rahmen, inPoly } from '../karte/geo.js';
import { BREITE } from '../karte/graph.js';
export class Gelaende {
  constructor(k) {
    const [x0, y0, x1, y1] = k.grenzen; this.x0 = x0 - 60; this.y0 = y0 - 60; const b = x1 - x0 + 120, h = y1 - y0 + 120; this.c = Math.max(3, Math.sqrt(b * h / 2.6e6)); this.W = Math.ceil(b / this.c); this.H = Math.ceil(h / this.c); this.g = new Uint8Array(this.W * this.H).fill(1);
    const poly = (P, v) => { const [a, c, d, e] = rahmen(P); for (let j = this.j(c); j <= this.j(e); j++) for (let i = this.i(a); i <= this.i(d); i++) if (inPoly(this.x0 + (i + 0.5) * this.c, this.y0 + (j + 0.5) * this.c, P)) this.g[j * this.W + i] = v; };
    const linie = (P, br, v) => { for (let n = 1; n < P.length; n++) { const [ax, ay] = P[n - 1], [bx, by] = P[n], L = Math.hypot(bx - ax, by - ay), st = Math.max(1, Math.ceil(L / this.c)); const R = Math.ceil(br / 2 / this.c); for (let s = 0; s <= st; s++) { const x = ax + (bx - ax) * s / st, y = ay + (by - ay) * s / st; for (let p = -R; p <= R; p++) for (let q = -R; q <= R; q++) if (Math.hypot(p, q) * this.c <= br / 2 + this.c * 0.4) this.g[this.j(y + q * this.c) * this.W + this.i(x + p * this.c)] = v; } } };
    for (const f of k.flaechen) if (f.typ === 'wasser') poly(f.pkt, 0); for (const l of k.linien) if (l.typ === 'fluss') linie(l.pkt, l.breite || 14, 0); for (const g of k.gebaeude) poly(g.pkt, 9); for (const s of k.strassen) if (s.typ !== 'weg' || s.bruecke) linie(s.pkt, BREITE[s.typ] || 5, 1);
    this.D = new Float32Array(this.g.length); this.V = new Int32Array(this.g.length); this.M = new Int32Array(this.g.length); this.lauf = 0;
  }
  i(x) { return Math.max(0, Math.min(this.W - 1, Math.floor((x - this.x0) / this.c))); }
  j(y) { return Math.max(0, Math.min(this.H - 1, Math.floor((y - this.y0) / this.c))); }
  wert(x, y) { return this.g[this.j(y) * this.W + this.i(x)]; }
  gerade(a, b) { const L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.ceil(L / (this.c * 0.7)); for (let s = 1; s < n; s++) if (this.wert(a[0] + (b[0] - a[0]) * s / n, a[1] + (b[1] - a[1]) * s / n) !== 1) return false; return true; }
  frei(x, y, r = 40) { if (this.wert(x, y) === 1) return [x, y]; for (let d = this.c; d < r; d += this.c) for (let a = 0; a < 12; a++) { const X = x + Math.cos(a * 0.5236) * d, Y = y + Math.sin(a * 0.5236) * d; if (this.wert(X, Y) === 1) return [X, Y]; } return [x, y]; }
  weg(a, b) {
    if (this.gerade(a, b)) return [b]; const W = this.W, s = this.j(a[1]) * W + this.i(a[0]), z = this.j(b[1]) * W + this.i(b[0]); if (s === z) return [b]; const L = ++this.lauf, { D, V, M, g } = this; const zx = z % W, zy = (z / W) | 0; const heap = [], hv = []; const push = (f, n) => { let c = heap.length; heap.push(n); hv.push(f); while (c) { const p = (c - 1) >> 1; if (hv[p] <= hv[c]) break; [hv[p], hv[c]] = [hv[c], hv[p]]; [heap[p], heap[c]] = [heap[c], heap[p]]; c = p; } }; const pop = () => { const r = heap[0], l = heap.pop(), lv = hv.pop(); if (heap.length) { heap[0] = l; hv[0] = lv; let c = 0; for (;;) { let m = 2 * c + 1; if (m >= heap.length) break; if (m + 1 < heap.length && hv[m + 1] < hv[m]) m++; if (hv[c] <= hv[m]) break; [hv[c], hv[m]] = [hv[m], hv[c]]; [heap[c], heap[m]] = [heap[m], heap[c]]; c = m; } } return r; };
    const h = (n) => { const dx = Math.abs(n % W - zx), dy = Math.abs(((n / W) | 0) - zy); return Math.max(dx, dy) + 0.414 * Math.min(dx, dy); }; D[s] = 0; M[s] = L; V[s] = -1; push(h(s), s); let zaehl = 0, ok = false; const N = [1, -1, W, -W, W + 1, W - 1, -W + 1, -W - 1];
    while (heap.length && zaehl++ < 60000) { const u = pop(); if (u === z) { ok = true; break; } if (M[u] === -L) continue; const du = D[u]; const ux = u % W; for (let q = 0; q < 8; q++) { const v = u + N[q]; if (v < 0 || v >= g.length || Math.abs(v % W - ux) > 1) continue; const c = g[v]; if (!c && v !== z) continue; const d = du + (c || 9) * (q > 3 ? 1.414 : 1); if (Math.abs(M[v]) !== L || d < D[v]) { D[v] = d; V[v] = u; M[v] = L; push(d + h(v), v); } } M[u] = -L; }
    if (!ok) return [b]; const P = [b]; let u = V[z]; while (u !== -1 && u !== s) { P.push([this.x0 + (u % W + 0.5) * this.c, this.y0 + (((u / W) | 0) + 0.5) * this.c]); u = V[u]; } P.reverse(); const aus = []; let p = a, i = 0; while (i < P.length) { let j = Math.min(P.length - 1, i + 24); while (j > i && !this.gerade(p, P[j])) j--; aus.push(P[j]); p = P[j]; i = j + 1; } return aus;
  }
}
