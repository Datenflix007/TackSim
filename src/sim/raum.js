// Ordnung des Raumes: Anfahrten je Fachdienst, Fahrwege im Gelaende, Stellplaetze im Fischgraetmuster,
// Stellen (auch in Gebaeuden), Patientenkette mit Laufwegen, Absperrposten.
import { abst, inPoly, mitte, rahmen, flaeche, schnitt } from '../karte/geo.js';
import { steigung } from '../karte/relief.js';
import { DIENST, DIENSTE, TYPEN } from '../data/fahrzeuge.js';
import { fischgraet, masse } from './parken.js';
import { STELLEN } from '../data/tafeln.js';

/** Platzbedarf je Stelle in lokalen Metern [u0, v0, u1, v1] */
export const MASS = { bus: [-6, -1.3, 6, 1.3], pa: [-10, -6, 9, 17], bhp: [-28, -13, 45, 13], uhs: [-7, -5, 7, 5], rmhp: [-20, -13, 20, 13], br: [-23, -15, 23, 15], dekon: [-11, -6, 18, 6], betreuung: [-8, -5, 8, 5], leuchtturm: [-8, -5, 8, 5], infopunkt: [-3, -3, 3, 3], krisenstab: [-9, -6, 9, 6], sandsack: [-8, -6, 8, 6], triage: [-7, -5, 7, 5], unterkunft: [-14, -8, 14, 8], verpflegung: [-8, -5, 8, 5], psnv: [-5, -4, 5, 4], hlp: [-13, -13, 13, 13], el: [-4, 0, 4, 6], eal: [-4, 0, 4, 6], tot: [-6, -4, 6, 4], aufenthalt: [-5, -3.5, 5, 3.5], presse: [-6, -4, 6, 4], sammel: [-7, -5, 7, 5] };
/** Fahrzeuge duerfen in die Ladezone, aber nicht zwischen die Zelte */
const FESTMASS = { ...MASS, bhp: [-28, -13, 28, 13], pa: [-10, -6, 9, 6] };
const FEST = ['pa', 'bhp', 'uhs', 'dekon', 'betreuung', 'leuchtturm', 'sandsack', 'triage', 'unterkunft', 'verpflegung', 'aufenthalt']; const PARK = ['rmhp', 'br'];
const HIMMEL = ['Osten', 'Südosten', 'Süden', 'Südwesten', 'Westen', 'Nordwesten', 'Norden', 'Nordosten'];
export const himmel = (g) => HIMMEL[Math.round(((g % 360) + 360) % 360 / 45) % 8];
import { STANDMASS as STAND } from '../data/fest.js';
const kasten = (x, y, b, h, w) => { const c = Math.cos(w || 0), s = Math.sin(w || 0); return [[-b / 2, -h / 2], [b / 2, -h / 2], [b / 2, h / 2], [-b / 2, h / 2]].map(([u, v]) => [x + u * c - v * s, y + u * s + v * c]); };

export const raum = {
  dienst(f) { return DIENST[TYPEN[f.typ].org]; },
  stellenVon(lid, typ) { const o = []; for (const id in this.S) { const s = this.S[id]; if ((!lid || s.lage === lid) && (!typ || s.typ === typ)) o.push(s); } return o; },
  lokal(s, u, v) { const k = s.k || 1, c = Math.cos(s.w) * k, q = Math.sin(s.w) * k; return [s.x + u * c - v * q, s.y + u * q + v * c]; },
  /** Alles, was Fahrzeuge umfahren muessen: Staende, Zelte, Unfallwracks */
  hindernisse() {
    const L = []; if (this.veranst) for (const q of this.veranst.staende) { if (q.innen) continue; if (['tanzflaeche', 'feuerschale', 'eingang', 'camp', 'schlammgrube'].includes(q.typ)) continue; const [b, h] = ['stand', 'weinstand'].includes(q.typ) ? [4.2, 3.4] : STAND[q.typ] || [5, 3]; L.push(kasten(q.x, q.y, b, h, q.w)); }
    for (const s of Object.values(this.S)) if (FEST.includes(s.typ) && s.geb == null) { const [a, b, c, d0] = FESTMASS[s.typ], d = s.typ === 'pa' && s.stufe > 1 ? 17 : d0; L.push([[a, b], [c, b], [c, d], [a, d]].map(([u, v]) => this.lokal(s, u, v))); }
    for (const l of Object.values(this.L)) if (l.status !== 'beendet') for (const o of l.objekte || []) { const m = { waggon: [26, 3.4], bus: [12.5, 3], lkw: [14, 3], zelttruemmer: [22, 12], stall: [27, 13], scheune: [22, 13], strohmiete: [14, 6], maehdrescher: [9, 5], bagger: [7, 3] }[o.typ]; if (m) L.push(kasten(o.x, o.y, ...m, o.w)); else if (o.typ === 'ruine') L.push(o.pkt); }
    for (const q of this.veranst?.bau || []) { const m = { wc: [6.2, 2.5], dixi: [4.6, 1.3], wasser: [3, 2], info: [3.2, 2.6], pause: [6, 4], licht: [1.6, 1.6] }[q.typ]; if (m) L.push(kasten(q.x, q.y, ...m, q.w)); }
    for (const q of this.veranst?.camps || []) L.push(q.pkt); this.gel.legeWege((this.veranst?.wege || []).map((w) => w.pkt)); this.gel.setzeHindernisse(L); this.setzeZaun(); this.zaunGitter();
  },

  /* ---------- Fahrwege ---------- */
  geschwindigkeit(f) { const T = this.typ(f); return (T.l > 8 && !T.luft ? 0.88 : 1) * this.wetterTempo(); },
  /** Strasse bis zur guenstigsten Ausfahrt, den Rest ueber freies Gelaende. Nie durch Haeuser, Wasser oder Gleise. */
  fahrroute(a, z, o = {}) {
    const G = this.gel, vG = o.gelaende ? 6.5 : 3.8; const frei = (q) => G.freiFahrbar(q[0], q[1], 60) || q; const A0 = frei(a), Z0 = frei(z); const tempo = (p, q) => { const w = G.fahrbar((p[0] + q[0]) / 2, (p[1] + q[1]) / 2); return w === 1 ? 8 : w === 2 ? 5 : vG; }; const zeit = (P) => { let s = 0; for (let i = 1; i < P.length; i++) s += abst(P[i - 1], P[i]) / tempo(P[i - 1], P[i]); return s; };
    const A = G.fahrweg(A0), Z = G.fahrweg(Z0); let P, V;
    const anfang = abst(a, A0) > 0.5 ? [a] : [], pkt = (L) => [...anfang, ...L];
    if (A && Z) { const p = A.pkt.at(-1), q = Z.pkt.at(-1); const R = o.via ? (() => { const x = this.graph.route(p, o.via, o.meide), y = this.graph.route(o.via, q); return { pkt: [...x.pkt, ...y.pkt.slice(1)], v: [...(x.v || [8]), ...(y.v || [8])], zeit: x.zeit + y.zeit }; })() : this.graph.route(p, q); if (R.ufer) { const U = [...anfang, ...A.pkt.slice(0, -1), ...R.pkt]; return { pkt: U.length > 1 ? U : [U[0], U[0]], v: U.slice(1).map((_, i) => i < U.length - R.pkt.length ? 4 : R.v[i - (U.length - R.pkt.length)] || 6), ufer: true }; } P = pkt([...A.pkt.slice(0, -1), ...R.pkt, ...Z.pkt.slice(0, -1).reverse()]); V = [...anfang.map(() => 3), ...A.pkt.slice(1).map((_, i) => tempo(A.pkt[i], A.pkt[i + 1])), ...(R.v || [8]), ...Z.pkt.slice(1).map((_, i) => tempo(Z.pkt[i], Z.pkt[i + 1])).reverse()]; const strasse = A.pkt.length < 2 && Z.pkt.length < 2; if (abst(A0, Z0) < 420 && !o.via && !strasse && !this.bahnBei(...Z0)) { const D = G.fahrweg(A0, Z0, 30000); if (D && zeit(D.pkt) < R.zeit + zeit(A.pkt) + zeit(Z.pkt)) { P = pkt(D.pkt); V = P.slice(1).map((_, i) => tempo(P[i], P[i + 1])); } } }
    else { const D = abst(A0, Z0) < 700 && G.fahrweg(A0, Z0); if (D) { P = pkt(D.pkt); V = P.slice(1).map((_, i) => tempo(P[i], P[i + 1])); } else { const R = this.graph.route(A0, Z0); if (R.ufer) return { pkt: R.pkt, v: R.v, ufer: true }; P = pkt(R.pkt); V = [...anfang.map(() => 3), ...(R.v || [8])]; } }
    const Q = [P[0]], W = []; for (let i = 1; i < P.length; i++) if (abst(P[i], Q.at(-1)) > 0.35) { Q.push(P[i]); W.push(V[i - 1] || 5); } if (Q.length < 2) { Q.push(P.at(-1)); W.push(3); } return this.umfahre(Q, W, o);
  },
  /** Fuehrt die Strecke durch eine aufgebaute Stelle, einen Stand oder ein Wrack, geht es aussen herum */
  umfahre(P, V, o = {}) {
    const G = this.gel; for (let runde = 0; runde < 4; runde++) {
      const ab = [0]; for (let i = 1; i < P.length; i++) ab.push(ab[i - 1] + abst(P[i - 1], P[i])); const L = ab.at(-1), an = (s) => { let i = 1; while (i < P.length - 1 && ab[i] < s) i++; const l = ab[i] - ab[i - 1] || 1, k = Math.max(0, Math.min(1, (s - ab[i - 1]) / l)); return [P[i - 1][0] + (P[i][0] - P[i - 1][0]) * k, P[i - 1][1] + (P[i][1] - P[i - 1][1]) * k, i]; };
      let a = -1, e = -1; for (let s = 9; s < L - 9; s += 2) { const q = an(s); if (G.verstellt(q[0], q[1])) { if (a < 0) a = s; e = s; } else if (a >= 0 && s - e > 16) break; } if (a < 0) break;
      const A = an(Math.max(0, a - 16)), Z = an(Math.min(L, e + 16)), D = G.fahrbar(A[0], A[1]) && G.fahrbar(Z[0], Z[1]) ? G.fahrweg([A[0], A[1]], [Z[0], Z[1]], 30000) : null;
      if (D) { P = [...P.slice(0, A[2]), ...D.pkt, ...P.slice(Z[2])]; V = [...V.slice(0, A[2]), ...D.pkt.slice(1).map(() => 3.4), ...V.slice(Z[2] - 1)]; continue; }
      if (o.umweg) break; const m = an((a + e) / 2), R = this.graph.route(P[0], P.at(-1), [m[0], m[1], 22]); if (!R.pkt || R.ufer || R.pkt.some((q, i) => i && G.verstellt((q[0] + R.pkt[i - 1][0]) / 2, (q[1] + R.pkt[i - 1][1]) / 2))) break; P = R.pkt; V = R.v || P.slice(1).map(() => 8); o = { ...o, umweg: true };
    }
    return { pkt: P, v: V };
  },
  /** Neue Stelle auf der Strecke: Wer noch hindurch muesste, faehrt ab hier neu */
  pruefeFahrten() { for (const f of Object.values(this.F)) { const w = f.weg; if (!w || !f.zielP || f.defekt || this.typ(f).luft || w.rueck) continue; let n = 0, im = false; for (let i = Math.max(1, w.i + 1); i < w.pkt.length && n < 1200 && !im; i++) { const a = w.pkt[i - 1], b = w.pkt[i], l = abst(a, b); if (i < w.pkt.length - 1 || l > 24) for (let s = 0; s < l; s += 3) if (abst([a[0] + (b[0] - a[0]) * s / l, a[1] + (b[1] - a[1]) * s / l], f.zielP) > 12 && this.gel.verstellt(a[0] + (b[0] - a[0]) * s / l, a[1] + (b[1] - a[1]) * s / l)) { im = true; break; } n += l; } if (im) this.fahre(f, f.zielP, f.dann); } },
  /** Leute auf der Strecke: Schritt fahren und kurz warten, bis sie zur Seite gehen */
  leuteVorn(f, v, dt) {
    const l = this.L[f.lage]; if (!l || v < 1.2 || Math.hypot(l.x - f.x, l.y - f.y) > 260 || f.durch > this.t) return v; const c = Math.cos(f.w), s = Math.sin(f.w), h = this.typ(f).l / 2; let nah = 99; const pruef = (q) => { const dx = q.x - f.x, dy = q.y - f.y; if (Math.abs(dx) > 16 || Math.abs(dy) > 16) return; const u = dx * c + dy * s - h, w = Math.abs(dy * c - dx * s); if (u > -0.5 && u < 8 && w < 1.7) nah = Math.min(nah, u); };
    for (const id in this.T) { const t = this.T[id]; if (!t.im && t.lage === l.id) pruef(t); } for (const id in this.P) { const p = this.P[id]; if (p.lage === l.id && p.ort === 'feld') pruef(p); } if (nah > 90) { f.geduld = 0; return v; } f.geduld = (f.geduld || 0) + dt; if (f.geduld > 12) { f.geduld = 0; f.durch = this.t + 20; return Math.min(v, 1.4); } return Math.min(v, nah < 2.5 ? 0.5 : 1.4);
  },
  fahre(f, z, dann, langsam) {
    const T = this.typ(f); const slot = f.slot && f.stelle && abst(z, [f.slot.x, f.slot.y]) < 0.6 ? f.slot : null;
    if (T.luft) f.weg = { pkt: [[f.x, f.y], z], v: [58], i: 0, s: 0 };
    else {
      const l = this.L[f.lage], an = f.status === 3 && l?.anfahrt?.[this.dienst(f)]; let via = null; if (an && abst([f.x, f.y], [l.x, l.y]) > abst([an.x, an.y], [l.x, l.y]) + 60) via = [an.x, an.y];
      const start = [f.x, f.y], raus = f.raus && abst(f.raus, start) < 14 && abst(f.raus, start) > 1 ? f.raus : null; const ziel = slot ? slot.e : z;
      const o = { via, meide: via && [l.x, l.y, 70], gelaende: T.gelaende }; const R = this.torroute(raus || start, ziel, o) || this.fahrroute(raus || start, ziel, o); f.ufer = !!R.ufer; if (raus) { R.pkt.unshift(start); R.v.unshift(2.5); } if (slot && !R.ufer) { R.pkt.push([slot.gx + Math.cos(slot.w) * 1.2, slot.gy + Math.sin(slot.w) * 1.2], [slot.x, slot.y]); R.v.push(2.6, 1.5); }
      f.weg = { pkt: R.pkt, v: R.v, i: 0, s: 0, rueck: !!slot && !R.ufer, tor: R.tor }; if (!slot && !R.ufer) this.schliesseAn(f, z);
    }
    f.raus = null; if (!T.luft) { this.legeBahn(f.weg); this.legeFahrplan(f.weg); } f.weg.k = (langsam ? 0.72 : 1) * this.geschwindigkeit(f); f.dann = dann; f.zielP = z; for (const t of f.trupps) this.T[t].im = true;
  },
  /** Letzte Meter nur anhaengen, wenn sie befahrbar sind */
  schliesseAn(f, z) { const e = f.weg.pkt.at(-1); if (abst(e, z) > 0.5 && abst(e, z) < 9 && this.gel.wert(...z) === 1) { f.weg.pkt.push(z); f.weg.v.push(2.5); } },
  bewegeFz(f, dt) {
    if (f.defekt) return; const w = f.weg; if (!w) return; if (w.tor && this.torWartet(f)) { f.vakt = 0; return; } const T = this.typ(f); const grund = w.v[Math.min(w.i, w.v.length - 1)] || 6; let v = grund * w.k * (f.griff < 0.6 ? 0.8 : 1) * this.signalFaktor(f) * this.verkehrsFaktor(f, grund) * (f.tempo || 1); if (!T.luft && this.karte.hoehen) { const a = steigung(this.karte, f.x, f.y, f.w); if (Math.abs(a) > 0.05) v *= Math.max(0.68, 1 - (Math.abs(a) - 0.05) * (a > 0 ? 2.6 : 1.4)); } if (!T.luft) v = this.leuteVorn(f, this.fahrLage(f, w, grund, v, dt), dt); const rest = w.pkt.length - 1 - w.i, rueck = w.rueck && rest <= 1; if (rest <= 1) { const d = abst([f.x, f.y], w.pkt.at(-1)); v = Math.min(v, Math.max(1.2, d * 0.7)); }
    if (this.veranst && !T.luft && v > 1.6 && this.imGedraenge(f.x, f.y)) v = Math.min(v, this.mengenTempo(f, dt)); if (this.veranst?.umzug?.an && !T.luft && this.umzugNah(f.x, f.y)) v = Math.min(v, 0.9);
    f.vakt = (f.vakt || 0) + Math.max(-9 * dt, Math.min(4.5 * dt, v - (f.vakt || 0))); let weg = (w.steht ? Math.max(0, f.vakt) : Math.max(0.5, f.vakt)) * dt; f.km += weg;
    while (weg > 0 && w.i + 1 < w.pkt.length) { const l = abst(w.pkt[w.i], w.pkt[w.i + 1]); if (w.s + weg < l) { w.s += weg; weg = 0; } else { weg -= l - w.s; w.i++; w.s = 0; } }
    if (w.i + 1 >= w.pkt.length) { [f.x, f.y] = w.pkt.at(-1); f.weg = null; f.vakt = 0; if (f.zw !== undefined) f.w = f.zw; f.zw = undefined; if (f.slot && w.rueck) { f.w = f.slot.w; f.raus = [f.slot.gx, f.slot.gy]; } this.angekommen(f); }
    else { const a = w.pkt[w.i], b = w.pkt[w.i + 1], l = abst(a, b) || 1, k = w.s / l; const off = T.luft || w.i === 0 || rest <= 2 || grund < 6 ? 0 : grund > 13 ? 2.1 : 1.7; const zx = a[0] + (b[0] - a[0]) * k - (b[1] - a[1]) / l * off, zy = a[1] + (b[1] - a[1]) * k + (b[0] - a[0]) / l * off; const fern = abst([zx, zy], [f.x, f.y]) > 12, g = fern ? 1 : Math.max(0.4, Math.min(1, dt * 6)); f.x += (zx - f.x) * g; f.y += (zy - f.y) * g; let dw = Math.atan2(b[1] - a[1], b[0] - a[0]) + (rueck ? Math.PI : 0) - f.w; dw = Math.atan2(Math.sin(dw), Math.cos(dw)); f.w += dw * Math.min(1, dt * (rueck ? 2.4 : 5)); }
    for (const t of f.trupps) { const q = this.T[t]; if (q?.im) { q.x = f.x; q.y = f.y; } }
  },
  imGedraenge(x, y) { const V = this.veranst; return V && !V.zu && inPoly(x, y, V.gebiet) && !this.schutzBei(x, y); },

  /* ---------- Anfahrt je Fachdienst ---------- */
  /** o = {richtung: Grad (0 Ost, 90 Sued)} oder {x, y}; null hebt die Vorgabe auf */
  setzeAnfahrt(lid, d, o) {
    const l = this.L[lid]; if (!l) return; l.anfahrt ||= {}; if (!o) { delete l.anfahrt[d]; } else { const p = o.x !== undefined ? this.anfahrtFang(l, o.x, o.y) : this.anfahrtPunkt(l, o.richtung, d); if (!p) return; const g = Math.round(Math.atan2(p.y - l.y, p.x - l.x) * 57.296); l.anfahrt[d] = { x: p.x, y: p.y, g, ...(o.x === undefined && { ri: +o.richtung }) }; const s = this.graph.ka[p.e]?.name; this.sprich(this.el, `Anfahrt ${DIENSTE[d]} aus Richtung ${himmel(g)}${s ? ' über ' + s : ''}.`, { an: d === 'pol' ? 'Leitstelle' : 'alle', rolle: 'el', prio: 1 }); }
    this.fahreNeuAn(l, d); this.melde('stand');
  },
  /** Punkt auf der Strasse, von dem aus die Einfahrt einer Stelle befahren wird, nicht der rechtwinklig naechste */
  zufahrtVon(s) { const e = s.park?.gassen?.[0]?.[0] || [s.x, s.y], R = this.gel.fahrweg(this.gel.freiFahrbar(e[0], e[1], 12) || e, null, 9000), q = R?.pkt?.at(-1) || e; return this.graph.fang(q[0], q[1]); },
  fahreNeuAn(l, d) { for (const f of Object.values(this.F)) if (f.lage === l.id && f.status === 3 && f.weg && !this.typ(f).luft && this.dienst(f) === d && f.zielP) this.fahre(f, f.zielP, f.dann); },
  _winkel(l, p, w) { const d = Math.atan2(p.y - l.y, p.x - l.x) - w; return Math.abs(Math.atan2(Math.sin(d), Math.cos(d))); },
  /** Punkte auf verschiedenen Strassen rund um x, y, der naechste zuerst */
  _strassenpunkte(x, y, max, zahl) { const L = [], E = new Set(); for (const p of this.graph.stellplaetze(x, y, { min: 0, max, abstand: 12 })) { if (E.has(p.e)) continue; E.add(p.e); const q = this.graph.fang(p.x, p.y); if (q) L.push({ ...q, d: Math.hypot(q.x - x, q.y - y) }); if (L.length >= zahl) break; } return L; },
  /** Wo die Anfahrt an der Einsatzstelle endet: am Strassenrand, der ohne Umweg zu erreichen ist, nicht am rechtwinklig naechsten */
  anfahrtEnde(l, von) { let best = null, bv = 1e9; for (const p of this._strassenpunkte(l.x, l.y, 75, 8)) { const v = p.d * 1.6 + this.graph.route(von, [p.x, p.y]).l; if (v < bv) { bv = v; best = p; } } return best || this.graph.fang(l.x, l.y); },
  /** Auf der Karte gezeigter Punkt: genau getroffene Strasse gilt, sonst die in der Naehe mit dem kuerzesten Weg zur Einsatzstelle */
  anfahrtFang(l, x, y) { const n = this.graph.fang(x, y); if (!n || n.d < 7) return n; let best = n, bv = 1e9; for (const p of this._strassenpunkte(x, y, n.d + 45, 8)) { const v = p.d * 1.5 + this.graph.route([p.x, p.y], [l.x, l.y]).l; if (v < bv) { bv = v; best = p; } } return best; },
  /** Anfahrt aus einer Richtung: ueber den Bereitstellungsraum, wenn er dort liegt, sonst ueber die Strasse ohne Umweg */
  anfahrtPunkt(l, grad, d) {
    const w = grad / 57.296, br = d && this.bereitstellung(l, d); if (br && Math.hypot(br.x - l.x, br.y - l.y) > 60 && this._winkel(l, br, w) < 0.9) return this.zufahrtVon(br);
    const L = []; for (const p of this.graph.stellplaetze(l.x, l.y, { min: 110, max: 300, abstand: 22 })) { const a = this._winkel(l, p, w); if (a < 0.7) L.push({ p, v: a * 200 + Math.abs(p.d - 170) * 0.3 + ({ wohn: 25, zufahrt: 90 }[this.graph.ka[p.e].typ] || 0) }); } L.sort((a, b) => a.v - b.v); const E = new Set(); let best = null, bv = 1e9;
    for (const { p, v } of L) { if (v >= bv || E.size >= 14) break; if (E.has(p.e)) continue; E.add(p.e); const u = v + Math.max(0, this.graph.route([p.x, p.y], [l.x, l.y]).l - p.d * 1.25) * 0.8; if (u < bv) { bv = u; best = p; } } if (!best) return this.graph.fang(l.x + Math.cos(w) * 190, l.y + Math.sin(w) * 190); return this.graph.fang(best.x, best.y);
  },
  /** Ein neuer Bereitstellungsraum zieht eine Anfahrt aus seiner Richtung zu sich */
  anfahrtUeberBr(l) { for (const d in l.anfahrt || {}) { const a = l.anfahrt[d]; if (a.ri === undefined) continue; const p = this.anfahrtPunkt(l, a.ri, d); if (!p || Math.hypot(p.x - a.x, p.y - a.y) < 5) continue; l.anfahrt[d] = { x: p.x, y: p.y, g: Math.round(Math.atan2(p.y - l.y, p.x - l.x) * 57.296), ri: a.ri }; this.fahreNeuAn(l, d); } },

  /* ---------- Stellplaetze ---------- */
  parkplatz(f, x, y, min = 20) { const bf = this.bahnFilter(x, y); for (const p of this.graph.stellplaetze(x, y, { min, max: 320 })) if ((!bf || bf(p)) && !this.belegt(p.x, p.y, f.id) && !this.zone(p.x, p.y) && this.gel.fahrbar(p.x, p.y)) return p; if (bf) { const p = this.graph.stellplaetze(x, y, { min: 8, max: 320 }).find(bf); if (p) return p; } return { x: x + this.r.zw(-30, 30), y: y + this.r.zw(25, 45), w: 0 }; },
  /** Naechster befahrbarer Punkt am Ziel, auch abseits der Strasse. Liegt eine Strasse aehnlich nah, wird sie genommen. */
  anfahrpunkt(f, x, y, min = 7) {
    if (this.bahnFilter(x, y)) return this.parkplatz(f, x, y, min);
    if (this.imGelaende(x, y)) { const w0 = Math.atan2(f.y - y, f.x - x); for (let R = min; R < min + 40; R += 4) for (let i = 0; i < 14; i++) { const a = w0 + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 0.449, X = x + Math.cos(a) * R, Y = y + Math.sin(a) * R, v = this.gel.fahrbar(X, Y); if (v && v <= 7 && this.imGelaende(X, Y) && !this.belegt(X, Y, f.id) && !this.zone(X, Y)) return { x: X, y: Y }; } }
    const st = this.graph.stellplaetze(x, y, { min, max: min + 60 }).find((p) => !this.belegt(p.x, p.y, f.id) && !this.zone(p.x, p.y) && this.gel.fahrbar(p.x, p.y)); if (st && (st.d < min + 16 || (st.d < min + 48 && !this.typ(f).gelaende && this.zwischenHaeusern(x, y, st)))) return st; const w0 = Math.atan2(f.y - y, f.x - x);
    for (let R = min; R < min + 34; R += 4) { if (st && st.d < R + 6) return st; for (let i = 0; i < 12; i++) { const a = w0 + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 0.524, X = x + Math.cos(a) * R, Y = y + Math.sin(a) * R; const v = this.gel.fahrbar(X, Y); if (!v || v > 6 || this.belegt(X, Y, f.id) || this.zone(X, Y)) continue; const w = this.gel.fahrweg([X, Y]); if (w && w.kosten < 2600) return { x: X, y: Y }; } } return st || this.parkplatz(f, x, y, min);
  },
  /** Liegt das Ziel an der Strasse oder in der Bebauung, bleiben Fahrzeuge auf der Fahrbahn */
  zwischenHaeusern(x, y, st) { const f = this.graph.fang(x, y); if (f && f.d < 22) return true; let n = 0; for (let i = 0; i < 12; i++) for (const r of [12, 24]) if (this.gel.wert(x + Math.cos(i * 0.524) * r, y + Math.sin(i * 0.524) * r) === 9) n++; return n > 2 || st.d < 26; },
  stellplatzAn(s, f) {
    if (!s.park) this.legeAus(s); const b = new Set(); for (const q of Object.values(this.F)) if (q.stelle === s.id && q.id !== f.id && q.slot) b.add(q.slot.n); const P = s.park.plaetze; const gross = this.typ(f).l > masse(s).l + 0.6; let n = P.findIndex((_, i) => !b.has(i)); if (gross && s.typ === 'rmhp') n = P.findIndex((_, i) => !b.has(i) && !b.has(i + 1));
    if (n < 0) { f.slot = null; if (!s.vollGemeldet) { s.vollGemeldet = true; this.sprich(this.sname(s), `Alle ${P.length} Stellplätze belegt. Fläche vergrößern oder Fahrzeuge abziehen.`, { prio: 2 }); } const p = this.parkplatz(f, s.x, s.y, 24); return [p.x, p.y, p.w]; }
    const p = P[n], g = s.park.gassen[p.g]; f.slot = { ...p, n, e: g[0] }; return [p.x, p.y, p.w];
  },
  /** Fischgraetmuster fuer die Flaeche einer Stelle berechnen */
  legeAus(s) {
    if (!s.pkt) { const [a, b, c, d] = MASS[s.typ]; s.pkt = [[a, b], [c, b], [c, d], [a, d]].map(([u, v]) => this.lokal(s, u, v)); } const R = rahmen(s.pkt), nah = this.karte.gebaeude.filter((g) => { const q = g.pkt[0]; return q[0] > R[0] - 70 && q[0] < R[2] + 70 && q[1] > R[1] - 70 && q[1] < R[3] + 70; }).map((g) => g.pkt); const fremd = Object.values(this.S).filter((q) => q.id !== s.id && q.pkt).map((q) => q.pkt);
    s.park = fischgraet(s.pkt, masse(s), (x, y) => this.gel.fahrbar(x, y) > 0 && !nah.some((g) => inPoly(x, y, g)) && !fremd.some((g) => inPoly(x, y, g))); s.vollGemeldet = false;
    for (const g of s.park.gassen) { const w = (p) => this.gel.fahrweg(this.gel.freiFahrbar(p[0], p[1], 12) || p, null, 9000)?.kosten ?? 1e9; if (w(g[1]) < w(g[0]) - 60) g.dreh = 1; } const G = s.park.gassen; if (G.some((g) => g.dreh)) for (const p of s.park.plaetze) if (G[p.g].dreh) { const [a, b] = G[p.g], l = abst(a, b) || 1, ux = (b[0] - a[0]) / l, uy = (b[1] - a[1]) / l; const t = Math.cos(p.w) * ux + Math.sin(p.w) * uy, q = -Math.cos(p.w) * uy + Math.sin(p.w) * ux; p.w = Math.atan2(-t * uy + q * ux, -t * ux - q * uy); const h = Math.hypot(p.gx - p.x, p.gy - p.y); p.gx = p.x + Math.cos(p.w) * h; p.gy = p.y + Math.sin(p.w) * h; } s.park.gassen = G.map((g) => g.dreh ? [g[1], g[0]] : [g[0], g[1]]);
  },
  /** Flaeche ueber Eckpunkte neu aufspannen */
  legeFlaeche(sid, pkt) {
    const s = this.S[sid]; if (!s || !PARK.includes(s.typ) || !pkt || pkt.length < 3 || flaeche(pkt) < 60) return false; s.pkt = pkt.map((q) => [Math.round(q[0] * 10) / 10, Math.round(q[1] * 10) / 10]); [s.x, s.y] = mitte(s.pkt); this.legeAus(s);
    const da = Object.values(this.F).filter((f) => f.stelle === sid); for (const f of da) f.slot = null; for (const f of da) { const p = this.stellplatzAn(s, f); if (f.status === 3) { f.zw = p[2]; this.fahre(f, [p[0], p[1]], f.dann || { art: 'stelle' }); } else if (f.trupps.every((t) => this.T[t].im)) { f.zw = p[2]; f.raus = null; this.fahre(f, [p[0], p[1]], { art: 'stelle' }, true); f.status = 4; } } this.melde('stand'); return s.park.plaetze.length;
  },

  /* ---------- Ziel eines Fahrzeugs an der Einsatzstelle ---------- */
  bereitstellung(l, d) { const B = this.stellenVon(l.id, 'br'); return B.find((s) => s.fuer === d) || B.find((s) => !s.fuer && (d !== 'pol' || !B.some((q) => q.fuer && q.fuer !== 'fuehr'))); },
  zielFuer(f) {
    const l = this.L[f.lage], T = this.typ(f), d = this.dienst(f); f.slot = null; f.fuerPA = null; const S = this.stellenVon(l.id); const s = (t) => S.find((q) => q.typ === t); const nah = (q, min = 12) => { if (q.typ && q.status && l.art !== 'sanfall') { const r = this.nimmReihe(f, q); if (r) return { p: [r.x, r.y, r.w], art: 'lage' }; } const p = min > 60 ? this.parkplatz(f, q.x, q.y, min) : this.anfahrpunkt(f, q.x, q.y, l.art === 'sanfall' ? 6 : min); return { p: [p.x, p.y, p.w], art: 'lage' }; }; const an = (q) => { f.stelle = q.id; return { p: this.stellplatzAn(q, f), art: 'stelle' }; };
    if (T.luft) return this.landeStelle(f, l);
    if (l.art === 'sanfall') { const p = this.patienten(l.id)[0], u = p?.stelle && this.S[p.stelle]; f.stelle = null; if (u) return nah(u, 9); }
    f.stelle = null; const z = f.zuteilung && this.S[f.zuteilung]; if (z) return PARK.includes(z.typ) ? an(z) : nah(z, z.typ === 'bhp' ? 26 : 13);
    const kann = (k) => T.kann.includes(k); if (kann('verbindung') || (kann('fuehrung') && d !== 'pol')) { const ff = this.fuehrungsFlaeche(l); if (ff) return an(ff); if (s('el')) return nah(s('el'), 8); }
    if (kann('bhp') && s('bhp')) return nah(s('bhp'), 26); if (kann('dekon') && s('dekon')) return nah(s('dekon'), 14); if (f.typ === 'GWSAN') { const q = s('bhp') || s('pa') || s('uhs'); if (q) return nah(q, q.typ === 'bhp' ? 24 : 16); } if (kann('verpflegung') && s('verpflegung')) return nah(s('verpflegung'), 9); if (kann('psnv') && (s('psnv') || s('betreuung') || s('sammel'))) return nah(s('psnv') || s('betreuung') || s('sammel'), 9); if (kann('betreuung') && (s('unterkunft') || s('betreuung'))) return nah(s('unterkunft') || s('betreuung'), 14);
    if (T.platz) { const pa = S.find((q) => q.typ === 'pa' && q.stufe === 1 && !Object.values(this.F).some((x) => x.id !== f.id && (x.fuerPA === q.id || x.gebunden === q.id || (x.typ === 'GWSAN' && x.lage === l.id && x.status === 4)))); if (pa && kann('pa5')) { f.fuerPA = pa.id; return nah(pa, 13); } const hp = s('rmhp'), h = hp && !(this.halteVoll(hp, f) && this.bereitstellung(l, 'rd')) ? hp : this.bereitstellung(l, 'rd'); if (h && (l.ersteRTW || h.typ === 'rmhp' || l.nPat > 8 || h.fuer)) return an(h); return nah(l, l.abstand || (l.ersteRTW ? 30 : 16)); }
    if (kann('arzt') && !T.luft) { const q = s('triage') || s('pa') || s('bhp'); if (q) return nah(q, 13); }
    if (f.extern === 'bus') return this.busZielFuer(f, l); if (f.extern) return nah(l, f.extern === 'abschlepp' ? 12 : 16);
    const br = this.bereitstellung(l, d); if (br && !f.abgerufen) { const vorn = Object.values(this.F).filter((q) => q.lage === l.id && q.id !== f.id && !q.stelle && this.dienst(q) === d && [3, 4].includes(q.status)).length; const soll = d === 'rd' ? 0 : br.mkFz ? 1 : d === 'pol' ? 2 : l.gruppe === 'Brand' ? 3 : 2; if (vorn >= soll || kann('luft')) return an(br); }
    return nah(l, l.abstand || 22);
  },
  /** Freier Landeplatz fuer den Hubschrauber, sonst ein Platz daneben. Nie zwei auf derselben Stelle */
  landeStelle(f, l) {
    const andere = Object.values(this.F).filter((q) => q !== f && q.landung && this.typ(q).luft && q.lage && (q.status === 3 || q.status === 4)), frei = (x, y) => andere.every((q) => Math.hypot(q.landung[0] - x, q.landung[1] - y) > 23); const H = this.stellenVon(l.id, 'hlp'); f.stelle = null;
    const nimm = (x, y, h) => { f.landung = [x, y]; if (h) f.stelle = h.id; return { p: [x, y, 0], art: h ? 'stelle' : 'lage' }; }; for (const h of H) if (frei(h.x, h.y)) return nimm(h.x, h.y, h);
    const q = H[0] ? [H[0].x, H[0].y] : this.landeplatz(l.x, l.y); if (frei(...q)) return nimm(...q, H[0]); for (let R = 27; R < 260; R += 27) for (let a = 0, n = Math.round(R / 4.5); a < n; a++) { const x = q[0] + Math.cos(a / n * 6.283) * R, y = q[1] + Math.sin(a / n * 6.283) * R; if (frei(x, y) && !this.zone(x, y) && [[0, 0], [9, 0], [-9, 0], [0, 9], [0, -9]].every(([u, v]) => this.gel.wert(x + u, y + v) === 1 && !this.gel.verstellt(x + u, y + v))) return nimm(x, y, H[0]); } return nimm(q[0] + andere.length * 27, q[1], H[0]);
  },
  /** Halteplatz belegt? Dann warten weitere Rettungsmittel in der Bereitstellung und werden einzeln vorgezogen */
  halteVoll(h, f) { if (!h.park) this.legeAus(h); return Object.values(this.F).filter((q) => q !== f && q.stelle === h.id).length >= h.park.plaetze.length; },
  losfahren(f) { f.ab = null; f.status = 3; const z = this.zielFuer(f); f.zw = z.p[2]; this.fahre(f, [z.p[0], z.p[1]], { art: z.art }); },
  /** Ziel waehrend der Anfahrt neu bestimmen, etwa wenn ein Bereitstellungsraum gesetzt wurde */
  neuesZiel(f) { if (f.status !== 3 || f.befohlen || f.meldekopf || f.elStelle || f.sperrt || f.pat.length || f.laedt.length || !f.weg) return; const alt = f.zielP; const z = this.zielFuer(f); if (alt && abst(alt, [z.p[0], z.p[1]]) < 6) return; f.zw = z.p[2]; this.fahre(f, [z.p[0], z.p[1]], { art: z.art }); },
  angekommen(f) {
    if (f.ufer) return this.amUfer(f);
    const d = f.dann || { art: 'halt' }; f.dann = null; const l = this.L[f.lage];
    if (d.art === 'heim') { f.status = f.standort ? 1 : 2; f.lage = null; f.gebunden = null; f.abgerufen = false; f.stelle = null; f.slot = null; f.raus = null; f.zuteilung = null; const w = this.wachen.find((q) => q.id === f.wache); if (!f.standort) { f.x = w.x; f.y = w.y; } if (f.ueber) { for (const t of f.trupps) delete this.T[t]; delete this.F[f.id]; } return; }
    if (d.art === 'sperre') return this.sperreErreicht(f, d.b); if (d.art === 'umgeparkt') { f.status = 4; return; }
    if (d.art === 'dienst') return this.dienstAngekommen(f);
    if (d.art === 'klinik') { f.status = 8; const k = this.kliniken.find((q) => q.id === f.klinik); f.warte = this.uebergabeZeit(f, k); return; }
    if (d.art === 'begleitung') { f.status = 8; f.warte = this.D(240); return; }
    if (d.art === 'uebergabe') { f.status = 4; this.uebergibShuttle(f); return; }
    if (d.art === 'laden') { f.status = 4; this.ladeNaechsten(f); return; }
    if (d.art === 'evak') return this.evakAngekommen(f); if (d.art === 'taxi') return this.taxiAngekommen(f); if (f.extern) return this.externAngekommen(f); f.status = 4; if (f.mitbringsel && l) { this.gibMitbringsel(f, l); f.vorratBei = l.id; } if (!l) { for (const t of f.trupps) this.T[t].lage = null; if (d.art === 'halt' && !f.standort) this.absitzen(f); return; } for (const t of f.trupps) this.T[t].lage = l.id; this.entladeVorrat(f);
    if (l?.art === 'sanfall' && d.art !== 'stehen' && this.fzAmSanfall(f, l)) { l.erste ||= f.id; return; }
    const S = f.stelle && this.S[f.stelle]; const vorn = !S || !PARK.includes(S.typ);
    if (!l.erste && vorn) { l.erste = f.id; l.eintreffen = this.t; if (l.status === 'offen') l.status = 'aktiv'; if (l.art !== 'sanfall') this.sprich(f.ruf, `Einsatzstelle an. ${l.sicht || 'Erkundung läuft.'}`, { prio: 2, x: l.x, y: l.y }); }
    if (d.art === 'stehen') { f.haelt = true; f.bereit = false; return; } if (d.art === 'halt') { this.absitzen(f); return; }
    const T = this.typ(f); if (f.fuerPA) { l.ersteRTW ||= f.id; this.absitzen(f); return; } if (S?.fuer === 'fuehr') { this.absitzen(f); return; } if (S?.typ === 'br') this.registriere(f, S); if (S && PARK.includes(S.typ)) { if (S.gesamt) return this.inReserve(f, S); f.bereit = !!T.platz; return; }
    if (T.platz && !l.ersteRTW && !T.luft) { l.ersteRTW = f.id; this.absitzen(f); return; } if (T.platz && (l.manv || S)) { f.bereit = true; return; } this.absitzen(f);
  },
  alarmiere(ids, lid, o = {}) {
    const l = this.L[lid]; if (!l) return; const L = ids.map((i) => this.F[i]).filter((f) => f && f.ab === null && (f.status === 2 || f.status === 1) && !f.pause && !f.dienst && !f.fmsFehler); if (!L.length) return;
    for (const f of L) { const w = this.wachen.find((q) => q.id === f.wache); if (f.brGesamt) { f.brGesamt = null; f.stelle = null; f.slot = null; } f.wartetUfer = null; f.lage = lid; f.haelt = f.befohlen = f.abgerufen = false; f.ab = f.status === 1 ? 0 : this.D((f.heimat ? Math.min(75, w.verzug) : w.verzug) * (0.8 + this.r() * 0.5) * (f.heimat ? 1 : this.helferFaktor(w))) + this.r() * 4; f.ab0 = f.ab; if (f.vorAlarm > this.t) f.ab *= 0.4; f.vorAlarm = 0; f.signal = this.signalFuer(l); f.signalFest = false; if (f.status === 1) f.weg = null; l.kraefte = true; if (f.status === 1 && f.trupps.some((i) => !this.T[i].im)) { f.ab = null; for (const i of f.trupps) this.T[i].lage = null; this.aufsitzen(f, { art: 'neu', lage: lid }); } } l.alarmZeit ??= this.t; this.melde('melder');
    if (!o.still) { const je = {}; for (const f of L) je[this.dienst(f)] = (je[this.dienst(f)] || 0) + 1; for (const d in je) { const F = L.filter((f) => this.dienst(f) === d), a = l.anfahrt?.[d]; this.sprich('Leitstelle', `Einsatz für ${F.length > 3 ? F.length + ' Fahrzeuge' : F.map((f) => f.ruf).join(' und ')}. Stichwort ${l.stichwort}, ${l.ort}.${l.meldertext ? ` ${l.meldertext.replace(/[.]?$/, '.')}` : ''}${a ? ` Anfahrt aus Richtung ${himmel(a.g)}.` : ''}`, { an: 'alle', rolle: 'lst', kreis: d === 'pol' ? 'pol' : 'bos' }); } }
  },
  /** Befehl der Fuehrung: Fahrzeug an einen Punkt oder zu einer Stelle. o.stehen: Besatzung bleibt sitzen und wartet */
  verlege(fid, x, y, sid, o = {}) {
    const f = this.F[fid]; if (!f || [7, 8].includes(f.status) || f.defekt || f.pause || f.dienst || f.extern) return; if (this.getrennt && !o.direkt && this.dienst(f) === 'pol' && !this.polVerbindung(f.lage)) { this.tipp('polweg', 'Aufträge an die Polizei laufen ohne Verbindungsbeamten über die Leitstelle und kommen verspätet an.'); this.plane(this.D(110), { tu: 'verlege', a: [fid, x, y, sid, { ...o, direkt: true }] }); return; } const s = sid && this.S[sid]; f.ab = null; f.slot = null; f.fuerPA = null; f.haelt = false; f.befohlen = true; let p = [x, y], w;
    if (s && PARK.includes(s.typ)) { f.stelle = s.id; const q = this.stellplatzAn(s, f); p = [q[0], q[1]]; w = q[2]; } else { f.stelle = null; const r = s && this.nimmReihe(f, s); if (r) { p = [r.x, r.y]; w = r.w; } else if (s) { const q = this.anfahrpunkt(f, s.x, s.y, s.typ === 'bhp' ? 24 : 12); p = [q.x, q.y]; w = q.w; } } f.abgerufen = !(s && s.typ === 'br'); const l = this.L[s?.lage] || (this.L[f.lage]?.status !== 'beendet' && this.L[f.lage] && Math.hypot(this.L[f.lage].x - x, this.L[f.lage].y - y) < 900 ? this.L[f.lage] : this.naheLage(x, y, 500)); if (l) { f.lage = l.id; l.alarmZeit ??= this.t; }
    const d = { art: 'fahre', p, w, stelle: f.stelle, slot: f.slot, dann: { art: s ? 'stelle' : o.stehen ? 'stehen' : 'halt' } }; if (f.trupps.every((t) => this.T[t].im)) { f.sammelt = d; this.pruefSammeln(f); } else this.aufsitzen(f, d);
  },
  abrufen(fid) { const f = this.F[fid]; if (!f || !this.L[f.lage]) return; f.abgerufen = true; f.stelle = null; f.haelt = false; const z = this.zielFuer(f); f.zw = z.p[2]; f.status = 3; this.fahre(f, [z.p[0], z.p[1]], { art: z.art }, true); },
  /** Fahrzeug fest einer Stelle zuordnen, z. B. NEF zur Sichtung */
  ordneZu(fid, sid) { const f = this.F[fid], s = this.S[sid]; if (!f) return; if (!s) { f.zuteilung = null; for (const t of f.trupps) this.T[t].fest = false; return; } f.zuteilung = sid; f.haelt = false; if (f.status === 3) { f.befohlen = false; this.neuesZiel(f); } else if (f.status === 4 && f.stelle) this.verlege(fid, s.x, s.y, sid); else if (f.status === 4) { if (f.trupps.some((t) => this.T[t].im)) this.absitzen(f); for (const i of f.trupps) if (!this.T[i].traegt) this.brich(this.T[i]); } this.sprich(this.el, `${f.ruf}: Ihr seid der Stelle ${this.sname(s)} zugeordnet.`, { an: f.ruf, rolle: 'el', prio: 0 }); this.melde('stand'); },

  /* ---------- Stellen ---------- */
  /** Aufstellflaeche ohne Gebaeude, Wasser und moeglichst abseits der Fahrbahn suchen, notfalls gedreht */
  aufstellflaeche(typ, x, y, w, drin, gerichtet) {
    const M = MASS[typ]; if (!M) return { x, y, w, ok: true }; const passt = (X, Y, W) => { const c = Math.cos(W), q = Math.sin(W); let f = 0; const nu = Math.max(2, Math.ceil((M[2] - M[0]) / 4)), nv = Math.max(2, Math.ceil((M[3] - M[1]) / 4)); for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) { const u = M[0] + (M[2] - M[0]) * i / nu, v = M[1] + (M[3] - M[1]) * j / nv; const A = X + u * c - v * q, B = Y + u * q + v * c; if (drin && !inPoly(A, B, drin)) f += 2; if (this.gel.wert(A, B) !== 1 || this.gel.dyn[this.gel.j(B) * this.gel.W + this.gel.i(A)]) f++; else if (this.gel.fz[this.gel.j(B) * this.gel.W + this.gel.i(A)] === 1 && !['el', 'eal'].includes(typ)) f += 0.3; else if (['uhs', 'rmhp', 'bhp', 'pa'].includes(typ) && this.gel.pfadNah(A, B)) f += 0.8; else if (!this.gel.fz[this.gel.j(B) * this.gel.W + this.gel.i(A)]) f += 3.5; else if (this.gel.fz[this.gel.j(B) * this.gel.W + this.gel.i(A)] === 8) f += 2; else if (PARK.includes(typ) && !this.gel.fahrbar(A, B)) f++; } return f; };
    const R0 = Math.hypot(M[2] - M[0], M[3] - M[1]) / 2; const mitteVon = (m, X, Y, W) => { const u = (m[0] + m[2]) / 2, v = (m[1] + m[3]) / 2; return [X + u * Math.cos(W) - v * Math.sin(W), Y + u * Math.sin(W) + v * Math.cos(W)]; }; const bezug = typ === 'bhp' && !gerichtet && Object.values(this.S).filter((o) => ['pa', 'triage'].includes(o.typ) && Math.hypot(o.x - x, o.y - y) < 260).sort((a, b) => Math.hypot(a.x - x, a.y - y) - Math.hypot(b.x - x, b.y - y))[0]; const wende = (X, Y, W, dw) => gerichtet ? (Math.abs(dw) > 3 ? 70 : dw ? 20 : 0) : bezug && Math.hypot(X - Math.cos(W) * 28 - bezug.x, Y - Math.sin(W) * 28 - bezug.y) > Math.hypot(X + Math.cos(W) * 28 - bezug.x, Y + Math.sin(W) * 28 - bezug.y) ? 45 : dw ? 1.5 : 0; const fremd = (X, Y, W) => Object.values(this.S).some((o) => { const m = MASS[o.typ]; if (!m) return false; const p = mitteVon(m, o.x, o.y, o.w), q = mitteVon(M, X, Y, W); return Math.hypot(p[0] - q[0], p[1] - q[1]) < (R0 + Math.hypot(m[2] - m[0], m[3] - m[1]) / 2) * 0.86; }); let best = null, bf = 1e9;
    const quer = (X, Y) => this.karte.linien.some((l) => { for (let i = 1; i < l.pkt.length; i++) if (schnitt([x, y], [X, Y], l.pkt[i - 1], l.pkt[i])) return true; return false; }); for (let r = 0; r <= 170; r += r < 60 ? 4 : 10) for (let a = 0; a < (r ? 12 : 1); a++) for (const dw of [0, Math.PI, 1.5708, -1.5708]) { const X = x + Math.cos(a * 0.5236) * r, Y = y + Math.sin(a * 0.5236) * r; if (r > bf) continue; const f = passt(X, Y, w + dw) * 9 + r + wende(X, Y, w + dw, dw) + (fremd(X, Y, w + dw) ? 130 : 0) + (this.zone(X, Y) ? 200 : 0); if (f < bf && !(r > 12 && f + 90 >= bf && quer(X, Y)) && !(r > 12 && bf > 1e8 && quer(X, Y))) { bf = f; best = { x: X, y: Y, w: w + dw, ok: passt(X, Y, w + dw) < 1 }; } } return best;
  },
  /** Bereitstellungsraum nahe der Einsatzleitung: Flaeche rastet an der Strasse direkt neben ihr ein */
  ankerNebenEl(typ, x, y) {
    if (typ !== 'br') return null; const e = Object.values(this.S).filter((s) => s.typ === 'el' && !s.gesamt && Math.hypot(s.x - x, s.y - y) < 65).sort((a, b) => Math.hypot(a.x - x, a.y - y) - Math.hypot(b.x - x, b.y - y))[0]; if (!e) return null; const M = MASS.br, E = MASS.el || [-7, -5, 7, 6], w = this.ausrichtung(e.x, e.y).w, c = Math.cos(w), n = Math.sin(w), b = (M[2] - M[0]) / 2, t = (M[3] - M[1]) / 2; let best = null;
    for (const u of [E[2] + b + 2, E[0] - b - 2]) for (const v of [0, t - 4, 4 - t, t + 6, -t - 6]) { const X = e.x + u * c - v * n, Y = e.y + u * n + v * c, q = this.aufstellflaeche('br', X, Y, w, null, true); if (!q || (this.zone(q.x, q.y))) continue; const f = this.graph.fang(q.x, q.y), d = Math.hypot(q.x - e.x, q.y - e.y), z = Math.hypot(q.x - X, q.y - Y) + (q.ok ? 0 : 60) + Math.max(0, (f?.d || 0) - t - 6) * 2 + d * 0.4 + Math.hypot(q.x - x, q.y - y) * 0.35; if (d < b + 34 + t && (!best || z < best.z)) best = { ...q, z, el: e.id }; }
    return best;
  },
  ausrichtung(x, y) { const f = this.graph.fang(x, y, { fuss: true }), e = f && this.graph.ka[f.e]; let w = e ? Math.atan2(this.graph.kn[e.b][1] - this.graph.kn[e.a][1], this.graph.kn[e.b][0] - this.graph.kn[e.a][0]) : 0; if (Math.cos(w) < 0) w += Math.PI; return { w, name: e?.name }; },
  /** o: fuer (rd|fw|pol) beim Bereitstellungsraum, pkt eigene Flaeche, still ohne Funkspruch */
  errichte(typ, x, y, w, o = {}) {
    const l = this.L[o.lage] || this.lageFuer(x, y, o.wunsch), D = STELLEN[typ]; const A = this.ausrichtung(x, y); if (w === undefined || w === null) { const q = o.pkt ? { x, y, w: A.w, ok: true } : this.ankerNebenEl(typ, x, y) || this.aufstellflaeche(typ, x, y, A.w); ({ x, y, w } = q); if (!q.ok) this.tipp('eng' + typ + this.nr, `${D.name}: Hier ist es eng. Eine freie Fläche oder ein Parkplatz wäre besser.`); }
    const fuer = o.fuer || null; const n = Object.values(this.S).filter((s) => s.typ === typ && s.fuer == fuer).length; const id = this.id('s'); let name = D.name + (fuer && DIENSTE[fuer] ? ` ${DIENSTE[fuer]}` : ''); if (n && !['rmhp', 'el'].includes(typ)) name += ` ${n + 1}`;
    const s = this.S[id] = { id, typ, x, y, w, lage: l?.id || null, status: D.bau ? 'geplant' : 'ok', bau: 0, stufe: 1, strom: 'ok', fuer, name, angelegt: this.t }; if (l?.art === 'kats' && (PARK.includes(typ) || typ === 'bhp')) s.gesamt = true; if (o.pkt) s.pkt = o.pkt; if (PARK.includes(typ)) this.legeAus(s); if (typ === 'br' && l) this.anfahrtUeberBr(l); this.hindernisse(); if (!this.planung) this.pruefeFahrten();
    if (this.zone(x, y)) this.tipp('zone' + id, `${name} liegt im Gefahrenbereich. Besser außerhalb und gegen den Wind einrichten.`); if (!o.still) this.sprich(this.el, `An alle: ${name} wird eingerichtet${A.name ? ', ' + A.name : ''}.`, { an: 'alle', rolle: 'el' }); if (D.braucht && !this.materialDa(s)) this.tipp('mat' + typ, `${D.name}: Zum Aufbau brauchst du ${D.braucht}.`); this.verteileNeu(s); this.melde('stand'); return s;
  },
  /** Anfahrende Kraefte steuern neue Stellen sofort an, wartende Rettungsmittel ruecken um */
  verteileNeu(s) {
    const l = this.L[s.lage]; if (!l) return; this.pruefManv(l, s.typ); for (const q of Object.values(this.F)) { if (q.lage !== l.id) continue; if (q.status === 3) { this.neuesZiel(q); continue; } if (q.status !== 4 || q.pat.length || q.laedt.length || q.gebunden || q.haelt || q.befohlen) continue; const T = this.typ(q); if (T.luft) { if (s.typ === 'hlp' && !q.stelle && !q.weg) { const z = this.landeStelle(q, l); q.status = 3; q.zw = 0; for (const t of q.trupps) if (!this.T[t].im) this.brich(this.T[t]); this.fahre(q, [z.p[0], z.p[1]], { art: z.art }); } continue; }
      if (s.typ === 'rmhp' && T.platz && !T.luft && q.id !== l.ersteRTW && !q.trupps.some((t) => this.T[t].auf)) { this.verlege(q.id, s.x, s.y, s.id); q.befohlen = false; } else if ((s.typ === 'bhp' && this.kann(q, 'bhp')) || (s.typ === 'dekon' && this.kann(q, 'dekon')) || (s.typ === 'verpflegung' && this.kann(q, 'verpflegung')) || (s.typ === 'unterkunft' && this.kann(q, 'unterkunft'))) { this.verlege(q.id, s.x, s.y, s.id); q.befohlen = false; } }
  },
  /** Oeffentliches Gebaeude als Unterkunft, Behandlungsplatz, Ablage, Betreuungs- oder Verpflegungsstelle nutzen */
  gebaeudeBei(x, y) { return this.karte.gebaeude.findIndex((g) => { const q = g.pkt[0]; return Math.abs(q[0] - x) < 150 && Math.abs(q[1] - y) < 150 && inPoly(x, y, g.pkt); }); },
  nutzung(gi) { const g = this.karte.gebaeude[gi]; if (!g) return []; const F = flaeche(g.pkt), o = []; const lokal = /restaurant|gasthof|café|cafe|burger|imbiss|pizz|schnell|mensa|kantine/i.test(g.name || '') || g.lokal; if (lokal) o.push('verpflegung'); if (['schule', 'oeffentlich', 'halle', 'kirche', 'gewerbe', 'bahnhof'].includes(g.typ) && F > 170) o.push('betreuung', 'pa'); if (['schule', 'oeffentlich', 'halle', 'industrie', 'gewerbe'].includes(g.typ) && F > 320) o.push('unterkunft'); if (F > 520 && g.typ !== 'wohn' && g.typ !== 'klinik') o.push('bhp'); if (['schule', 'oeffentlich'].includes(g.typ)) o.push('el'); if (F > 60 && (lokal || ['schule', 'oeffentlich', 'halle', 'kirche', 'gewerbe', 'bahnhof'].includes(g.typ))) o.push('aufenthalt'); return [...new Set(o)]; },
  /** Mitte, Ausrichtung und Massstab, mit denen eine Stelle in das Gebaeude passt */
  lageImGebaeude(gi, typ) { const g = this.karte.gebaeude[gi], m = mitte(g.pkt), M = MASS[typ]; let L = 0, w = 0; g.pkt.forEach((a, i) => { const b = g.pkt[(i + 1) % g.pkt.length], d = abst(a, b); if (d > L) { L = d; w = Math.atan2(b[1] - a[1], b[0] - a[0]); } }); if (Math.cos(w) < 0) w += Math.PI; const B = flaeche(g.pkt) / L, k = Math.max(0.3, Math.min(1, (L - 2) / (M[2] - M[0]), (B - 2) / (M[3] - M[1]))), u = (M[0] + M[2]) / 2 * k, v = (M[1] + M[3]) / 2 * k; let [x, y] = m; if (!inPoly(x, y, g.pkt)) { /* Winkelbau: laengste Seite, ein Stueck nach innen */ const i = g.pkt.findIndex((a, n) => abst(a, g.pkt[(n + 1) % g.pkt.length]) >= L - 0.01), a = g.pkt[i], b = g.pkt[(i + 1) % g.pkt.length]; for (const e of [-1, 1]) { const X = (a[0] + b[0]) / 2 - (b[1] - a[1]) / L * 5 * e, Y = (a[1] + b[1]) / 2 + (b[0] - a[0]) / L * 5 * e; if (inPoly(X, Y, g.pkt)) { x = X; y = Y; } } } return { x: x - u * Math.cos(w) + v * Math.sin(w), y: y - u * Math.sin(w) - v * Math.cos(w), w, k }; },
  /** Bereich vor dem Gebaeude dazunehmen oder wieder abbauen: mehr Plaetze, Zelt und Tische im Freien */
  erweitereStelle(sid) { const s = this.S[sid]; if (!s || s.geb == null) return; if (s.aussen) { s.aussen = null; this.sprich(this.el, `${s.name}: Bereich im Freien wird abgebaut.`, { an: 'alle', rolle: 'el', prio: 0 }); this.melde('stand'); return; } const g = this.karte.gebaeude[s.geb], m = mitte(g.pkt), f = this.graph.fang(m[0], m[1]), R = Math.max(...g.pkt.map((q) => abst(q, m))) + 9, w = f ? Math.atan2(f.y - m[1], f.x - m[0]) : 0, q = this.aufstellflaeche('betreuung', m[0] + Math.cos(w) * Math.min(R, Math.max(12, (f?.d || R) - 11)), m[1] + Math.sin(w) * Math.min(R, Math.max(12, (f?.d || R) - 11)), s.w); if (!q.ok || Math.hypot(q.x - m[0], q.y - m[1]) > R + 70) { this.melde('tipp', { text: 'Vor dem Gebäude ist kein Platz für weitere Zelte.' }); return; } s.aussen = { x: Math.round(q.x * 10) / 10, y: Math.round(q.y * 10) / 10, w: q.w }; this.sprich(this.el, `${s.name}: Wir erweitern nach draußen, Zelt und Tische vor dem Gebäude.`, { an: 'alle', rolle: 'el', prio: 1 }); this.melde('stand'); },
  nutzeGebaeude(gi, typ, wunsch) {
    const g = this.karte.gebaeude[gi]; if (!g) return null; const m = mitte(g.pkt); let L = 0, w = 0; g.pkt.forEach((a, i) => { const b = g.pkt[(i + 1) % g.pkt.length], d = abst(a, b); if (d > L) { L = d; w = Math.atan2(b[1] - a[1], b[0] - a[0]); } }); if (Math.cos(w) < 0) w += Math.PI; const B = flaeche(g.pkt) / L; const M = MASS[typ]; const l = this.lageFuer(m[0], m[1], wunsch, 1500); const id = this.id('s'); const D = STELLEN[typ];
    const s = this.S[id] = { id, typ, lokal: !!g.lokal || /restaurant|gasthof|café|burger|imbiss|pizz|schnell|mensa/i.test(g.name || ''), x: m[0], y: m[1], w, k: Math.min(1, (L - 2) / (M[2] - M[0]), (B - 2) / (M[3] - M[1])), geb: gi, lage: l?.id || null, status: 'schluessel', offenAb: this.t + this.D(g.lokal ? 120 : this.r.zw(150, 420)), bau: 0, stufe: 1, strom: 'ok', name: `${typ === 'aufenthalt' ? 'Aufenthaltsraum' : D.name}${g.name ? ' ' + g.name : ' im Gebäude'}`, angelegt: this.t }; const c = Math.cos(w), q = Math.sin(w), u = (M[0] + M[2]) / 2 * s.k, v = (M[1] + M[3]) / 2 * s.k; s.x -= u * c - v * q; s.y -= u * q + v * c;
    this.sprich(this.el, `${D.name} wird in ${g.name || 'dem Gebäude'} eingerichtet. Objektverantwortliche bitte zum Aufschließen.`, { an: 'Leitstelle', rolle: 'el' }); this.verteileNeu(s); this.melde('stand'); return s;
  },
  entferne(sid) { const s = this.S[sid]; if (!s) return false; if (this.patienten(null, (p) => p.stelle === sid).length) { this.melde('tipp', { text: 'Dort liegen noch Patienten. Erst verlegen oder abtransportieren.' }); return false; } for (const t of Object.values(this.T)) if (t.auf && (t.auf.stelle === sid || t.auf.ziel === sid)) this.brich(t); for (const f of Object.values(this.F)) { if (f.stelle === sid) { f.stelle = null; f.slot = null; } if (f.zuteilung === sid) f.zuteilung = null; if (f.gebunden === sid) f.gebunden = null; } delete this.S[sid]; for (const q of Object.values(this.S)) if (q.laufweg) delete q.laufweg[sid]; this.hindernisse(); for (const f of Object.values(this.F)) if (f.lage === s.lage) this.neuesZiel(f); this.melde('stand'); return true; },
  versetze(sid, x, y, w) { const s = this.S[sid]; if (!s) return null; const { typ, fuer, lage, ladeSoll } = s; if (!this.entferne(sid)) return null; const n = this.errichte(typ, x, y, w, { fuer, lage }); if (ladeSoll) n.ladeSoll = ladeSoll; return n; },
  setzeFuer(sid, d) { const s = this.S[sid]; if (!s || s.typ !== 'br') return; s.fuer = d || null; s.schild = d === 'fuehr' ? 'Führungsfahrzeuge' : null; s.name = s.schild || STELLEN.br.name + (d ? ` ${DIENSTE[d]}` : ''); for (const f of Object.values(this.F)) if (f.lage === s.lage) this.neuesZiel(f); this.melde('stand'); },

  /** Sichtung, Ablage, Behandlungsplatz und Halteplatz in einer Achse hintereinander */
  baueKette(x0, y0, x1, y1, typen = ['triage', 'pa', 'bhp', 'rmhp']) { const zu = this.lageFuer(x0, y0)?.id; const w = Math.atan2(y1 - y0, x1 - x0), c = Math.cos(w), q = Math.sin(w); let u = 0; const aus = []; for (const typ of typen) { const M = MASS[typ]; u += -M[0] + 3; const x = x0 + c * u, y = y0 + q * u; const f = this.aufstellflaeche(typ, x, y, w, null, ['pa', 'bhp', 'triage'].includes(typ)); const s = this.errichte(typ, f.x, f.y, Math.hypot(f.x - x, f.y - y) < 9 && f.ok ? w : f.w, { still: aus.length > 0, lage: zu }); aus.push(s); u += M[2] + 3; } this.sprich(this.el, `An alle: Patientenkette in einer Achse, ${aus.map((s) => STELLEN[s.typ].name).join(', ')}.`, { an: 'alle', rolle: 'el', prio: 2 }); return aus.map((s) => s.id); },
  /** Fester Laufweg der Tragetrupps zwischen zwei Stellen */
  setzeLaufweg(von, nach, pkt) { const s = this.S[von]; if (!s) return; s.laufweg ||= {}; if (pkt?.length) s.laufweg[nach] = pkt; else delete s.laufweg[nach]; this.melde('stand'); },
  wegschritte(von, nach) { const P = this.S[von]?.laufweg?.[nach] || (this.S[nach]?.laufweg?.[von] && [...this.S[nach].laufweg[von]].reverse()); return P ? P.map((g) => ({ g })) : []; },

  /* ---------- Absperrung: feste Posten an den Zufahrten ---------- */
  absperrposten(l, R) {
    if (l.posten?.R === R) return l.posten.L; const L = []; for (const k of this.graph.ka) { const a = this.graph.kn[k.a], b = this.graph.kn[k.b]; const da = Math.hypot(a[0] - l.x, a[1] - l.y), db = Math.hypot(b[0] - l.x, b[1] - l.y); if ((da < R) === (db < R)) continue; let u = 0, v = 1; const innen = da < R; for (let i = 0; i < 12; i++) { const m = (u + v) / 2, d = Math.hypot(a[0] + (b[0] - a[0]) * m - l.x, a[1] + (b[1] - a[1]) * m - l.y); if ((d < R) === innen) u = m; else v = m; } const p = [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u]; if (L.some((q) => abst(q, p) < 22)) continue; p.rang = k.typ === 'weg' ? 3 : k.typ === 'haupt' ? 0 : 1; p.w = Math.atan2(b[1] - a[1], b[0] - a[0]); L.push(p); }
    L.sort((a, b) => a.rang - b.rang); l.posten = { R, L: L.slice(0, 10).map((p) => ({ x: p[0], y: p[1], w: p.w })) }; return l.posten.L;
  },
};
