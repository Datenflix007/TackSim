// Gelaendehoehen aus wenigen Kuppen: Hoehe, Steigung, Schummerung und Hoehenlinien.
// karte.hoehen = { basis, berge: [[x, y, Radius, Hoehe], ...] }; Karten ohne Angabe gelten als eben.
export function hoehe(k, x, y) { const H = k.hoehen; if (!H) return 0; let h = H.basis; for (const [bx, by, r, a] of H.berge) { const d = ((x - bx) ** 2 + (y - by) ** 2) / (r * r); if (d < 9) h += a * Math.exp(-d); } return h; }
/** Steigung in Fahrtrichtung w, positiv bergauf */
export function steigung(k, x, y, w) { if (!k.hoehen) return 0; const c = Math.cos(w) * 15, s = Math.sin(w) * 15; return (hoehe(k, x + c, y + s) - hoehe(k, x - c, y - s)) / 30; }
/** Hoehenlinien als Streckenstuecke je Stufe (Marching Squares) */
export function hoehenlinien(k, schritt = 20, z = 40) {
  if (!k.hoehen) return []; const [x0, y0, x1, y1] = k.grenzen, W = Math.ceil((x1 - x0) / z) + 1, H = Math.ceil((y1 - y0) / z) + 1, F = new Float32Array(W * H); let lo = 1e9, hi = -1e9; for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const h = F[j * W + i] = hoehe(k, x0 + i * z, y0 + j * z); lo = Math.min(lo, h); hi = Math.max(hi, h); }
  const aus = []; for (let n = Math.ceil((lo + 6) / schritt) * schritt; n < hi; n += schritt) { const L = []; for (let j = 0; j + 1 < H; j++) for (let i = 0; i + 1 < W; i++) { const e = [F[j * W + i], F[j * W + i + 1], F[(j + 1) * W + i + 1], F[(j + 1) * W + i]], P = [], q = [[0, 0], [1, 0], [1, 1], [0, 1]]; for (let a = 0; a < 4; a++) { const b = (a + 1) % 4; if (e[a] < n !== e[b] < n) { const t = (n - e[a]) / (e[b] - e[a]); P.push([x0 + (i + q[a][0] + (q[b][0] - q[a][0]) * t) * z, y0 + (j + q[a][1] + (q[b][1] - q[a][1]) * t) * z]); } } for (let a = 0; a + 1 < P.length; a += 2) L.push([P[a], P[a + 1]]); } aus.push({ h: n, L }); } return aus;
}
/** Schummerung: Licht von Nordwesten, ein Pixel je z Meter */
export function schummerung(k, z = 20) {
  if (!k.hoehen) return null; const [x0, y0, x1, y1] = k.grenzen, W = Math.ceil((x1 - x0) / z), H = Math.ceil((y1 - y0) / z), D = new Uint8ClampedArray(W * H * 4); for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const x = x0 + (i + 0.5) * z, y = y0 + (j + 0.5) * z, gx = (hoehe(k, x + z, y) - hoehe(k, x - z, y)) / (2 * z), gy = (hoehe(k, x, y + z) - hoehe(k, x, y - z)) / (2 * z), l = (gx + gy) * 1.5, o = (j * W + i) * 4; const hell = l > 0; D[o] = hell ? 255 : 48; D[o + 1] = hell ? 252 : 44; D[o + 2] = hell ? 232 : 60; D[o + 3] = Math.min(78, Math.abs(l) * (hell ? 330 : 240)); } return { D, W, H };
}
