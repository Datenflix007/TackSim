// Schlaeuche auf dem Boden: Wasserversorgung vom Hydranten, B-Leitung bis zum Verteiler, C-Leitungen zu den Strahlrohren,
// Hydraulikschlaeuche zum Rettungsgeraet. Sie bleiben liegen, bis das Fahrzeug abrueckt. Sie bremsen niemanden.
const rund = (P) => P.map((q) => [Math.round(q[0] * 10) / 10, Math.round(q[1] * 10) / 10]);
export const leitungen = {
  leitungsWeg(a, b) { const W = this.gel.weg(a, b); return rund([a, ...W].filter((q, i, L) => !i || Math.hypot(q[0] - L[i - 1][0], q[1] - L[i - 1][1]) > 0.4)); },
  /** Hydrant am Strassenrand, 25 bis 60 Meter vom Fahrzeug */
  hydrantBei(f) { let b = null; for (let i = 0; i < 12; i++) { const a = f.w + 0.4 + i * 0.52, R = 28 + (i * 13 % 30), q = this.graph.fang(f.x + Math.cos(a) * R, f.y + Math.sin(a) * R); if (!q || q.d > 30) continue; const k = this.graph.ka[q.e]; if (!['haupt', 'neben', 'wohn'].includes(k.typ)) continue; const A = this.graph.kn[k.a], B = this.graph.kn[k.b], L = Math.hypot(B[0] - A[0], B[1] - A[1]) || 1, o = (k.br || 5) / 2 + 0.9; const x = q.x - (B[1] - A[1]) / L * o, y = q.y + (B[0] - A[0]) / L * o, d = Math.hypot(x - f.x, y - f.y); if (d > 14 && d < 90 && this.gel.wert(x, y) === 1 && (!b || d < b[2])) b = [x, y, d]; } return b && [b[0], b[1]]; },
  heck(f, q = 0) { const l = this.typ(f).l * 0.5, c = Math.cos(f.w), s = Math.sin(f.w); return [f.x - c * l - s * q, f.y - s * l + c * q]; },
  leitungenTick() {
    if (this.t % 2 >= 1) return; for (const l of Object.values(this.L)) {
      const H = l.leitungen; if (l.status === 'beendet') { if (H) l.leitungen = null; continue; } if (H) for (const k in H) { const f = this.F[H[k].von]; if (!f || f.lage !== l.id || f.status !== 4 || f.weg || Math.hypot(f.x - H[k].fx, f.y - H[k].fy) > 3 || (H[k].p && !(this.P[H[k].p]?.klemm > 0))) delete H[k]; }
      if (l.status !== 'aktiv') continue; for (const t of Object.values(this.T)) {
        if (t.lage !== l.id || t.im || !t.fz || !t.auf?.s[t.auf.i]?.dauer) continue; const f = this.F[t.fz]; if (!f || f.status !== 4 || f.weg) continue; const Z = l.leitungen ||= {}, d = Math.hypot(f.x - t.x, f.y - t.y); const lege = (k, art, P, o = {}) => { Z[k] = { art, pkt: P, von: f.id, fx: Math.round(f.x * 10) / 10, fy: Math.round(f.y * 10) / 10, ...o }; }; const wander = (k) => { const q = Z[k]?.pkt.at(-1); return !q || Math.hypot(q[0] - t.x, q[1] - t.y) > 4; };
        if (t.auf.art === 'loeschen' && d < 170) {
          const v = 'v' + f.id; if (!Z[v]) { const W = this.leitungsWeg(this.heck(f), [t.x, t.y]); let L = 0; for (let i = 1; i < W.length; i++) L += Math.hypot(W[i][0] - W[i - 1][0], W[i][1] - W[i - 1][1]); let rest = Math.max(3, L > 30 ? L - 18 : L * 0.55); const P = [W[0]]; for (let i = 1; i < W.length; i++) { const q = Math.hypot(W[i][0] - W[i - 1][0], W[i][1] - W[i - 1][1]); if (q >= rest) { P.push([W[i - 1][0] + (W[i][0] - W[i - 1][0]) * rest / q, W[i - 1][1] + (W[i][1] - W[i - 1][1]) * rest / q]); break; } P.push(W[i]); rest -= q; } lege(v, 'b', rund(P), { verteiler: true }); const w = Object.values(Z).filter((q) => q.hydrant).length < 3 && this.hydrantBei(f); if (w) lege('w' + f.id, 'b', this.leitungsWeg(w, this.heck(f, 0.7)), { hydrant: true }); }
          if (wander('c' + t.id)) lege('c' + t.id, 'c', this.leitungsWeg(Z[v].pkt.at(-1), [t.x, t.y]), { rohr: true });
        } else if (t.auf.art === 'befreien' && !Z['h' + t.auf.pat]) { const g = Object.values(this.F).filter((q) => q.lage === l.id && q.status === 4 && !q.weg && this.kann(q, 'th')).sort((a, b) => Math.hypot(a.x - t.x, a.y - t.y) - Math.hypot(b.x - t.x, b.y - t.y))[0]; if (g && Math.hypot(g.x - t.x, g.y - t.y) < 70) Z['h' + t.auf.pat] = { art: 'hyd', p: t.auf.pat, pkt: this.leitungsWeg(this.heck(g), [t.x, t.y]), von: g.id, fx: Math.round(g.x * 10) / 10, fy: Math.round(g.y * 10) / 10 }; }
        else if (t.auf.art === 'arbeit' && l.arbeit?.kann === 'pumpen' && d < 90 && wander('a' + t.id)) lege('a' + t.id, 'b', this.leitungsWeg([t.x, t.y], this.heck(f)), { saug: true });
      }
    }
  },
};
