// Blick ins Fahrzeug: ELW 2 mit ausgefahrenen Seiten, vorn die Disponenten, hinten der Stab. Bus mit Sitzreihen und Leicht-
// verletzten. Dazu die Brandmeldeanlage am Gebaeude: Schluesseldepot, Blitzleuchte, Weg der Laufkarte und Melder.
import { ELW2 } from '../sim/funktionen.js'; import { maleSitzend } from './grafik.js';
const TAU = 6.2832, SCHRIFT = '"Barlow Semi Condensed","Bahnschrift","Arial Narrow",sans-serif';
const kasten = (c, x, y, b, h, f, r = 'rgba(25,28,32,.6)') => { c.fillStyle = f; c.fillRect(x, y, b, h); c.strokeStyle = r; c.lineWidth = 0.035; c.strokeRect(x, y, b, h); };
const schirm = (c, x, y, w, an) => { c.save(); c.translate(x, y); c.rotate(w); c.fillStyle = '#14171a'; c.fillRect(-0.27, -0.045, 0.54, 0.09); c.fillStyle = an; c.fillRect(-0.24, 0.02, 0.48, 0.035); c.restore(); };
export const innenSzene = {
  /** Wird das Fahrzeug von innen gezeigt? Dann entfaellt sein Dach */
  _offenBild(f) { return this.s.z >= 4 && !this.blind && ((f.typ === 'ELW2' && f.aus > 0.05 && f.status === 4) || (f.typ === 'BUS' && f.status === 4 && !f.weg)); },
  _fahrzeugInnen() {
    const { sim } = this; for (const f of Object.values(sim.F)) { if (f.status !== 4 || !this.sichtbar(f.x, f.y, 14)) continue; if (f.typ === 'ELW2' && f.aus > 0.05 && this.s.z >= 2) this.bei(f.x, f.y, f.w, () => this.s.z >= 4 ? this._elwInnen(f) : this._elwSeiten(f)); else if (f.typ === 'BUS' && this._offenBild(f)) this.bei(f.x, f.y, f.w, () => this._busInnen(f)); }
  },
  /** Aus der Ferne sieht man nur die breiteren Seiten neben dem Dach */
  _elwSeiten(f) { const c = this.c, a = 1.2 * f.aus; for (const q of [-1, 1]) { c.fillStyle = 'rgba(0,0,0,.22)'; c.fillRect(ELW2.l0 + 0.7, q > 0 ? 1.1 : -1.1 - a, 6.6, a + 0.25); c.fillStyle = '#c8102e'; c.fillRect(ELW2.l0 + 0.5, q > 0 ? 1 : -1 - a - 0.05, 6.6, a + 0.05); c.fillStyle = '#e6e8ea'; c.fillRect(ELW2.l0 + 0.65, q > 0 ? 1.1 : -1 - a + 0.08, 6.3, a - 0.2); } },
  _elwInnen(f) {
    const { c, sim } = this, z = this.s.z, a = 1.2 * f.aus, l = sim.L[f.lage], x0 = ELW2.l0, x1 = ELW2.l1, H = 1.22 + a, st = Object.keys(l?.stab || {});
    c.fillStyle = 'rgba(0,0,0,.2)'; c.fillRect(x0 + 0.3, -H + 0.35, x1 - x0, 2 * H); c.fillStyle = 'rgba(0,0,0,.22)'; c.beginPath(); c.roundRect(-4.5, -1.05, 9.6, 2.6, 0.3); c.fill();
    // Fahrerhaus
    c.fillStyle = '#c8102e'; c.beginPath(); c.roundRect(2.8, -1.2, 1.9, 2.4, 0.3); c.fill(); c.fillStyle = '#20313c'; c.beginPath(); c.roundRect(4.05, -1.02, 0.42, 2.04, 0.12); c.fill(); for (const y of [-0.55, 0.55]) kasten(c, 3.1, y - 0.3, 0.55, 0.6, '#343a40'); c.fillStyle = '#1b5fc4'; for (const y of [-0.8, 0.8]) { c.beginPath(); c.arc(2.95, y, 0.12, 0, TAU); c.fill(); }
    // Wagenboden und ausgefahrene Seiten
    c.fillStyle = '#b9bfc2'; c.fillRect(x0, -1.22, x1 - x0, 2.44); c.fillStyle = '#c8cdd0'; c.fillRect(x0 + 0.4, -H, 6.7, a + 0.05); c.fillRect(x0 + 0.4, 1.2, 6.7, a + 0.02); if (z > 7) { c.strokeStyle = 'rgba(40,50,58,.13)'; c.lineWidth = 0.02; c.beginPath(); for (let x = x0 + 0.5; x < x1; x += 0.5) { c.moveTo(x, -H); c.lineTo(x, H); } for (let y = -H; y < H; y += 0.5) { c.moveTo(x0, y); c.lineTo(x1, y); } c.stroke(); }
    c.strokeStyle = 'rgba(200,16,46,.55)'; c.lineWidth = 0.06; c.setLineDash([0.22, 0.14]); c.beginPath(); c.moveTo(x0 + 0.4, -1.22); c.lineTo(x0 + 7.1, -1.22); c.moveTo(x0 + 0.4, 1.22); c.lineTo(x0 + 7.1, 1.22); c.stroke(); c.setLineDash([]);
    if (f.aus > 0.7) {
      // Stabsraum: Tisch mit Lagekarte, Wandtafel, Bildschirm
      kasten(c, -3.95, -0.62, 3.1, 1.24, '#a9814f'); kasten(c, -3.6, -0.46, 1.9, 0.92, '#e9efe4'); c.strokeStyle = '#6fa3c4'; c.lineWidth = 0.06; c.beginPath(); c.moveTo(-3.5, 0.3); c.quadraticCurveTo(-2.8, -0.2, -1.8, 0.1); c.stroke(); c.strokeStyle = '#c0a25a'; c.lineWidth = 0.05; c.beginPath(); c.moveTo(-3.3, -0.4); c.lineTo(-2.3, 0.4); c.moveTo(-3.5, -0.1); c.lineTo(-1.8, -0.2); c.stroke(); for (const [x, y, q] of [[-2.9, -0.1, '#c8102e'], [-2.4, 0.12, '#1b5fc4'], [-2.1, -0.2, '#e8791a']]) { c.fillStyle = q; c.fillRect(x, y, 0.13, 0.09); } kasten(c, -1.5, -0.38, 0.4, 0.3, '#2a2e33'); kasten(c, -1.5, 0.08, 0.4, 0.3, '#2a2e33');
      kasten(c, x0 + 0.05, -0.95, 0.12, 1.9, '#f4f6f4'); schirm(c, x0 + 0.3, 0, -1.57, '#8cc4e8'); kasten(c, -4.05, -H + 0.08, 2.9, 0.12, '#f4f6f4'); if (z > 9) { c.strokeStyle = '#7d868c'; c.lineWidth = 0.02; for (let i = 0; i < 6; i++) { c.beginPath(); c.moveTo(-3.9 + i * 0.45, -H + 0.12); c.lineTo(-3.6 + i * 0.45, -H + 0.12); c.stroke(); } }
      // Disponentenraum: Tische laengs an beiden Seiten
      for (const q of [-1, 1]) { const y = q * (H - 0.5); kasten(c, 0.38, Math.min(y, y + q * 0.42), 2.1, 0.42, '#c9ced0'); for (const x of [0.85, 2.05]) { schirm(c, x - 0.24, y + q * 0.28, q < 0 ? 0 : Math.PI, '#7ed0a0'); schirm(c, x + 0.3, y + q * 0.28, q < 0 ? 0 : Math.PI, '#8cc4e8'); c.fillStyle = '#22262a'; c.fillRect(x - 0.2, y + q * 0.06 - 0.05, 0.34, 0.1); } }
      // Leute: Stabsfunktionen mit Weste, Disponenten mit Sprechgarnitur
      const T = Object.values(sim.T).filter((t) => t.auf?.elw === f.id && t.auf.s[t.auf.i]?.dauer), n = T.reduce((q, t) => q + t.n, 0); if (T.length) { const nD = Math.min(4, sim.L[f.lage]?.dispoN || 3), nS = Math.min(6, Math.max(st.length, n - 1)); const el = T.some((t) => t.id === l?.elT); const weg = l?.rundgang?.elw === f.id; ELW2.stab.slice(0, nS).forEach(([u, v, w], i) => !(weg && i === nS - 1) && this.bei(u, v, w, () => maleSitzend(c, st[i] ? 'gruen' : 'blau', i, z), 1.25)); if (el && !weg) this.bei(...ELW2.chef, () => maleSitzend(c, 'gelb', 7, z), 1.25); ELW2.dispo.slice(0, nD).forEach(([u, v, w], i) => this.bei(u, v * (0.55 + 0.45 * f.aus), w, () => maleSitzend(c, null, i + 9, z, true), 1.25)); this._stabLeben(f, l, nS, nD, st); if (z > 11) st.slice(0, nS).forEach((k, i) => { if (weg && i === nS - 1) return; const [u, v] = ELW2.stab[i]; this._innenText(f, k, u, v + Math.sign(v) * 0.42, 0.3); }); }
    }
    // Lagebildschirm aussen am Heck fuer die Besprechung im Stehkreis
    if (f.aus > 0.7) { c.fillStyle = '#14171a'; c.fillRect(x0 - 0.24, -0.95, 0.16, 1.9); c.fillStyle = l?.besprechung ? '#8cc4e8' : '#3d5663'; c.fillRect(x0 - 0.29, -0.88, 0.07, 1.76); if (l?.besprechung) { const G = c.createLinearGradient(x0 - 0.3, 0, x0 - 2.6, 0); G.addColorStop(0, 'rgba(140,196,232,.32)'); G.addColorStop(1, 'rgba(140,196,232,0)'); c.fillStyle = G; c.beginPath(); c.moveTo(x0 - 0.3, -0.9); c.lineTo(x0 - 2.6, -1.9); c.lineTo(x0 - 2.6, 1.9); c.lineTo(x0 - 0.3, 0.9); c.fill(); } }
    // Waende und Trennwand
    c.strokeStyle = '#8f0d22'; c.lineWidth = 0.13; c.strokeRect(x0, -1.22, 0.001, 2.44); c.beginPath(); c.moveTo(x0, -1.22); c.lineTo(x0 + 0.4, -1.22); c.lineTo(x0 + 0.4, -H); c.lineTo(x0 + 7.1, -H); c.lineTo(x0 + 7.1, -1.22); c.lineTo(x1, -1.22); c.lineTo(x1, 1.22); c.lineTo(x0 + 7.1, 1.22); c.lineTo(x0 + 7.1, H); c.lineTo(x0 + 0.4, H); c.lineTo(x0 + 0.4, 1.22); c.lineTo(x0, 1.22); c.stroke(); c.strokeStyle = '#5b6368'; c.lineWidth = 0.09; c.beginPath(); c.moveTo(ELW2.trenn, -H); c.lineTo(ELW2.trenn, -0.45); c.moveTo(ELW2.trenn, 0.45); c.lineTo(ELW2.trenn, H); c.stroke();
    c.fillStyle = '#7e868b'; c.fillRect(2.6, H * 0.52 + 0.55, 0.9, 0.1); if (z > 6 && f.aus > 0.7) { this._innenText(f, 'STABSRAUM', -2.4, H + 0.55, 0.52, true); this._innenText(f, 'DISPONENTEN', 1.35, H + 0.55, 0.52, true); }
  },
  /** Schrift, die unabhaengig von der Drehung lesbar bleibt */
  _innenText(f, t, u, v, g, feld) { const c = this.c; c.save(); c.translate(u, v); if (Math.cos(f.w) < 0) c.rotate(Math.PI); c.font = `700 ${g}px ${SCHRIFT}`; c.textAlign = 'center'; c.textBaseline = 'middle'; if (feld) { const b = c.measureText(t).width + g * 0.6; c.fillStyle = 'rgba(255,255,255,.88)'; c.fillRect(-b / 2, -g * 0.62, b, g * 1.24); } c.fillStyle = '#1c2226'; c.fillText(t, 0, 0.02); c.restore(); c.textBaseline = 'alphabetic'; },
  _busInnen(f) {
    const { c, sim } = this, L = 12, B = 2.55; c.fillStyle = 'rgba(0,0,0,.24)'; c.beginPath(); c.roundRect(-L / 2 + 0.3, -B / 2 + 0.4, L, B, 0.35); c.fill(); c.fillStyle = '#2b7f9e'; c.beginPath(); c.roundRect(-L / 2, -B / 2, L, B, 0.35); c.fill(); c.fillStyle = '#c3c8c6'; c.beginPath(); c.roundRect(-L / 2 + 0.14, -B / 2 + 0.13, L - 0.28, B - 0.26, 0.25); c.fill(); c.fillStyle = '#a9b0ad'; c.fillRect(-L / 2 + 0.3, -0.24, L - 1.4, 0.48);
    c.fillStyle = '#20313c'; c.fillRect(L / 2 - 0.42, -B / 2 + 0.25, 0.24, B - 0.5); kasten(c, 4.75, -1.0, 0.55, 0.62, '#3a4147'); c.strokeStyle = '#22262a'; c.lineWidth = 0.06; c.beginPath(); c.arc(5.42, -0.7, 0.2, 0, TAU); c.stroke(); for (let i = 0; i < 40; i++) { const [u, v] = sim.busSitz(i); kasten(c, u - 0.26, v - 0.21, 0.5, 0.42, '#2f5f86'); c.fillStyle = '#24496a'; c.fillRect(u - 0.3, v - 0.21, 0.12, 0.42); } c.fillStyle = '#dfe9ec'; for (const x of [4.2, -0.4]) c.fillRect(x - 0.55, B / 2 - 0.12, 1.1, 0.12); c.fillStyle = '#7e868b'; for (const x of [4.2, -0.4]) c.fillRect(x - 0.5, B / 2, 1, 0.28);
  },

  /* ---------- Brandmeldeanlage ---------- */
  _bmaBild() {
    const { c, sim } = this, z = this.s.z; if (z < 1.6 || this.blind) return; for (const l of Object.values(sim.L)) {
      const b = l.bma; if (!b || l.status === 'beendet' || !this.sichtbar(b.ein.x, b.ein.y, 70)) continue; const e = b.ein, w = Math.atan2(e.y - e.wy, e.x - e.wx), aktiv = b.schritt < 4; this.bei(e.wx, e.wy, w, () => { c.fillStyle = '#c8102e'; c.fillRect(0.05, 0.9, 0.24, 0.6); c.fillStyle = '#e9edef'; c.fillRect(0.05, -1.5, 0.22, 0.42); c.fillStyle = '#5b6368'; c.fillRect(0.05, -0.6, 0.14, 1.2); });
      if (aktiv && (this.zeit * 1.3) % 1 < 0.35) { const x = e.wx + Math.cos(w) * 0.3, y = e.wy + Math.sin(w) * 0.3, G = c.createRadialGradient(x, y, 0, x, y, 2); G.addColorStop(0, 'rgba(255,60,40,.85)'); G.addColorStop(1, 'rgba(255,60,40,0)'); c.fillStyle = G; c.beginPath(); c.arc(x, y, 2, 0, TAU); c.fill(); }
      if (b.schritt >= 2 && b.schritt < 4) { c.strokeStyle = '#d94a12'; c.lineWidth = Math.max(0.12, 2 / z); c.setLineDash([0.7, 0.45]); c.beginPath(); c.moveTo(e.wx, e.wy); c.lineTo(b.x, b.y); c.stroke(); c.setLineDash([]); const p = 0.5 + 0.5 * Math.sin(this.zeit * 5); c.strokeStyle = `rgba(200,16,46,${0.4 + p * 0.6})`; c.lineWidth = Math.max(0.1, 2 / z); c.beginPath(); c.arc(b.x, b.y, 0.7 + p * 0.5, 0, TAU); c.stroke(); c.fillStyle = '#fff'; c.beginPath(); c.arc(b.x, b.y, 0.28, 0, TAU); c.fill(); c.stroke(); }
      (this.nachher ||= []).push(() => { this.schirm(); if (z > 2.2) { const [X, Y] = this.zuPx(e.x, e.y); this.textFrei('Anlaufstelle Feuerwehr', X, Y, { gr: 11.5, gew: 700, r: 10, feld: '#c8102e', farbe: '#fff' }); if (b.schritt >= 2) { const [U, V] = this.zuPx(b.x, b.y); this.textFrei(`Melder ${b.linie}/${b.nr}`, U, V, { gr: 11.5, gew: 700, r: 14, feld: 'rgba(255,255,255,.94)' }); } } });
    }
  },
};
