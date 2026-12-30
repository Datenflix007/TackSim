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
export const lichtSzene = {
  /** Welches Licht zeigt dieses Fahrzeug? blau, gelb oder null */
  signalLicht(f) {
    const T = TYPEN[f.typ]; if (f.status === 2 || f.defekt && T.org !== 'ext') return null; if (T.org === 'ext') return GELB.has(f.typ) && [3, 4].includes(f.status) ? 'gelb' : null; if (f.typ === 'KVD') return null; const steht = f.status === 4 && !f.weg;
    if (steht) return !f.blauAus && ((!f.stelle && f.trupps.some((t) => !this.sim.T[t].im)) || f.sperrt) ? 'blau' : null; return [3, 7].includes(f.status) && f.weg && (f.signal ?? 3) >= 2 && !f.blauAus ? 'blau' : null;
  },
  _signalSchein() {
    const { c, sim } = this, z = this.s.z, d = sim.dunkel, T = this.zeit; if (z < 0.35 || this.optionen.blitz === false) return; const L = []; for (const f of Object.values(sim.F)) { const a = this.signalLicht(f); if (a && this.sichtbar(f.x, f.y, 34)) L.push([f, a]); } if (!L.length) return; const viele = Math.min(1, 5 / L.length), ruhig = this.ruhig; c.save(); c.globalCompositeOperation = 'lighter';
    for (const [f, art] of L.slice(0, 48)) {
      const [x, y, w] = this.fzOrt(f), si = Math.sin(w), co = Math.cos(w), blau = art === 'blau', ph = blitzPhase(f, T), stark = (0.16 + 0.84 * d) * (0.22 + 0.78 * viele); const B = blau ? schein('blau', [[0, 'rgba(60,130,255,.5)'], [0.12, 'rgba(22,90,255,.42)'], [0.4, 'rgba(5,50,240,.26)'], [1, 'rgba(0,20,230,0)']]) : schein('gelb', [[0, 'rgba(255,190,80,.5)'], [0.14, 'rgba(255,155,30,.38)'], [0.45, 'rgba(255,130,10,.17)'], [1, 'rgba(255,110,0,0)']]);
      if (blau) for (const [an, s] of [[ph.l, -1], [ph.r, 1]]) { const k = ruhig ? 0.35 : an; if (k <= 0) continue; const r = (9 + 21 * d) * (0.75 + 0.25 * k), px = x - si * s * 1.6 + co * 0.8, py = y + co * s * 1.6 + si * 0.8; c.globalAlpha = Math.min(1, stark * k); c.drawImage(B, px - r, py - r, 2 * r, 2 * r); if (d > 0.3 && z < 4) { c.globalAlpha = Math.min(1, stark * k * 0.7); c.drawImage(B, px - r * 0.3, py - r * 0.3, r * 0.6, r * 0.6); } }
      else { const r = 7 + 11 * d; c.globalAlpha = stark * (0.45 + 0.25 * Math.sin(T * 7 + ph.p * TAU)); c.drawImage(B, x - r, y - r, 2 * r, 2 * r); }
      if (d > 0.12 || !blau) { const K = blau ? kegel('kb', '30,95,255') : kegel('kg', '255,170,40'), len = (blau ? 26 : 17) * (0.6 + 0.4 * d), n = blau ? 2 : 2; for (let i = 0; i < n; i++) { const a = (ruhig ? 1.4 : blau ? 7.6 : 4.4) * T + ph.p * TAU + i * Math.PI; c.save(); c.translate(x + co * 1.2, y + si * 1.2); c.rotate(a); c.globalAlpha = Math.min(1, (blau ? 0.9 : 1.1) * (0.25 + 0.75 * d) * (0.3 + 0.7 * viele)); c.drawImage(K, 0, -len * 0.3, len, len * 0.6); c.restore(); } }
    } c.restore();
  },
};
