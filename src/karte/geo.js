// Geometrie-Helfer. Koordinaten in Metern, x Ost, y Sued.
export const hyp = Math.hypot;
export const abst = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
export const lerp = (a, b, k) => a + (b - a) * k;
export function inPoly(x, y, P) { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const a = P[i], b = P[j]; if ((a[1] > y) !== (b[1] > y) && x < (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]) + a[0]) c = !c; } return c; }
export function flaeche(P) { let s = 0; for (let i = 0, j = P.length - 1; i < P.length; j = i++) s += P[j][0] * P[i][1] - P[i][0] * P[j][1]; return Math.abs(s) / 2; }
export function mitte(P) { let x = 0, y = 0; for (const q of P) { x += q[0]; y += q[1]; } return [x / P.length, y / P.length]; }
export function rahmen(P) { let a = 1e9, b = 1e9, c = -1e9, d = -1e9; for (const [x, y] of P) { if (x < a) a = x; if (y < b) b = y; if (x > c) c = x; if (y > d) d = y; } return [a, b, c, d]; }
/** naechster Punkt auf Strecke → [x,y,t,abstand] */
export function aufStrecke(x, y, a, b) { const dx = b[0] - a[0], dy = b[1] - a[1], l = dx * dx + dy * dy; let t = l ? ((x - a[0]) * dx + (y - a[1]) * dy) / l : 0; t = t < 0 ? 0 : t > 1 ? 1 : t; const px = a[0] + dx * t, py = a[1] + dy * t; return [px, py, t, Math.hypot(px - x, py - y)]; }
export function schnitt(a, b, c, d) { const r0 = b[0] - a[0], r1 = b[1] - a[1], s0 = d[0] - c[0], s1 = d[1] - c[1], q = r0 * s1 - r1 * s0; if (Math.abs(q) < 1e-9) return null; const t = ((c[0] - a[0]) * s1 - (c[1] - a[1]) * s0) / q, u = ((c[0] - a[0]) * r1 - (c[1] - a[1]) * r0) / q; return t >= 0 && t <= 1 && u >= 0 && u <= 1 ? [t, u] : null; }
export function rechteck(x, y, b, h, w = 0) { const c = Math.cos(w), s = Math.sin(w); return [[-b / 2, -h / 2], [b / 2, -h / 2], [b / 2, h / 2], [-b / 2, h / 2]].map(([u, v]) => [x + u * c - v * s, y + u * s + v * c]); }
export function polyUeberlappt(A, B) { for (const q of A) if (inPoly(q[0], q[1], B)) return true; for (const q of B) if (inPoly(q[0], q[1], A)) return true; for (let i = 0; i < A.length; i++) for (let j = 0; j < B.length; j++) if (schnitt(A[i], A[(i + 1) % A.length], B[j], B[(j + 1) % B.length])) return true; return false; }
export function glatt(P, n = 8, zu = false) { const o = [], L = P.length; const g = (i) => zu ? P[(i + L) % L] : P[Math.max(0, Math.min(L - 1, i))]; const e = zu ? L : L - 1; for (let i = 0; i < e; i++) { const a = g(i - 1), b = g(i), c = g(i + 1), d = g(i + 2); for (let k = 0; k < n; k++) { const t = k / n, t2 = t * t, t3 = t2 * t; o.push([0, 1].map((m) => 0.5 * (2 * b[m] + (c[m] - a[m]) * t + (2 * a[m] - 5 * b[m] + 4 * c[m] - d[m]) * t2 + (3 * b[m] - a[m] - 3 * c[m] + d[m]) * t3))); } } if (!zu) o.push(P[L - 1].slice(0, 2)); return o; }
export function parallel(P, d) { return P.map((q, i) => { const a = P[Math.max(0, i - 1)], b = P[Math.min(P.length - 1, i + 1)]; const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [q[0] - (b[1] - a[1]) / l * d, q[1] + (b[0] - a[0]) / l * d]; }); }
export function laenge(P) { let s = 0; for (let i = 1; i < P.length; i++) s += abst(P[i - 1], P[i]); return s; }
/** Punkt bei Streckenlaenge s auf Linienzug → [x,y,winkel] */
export function punktAuf(P, s) { for (let i = 1; i < P.length; i++) { const l = abst(P[i - 1], P[i]); if (s <= l || i === P.length - 1) { const k = l ? Math.min(1, s / l) : 0; return [lerp(P[i - 1][0], P[i][0], k), lerp(P[i - 1][1], P[i][1], k), Math.atan2(P[i][1] - P[i - 1][1], P[i][0] - P[i - 1][0])]; } s -= l; } return [...P[0], 0]; }
export function zufall(seed) { let a = seed >>> 0; const r = () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; r.zw = (x, y) => x + (y - x) * r(); r.ganz = (x, y) => Math.floor(x + (y - x + 1) * r()); r.aus = (L) => L[Math.floor(r() * L.length)]; return r; }
/* Projektion: Web-Mercator, am Ursprung auf echte Meter skaliert */
const ER = 6378137, merc = (lat) => ER * Math.log(Math.tan(Math.PI / 4 + lat * Math.PI / 360));
export function projektion({ lat, lon }) { const k = Math.cos(lat * Math.PI / 180), my = merc(lat); return { k, zu: (la, lo) => [(lo - lon) * Math.PI / 180 * ER * k, -(merc(la) - my) * k], ab: (x, y) => ({ lon: lon + x / (ER * k) * 180 / Math.PI, lat: (2 * Math.atan(Math.exp((my - y / k) / ER)) - Math.PI / 2) * 180 / Math.PI }) }; }
