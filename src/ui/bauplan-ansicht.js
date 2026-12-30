// Stellen setzen und ausrichten: Vorschau am Mauszeiger, Drehen mit R, Alt und Mausrad oder dem Griff, Tafel im Inspektor.
import { h, taste } from './dom.js';
import { STELLEN } from '../sim/sim.js'; import { MASS } from '../sim/raum.js'; import { LADEPLAETZE, LADEMIN, LADEMAX } from '../sim/bauplatz.js'; import { ton } from './ton.js';
const G15 = Math.PI / 12;
export const bauplanAnsicht = {
  /** Vorschau an die Mausposition legen. Ohne eigene Drehung sucht die Simulation den besten Platz in der Naehe */
  planZeigen(x, y, sofort) {
    const m = this.modus; if (m?.art !== 'stelle' || !MASS[m.k]) { this.sz.bauplan = null; return null; } const s = this.simRoh; m.ort = [x, y]; if (m.w != null) return this.sz.bauplan = { typ: m.k, x, y, w: m.w, ok: s.passtHier(m.k, x, y, m.w) && !s.zone(x, y), fest: true };
    const t = performance.now(), a = this.sz.bauplan; if (!sofort && a && t - (this.planZeit || 0) < 70) { a.maus = [x, y]; return a; } this.planZeit = t; const q = s.ankerNebenEl(m.k, x, y) || s.aufstellflaeche(m.k, x, y, s.ausrichtung(x, y).w); return this.sz.bauplan = { typ: m.k, x: q.x, y: q.y, w: q.w, ok: q.ok && !s.zone(q.x, q.y), maus: [x, y] };
  },
  planDrehen(d) { const m = this.modus; if (m?.art === 'stelle' && MASS[m.k]) { const B = this.sz.bauplan; m.w = (m.w ?? Math.round((B?.w ?? 0) / G15) * G15) + d; if (m.ort) this.planZeigen(...m.ort, true); return true; } const w = this.wahl, s = w?.art === 'stelle' && this.sim.S[w.id]; if (s && this.sim.darfRichten(s)) { this.sim.richteAus(s.id, s.w + d); this.zeigeInsp(true); return true; } return false; },
  /** Stelle an der Vorschau errichten, m.f ersetzt das Errichten beim Versetzen */
  planSetzen(k, x, y) {
    const m = this.modus?.art === 'stelle' && this.modus.k === k ? this.modus : null; ton.klick(); let s; if (m && MASS[k]) { const B = this.planZeigen(x, y, true); s = m.f ? m.f(B.x, B.y, B.w) : this.sim.errichte(k, B.x, B.y, B.w, { wunsch: this.wahlLage() }); if (B) this.sz.effekt(B.x, B.y); } else { s = this.sim.errichte(k, x, y, undefined, { wunsch: this.wahlLage() }); this.sz.effekt(x, y); } this.setzModus(null); this.nachStelle(s);
  },
  /** Drehgriff der ausgewaehlten Stelle */
  drehGriffBei(X, Y) { const w = this.wahl, s = w?.art === 'stelle' && this.sim.S[w.id]; if (!s || !MASS[s.typ] || !this.sim.darfRichten(s)) return null; const [a, b] = this.sz.zuPx(...this.sz.griffOrt(s)); return Math.hypot(a - X, b - Y) < 18 ? { dreh: s.id } : null; },
  drehGriffZieht(X, Y, fein) { const s = this.sim.S[this.griff.dreh]; if (!s) return; const [x, y] = this.sz.zuWelt(X, Y); let w = Math.atan2(y - s.y, x - s.x); if (!fein) w = Math.round(w / (G15 / 3)) * (G15 / 3); if (Math.abs(w - s.w) > 0.01) this.sim.richteAus(s.id, w); },
  versetzeModus(q) { this.setzModus({ art: 'stelle', k: q.typ, w: null, hinweis: `${STELLEN[q.typ].name}: neuen Standort anklicken. R dreht, Esc bricht ab.`, f: (x, y, w) => this.sim.darfRichten(q) ? (this.sim.richteAus(q.id, w, x, y), q) : this.sim.versetze(q.id, x, y, w) }); },
  ausrichtTafel(q) {
    const s = this.sim, aus = []; if (MASS[q.typ] && s.darfRichten(q)) { const d = (n) => () => { s.richteAus(q.id, q.w + n * G15); this.zeigeInsp(true); }; aus.push(h('div.abschnitt', h('h3', 'Ausrichten', h('small', q.status === 'ok' ? 'solange niemand dort steht' : 'bis zum fertigen Aufbau')), h('div.knopfe', taste('↺ 15°', d(-1), { kl: 'taste.klein', titel: 'Gegen den Uhrzeigersinn, Taste Umschalt + R' }), taste('↻ 15°', d(1), { kl: 'taste.klein', titel: 'Im Uhrzeigersinn, Taste R' }), taste('↻ 90°', d(6), { kl: 'taste.klein' }), taste('Eingang und Ausgang tauschen', d(12), { kl: 'taste.klein' }), taste('Verschieben …', () => this.versetzeModus(q), { kl: 'taste.klein' })))); }
    if (q.typ === 'bhp') { const n = q.ladeSoll || (q.lade?.filter((p) => !p.zu).length) || LADEPLAETZE, L = q.lade?.filter((p) => !p.zu) || [], voll = L.filter((p) => s.ladeBelegt(q, p.i)).length; const setze = (k) => () => { s.setzeLadeplaetze(q.id, k); this.zeigeInsp(true); }; aus.push(h('div.abschnitt', h('h3', 'Ladeplätze am Ausgang', h('small', q.status === 'ok' ? `${voll} von ${L.length} belegt` : 'gilt nach dem Aufbau')), h('div.zaehlwerk', h('button', { type: 'button', 'aria-label': 'Weniger Ladeplätze', disabled: n <= LADEMIN, onclick: setze(n - 1) }, '−'), h('b', String(n)), h('button', { type: 'button', 'aria-label': 'Mehr Ladeplätze', disabled: n >= LADEMAX, onclick: setze(n + 1) }, '+'), h('small', `${LADEMIN} bis ${LADEMAX} Fahrzeuge laden gleichzeitig`)))); } return aus;
  },
};
