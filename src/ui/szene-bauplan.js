// Bauplaene auf der Karte: Vorschau beim Setzen, Ein- und Ausgaenge aller Stellen, Drehgriff bis zum Aufbau.
import { MASS } from '../sim/raum.js'; import { STELLEN } from '../sim/sim.js';
import { BHPZONE } from '../sim/ordnung.js'; import { SK } from '../sim/sichtung.js'; import { LADEPLAETZE } from '../sim/bauplatz.js';
const EIN = '#12702f', AUS = '#0a4a9b';
export const bauplanSzene = {
  /** Pfeil in Laufrichtung mit Schild, Koordinaten in Weltmetern, Groesse in Pixeln */
  _tuer(t, kurz) {
    const c = this.c, [X, Y] = this.zuPx(t.x, t.y), f = t.art === 'ein' ? EIN : AUS; c.save(); c.translate(X, Y); c.rotate(t.w); c.fillStyle = f; c.strokeStyle = '#fff'; c.lineWidth = 2; c.beginPath(); c.moveTo(11, 0); c.lineTo(0, -8); c.lineTo(0, -3.4); c.lineTo(-11, -3.4); c.lineTo(-11, 3.4); c.lineTo(0, 3.4); c.lineTo(0, 8); c.closePath(); c.stroke(); c.fill(); c.restore();
    if (kurz) return; const r = t.art === 'ein' ? -1 : 1, name = t.fz ? { ein: 'EINFAHRT', aus: 'AUSFAHRT' }[t.art] : { ein: 'EINGANG', aus: 'AUSGANG' }[t.art]; this.text(name, X + Math.cos(t.w) * r * 16, Y + Math.sin(t.w) * r * 16 + (Math.abs(Math.cos(t.w)) > 0.55 ? 17 : 0), { gr: 11, gew: 700, feld: f, farbe: '#fff', al: Math.abs(Math.cos(t.w)) > 0.55 ? (r * Math.cos(t.w) > 0 ? 'left' : 'center') : 'center' });
  },
  _tueren() {
    const z = this.s.z, sim = this.sim; if (z < 0.6 || this.blind) return; for (const s of Object.values(sim.S)) { if (!this.sichtbar(s.x, s.y, 60)) continue; const an = this.auswahl.has(s.id), roh = s.status !== 'ok' && s.status !== 'rueckbau'; if (!an && !roh && (z < 1.2 || (s.typ === 'bhp' && z > 1.8) || ['el', 'eal', 'psnv', 'presse', 'infopunkt', 'aufenthalt'].includes(s.typ))) continue; if (roh && MASS[s.typ] && !s.pkt && s.geb === undefined) { const M = MASS[s.typ], E = [[M[0], M[1]], [s.typ === 'bhp' ? 28 : M[2], M[1]], [s.typ === 'bhp' ? 28 : M[2], s.typ === 'pa' ? 6 : M[3]], [M[0], s.typ === 'pa' ? 6 : M[3]]].map(([u, v]) => this.zuPx(...sim.lokal(s, u, v))), c = this.c; c.beginPath(); E.forEach((q, i) => i ? c.lineTo(...q) : c.moveTo(...q)); c.closePath(); c.fillStyle = 'rgba(255,255,255,.28)'; c.fill(); c.strokeStyle = '#22292c'; c.lineWidth = 1.8; c.setLineDash([7, 5]); c.stroke(); c.setLineDash([]); } for (const t of sim.tueren(s)) this._tuer(t, !an && !roh && z < 2.2); if (an && sim.darfRichten(s)) this._drehgriff(s); }
  },
  /** Knauf hinter dem Ausgang: ziehen dreht die Stelle */
  griffOrt(s) { const M = MASS[s.typ]; return this.sim.lokal(s, (M?.[2] || 8) + 30 / this.s.z, 0); },
  _drehgriff(s) { const c = this.c, M = MASS[s.typ]; if (!M) return; const [a, b] = this.zuPx(...this.sim.lokal(s, M[2], 0)), [X, Y] = this.zuPx(...this.griffOrt(s)); c.strokeStyle = '#d94a12'; c.lineWidth = 2; c.beginPath(); c.moveTo(a, b); c.lineTo(X, Y); c.stroke(); c.fillStyle = '#fff'; c.beginPath(); c.arc(X, Y, 12, 0, 6.2832); c.fill(); c.stroke(); c.beginPath(); c.arc(X, Y, 5.5, 0.6, 5.2); c.stroke(); c.fillStyle = '#d94a12'; c.beginPath(); c.moveTo(X + 8, Y - 5); c.lineTo(X + 0.5, Y - 5.5); c.lineTo(X + 5, Y + 1); c.closePath(); c.fill(); },
  /** Vorschau der Stelle unter dem Mauszeiger */
  _bauplan() {
    const B = this.bauplan; if (!B) return; const M = MASS[B.typ]; if (!M) return; const { c } = this, z = this.s.z, f = B.ok ? '#0a4a9b' : '#c8102e', sim = this.sim; this.welt(); c.save(); c.translate(B.x, B.y); c.rotate(B.w); c.globalAlpha = 0.92; const kasten = (u, v, b, h, fuell, rand, lw = 1.4) => { c.fillStyle = fuell; c.fillRect(u, v, b, h); c.strokeStyle = rand; c.lineWidth = lw / z; c.strokeRect(u, v, b, h); };
    const bhp = B.typ === 'bhp', x1 = bhp ? 28 : M[2]; kasten(M[0], M[1], x1 - M[0], M[3] - M[1], B.ok ? 'rgba(10,74,155,.2)' : 'rgba(200,16,46,.24)', f, 2.4);
    if (bhp) { for (const q of BHPZONE) kasten(q.u - 6.5, q.v - 4.8, 13, 9.6, SK[q.sk].farbe + '66', SK[q.sk].farbe); for (let i = 0; i < LADEPLAETZE; i++) { const q = (i - (LADEPLAETZE - 1) / 2) * 4.5; kasten(29.8, q - 2, 7.6, 4, 'rgba(255,255,255,.55)', f); } }
    if (B.typ === 'pa') { kasten(-9, -5.4, 11.5, 10.8, 'rgba(255,255,255,.45)', f); kasten(3, -5.4, 5.4, 10.8, SK[3].farbe + '55', f); }
    if (['rmhp', 'br'].includes(B.typ)) { c.strokeStyle = f; c.lineWidth = 1.4 / z; c.setLineDash([8 / z, 5 / z]); c.beginPath(); c.moveTo(M[0], 0); c.lineTo(M[2], 0); c.stroke(); c.setLineDash([]); }
    c.restore(); this.schirm(); const T = { typ: B.typ, x: B.x, y: B.y, w: B.w }; for (const t of sim.tueren(T)) this._tuer(t); const [X, Y] = this.zuPx(B.x, B.y); this.text(STELLEN[B.typ].name, X, Y, { gr: 13, gew: 700, feld: f, farbe: '#fff' }); if (!B.ok) this.text(B.fest ? 'zu eng, trotzdem möglich' : 'hier ist es eng', X, Y + 19, { gr: 11.5, gew: 600, feld: '#fff', farbe: '#a30d25' });
    if (B.maus && Math.hypot(B.maus[0] - B.x, B.maus[1] - B.y) * z > 16) { const [a, b] = this.zuPx(...B.maus); c.strokeStyle = f; c.lineWidth = 1.5; c.setLineDash([4, 4]); c.beginPath(); c.moveTo(a, b); c.lineTo(X, Y); c.stroke(); c.setLineDash([]); }
  },
};
