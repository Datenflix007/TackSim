// Fischgraetenparken: fuellt eine frei gezogene Flaeche mit schraegen Stellplaetzen beiderseits von Fahrgassen.
// Fahrzeuge stossen rueckwaerts ein und stehen mit dem Bug zur Gasse, damit sie ohne Rangieren abfahren koennen.
import { inPoly, flaeche } from '../karte/geo.js';

const WINKEL = 52 * Math.PI / 180;
export const GASSE = 4.6;
/**
 * @param {number[][]} P Eckpunkte der Flaeche
 * @param {{l:number,b:number}} mass Laenge und Breite eines Stellplatzes
 * @param {(x:number,y:number)=>boolean} frei liefert true, wenn der Punkt befahrbar ist
 */
export function fischgraet(P, mass, frei = () => true) {
  const sa = Math.sin(WINKEL), ca = Math.cos(WINKEL), D = mass.l * sa + mass.b * ca, teil = mass.b / sa;
  const winkel = []; const dazu = (w) => { w = ((w % Math.PI) + Math.PI) % Math.PI; if (!winkel.some((q) => Math.abs(q - w) < 0.06)) winkel.push(w); };
  P.forEach((a, i) => { const b = P[(i + 1) % P.length]; if (Math.hypot(b[0] - a[0], b[1] - a[1]) > 6) { const w = Math.atan2(b[1] - a[1], b[0] - a[0]); dazu(w); dazu(w + Math.PI / 2); } });
  let best = { plaetze: [], gassen: [], w: winkel[0] || 0 };
  for (const w of winkel.slice(0, 12)) {
    const c = Math.cos(w), s = Math.sin(w); const L = P.map(([x, y]) => [x * c + y * s, -x * s + y * c]); const welt = (u, v) => [u * c - v * s, u * s + v * c];
    let u0 = 1e9, u1 = -1e9, v0 = 1e9, v1 = -1e9; for (const [u, v] of L) { u0 = Math.min(u0, u); u1 = Math.max(u1, u); v0 = Math.min(v0, v); v1 = Math.max(v1, v); }
    const gut = (u, v) => inPoly(u, v, L) && frei(...welt(u, v)); const modul = 2 * D + GASSE;
    for (const start of [GASSE / 2 + 0.2, D + GASSE / 2 + 0.2, (v1 - v0) / 2, ((v1 - v0) % modul) / 2 + D + GASSE / 2]) {
      const plaetze = [], gassen = [];
      for (let gv = v0 + start; gv < v1 - 1; gv += modul) {
        const G = [];
        for (const seite of [-1, 1]) for (let u = u0 + mass.l * ca / 2 + 1; u < u1; u += teil) {
          const hu = ca, hv = -seite * sa, mv = gv + seite * (GASSE / 2 + D / 2); const lu = u + D / 2 / sa * ca + GASSE / 2 / sa * ca;
          let ok = gut(lu, gv); for (let i = -1; ok && i <= 1; i++) for (const j of [-1, 1]) { const a = i * (mass.l / 2 - 0.1), b = j * (mass.b / 2 - 0.15); if (!gut(u + hu * a - hv * b, mv + hv * a + hu * b)) { ok = false; break; } }
          if (ok) { const [x, y] = welt(u, mv), [gx, gy] = welt(lu, gv); G.push({ x, y, w: Math.atan2(hu * s + hv * c, hu * c - hv * s), gx, gy, u: lu }); }
        }
        if (!G.length) continue; const a = Math.min(...G.map((q) => q.u)) - 5, b = Math.max(...G.map((q) => q.u)) + 5; const g = gassen.length; gassen.push([welt(a, gv), welt(b, gv)]); for (const q of G) { q.g = g; plaetze.push(q); }
      }
      if (plaetze.length > best.plaetze.length) best = { plaetze, gassen, w };
    }
  }
  best.plaetze.sort((a, b) => a.g - b.g || b.u - a.u); for (const q of best.plaetze) { for (const k of ['x', 'y', 'gx', 'gy', 'w']) q[k] = Math.round(q[k] * 100) / 100; delete q.u; }
  return { ...best, m2: Math.round(flaeche(P)) };
}
/** Stellplatzmasse: Rettungsmittel sind kuerzer als Grossfahrzeuge */
export const MASSE = { rmhp: { l: 7.2, b: 3.3 }, br: { l: 10, b: 3.7 }, fuehr: { l: 8.6, b: 3.4 } };
export const masse = (s) => MASSE[s.fuer === 'fuehr' ? 'fuehr' : s.typ];
