// Eingezaeuntes Veranstaltungsgelaende: Zufahrtstore mit Ordnern. Fahrzeuge kommen nur durch ein Tor hinein und hinaus.
// Dazu die Alarmstufen der Fahrzeuge (Warnblinker, Blaulicht, Blaulicht mit Martinshorn).
import { abst, inPoly } from '../karte/geo.js';
import { TYPEN } from '../data/fahrzeuge.js';

export const SIGNAL = ['ohne Sondersignal', 'Warnblinker', 'Blaulicht', 'Blaulicht und Martinshorn'];
/** Ohne Sondersignal gilt das zulaessige Tempo, mit Blaulicht und Horn rund das Anderthalbfache */
export const NORMAL = 0.75; const SCHNELL = [NORMAL, NORMAL, 1.05, 1.22]; import { FAHRWEISE } from './verkehr.js'; const TIEFE = 7; const FREI_MAX = 3;

export const tore = {
  /** Punkte entlang der Grenze bewerten: Wo liegt eine Strasse nah und ist der Weg hinein frei? */
  legeTore(V, ort) {
    V.tore = null; const P = V.gebiet; if (!P || V.zaun === false || V.umzugWeg || V.staende.some((q) => q.innen)) return; const strasse = this.karte.strassen.filter((s) => s.typ !== 'weg');
    if (strasse.some((s) => s.pkt.some((q) => inPoly(q[0], q[1], P)))) return; // Stadtfest auf offener Strasse: kein Zaun
    const G = this.gel, K = []; let umfang = 0; P.forEach((a, i) => { const b = P[(i + 1) % P.length], L = abst(a, b); umfang += L; if (L < 18) return; let nx = -(b[1] - a[1]) / L, ny = (b[0] - a[0]) / L; if (inPoly((a[0] + b[0]) / 2 + nx * 2, (a[1] + b[1]) / 2 + ny * 2, P)) { nx = -nx; ny = -ny; }
      for (let s = 9; s <= L - 9; s += 9) { const x = a[0] + (b[0] - a[0]) * s / L, y = a[1] + (b[1] - a[1]) * s / L; K.push({ x, y, nx, ny }); } });
    const pruefe = (k) => { for (let d = -TIEFE - 3; d <= TIEFE; d += 2) if (!G.fahrbar(k.x + k.nx * d, k.y + k.ny * d) || G.fahrbar(k.x + k.nx * d, k.y + k.ny * d) > 7) return null; const w = G.fahrweg([k.x + k.nx * TIEFE, k.y + k.ny * TIEFE], null, 30000); return w && w.kosten < 3000 ? w.kosten : null; };
    const wahl = []; const u = ort || P[0]; const M = K.map((k) => ({ ...k, w: pruefe(k) })).filter((k) => k.w !== null);
    for (const e of V.staende.filter((q) => q.typ === 'eingang')) { const k = M.slice().sort((a, b) => abst([a.x, a.y], [e.x, e.y]) - abst([b.x, b.y], [e.x, e.y]))[0]; if (k && abst([k.x, k.y], [e.x, e.y]) < 25 && !wahl.includes(k) && wahl.length < 5) wahl.push(k); }
    if (!wahl.length && M.length) wahl.push(M.reduce((a, b) => a.w + abst([a.x, a.y], u) * 5 < b.w + abst([b.x, b.y], u) * 5 ? a : b));
    while (wahl.length < 4 && !(V.innen && wahl.length)) { const R = M.filter((k) => wahl.every((q) => abst([q.x, q.y], [k.x, k.y]) > umfang / 7)); if (!R.length) break; wahl.push(R.reduce((a, b) => a.w < b.w ? a : b)); }
    if (!wahl.length) return; V.tore = wahl.sort((a, b) => abst([a.x, a.y], u) - abst([b.x, b.y], u)).map((k, i) => { const f = this.graph.fang(k.x + k.nx * 20, k.y + k.ny * 20); return { id: 'tor' + (i + 1), x: k.x, y: k.y, nx: k.nx, ny: k.ny, name: `Tor ${i + 1}`, strasse: (f && this.graph.ka[f.e]?.name) || '', modus: i ? 'bedarf' : 'frei', auf: i ? 0 : 1, zuletzt: -999 }; });
  },
  /** Zaun ins Fahrzeuggitter eintragen, Tore bleiben offen (das Warten am Tor regelt torTick) */
  setzeZaun() {
    const V = this.veranst, G = this.gel; if (!V?.tore) return; const P = V.gebiet; const frei = (x, y) => V.tore.some((t) => Math.abs((x - t.x) * -t.ny + (y - t.y) * t.nx) < 4.5 && Math.abs((x - t.x) * t.nx + (y - t.y) * t.ny) < TIEFE);
    const ring = (P, frei) => P.forEach((a, i) => { const b = P[(i + 1) % P.length], n = Math.ceil(abst(a, b) / (G.c * 0.4)); for (let s = 0; s <= n; s++) { const x = a[0] + (b[0] - a[0]) * s / n, y = a[1] + (b[1] - a[1]) * s / n; if (frei(x, y)) continue; const c = G.j(y) * G.W + G.i(x); G.dyn[c] = 1; if (!frei(x + G.c, y)) G.dyn[c + 1] = 1; } }); ring(P, frei); if (V.innen) ring(V.innen, (x, y) => this.aufRettungsweg(x, y, 5));
  },
  imGelaende(x, y) { const V = this.veranst; return !!V?.tore && inPoly(x, y, V.gebiet); },
  /** Fahrt ueber die Gelaendegrenze: guenstigstes Tor waehlen und beide Teilstrecken aneinanderhaengen */
  torroute(a, z, o = {}) {
    const V = this.veranst; if (!V?.tore) return null; const ia = inPoly(a[0], a[1], V.gebiet), iz = inPoly(z[0], z[1], V.gebiet); if (!ia && !iz) return null; const kurz = (p, q) => { const G = this.gel, A = G.freiFahrbar(p[0], p[1], 60) || p, B = G.freiFahrbar(q[0], q[1], 60) || q; const W = G.fahrweg(A, B, 90000); const pkt = W ? W.pkt.slice() : [A, B]; if (abst(p, A) > 0.5) pkt.unshift(p); const v = o.gelaende ? 6.5 : 3.8; return { pkt, v: pkt.slice(1).map(() => v) }; };
    const dauer = (R) => { let s = 0; for (let i = 1; i < R.pkt.length; i++) s += abst(R.pkt[i - 1], R.pkt[i]) / (R.v[i - 1] || 5); return s; }; if (ia && iz) return kurz(a, z);
    const offen = V.tore.some((t) => t.modus !== 'zu'); let best = null, bz = 1e9; const fest = !ia && V.zufahrt && V.tore.some((t) => t.id === V.zufahrt && t.modus !== 'zu') ? V.zufahrt : null; for (const t of V.tore) { if ((offen && t.modus === 'zu') || (fest && t.id !== fest)) continue; const m = [t.x + t.nx * TIEFE, t.y + t.ny * TIEFE], i = [t.x - t.nx * TIEFE, t.y - t.ny * TIEFE]; const aussen = ia ? this.fahrroute(m, z, o) : this.fahrroute(a, m, o), innen = ia ? kurz(a, i) : kurz(i, z); const s = dauer(aussen) + dauer(innen) + (t.auf >= 1 ? 0 : 22); if (s < bz) { bz = s; const [p, q] = ia ? [innen, aussen] : [aussen, innen]; const e = p.pkt.at(-1), f = q.pkt[0]; best = { pkt: [...p.pkt, ...(abst(e, f) > 0.4 ? [f] : []), ...q.pkt.slice(1)], v: [...p.v, ...(abst(e, f) > 0.4 ? [3.2] : []), ...q.v], tor: t.id }; } }
    return best;
  },
  /** Wartet das Fahrzeug vor einem noch geschlossenen Tor? */
  torWartet(f) { const t = f.weg?.tor && this.veranst?.tore?.find((q) => q.id === f.weg.tor); return !!t && t.auf < 1 && Math.abs(abst([f.x, f.y], [t.x, t.y]) - 11) < 4; },
  torTick() {
    const V = this.veranst; if (!V?.tore) return; for (const t of V.tore) {
      const naht = Object.values(this.F).some((f) => f.weg?.tor === t.id && abst([f.x, f.y], [t.x, t.y]) < 75); if (naht) t.zuletzt = this.t; const soll = naht || t.modus === 'frei'; const vor = t.auf;
      if (soll) t.auf = Math.min(1, t.auf + 1 / Math.max(6, this.D(28) * (0.8 + V.dichte * 0.8))); else if (this.t - t.zuletzt > 30) t.auf = 0;
      if (vor < 1 && t.auf >= 1 && !V.zu) this.sprich('Ordnerdienst', `${t.name}${t.strasse ? ' ' + t.strasse : ''} ist offen, Gasse ist frei.`, { prio: 0, x: t.x, y: t.y });
    }
    if (V.schreck > 0) V.schreck = Math.max(0, V.schreck - 0.15);
  },
  /** modus: frei (dauerhaft offen), bedarf (Ordner oeffnen bei Annaeherung), zu */
  stelleTor(id, modus) {
    const V = this.veranst, t = V?.tore?.find((q) => q.id === id); if (!t || !['frei', 'bedarf', 'zu'].includes(modus) || t.modus === modus) return; if (modus === 'frei' && V.phase === 'laufend' && V.tore.filter((q) => q.modus === 'frei').length >= FREI_MAX) { this.melde('tipp', { text: 'Der Ordnerdienst kann höchstens drei Tore gleichzeitig freihalten.' }); return; }
    if (modus === 'zu' && V.tore.filter((q) => q.modus !== 'zu').length < 2) { this.melde('tipp', { text: 'Ein Tor muss als Rettungszufahrt nutzbar bleiben.' }); return; } t.modus = modus;
    this.sprich(this.el, `Ordnerdienst: ${t.name} ${{ frei: 'öffnen und als Rettungszufahrt freihalten', bedarf: 'nur für Einsatzfahrzeuge öffnen', zu: 'geschlossen halten' }[modus]}.`, { an: 'Ordnerdienst', rolle: 'el', prio: 0 });
    for (const f of Object.values(this.F)) if (f.weg?.tor && f.zielP && !f.weg.innen) { const z = f.zielP, d = f.dann, w = f.zw; if (abst([f.x, f.y], [t.x, t.y]) > 30) { this.fahre(f, z, d); f.zw = w; } } this.melde('stand');
  },

  /* ---------- Alarmstufen ---------- */
  signalFaktor(f) { return TYPEN[f.typ].luft ? 1 : [3, 7].includes(f.status) ? SCHNELL[f.signal ?? 3] * ((f.signal ?? 3) > 1 ? FAHRWEISE[f.fahrweise ?? 1].v : 1) : 1; },
  /** Vorgabe je Lage: Hilfeersuchen auf dem Festgelaende ohne Martinshorn */
  signalFuer(l) { return l?.signal ?? (l?.art === 'sanfall' ? 2 : 3); },
  setzeSignal(fids, n) { n = Math.max(0, Math.min(3, Math.round(+n || 0))); for (const id of [].concat(fids)) { const f = this.F[id]; if (f) { f.signal = n; f.signalFest = true; } } this.melde('stand'); },
  setzeSignalLage(lid, n) { const l = this.L[lid]; if (!l) return; l.signal = Math.max(0, Math.min(3, Math.round(+n || 0))); for (const f of Object.values(this.F)) if (f.lage === lid && !f.signalFest && (f.status === 3 || f.ab !== null)) f.signal = l.signal; this.melde('stand'); },
  /** Tempo in der Menge: Blaulicht schafft Platz, das Martinshorn erschreckt Besucher */
  mengenTempo(f, dt) {
    const V = this.veranst, s = [3, 7].includes(f.status) ? f.signal ?? 3 : 0; const weg = this.aufRettungsweg(f.x, f.y); let v = V.schritt && !(weg && s > 1) ? 1.9 : s === 0 ? 3.4 - 1.6 * V.dichte : s === 1 ? 3.6 - 1.6 * V.dichte : s === 2 ? 6 - 3.4 * V.dichte : 8 - 4.4 * V.dichte; if (V.gasse > this.t) v *= 1.3; if (weg) v *= V.schritt && s < 2 ? 1 : 1.7; if (V.phase === 'raeumung') v *= 0.7; if (s === 3) { V.schreck = Math.min(60, (V.schreck || 0) + dt * V.dichte); if (V.schreck > 20 && !(V.schreckZeit > this.t - 600)) { V.schreckZeit = this.t; this.vertrauen = Math.max(0, this.vertrauen - 2); this.sprich('Ordnerdienst', 'Das Martinshorn auf dem Gelände macht die Leute unruhig, einige rennen los. Bitte nur mit Blaulicht fahren.', { prio: 2, x: f.x, y: f.y }); } } return Math.max(1.1, v);
  },
};
