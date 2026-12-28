// Patientenablage und Behandlungsplatz 50 am Boden: Liegeplaetze, Materialstreifen, Behandlungsbereiche,
// Dokumentationstische an Ein- und Ausgang, vier Ladeplaetze nebeneinander.
import { BHPZONE } from '../sim/ordnung.js';
import { SK } from '../sim/sichtung.js';
import { maleGeraet, malePatient } from './grafik.js';
const SCHRIFT = '"Barlow Semi Condensed","Bahnschrift","Arial Narrow",sans-serif';
const FLAECHE = { 1: ['rgba(227,6,19,.2)', '#c10511'], 2: ['rgba(255,204,0,.3)', '#c79d00'], 3: ['rgba(26,158,62,.2)', '#15803a'], 4: ['rgba(29,98,183,.2)', '#1d62b7'] };
export const ordnungSzene = {
  /** Liegeplatz mit Unterlage; belegte Plaetze tragen die Farbe des Patienten */
  _liege(u, v, f, z) { const c = this.c; c.fillStyle = 'rgba(0,0,0,.12)'; c.fillRect(u - 0.5, v - 1, 1.1, 2.15); c.fillStyle = 'rgba(245,247,244,.92)'; c.fillRect(u - 0.55, v - 1.08, 1.1, 2.15); c.strokeStyle = f; c.lineWidth = Math.max(0.1, 1.1 / z); c.strokeRect(u - 0.55, v - 1.08, 1.1, 2.15); },
  _tisch(u, v, w, s, nr) { const c = this.c, z = this.s.z; if (z < 2.2) return; this.bei(u, v, w, () => maleGeraet(c, 'funktisch'), 1.15); if (s.status === 'ok' && (s.personal || 0) > 0) this.bei(u + 0.1, v - 1.35, 1.57, () => malePatient(c, { nr, alter: 34 + nr }, { z: Math.max(4.2, z), steht: true, hemd: '#d2402b' }), 1.2); },
  _bodenschild(u, v, w, t, f, b = 5.4) { const c = this.c; this.bei(u, v, Math.cos(w) < -0.01 ? Math.PI : 0, () => { c.fillStyle = f; c.fillRect(-b / 2, -0.78, b, 1.56); c.fillStyle = '#fff'; c.font = `700 1.15px ${SCHRIFT}`; c.textAlign = 'center'; c.fillText(t, 0, 0.42); }); },
  /** 15 x 10 Meter: zwei Reihen zu fuenf Liegen, Materialstreifen dazwischen, Leichtverletzte sitzend daneben, ringsum Platz */
  _paBoden(s, plane, g, bau) {
    const c = this.c, z = this.s.z, n = s.stufe > 1 ? 2 : 1, sk = new Map(); for (const id in this.sim.P) { const p = this.sim.P[id]; if (p.stelle === s.id && p.ort === 'platz') sk.set(p.platz, p.sk); }
    for (let m = 0; m < n; m++) { const o = m * 11; c.fillStyle = 'rgba(232,240,226,.55)'; c.fillRect(-7.6, o - 5, 15.6, 10); c.strokeStyle = '#2f6b3a'; c.lineWidth = Math.max(0.16, 1.2 / z); if (bau) c.setLineDash([1, 0.8]); c.strokeRect(-7.6, o - 5, 15.6, 10); c.setLineDash([]);
      c.fillStyle = 'rgba(26,158,62,.16)'; c.fillRect(3.3, o - 4.7, 4.5, 9.4); if (z > 1.8) { c.fillStyle = '#a87f4c'; for (const v of [-4, -2.4, 2.4, 4]) c.fillRect(3.4, o + v - 0.18, 4.3, 0.42); } if (z > 1.2) for (let k = 0; k < 10; k++) { const [u, v] = this.sim.bettOrt(s, m * 10 + k), q = sk.get(m * 10 + k); this._liege(u, v, q ? SK[q].farbe : k > 4 && k < 8 ? '#e30613' : '#e0b200', z); }
      c.fillStyle = '#b9c7ad'; c.fillRect(-7.1, o - 0.75, 9.9, 1.5); c.strokeStyle = 'rgba(60,80,50,.6)'; c.lineWidth = 0.08; c.strokeRect(-7.1, o - 0.75, 9.9, 1.5); g('rucksack', -6.4, o); g('rucksack', -5.3, o); g('sauerstoff', -4.1, o); g('rucksack', -3, o); if (n > 1) { g('sanbox', -1.8, o); g('aluboxen', -0.4, o); g('lagertisch', 1.4, o); } else { g('sauerstoff', -1.8, o); g('sanbox', -0.5, o); g('rucksack', 0.8, o); g('rucksackoffen', 2, o); }
    }
    if (n > 1) { g('lichtmast', 8.6, 5.4); g('stromerzeuger', -8.8, 12); g('trage', -9, 4.6, 1.57); g('trage', -9, 6, 1.57); } this._tisch(-8.8, -3.4, 1.57, s, 3); for (const x of [-9.4, 8.6]) for (const y of [-5.6, n > 1 ? 16.6 : 5.6]) g('pylon', x, y); if (z > 1.8) this._bodenschild(0, -6.1, s.w, 'PATIENTENABLAGE', '#2f6b3a', 9.4);
  },
  /** Sechs Bereiche an der Mittelgasse: oben SK I, SK I, SK IV; unten SK II, SK III, SK III */
  _bhpBoden(s, plane, g, bau) {
    const c = this.c, z = this.s.z; c.fillStyle = 'rgba(80,90,90,.13)'; c.fillRect(-28, -13, 56, 26); BHPZONE.forEach((b, i) => { if (bau && (s.bau || 0) < i * 0.15) return; const [f, r] = FLAECHE[b.sk]; plane(b.u, b.v, 13, 9.6, f, r); if (z > 1.8) for (let k = 0; k < 18; k++) { const [u, v] = this.sim.bettOrt(s, i * 18 + k); this._liege(u, v, r, z); } const q = Math.sign(b.v), y = b.v - q * 5.4; g('rucksack', b.u - 5, y); g('rucksack', b.u - 4, y); g('sauerstoff', b.u - 2.8, y); g('lagertisch', b.u + 4.4, y); g('zeltheizung', b.u, b.v + q * 5.7, q > 0 ? -1.57 : 1.57); }); if (bau) return;
    /* Gasse in Laufrichtung, Eingang und Ausgang mit Tisch */
    c.fillStyle = 'rgba(255,255,255,.6)'; c.fillRect(-27, -1.3, 54, 2.6); c.fillStyle = '#0a4a9b'; for (const x of [-19, -7, 7, 19]) { c.beginPath(); c.moveTo(x + 1.1, 0); c.lineTo(x - 0.5, -0.8); c.lineTo(x - 0.5, 0.8); c.closePath(); c.fill(); }
    for (const [x, f, t] of [[-24.5, '#17803a', 'EINGANG'], [24.5, '#0a4a9b', 'AUSGANG']]) { c.fillStyle = 'rgba(255,255,255,.62)'; c.fillRect(x - 3.2, -5.6, 6.4, 11.2); c.strokeStyle = f; c.lineWidth = 0.22; c.setLineDash([0.8, 0.5]); c.strokeRect(x - 3.2, -5.6, 6.4, 11.2); c.setLineDash([]); const tor = x < 0 ? x - 3.4 : x + 3.4; c.lineWidth = 0.4; for (const q of [-1, 1]) { c.beginPath(); c.moveTo(tor, q * 2.1); c.lineTo(tor, q * 5.6); c.stroke(); } if (z > 1.8) this._bodenschild(x, -6.8, s.w, t, f, 6); this._tisch(x, -3.2, 1.57, s, x < 0 ? 1 : 4); }
    g('sanbox', -26, 3.6); g('trage', -23.4, 4.4, 0); g('trage', 25.6, 4.2, 0); g('trage', 23.4, 4.2, 0); for (const [x, y] of [[-27.4, -12.4], [27.4, -12.4], [27.4, 12.4], [-27.4, 12.4], [7, 0.1], [-7, 0.1]]) if (Math.abs(y) > 1) g('lichtmast', x, y); g('stromerzeuger', 24, 10.6); g('aluboxen', -25.4, 9.4); g('aluboxen', -23.4, 9.4); g('toilette', 24.4, -9.6); g('toilette', 26, -9.6); g('waschplatz', 22.6, -9.6); g('wassersack', -25, 11.4); if (z > 1.8) { c.fillStyle = '#ffed00'; c.fillRect(-27.2, -11.9, 4.6, 2.6); c.strokeStyle = '#111'; c.lineWidth = 0.12; c.strokeRect(-27.2, -11.9, 4.6, 2.6); this.bei(-24.9, -10.6, Math.cos(s.w) < 0 ? Math.PI : 0, () => { c.fillStyle = '#111'; c.font = `700 0.95px ${SCHRIFT}`; c.textAlign = 'center'; c.fillText('Leitung BHP', 0, 0.34); }); }
  },
  _bhpDach(s, zelt) {
    const c = this.c, z = this.s.z, F = { 1: '#f0c9c6', 2: '#f5e7b2', 3: '#c4e2c8', 4: '#c3d4ea' }; for (const b of BHPZONE) { zelt(b.u, b.v, 13, 9.6, F[b.sk]); const o = b.v < 0 ? -5.3 : 4.4; c.fillStyle = SK[b.sk].farbe; c.fillRect(b.u - 6.5, b.v + o, 13, 0.9); if (z > 2.2) this.bei(b.u, b.v + o + 0.45, Math.cos(s.w) < 0 ? Math.PI : 0, () => { c.fillStyle = b.sk === 2 ? '#222' : '#fff'; c.font = `700 0.85px ${SCHRIFT}`; c.textAlign = 'center'; c.fillText(`SK ${b.name}`, 0, 0.3); }); }
    if (s.strom !== 'aus') { c.strokeStyle = '#222'; c.lineWidth = 0.12; c.beginPath(); c.moveTo(24, 10.6); c.lineTo(21, 1.6); c.lineTo(-21, 1.6); c.stroke(); }
  },
  /** Ladeplaetze liegen in Weltkoordinaten, sie koennen auch neben der Strasse sein */
  _ladezone(s) {
    const c = this.c, z = this.s.z; if (!s.lade?.length || z < 0.9) return; const l = 7.6, b = 4; for (const p of s.lade) this.bei(p.x, p.y, p.w, () => { c.fillStyle = 'rgba(10,74,155,.14)'; c.fillRect(-l / 2, -b / 2, l, b); c.strokeStyle = 'rgba(255,255,255,.95)'; c.lineWidth = Math.max(0.16, 1 / z); c.beginPath(); c.moveTo(l / 2, -b / 2); c.lineTo(-l / 2, -b / 2); c.lineTo(-l / 2, b / 2); c.lineTo(l / 2, b / 2); c.stroke(); if (z > 1.6) { c.rotate(1.5708); c.fillStyle = 'rgba(255,255,255,.95)'; c.font = `700 2px ${SCHRIFT}`; c.textAlign = 'center'; c.fillText(String(p.nr ?? p.i + 1), 0, -l / 2 + 2.2); } });
  },
};
