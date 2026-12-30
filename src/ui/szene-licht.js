// Sondersignale als Licht in der Umgebung: Blaulicht wirft nachts Doppelblitze auf Strasse und Fassaden, Gelblicht der
// Dienstleister dreht sich. Laeuft nach der Nachtabdeckung, damit das Licht die Dunkelheit wirklich aufhellt.
import { TYPEN } from '../data/fahrzeuge.js'; import { blitzPhase } from './grafik.js';
const TAU = 6.2832, bilder = {};
/** Dienstleister mit gelbem Rundumlicht. Bus, Taxi und Bestatter haben keines */
export const GELB = new Set(['ABSCHLEPP', 'STADTWERKE', 'BAUHOF']);
const leinwand = (b, h) => { const c = document.createElement('canvas'); c.width = b; c.height = h; return c; };
const schein = (n, S) => bilder[n] ||= (() => { const cv = leinwand(128, 128), x = cv.getContext('2d'), G = x.createRadialGradient(64, 64, 0, 64, 64, 64); for (const [o, f] of S) G.addColorStop(o, f); x.fillStyle = G; x.fillRect(0, 0, 128, 128); return cv; })();
/** Lichtkegel eines Drehspiegels, weiche Raender */
const kegel = (n, rgb) => bilder[n] ||= (() => { const cv = leinwand(160, 96), x = cv.getContext('2d'); for (let i = 0; i < 14; i++) { const o = (14 - i) / 14 * 0.42, G = x.createLinearGradient(0, 0, 160, 0); G.addColorStop(0, `rgba(${rgb},.12)`); G.addColorStop(0.35, `rgba(${rgb},.05)`); G.addColorStop(1, `rgba(${rgb},0)`); x.fillStyle = G; x.beginPath(); x.moveTo(0, 48); x.lineTo(160, 48 - Math.tan(o) * 112); x.lineTo(160, 48 + Math.tan(o) * 112); x.closePath(); x.fill(); } return cv; })();
const SCHRITT = Math.PI / 60;
export const lichtSzene = {
  /** Hauswaende rund um einen Punkt. Einmal je Karte in ein Raster sortiert */
  _waende(x, y, R) {
    const k = this.sim.karte, Z = 50; if (this._wandK !== k) { this._wandK = k; this._wandR = new Map(); k.gebaeude.forEach((g) => g.pkt.forEach((a, i) => { const b = g.pkt[(i + 1) % g.pkt.length], w = [a[0], a[1], b[0], b[1]]; for (let u = Math.floor(Math.min(a[0], b[0]) / Z); u <= Math.floor(Math.max(a[0], b[0]) / Z); u++) for (let v = Math.floor(Math.min(a[1], b[1]) / Z); v <= Math.floor(Math.max(a[1], b[1]) / Z); v++) { const n = u + ',' + v; (this._wandR.get(n) || this._wandR.set(n, []).get(n)).push(w); } })); this._sicht = new Map(); }
    const S = new Set(); for (let u = Math.floor((x - R) / Z); u <= Math.floor((x + R) / Z); u++) for (let v = Math.floor((y - R) / Z); v <= Math.floor((y + R) / Z); v++) for (const w of this._wandR.get(u + ',' + v) || []) S.add(w); return S;
  },
  /** Was von (x, y) aus beleuchtet wird: Licht endet an der ersten Hauswand. null, wenn nichts im Weg steht */
  lichtfeld(id, x, y, R) {
    const W = this._waende(x, y, R), alt = this._sicht.get(id); if (alt && alt.R === R && Math.hypot(alt.x - x, alt.y - y) < 0.4) return alt.p; let p = null; const L = []; for (const w of W) { const dx = w[2] - w[0], dy = w[3] - w[1], t = Math.max(0, Math.min(1, ((x - w[0]) * dx + (y - w[1]) * dy) / (dx * dx + dy * dy || 1))); if (Math.hypot(w[0] + dx * t - x, w[1] + dy * t - y) < R) L.push(w); }
    if (L.length) { const A = []; for (let a = -Math.PI; a < Math.PI; a += SCHRITT) A.push(a); for (const w of L) for (const i of [0, 2]) { const a = Math.atan2(w[i + 1] - y, w[i] - x); A.push(a - 0.0006, a + 0.0006); } A.sort((a, b) => a - b); p = new Path2D(); A.forEach((a, i) => { const c = Math.cos(a), s = Math.sin(a); let d = R; for (const w of L) { const ex = w[2] - w[0], ey = w[3] - w[1], n = c * ey - s * ex; if (Math.abs(n) < 1e-9) continue; const t = ((w[0] - x) * ey - (w[1] - y) * ex) / n, u = ((w[0] - x) * s - (w[1] - y) * c) / n; if (t > 0 && t < d && u >= 0 && u <= 1) d = t; } d = Math.min(R, d + 0.7); i ? p.lineTo(x + c * d, y + s * d) : p.moveTo(x + c * d, y + s * d); }); p.closePath(); }
    if (this._sicht.size > 300) this._sicht.clear(); this._sicht.set(id, { x, y, R, p }); return p;
  },
  /** Welches Licht zeigt dieses Fahrzeug? blau, gelb oder null */
  signalLicht(f) {
    const T = TYPEN[f.typ]; if (f.status === 2 || f.defekt && T.org !== 'ext') return null; if (T.org === 'ext') return GELB.has(f.typ) && [3, 4].includes(f.status) ? 'gelb' : null; if (f.typ === 'KVD') return null; const steht = f.status === 4 && !f.weg;
    if (steht) return !f.blauAus && ((!f.stelle && f.trupps.some((t) => !this.sim.T[t].im)) || f.sperrt) ? 'blau' : null; return [3, 7].includes(f.status) && f.weg && (f.signal ?? 3) >= 2 && !f.blauAus ? 'blau' : null;
  },
  _signalSchein() {
    const { c, sim } = this, z = this.s.z, d = sim.dunkel, T = this.zeit; if (z < 0.35 || this.optionen.blitz === false) return; const L = []; for (const f of Object.values(sim.F)) { const a = this.signalLicht(f); if (a && this.sichtbar(f.x, f.y, 34)) L.push([f, a]); } if (!L.length) return; const viele = Math.min(1, 5 / L.length), ruhig = this.ruhig; c.save(); c.globalCompositeOperation = 'lighter';
    for (const [f, art] of L.slice(0, 48)) {
      const [x, y, w] = this.fzOrt(f), si = Math.sin(w), co = Math.cos(w), blau = art === 'blau', ph = blitzPhase(f, T), feld = this.lichtfeld('s' + f.id, x, y, 34), stark = (0.16 + 0.84 * d) * (0.22 + 0.78 * viele); const B = blau ? schein('blau', [[0, 'rgba(60,130,255,.5)'], [0.12, 'rgba(22,90,255,.42)'], [0.4, 'rgba(5,50,240,.26)'], [1, 'rgba(0,20,230,0)']]) : schein('gelb', [[0, 'rgba(255,190,80,.5)'], [0.14, 'rgba(255,155,30,.38)'], [0.45, 'rgba(255,130,10,.17)'], [1, 'rgba(255,110,0,0)']]); if (feld) { c.save(); c.clip(feld); }
      if (blau) for (const [an, s] of [[ph.l, -1], [ph.r, 1]]) { const k = ruhig ? 0.35 : an; if (k <= 0) continue; const r = (9 + 21 * d) * (0.75 + 0.25 * k), px = x - si * s * 1.6 + co * 0.8, py = y + co * s * 1.6 + si * 0.8; c.globalAlpha = Math.min(1, stark * k); c.drawImage(B, px - r, py - r, 2 * r, 2 * r); if (d > 0.3 && z < 4) { c.globalAlpha = Math.min(1, stark * k * 0.7); c.drawImage(B, px - r * 0.3, py - r * 0.3, r * 0.6, r * 0.6); } }
      else { const r = 7 + 11 * d; c.globalAlpha = stark * (0.45 + 0.25 * Math.sin(T * 7 + ph.p * TAU)); c.drawImage(B, x - r, y - r, 2 * r, 2 * r); }
      /* Blau: feste LED-Module nach vorn, zur Seite und nach hinten, sie blitzen und drehen sich nicht. Gelb: Drehlicht */
      if (blau && d > 0.12) { const K = kegel('kb', '30,95,255'), len = 26 * (0.6 + 0.4 * d); for (const [an, s] of [[ph.l, -1], [ph.r, 1]]) { const k = ruhig ? 0.3 : an; if (k > 0) for (const [a, g] of [[s * 0.2, 1], [s * 1.5, 0.7], [Math.PI - s * 0.22, 0.85]]) { c.save(); c.translate(x + co * (a > 2 || a < -2 ? -1.6 : 1.4) - si * s * 0.7, y + si * (a > 2 || a < -2 ? -1.6 : 1.4) + co * s * 0.7); c.rotate(w + a); c.globalAlpha = Math.min(1, k * g * (0.2 + 0.6 * d) * (0.3 + 0.7 * viele)); c.drawImage(K, 0, -len * 0.42, len * g, len * 0.84); c.restore(); } } }
      if (!blau) { const K = kegel('kg', '255,170,40'), len = 17 * (0.6 + 0.4 * d); for (let i = 0; i < 2; i++) { c.save(); c.translate(x + co * 1.2, y + si * 1.2); c.rotate((ruhig ? 1.4 : 4.4) * T + ph.p * TAU + i * Math.PI); c.globalAlpha = Math.min(1, 1.1 * (0.25 + 0.75 * d) * (0.3 + 0.7 * viele)); c.drawImage(K, 0, -len * 0.3, len, len * 0.6); c.restore(); } }
      if (feld) c.restore();
    } c.restore();
  },
};
