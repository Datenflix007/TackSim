// Zeitraffer, zweiter Teil: Aufbauten und Fuehrungsbefehle auf der Karte, dazu die Planungsuebung. Wer uebt, haelt den
// Einsatz an, zeichnet die eigene Ordnung des Raumes und vergleicht sie danach mit dem, was wirklich stand.
import { h, taste, leer } from './dom.js'; import { zeichenBild, stelleZeichen } from './szene.js'; import { STELLEN } from '../data/tafeln.js'; import { MASS } from '../sim/raum.js'; import { BARRIERE } from '../sim/abschluss.js';
const SCHRIFT = '"Barlow Semi Condensed",sans-serif', TAU = 6.2832, BFARBE = { sperre: '#c8102e', sicht: '#5b6a70', band: '#c8102e', zaun: '#7a5200' };
const WERK = ['el', 'pa', 'triage', 'bhp', 'rmhp', 'br', 'dekon', 'hlp', 'sammel', 'betreuung', 'tot', 'presse', 'psnv', 'verpflegung', 'unterkunft'], LINIEN = { grenze: ['Abschnittsgrenze', '#0a4a9b'], pfeil: ['Vorgehen oder Fahrtrichtung', '#c8102e'], flaeche: ['Gefahrenbereich', '#e06a00'] };
const beschrifte = (c, X, Y, text, f = '#14191c') => { c.font = `600 12px ${SCHRIFT}`; c.textAlign = 'center'; c.textBaseline = 'middle'; const b = c.measureText(text).width + 9; c.fillStyle = 'rgba(255,255,255,.93)'; c.fillRect(X - b / 2, Y - 8, b, 16); c.fillStyle = f; c.fillText(text, X, Y + 0.5); };
/** Stellen als Grundriss mit Zeichen, Sperren und Abschnitte als Linien. Noch nicht fertige Aufbauten sind gestrichelt */
export function malAufbau(c, px, z, L, t, o = {}) {
  c.save(); if (o.blass) c.globalAlpha = 0.6; c.lineJoin = 'round';
  const pfad = (P, zu) => { c.beginPath(); P.forEach((q, i) => { const [X, Y] = px(...q); i ? c.lineTo(X, Y) : c.moveTo(X, Y); }); if (zu) c.closePath(); };
  for (const e of L) {
    const [X, Y] = px(e.x, e.y), offen = !o.plan && !(e.ok <= t), an = o.wahl === e, farbe = o.plan ? '#6a3fa0' : e.farbe || '#0a4a9b'; c.setLineDash(offen || o.plan ? [7, 5] : []);
    if (e.k === 's') {
      const [u0, v0, u1, v1] = MASS[e.typ] || [-5, -4, 5, 4], co = Math.cos(e.w || 0), si = Math.sin(e.w || 0), ecke = (u, v) => [e.x + u * co - v * si, e.y + u * si + v * co]; pfad([ecke(u0, v0), ecke(u1, v0), ecke(u1, v1), ecke(u0, v1)], true); c.fillStyle = o.plan ? 'rgba(106,63,160,.16)' : 'rgba(255,255,255,.55)'; c.fill(); c.strokeStyle = o.plan ? '#6a3fa0' : '#22292c'; c.lineWidth = an ? 4 : 2; c.stroke();
      const br = Math.max(26, Math.min(48, 24 + z * 8)), b = zeichenBild('zr' + e.typ, () => stelleZeichen({ typ: e.typ })); if (b) { c.fillStyle = 'rgba(255,255,255,.86)'; c.fillRect(X - br / 2, Y - br * 0.42, br, br * 0.84); c.drawImage(b.cv, X - br / 2, Y - br * 0.42, br, br * 0.84); } if (z > 0.35) beschrifte(c, X, Y + br * 0.42 + 9, (e.name || STELLEN[e.typ]?.name || '') + (offen ? ' (im Aufbau)' : ''), o.plan ? '#4d2a7d' : undefined);
    } else if (e.k === 'b') {
      c.strokeStyle = BFARBE[e.typ] || '#c8102e'; c.lineWidth = an ? 6 : 4; if (e.typ === 'sperre' || (e.pkt || []).length < 2) { const w = (e.w || 0) + 1.57, d = Math.max(9, 5 * z); c.beginPath(); c.moveTo(X - Math.cos(w) * d, Y - Math.sin(w) * d); c.lineTo(X + Math.cos(w) * d, Y + Math.sin(w) * d); c.stroke(); } else { pfad(e.pkt, e.typ === 'zaun'); c.stroke(); } if (z > 0.6) beschrifte(c, X, Y - 14, BARRIERE[e.typ], '#8a0f20');
    } else if (e.k === 't') beschrifte(c, X, Y, e.text || '', '#4d2a7d');
    else if ((e.pkt || []).length > 1) {
      const zu = e.k === 'a' ? e.pkt.length > 2 : e.typ === 'flaeche'; pfad(e.pkt, zu); if (zu) { c.fillStyle = farbe0(e) + '22'; c.fill(); } c.strokeStyle = farbe0(e); c.lineWidth = an ? 5 : 3; if (e.k === 'a' || e.typ === 'grenze') c.setLineDash([16, 7]); c.stroke(); c.setLineDash([]);
      if (e.typ === 'pfeil') { const [ax, ay] = px(...e.pkt.at(-2)), [bx, by] = px(...e.pkt.at(-1)); spitze(c, bx, by, Math.atan2(by - ay, bx - ax)); } const n = e.text || (e.k === 'a' ? e.name : ''); if (n && (z > 0.35 || o.plan)) beschrifte(c, X, Y, n, farbe0(e));
    } else if (e.k === 'a' && z > 0.35) beschrifte(c, X, Y - 62, e.name, farbe);
  }
  c.restore();
}
const farbe0 = (e) => e.farbe || '#0a4a9b';
function spitze(c, X, Y, w, g = 13) { c.beginPath(); c.moveTo(X, Y); c.lineTo(X - Math.cos(w - 0.45) * g, Y - Math.sin(w - 0.45) * g); c.moveTo(X, Y); c.lineTo(X - Math.cos(w + 0.45) * g, Y - Math.sin(w + 0.45) * g); c.stroke(); }
/** Befehle der letzten Sekunden als Pfeile vom Ausgangsort zum Ziel, sie verblassen */
export function malBefehle(c, px, ev, t, sek) {
  c.save(); c.setLineDash([]); for (const e of ev) { if (e.art !== 'taktik' || !e.v || e.t > t || t - e.t > sek) continue; const [ax, ay] = px(...e.v), [bx, by] = px(e.x, e.y); if (Math.hypot(bx - ax, by - ay) < 8) continue; c.globalAlpha = Math.max(0.15, 1 - (t - e.t) / sek); c.strokeStyle = '#6a3fa0'; c.lineWidth = 3; c.beginPath(); c.moveTo(ax, ay); c.lineTo(bx, by); c.stroke(); spitze(c, bx, by, Math.atan2(by - ay, bx - ax)); } c.restore();
}
export class Planung {
  constructor(o) { this.o = o; this.an = false; this.offen = false; this.wahl = null; this.werkzeug = null; this.roh = null; this.plan = null; this.zieht = null; }
  starte() { const A = this.o.A; this.an = true; this.offen = false; this.plan = { t: Math.round(this.o.zeit()), name: `Planung ${A.plaene.length + 1}`, E: [] }; this.tafel(); this.o.neu(); }
  beende() { const A = this.o.A; this.fertigLinie(); if (this.plan?.E.length && !A.plaene.includes(this.plan)) A.plaene.push(this.plan); Object.assign(this, { an: false, offen: false, wahl: null, werkzeug: null, roh: null, zieht: null }); this.o.aus(); }
  teile() { return this.roh ? [...this.plan.E, this.roh] : this.plan.E; }
  taste(k) { if (!this.an || k !== 'Escape') return false; if (this.roh || this.werkzeug || this.wahl) { this.roh = null; this.werkzeug = null; this.wahl = null; this.tafel(); this.o.neu(); } else this.beende(); return true; }
  nimm(k, typ) { this.fertigLinie(); this.wahl = null; this.werkzeug = this.werkzeug?.typ === typ && this.werkzeug.k === k ? null : { k, typ }; this.offen = false; this.tafel(); this.o.neu(); }
  fertigLinie() { const q = this.roh; this.roh = null; if (!q) return; if (q.pkt.length < (q.typ === 'flaeche' || q.typ === 'zaun' ? 3 : 2)) return; const n = q.pkt.length; q.x = q.pkt.reduce((a, p) => a + p[0], 0) / n; q.y = q.pkt.reduce((a, p) => a + p[1], 0) / n; this.plan.E.push(q); this.wahl = q; }
  klick([x, y], z) {
    const w = this.werkzeug, p = [Math.round(x), Math.round(y)]; if (!w) { this.wahl = this._bei(x, y, z); this.tafel(); this.o.neu(); return; }
    if (w.k === 's' || w.typ === 'sperre' || w.k === 't') { const e = { k: w.k, typ: w.typ, x: p[0], y: p[1], w: w.typ === 'sperre' ? this._strasse(x, y) : 0, pkt: w.typ === 'sperre' ? [p] : [] }; if (w.k === 't') e.text = 'Text'; this.plan.E.push(e); this.wahl = e; this.werkzeug = null; }
    else { this.roh ||= { k: w.k, typ: w.typ, farbe: LINIEN[w.typ]?.[1] || '#c8102e', x: p[0], y: p[1], pkt: [] }; this.roh.pkt.push(p); if (this.roh.pkt.length >= 60) this.fertigLinie(); } this.tafel(); this.o.neu();
  }
  /** Richtung der naechsten Strasse, damit die Sperre quer steht */
  _strasse(x, y) { let b = 1e9, w = 0; for (const s of this.o.karte.strassen || []) for (let i = 1; i < s.pkt.length; i++) { const [ax, ay] = s.pkt[i - 1], [bx, by] = s.pkt[i], l = (bx - ax) ** 2 + (by - ay) ** 2 || 1, k = Math.max(0, Math.min(1, ((x - ax) * (bx - ax) + (y - ay) * (by - ay)) / l)), d = Math.hypot(ax + (bx - ax) * k - x, ay + (by - ay) * k - y); if (d < b) { b = d; w = Math.atan2(by - ay, bx - ax); } } return w; }
  _bei(x, y, z) { let b = null, d = 26 / z; for (const e of this.plan.E) { const q = Math.min(Math.hypot(e.x - x, e.y - y), ...(e.pkt || []).map((p) => Math.hypot(p[0] - x, p[1] - y))); if (q < d) { d = q; b = e; } } return b; }
  greife([x, y], z) { if (!this.an || this.werkzeug) return false; const e = this._bei(x, y, z); if (!e) return false; this.wahl = e; this.zieht = { e, x, y }; this.tafel(); this.o.neu(); return true; }
  ziehe([x, y]) { const q = this.zieht; if (!q) return false; const dx = x - q.x, dy = y - q.y; q.e.x += dx; q.e.y += dy; for (const p of q.e.pkt || []) { p[0] += dx; p[1] += dy; } q.x = x; q.y = y; this.o.neu(); return true; }
  lass() { const q = this.zieht; if (!q) return false; this.zieht = null; q.e.x = Math.round(q.e.x); q.e.y = Math.round(q.e.y); for (const p of q.e.pkt || []) { p[0] = Math.round(p[0]); p[1] = Math.round(p[1]); } if (q.e.typ === 'sperre') q.e.w = this._strasse(q.e.x, q.e.y); if (this.offen) this.tafel(); return true; }
  tafel() {
    const o = this.o, w = this.werkzeug, chip = (k, typ, name) => h('button.chip', { type: 'button', 'aria-pressed': String(w?.k === k && w.typ === typ), onclick: () => this.nimm(k, typ) }, name), e = this.wahl, neu = () => { this.tafel(); o.neu(); };
    const P = o.A.plaene, titel = h('input.ein', { type: 'text', maxlength: 60, 'aria-label': 'Name der Planung', value: this.plan.name, onchange: (q) => { this.plan.name = q.target.value.trim() || this.plan.name; } });
    leer(o.seite, h('div.gruppe', `Planung ab ${o.uhr(this.plan.t)} Uhr`), titel, h('p.fussnote', this.offen ? 'Violett ist deine Planung, blass dahinter steht der wirkliche Einsatz bis zum Ende.' : 'Was danach geschah, ist verdeckt. Wähle ein Zeichen und tippe auf die Karte. Ohne Auswahl kannst du Gesetztes ziehen.'),
      h('div.gruppe', 'Stellen'), h('div.chips', WERK.map((k) => chip('s', k, STELLEN[k].name))), h('div.gruppe', 'Sperren und Linien'), h('div.chips', chip('b', 'sperre', BARRIERE.sperre), chip('b', 'band', BARRIERE.band), chip('b', 'sicht', BARRIERE.sicht), Object.entries(LINIEN).map(([k, [n]]) => chip('l', k, n)), chip('t', 'text', 'Text')),
      this.roh ? h('div.knopfe', taste(`Linie abschließen (${this.roh.pkt.length} Punkte)`, () => { this.fertigLinie(); this.werkzeug = null; neu(); }, { kl: 'taste.haupt' })) : null,
      e ? [h('div.gruppe', 'Ausgewählt'), h('b', e.k === 's' ? STELLEN[e.typ].name : e.k === 'b' ? BARRIERE[e.typ] : LINIEN[e.typ]?.[0] || 'Text'), e.k === 's' || e.k === 'b' ? null : h('input.ein', { type: 'text', maxlength: 60, 'aria-label': 'Beschriftung', placeholder: 'Beschriftung', value: e.text || '', oninput: (q) => { e.text = q.target.value; o.neu(); } }), h('div.knopfe', e.k === 's' ? taste('Drehen', () => { e.w = ((e.w || 0) + Math.PI / 8) % TAU; o.neu(); }, { kl: 'taste.klein' }) : null, taste('Löschen', () => { this.plan.E.splice(this.plan.E.indexOf(e), 1); this.wahl = null; neu(); }, { kl: 'taste.klein' }))] : null,
      h('div.knopfe', { stil: 'margin-top:8px' }, taste(this.offen ? 'Einsatz wieder verdecken' : 'Mit dem Einsatz vergleichen', () => { this.fertigLinie(); this.werkzeug = null; this.offen = !this.offen; neu(); }, { kl: 'taste.haupt', aus: !this.plan.E.length && !this.roh })), this.offen ? this.ergebnis() : null,
      P.length ? [h('div.gruppe', 'Frühere Planungen', h('span', String(P.length))), P.map((p) => h('button.zeile', { type: 'button', onclick: () => { this.fertigLinie(); if (this.plan.E.length && !P.includes(this.plan)) P.push(this.plan); this.plan = p; this.wahl = null; this.offen = false; o.geheZu(p.t); neu(); } }, h('span.t', h('b', p.name), h('small', `${o.uhr(p.t)} Uhr, ${p.E.length} Zeichen`))))] : null);
  }
  ergebnis() { const R = this.o.vergleiche(this.plan), F = { gleich: '#17803a', anders: '#e0a100', nur: '#6a3fa0', fehlt: '#c8102e', regel: '#0a4a9b' }; return [h('div.gruppe', 'Vergleich'), R.length ? R.map((e) => h('button.zeile.zrev', { type: 'button', disabled: e.x === undefined, onclick: () => this.o.springe(e) }, h('i', { stil: `background:${F[e.art]}` }), h('span.t', h('b', { stil: 'white-space:normal;font-weight:500' }, e.text)))) : h('p.fussnote', 'Im Einsatz gab es keine Aufbauten.')]; }
}
