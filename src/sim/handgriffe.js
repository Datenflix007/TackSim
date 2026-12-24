// Handgriffe am Fahrzeug und am Patienten: Stromerzeuger, Lichtmast, Material, Auftrag fuer die eigene Besatzung,
// naechste Kraft zum Patienten schicken. Dazu der Bauzaun mit Zugangsregeln rund um Unfallhilfsstelle und Halteplatz.
import { TYPEN } from '../data/fahrzeuge.js';
import { BELADUNG } from './versorgung.js';
import { inPoly, abst, mitte } from '../karte/geo.js';
import { MASS } from './raum.js';
const STROM = ['uhs', 'bhp', 'pa', 'leuchtturm', 'infopunkt', 'unterkunft', 'betreuung', 'verpflegung', 'el', 'eal', 'dekon'];
const TOR = { fz: 4.6, fuss: 2.4 }; // halbe Breite der Zugaenge in Metern
export const AUFTRAG_FZ = { loeschen: 'Löschangriff', befreien: 'Person befreien', suchen: 'Verschüttete suchen', retten: 'Patienten zur Ablage bringen', umlagern: 'Patienten umlagern', verlegen: 'Patienten in den BHP verlegen', sichten: 'Patienten sichten', betreiben: 'Stelle besetzen', aufbau: 'Stelle aufbauen', abdichten: 'Leckage abdichten', dekon: 'Dekontamination', sichern: 'Bereich sichern', absperren: 'Absperren', arbeit: 'Einsatzmaßnahme ausführen', betreuen: 'Betroffene betreuen' };
const huelleUm = (P) => { const S = P.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]); const kreuz = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]); const halb = (L) => { const H = []; for (const p of L) { while (H.length > 1 && kreuz(H.at(-2), H.at(-1), p) <= 0) H.pop(); H.push(p); } H.pop(); return H; }; return [...halb(S), ...halb(S.slice().reverse())]; };
/** Naechster Punkt auf dem Rand: Lage, Abstand und Richtung nach aussen */
export function randNah(P, x, y) { let b = null; P.forEach((a, i) => { const c = P[(i + 1) % P.length], dx = c[0] - a[0], dy = c[1] - a[1], L2 = dx * dx + dy * dy || 1; const k = Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / L2)); const X = a[0] + dx * k, Y = a[1] + dy * k, d = Math.hypot(x - X, y - Y); if (!b || d < b.d) { const l = Math.sqrt(L2); let nx = dy / l, ny = -dx / l; if (inPoly(X + nx * 0.4, Y + ny * 0.4, P)) { nx = -nx; ny = -ny; } b = { x: X, y: Y, d, i, k, l, nx, ny }; } }); return b; }

export const handgriffe = {
  /* ---------- Stromerzeuger ---------- */
  vorOrt(f) { return !!f && (f.status === 4 || (f.veranst && f.status === 1)) && !f.weg && f.ab === null && !f.defekt && !f.pause && !f.dienst; },
  /** Stellen im Umkreis, an denen dieses Fahrzeug Strom liefern kann. Ausgefallene zuerst */
  stromziele(f) { return Object.values(this.S).filter((s) => STROM.includes(s.typ) && s.status === 'ok' && !s.reserve && Math.hypot(s.x - f.x, s.y - f.y) < 260).sort((a, b) => (b.strom === 'aus') - (a.strom === 'aus') || Math.hypot(a.x - f.x, a.y - f.y) - Math.hypot(b.x - f.x, b.y - f.y)); },
  stromquellen(s) { return Object.values(this.F).filter((f) => f.strom > 0 && this.vorOrt(f) && Math.hypot(s.x - f.x, s.y - f.y) < 260).sort((a, b) => this.kann(b, 'nea') - this.kann(a, 'nea') || Math.hypot(a.x - s.x, a.y - s.y) - Math.hypot(b.x - s.x, b.y - s.y)); },
  stelleStrom(fid, sid) {
    const f = this.F[fid], s = this.S[sid]; if (!f || !s) return false; if (!(f.strom > 0)) { this.melde('tipp', { text: `${f.ruf} hat keinen freien Stromerzeuger mehr.` }); return false; } if (!this.vorOrt(f) || Math.hypot(s.x - f.x, s.y - f.y) >= 260) { this.melde('tipp', { text: 'Das Fahrzeug muss erst in der Nähe der Stelle stehen.' }); return false; } const t = this.handTrupp(f); if (!t) { this.melde('tipp', { text: `Von ${f.ruf} ist gerade niemand frei.` }); return false; }
    f.strom = 0; f.stromAn = sid; this.sprich(this.el, `${f.ruf}: Stromerzeuger an ${this.sname(s)} aufbauen.`, { an: f.ruf, rolle: 'el', prio: 1 }); t.fest = true; this.gib(t, { art: 'strom', eil: true, stelle: sid, s: [{ g: { f: fid } }, { w: 60, txt: 'Stromerzeuger entladen' }, { g: { s: sid, u: 4, v: 6 } }, { w: 90, txt: 'Anschließen und Probelauf' }, { f: 'strom', a: [sid, f.ruf, fid] }, { g: { f: fid } }] }); this.anfragen = this.anfragen.filter((a) => !(a.lage === s.lage && a.optionen.some((o) => o.tu === 'holeStrom' && o.a?.[0] === sid))); this.melde('stand'); return true;
  },
  holeStromZurueck(fid) { const f = this.F[fid], s = this.S[f?.stromAn]; if (!f || !f.stromAn) return false; if (!s) { f.strom = 1; f.stromAn = null; this.melde('stand'); return true; } const t = this.vorOrt(f) && this.handTrupp(f); if (!t) { this.melde('tipp', { text: `Von ${f.ruf} ist gerade niemand frei.` }); return false; } t.fest = true; this.gib(t, { art: 'strom', eil: true, s: [{ g: { s: s.id, u: 4, v: 6 } }, { w: 60, txt: 'Stromerzeuger abbauen' }, { f: 'stromWeg', a: [s.id, fid] }, { g: { f: fid } }, { w: 40, txt: 'Verladen' }, { f: 'verladenFertig' }] }); this.melde('stand'); return true; },
  f_stromWeg(t, sid, fid) { const s = this.S[sid], f = this.F[fid]; if (f) f.stromAn = null; if (!s) return; if (s.reserveFz === fid) { s.reserve = false; s.reserveFz = null; } else if (s.quelleFz === fid) { s.quelleFz = null; s.quelle = null; if (s.reserve) { s.quelleFz = s.reserveFz; s.reserve = false; s.reserveFz = null; } else if (s.ausfall) { s.strom = 'aus'; this.sprich(t.name, `${this.sname(s)} ist jetzt ohne Strom.`, { prio: 2 }); } } },
  f_verladenFertig(t) { const f = this.F[t.fz]; if (f) f.strom = 1; t.fest = false; this.sprich(t.name, 'Stromerzeuger ist wieder verladen.', { prio: 0 }); },
  /** Freier Trupp der Besatzung, notfalls erst absitzen */
  handTrupp(f) { const frei = () => f.trupps.map((i) => this.T[i]).filter((t) => !t.im && !t.traegt && !['einsatz', 'retten', 'verlegen', 'befreien', 'strom', 'verladen'].includes(t.auf?.art)); let t = frei()[0]; if (!t && f.trupps.some((i) => this.T[i].im)) { this.absitzen(f); t = frei()[0]; } if (!t) return null; this.brich(t); t.halt = null; return t; },

  /* ---------- Licht und Material ---------- */
  /** an: true ausfahren, false einfahren, null selbsttaetig bei Dunkelheit */
  setzeMast(fid, an) { const f = this.F[fid]; if (!f || !this.kann(f, 'licht') || !this.vorOrt(f)) return; f.mast = an === null ? null : !!an; if (an !== null) this.sprich(this.el, `${f.ruf}: Lichtmast ${an ? 'ausfahren' : 'einfahren'}.`, { an: f.ruf, rolle: 'el', prio: 0 }); this.melde('stand'); },
  setzeBlau(fid, an) { const f = this.F[fid]; if (f) { f.blauAus = !an; this.melde('stand'); } },
  mastAn(f) { return this.kann(f, 'licht') && !f.weg && (f.mast === true || (f.mast !== false && this.dunkel > 0.4 && f.status === 4)); },
  hatMaterial(f, s) { return !!BELADUNG[f.typ] && f.vorratBei !== s?.lage && !['UHS'].includes(f.typ); },
  /** Sanitaetsmaterial vom Fahrzeug an eine Stelle abgeben */
  gibMaterialAb(fid, sid) { const f = this.F[fid], s = this.S[sid]; if (!f || !s || !this.vorOrt(f) || !this.hatMaterial(f, s)) return false; const t = this.handTrupp(f); if (!t) { this.melde('tipp', { text: `Von ${f.ruf} ist gerade niemand frei.` }); return false; } t.fest = true; this.gib(t, { art: 'material', eil: true, s: [{ g: { f: fid } }, { w: 40, txt: 'Sanitätsmaterial entladen' }, { g: { s: sid, u: -6, v: 3 } }, { w: 15, txt: 'Übergabe' }, { f: 'materialDa', a: [fid, sid] }, { g: { f: fid } }, { f: 'frei' }] }); return true; },
  f_materialDa(t, fid, sid) { const f = this.F[fid], s = this.S[sid], l = s && this.L[s.lage]; if (!f || !l || f.vorratBei === l.id) return; f.vorratBei = l.id; this.ladeMed(l, BELADUNG[f.typ], 0.6); this.sprich(t.name, `Sanitätsmaterial an ${this.sname(s)} übergeben.`, { prio: 0 }); },
  f_frei(t) { t.fest = false; },
  bringeO2(fid, sid) { const f = this.F[fid], s = this.S[sid]; if (!f || !s?.o2 || !this.vorOrt(f)) return; if (!this.handTrupp(f)) return; this.holeO2(sid, fid); },

  /* ---------- Auftrag fuer die eigene Besatzung ---------- */
  /** Was diese Besatzung an ihrer Einsatzstelle gerade tun koennte */
  auftraegeFuer(f) { const l = this.L[f.lage]; if (!l || l.status !== 'aktiv' || f.status !== 4) return []; const arten = f.trupps.map((i) => this.T[i]); const o = new Set(); for (const b of this.bedarf(l)) if (AUFTRAG_FZ[b.auf] && arten.some((t) => b.wer.includes(t.art) && (!b.nur || b.nur(t)) && (b.egal || this.darf(t, b.x, b.y))) && (!b.kann || this.kann(f, b.kann))) o.add(b.auf); return [...o]; },
  fzAuftrag(fid, auf) {
    const f = this.F[fid], l = f && this.L[f.lage]; if (!l || !AUFTRAG_FZ[auf]) return 0; if (f.trupps.some((i) => this.T[i].im)) this.absitzen(f); let n = 0; for (const i of f.trupps) { const t = this.T[i]; if (t.im || t.traegt) continue; const B = this.bedarf(l).filter((b) => b.auf === auf && b.max > 0 && b.wer.includes(t.art) && (!b.nur || b.nur(t)) && (b.egal || this.darf(t, b.x, b.y)) && (!b.kann || this.kann(f, b.kann))).sort((a, b) => b.prio - a.prio || Math.hypot(a.x - t.x, a.y - t.y) - Math.hypot(b.x - t.x, b.y - t.y)); if (!B.length) break; if (t.auf?.art === auf) { n++; continue; } this.brich(t); t.halt = null; t.fest = false; this.gib(t, B[0].tu(t)); n++; }
    if (n) this.sprich(this.el, `${f.ruf}: ${AUFTRAG_FZ[auf]}.`, { an: f.ruf, rolle: 'el', prio: 0 }); else this.melde('tipp', { text: `${f.ruf} kann das gerade nicht übernehmen.` }); this.melde('stand'); return n;
  },

  /* ---------- Naechste Kraft zum Patienten ---------- */
  /** Naechste freie Kraefte fuer einen Patienten, je Art eine: {art: 'trupp'|'fz', id, name, weg, da} */
  naechsteFuer(pid) {
    const p = this.P[pid]; if (!p || ['fz', 'klinik', 'entlassen'].includes(p.ort) || p.zustand <= 0) return []; const l = this.L[p.lage], aus = []; const d = (o) => Math.hypot(o.x - p.x, o.y - p.y); const san = l.art === 'sanfall', besetzt = (t) => !!t.auf && ['sichten', 'umlagern', 'betreiben', 'betreuen'].includes(t.auf.art);
    const T = Object.values(this.T).filter((t) => !t.im && !t.traegt && ['san', 'arzt'].includes(t.art) && !t.uhs && (t.streife ? san || l.art === 'manv' || l.manv || d(t) < 400 : t.lage === l.id || (this.F[t.fz]?.veranst && san)) && (!t.auf || ['warten', 'halten', 'gehen', 'kurz', 'sichten', 'umlagern', 'betreiben', 'betreuen'].includes(t.auf.art)) && l.zugewiesen !== t.id && !(t.auf && [t.auf.p, t.auf.pat].includes(pid))).sort((a, b) => besetzt(a) - besetzt(b) || d(a) - d(b)); if (T[0]) aus.push({ art: 'trupp', typ: 'SAN', id: T[0].id, name: T[0].streife ? T[0].name.replace('Sani-Streife', 'Sanitätstrupp') : `Sanitätstrupp ${T[0].name}`, weg: Math.round(d(T[0])), da: true, besetzt: besetzt(T[0]) });
    if (p.klemm > 0) return aus; for (const typ of ['UTV', 'KTW', 'RTW', 'NEF']) { if (typ === 'UTV' && p.stelle) continue; const F = Object.values(this.F).filter((f) => (f.typ === typ || (typ === 'KTW' && f.typ === 'KTWB')) && f.ab === null && !f.weg && !f.defekt && !f.pause && !f.dienst && !f.pat.length && !f.laedt.length && !f.sammelt && !f.gebunden && ([1, 2].includes(f.status) || (f.status === 4 && f.lage === l.id)) && !(f.veranst && !san) && !(f.veranst && p.stelle === this.veranst?.uhs && !this.darfKlinik(f)) && !this.wachen.find((w) => w.id === f.wache)?.extern).map((f) => [f, d(f)]).sort((a, b) => a[1] - b[1]); if (!F.length) continue; const [f, w] = F[0]; aus.push({ art: 'fz', typ, id: f.id, name: `${TYPEN[f.typ].kurz} ${f.ruf}`, weg: Math.round(w), da: f.status === 4 || !!f.veranst }); }
    return aus;
  },
  truppZu(tid, pid) {
    const t = this.T[tid], p = this.P[pid], l = p && this.L[p.lage]; if (!t || !l || t.im || t.traegt) return; const ruf = () => this.sprich(this.el, `${t.name}: Patient${p.nr ? ' ' + p.nr : ''} bei ${l.ort} übernehmen.`, { an: t.name, rolle: 'el', prio: 0 });
    if (l.art === 'sanfall') { const alt = l.zugewiesen && this.T[l.zugewiesen]; if (alt && alt !== t && !alt.traegt && alt.auf?.p === pid) { this.brich(alt); alt.lage = null; } ruf(); t.halt = null; t.fest = false; if (!p.befundet) this.schicke(tid, l.id); else if (p.ort === 'feld') { t.lage = l.id; l.zugewiesen = tid; this.sanEntscheid(tid, pid, 'uhs'); } return; }
    ruf(); if (!p.sk || this.zielstelle(l, p)) this.uebernimm(tid, pid); else { this.brich(t); t.halt = null; t.fest = true; t.lage = l.id; this.gib(t, { art: 'versorgen', pat: pid, s: [{ g: { p: pid } }, { dauer: 1, txt: 'Versorgung' }] }); }
  },
  /** Fahrzeug, das schon vor Ort ist. Kraefte aus der Wache alarmiert die Leitstelle mit alarmiere */
  fzZu(fid, pid) {
    const f = this.F[fid], p = this.P[pid], l = p && this.L[p.lage]; if (!f || !l) return; if (l.art === 'sanfall' && f.veranst) { if (p.ort === 'platz' || p.stelle) return this.frageLst(fid, pid); return p.befundet && TYPEN[f.typ].platz ? this.bringeFz(fid, pid) : this.schickeFz(fid, l.id); }
    if (f.status !== 4) return; if (TYPEN[f.typ].platz && p.sk) return this.bestelle(fid, [pid]); this.absitzen(f); const t = f.trupps.map((i) => this.T[i]).find((q) => ['san', 'arzt'].includes(q.art) && !q.traegt); if (t) this.truppZu(t.id, pid);
  },

  /** Nach der Alarmierung aus der Wache: Patient wartet auf den Transport */
  fuerTransport(pid) { const p = this.P[pid], l = p && this.L[p.lage]; if (!l || l.art !== 'sanfall') return; p.soll = 'rtw'; if (!p.sk) { p.befundet = true; this.setzeSK(p, this.wahr(p) || 2, 'Leitstelle'); p.versorgt ||= this.t; } if (l.status === 'offen') l.status = 'aktiv'; },

  /* ---------- Bauzaun ---------- */
  zaeune() { return Object.values(this.B).filter((b) => b.typ === 'zaun' && b.status === 'ok'); },
  /** Liegt der Punkt in einem eingezaeunten Bereich? */
  schutzBei(x, y) { for (const id in this.B) { const b = this.B[id]; if (b.typ === 'zaun' && b.status === 'ok' && inPoly(x, y, b.pkt)) return b; } return null; },
  /** Zaun um eine Stelle, auf Wunsch mit dem Halteplatz daneben */
  zaeuneEin(sid, mit) {
    const s = this.S[sid]; if (!s) return null; const L = [s]; if (mit) for (const q of Object.values(this.S)) if (q.typ === 'rmhp' && q.lage === s.lage && Math.hypot(q.x - s.x, q.y - s.y) < 90) L.push(q); const P = []; for (const q of L) { if (q.pkt) P.push(...q.pkt.map(([x, y]) => { const m = mitte(q.pkt), d = Math.hypot(x - m[0], y - m[1]) || 1; return [x + (x - m[0]) / d * 5, y + (y - m[1]) / d * 5]; })); else { const [a, b, c, d] = MASS[q.typ] || [-7, -5, 7, 5], r = q === s ? 8 : 4; P.push(...[[a - r, b - r], [c + r, b - r], [c + r, d + r], [a - r, d + r]].map(([u, v]) => this.lokal(q, u, v))); } } for (const b of Object.values(this.B)) if (b.typ === 'zaun' && inPoly(s.x, s.y, b.pkt)) this.entferneBarriere(b.id); return this.setzeBarriere('zaun', huelleUm(P), s.lage);
  },
  /** Zwei Zugaenge: einer fuer Fahrzeuge Richtung Zufahrt, einer fuer Fussgaenger Richtung Publikum */
  legeZugaenge(b) {
    const m = mitte(b.pkt), V = this.veranst; let z = null; if (V?.tore?.length) { const t = V.tore.slice().sort((p, q) => abst([p.x, p.y], m) - abst([q.x, q.y], m))[0]; z = [t.x, t.y]; } else { const f = this.graph.fang(m[0], m[1]); if (f) z = [f.x, f.y]; } const punkt = (ziel, meide) => { let best = null, bw = 1e9; b.pkt.forEach((a, i) => { const c = b.pkt[(i + 1) % b.pkt.length], L = abst(a, c); if (L < 7) return; for (const k of [0.3, 0.5, 0.7]) { const q = randNah(b.pkt, a[0] + (c[0] - a[0]) * k, a[1] + (c[1] - a[1]) * k); const w = Math.hypot(q.x - ziel[0], q.y - ziel[1]) + (this.gel.fahrbar(q.x + q.nx * 4, q.y + q.ny * 4) ? 0 : 60) + (meide && Math.hypot(q.x - meide.x, q.y - meide.y) < 14 ? 500 : 0); if (w < bw) { bw = w; best = q; } } }); return best; };
    const kurz = (q, art) => ({ x: q.x, y: q.y, nx: q.nx, ny: q.ny, art }); const A = punkt(z || [m[0], m[1] + 50]); if (!A) { b.zugang = []; return; } const g = V?.gebiet ? mitte(V.gebiet) : [2 * m[0] - A.x, 2 * m[1] - A.y]; const B = punkt(g, A); b.zugang = [kurz(A, 'fz'), ...(B ? [kurz(B, 'fuss')] : [])];
  },
  setzeZugang(bid, art, x, y) { const b = this.B[bid]; if (b?.typ !== 'zaun' || !TOR[art]) return; const q = randNah(b.pkt, x, y); if (!q || q.d > 30) { this.melde('tipp', { text: 'Klicke dafür nahe an den Zaun.' }); return; } b.zugang = [...(b.zugang || []).filter((z) => z.art !== art), { x: q.x, y: q.y, nx: q.nx, ny: q.ny, art }]; this.hindernisse(); this.melde('stand'); },
  /** wer: ang (Angehoerige), presse. Einsatzkraefte, Sicherheitsdienst und Patienten duerfen immer hinein */
  setzeZutritt(bid, wer, ja) { const b = this.B[bid]; if (b?.typ !== 'zaun' || !['ang', 'presse'].includes(wer)) return; b.zutritt = { ...b.zutritt, [wer]: !!ja }; this.melde('stand'); },
  imZugang(b, x, y, extra = 0) { return (b.zugang || []).some((z) => Math.hypot(x - z.x, y - z.y) < TOR[z.art] + extra); },
  /** Zaeune in beide Gitter eintragen: Fahrzeuge muessen durchs Tor, Fussgaenger nehmen den Umweg */
  zaunGitter() {
    const G = this.gel; for (const [n, v] of this.zaunAlt || []) G.g[n] = v; const alt = this.zaunAlt = []; for (const b of this.zaeune()) b.pkt.forEach((a, i) => { const c = b.pkt[(i + 1) % b.pkt.length], n = Math.ceil(abst(a, c) / (G.c * 0.35)); for (let s = 0; s <= n; s++) { const x = a[0] + (c[0] - a[0]) * s / n, y = a[1] + (c[1] - a[1]) * s / n; const k = G.j(y) * G.W + G.i(x); const nah = (b.zugang || []).find((z) => Math.hypot(x - z.x, y - z.y) < TOR[z.art] + G.c * 0.5); if (nah?.art !== 'fz') G.dyn[k] = 1; if (!nah && G.g[k] === 1) { alt.push([k, 1]); G.g[k] = 70; } } });
  },
  zaunSteht(id) { const b = this.B[id]; if (!b || b.status === 'ok') return; b.status = 'ok'; this.sprich(this.veranst ? 'Veranstalter' : 'Einsatzstelle', 'Der Bauzaun steht, die Zugänge sind besetzt.', { prio: 1, x: b.x, y: b.y }); this.hindernisse(); this.melde('stand'); },
  /** Vorfaelle am Zugang oder, ohne Zaun, Gedraenge am Zelt */
  zutrittTick() {
    const V = this.veranst, s = V && this.S[V.uhs]; if (!s || this.planung || V.zu || this.mikro < 2 || this.t % 5 >= 1) return; this.naechsterZutritt ??= this.t + this.D(2100); if (this.t < this.naechsterZutritt || this.anfragen.length > 3) return; this.naechsterZutritt = this.t + this.D(2400) + this.r() * 900; const b = this.schutzBei(s.x, s.y);
    if (!b) { if (V.dichte < 0.3 || this.patienten(null, (p) => p.stelle === s.id).length < 1) return; s.stoerung = true; this.anfrage({ von: 'Zeltleitung', titel: 'Gedränge am Zelt', text: 'Vor dem Zelt stehen immer mehr Leute, einige filmen in den Eingang. So kommen wir kaum durch.', optionen: [{ text: 'Bauzaun um die Unfallhilfsstelle aufstellen', funk: 'Bauzaun ist bestellt', tu: 'zaunBestellt', a: [s.id], lob: 3 }, { text: 'Ordner vor das Zelt stellen', funk: 'Ordner kommen', tu: 'ruhe', a: [s.id, 200], lob: 1 }, { text: 'Leute selbst wegschicken', funk: 'Bitte freundlich wegschicken', tu: 'ruhe', a: [s.id, 700], lob: -1 }], frist: 150, standard: 1 }); return; }
    const presse = !!b.zutritt?.presse, ang = b.zutritt?.ang !== false; const F = [ang ? null : ['Angehörige am Zaun', 'Eine Mutter sucht ihren Sohn, er liegt wohl bei euch. Hinein darf sie nach Plan nicht.', [['Mit Begleitung hineinlassen', 'Bitte zur Zeltleitung begleiten', 2], ['Am Zaun warten lassen und informieren', 'Jemand kommt und informiert sie', 1], ['Wegschicken', 'Kein Zutritt', -3]]], presse ? null : ['Kamera am Zaun', 'Ein Reporter will ins Zelt und Patienten filmen.', [['Abweisen, Pressestelle nennen', 'Kein Zutritt, bitte an die Pressestelle', 2], ['Kurz hineinlassen', 'Darf kurz hinein', -4]]], ['Ohne Ausweis', 'Hier steht jemand mit Einsatzjacke, aber ohne Ausweis. Er sagt, er gehört zu euch und bringt Kaffee.', [['Zeltleitung fragen und abholen lassen', 'Bitte warten, er wird abgeholt', 2], ['Kaffee annehmen, ihn draußen lassen', 'Kaffee gern, Zutritt nein', 1], ['Durchwinken', 'Kann durch', -2]]], ['Abkürzung', 'Eine Gruppe will quer durch euren Bereich zur Bühne, außen herum sei es zu weit.', [['Außen herum schicken', 'Bitte außen herum', 1], ['Ausnahmsweise durchlassen', 'Einmal durchlassen', -2]]]].filter(Boolean); const [titel, text, O] = this.r.aus(F); this.anfrage({ von: 'Ordner am Zugang', titel, text, optionen: O.map(([t, funk, lob]) => ({ text: t, funk, lob })), frist: 120, standard: 0 });
  },
  zaunBestellt(sid) { this.zaeuneEin(sid, false); this.ruhe(sid, 600); },
  handgriffTick() { if (this.t % 10 < 1) for (const f of Object.values(this.F)) { if (f.weg && f.mast) f.mast = null; if (f.status === 2 && f.ab === null) { f.blauAus = false; if (f.stromAn || (f.strom === 0 && this.typ(f).kann.includes('strom'))) { f.strom = 1; f.stromAn = null; } } } this.zutrittTick(); },
};
