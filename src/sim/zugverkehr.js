// Bahn: Zuege auf den Gleisen der Karte, Bahnuebergaenge mit Schranken, Gleissperrung und Erdung ueber den Notfallmanager.
// Gleise, Uebergaenge und Haltepunkte ergeben sich allein aus der Karte. Takt, Tempo und Vorlauf sind Annahmen.
import { zufall, abst, laenge, punktAuf, mitte, aufStrecke } from '../karte/geo.js';
export const ZUGART = { regio: { name: 'Regionalzug', v: 33, l: 78, wagen: 3 }, fern: { name: 'Fernzug', v: 42, l: 182, wagen: 7 }, gueter: { name: 'Güterzug', v: 22, l: 312, wagen: 17 } };
/** Bauarten. art bestimmt Halte und Fahrwege, h die Haeufigkeit, plaetze die Sitzplaetze. Laengen und Tempo grob nach ueblichen Zuegen, Namen und Farben erfunden */
export const ZUGTYP = {
  mix: { art: 'regio', h: 3, plaetze: 230 }, diesel: { art: 'regio', name: 'Dieseltriebwagen', v: 28, l: 42, wagen: 2, plaetze: 120, diesel: true, h: 1.6 }, etrieb: { art: 'regio', name: 'Elektrotriebzug', v: 36, l: 72, wagen: 4, plaetze: 220, h: 3 }, sbahn: { art: 'regio', name: 'S-Bahn', die: true, v: 32, l: 68, wagen: 4, plaetze: 190, h: 2 }, dosto: { art: 'regio', name: 'Doppelstockzug', v: 38, l: 127, wagen: 5, plaetze: 480, h: 2.4 }, doppel: { art: 'regio', name: 'Regionalzug in Doppeltraktion', v: 33, l: 144, wagen: 8, plaetze: 440, h: 0.9 },
  ice: { art: 'fern', name: 'ICE', plaetze: 460, h: 3 }, icelang: { art: 'fern', name: 'langer ICE', v: 45, l: 312, wagen: 12, plaetze: 830, h: 1.6 }, ic: { art: 'fern', name: 'IC mit Lok', v: 40, l: 212, wagen: 8, plaetze: 470, h: 1.6 }, ic2: { art: 'fern', name: 'Doppelstock-IC', v: 38, l: 154, wagen: 6, plaetze: 470, h: 1.4 }, privat: { art: 'fern', name: 'privater Fernzug', v: 40, l: 206, wagen: 8, plaetze: 620, h: 0.8 }, nacht: { art: 'fern', name: 'Nachtzug', v: 34, l: 316, wagen: 12, plaetze: 350, h: 1.4, nachts: true },
  gemischt: { art: 'gueter', h: 3 }, container: { art: 'gueter', name: 'Containerzug', v: 25, l: 338, wagen: 17, h: 2.4 }, kessel: { art: 'gueter', name: 'Kesselwagenzug', v: 22, l: 264, wagen: 16, h: 1.6 }, schuett: { art: 'gueter', name: 'Schüttgutzug', v: 21, l: 240, wagen: 17, h: 1.2 }, autozug: { art: 'gueter', name: 'Autozug', v: 25, l: 298, wagen: 12, h: 1 }, lok: { art: 'gueter', name: 'einzelne Lok', v: 26, l: 19, wagen: 1, h: 0.8 },
  bau: { art: 'gueter', name: 'Bauzug', v: 18, l: 132, wagen: 8, diesel: true, h: 0.5 }, stopf: { art: 'gueter', name: 'Gleisstopfmaschine', v: 16, l: 34, wagen: 2, diesel: true, h: 0.35 }, oberbau: { art: 'gueter', name: 'Oberleitungs-Wartungswagen', v: 20, l: 22, wagen: 1, diesel: true, h: 0.35 },
};
export const zugArt = (z) => ({ ...ZUGART[z.art], ...ZUGTYP[z.typ] });
/** Bauart zufaellig waehlen, passend zur Uhrzeit */
export const waehleZugtyp = (art, stunde, x) => { const nacht = stunde < 5.5 || stunde > 21.5, L = Object.entries(ZUGTYP).filter(([, q]) => q.art === art && (!q.nachts || nacht)); let n = x * L.reduce((s, [, q]) => s + q.h * (q.nachts ? 3 : 1), 0); for (const [k, q] of L) if ((n -= q.h * (q.nachts ? 3 : 1)) <= 0) return k; return L.at(-1)[0]; };
const NETZ = new WeakMap(), nah = (a, b) => Math.abs(a[0] - b[0]) < 0.6 && Math.abs(a[1] - b[1]) < 0.6;
/** Kurze Gleisstuecke aus OpenStreetMap zu langen Strecken verbinden, an Weichen moeglichst geradeaus */
function strecken(L) {
  const T = L.map((l) => l.pkt.map((q) => [q[0], q[1]])).filter((P) => P.length > 1), aus = []; const wi = (a, b) => Math.atan2(b[1] - a[1], b[0] - a[0]), diff = (a, b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));
  while (T.length) { let P = T.shift(); for (let seite = 0; seite < 2; seite++) { for (let n = 0; n < 4000; n++) { const e = P.at(-1), w = wi(P.at(-2), e); let b = -1, um = false, bw = 0.5; for (let i = 0; i < T.length; i++) { const Q = T[i]; if (nah(Q[0], e)) { const d = diff(wi(Q[0], Q[1]), w); if (d < bw) { bw = d; b = i; um = false; } } if (nah(Q.at(-1), e)) { const d = diff(wi(Q.at(-1), Q.at(-2)), w); if (d < bw) { bw = d; b = i; um = true; } } } if (b < 0) break; const Q = T.splice(b, 1)[0]; if (um) Q.reverse(); P.push(...Q.slice(1)); } P.reverse(); } if (P[0][0] > P.at(-1)[0]) P.reverse(); aus.push(P); }
  return aus;
}
export const zugverkehr = {
  /** Eigener Zufall der Bahn, damit andere Ablaeufe gleich bleiben */
  _rz() { return this._bahnZufall ||= zufall(this.seed + 4409 + Math.floor(this.t)); },
  /** Strecken, Uebergaenge und Halte der Karte, einmal berechnet */
  zugNetz() {
    const k = this.karte; let N = NETZ.get(k); if (N) return N; const G = strecken(k.linien.filter((l) => l.typ === 'gleis' && !l.tram)).map((pkt) => ({ pkt, l: laenge(pkt) })), lang = Math.max(0, ...G.map((g) => g.l)); N = { gleise: G.filter((g) => g.l > Math.max(700, lang * 0.45)).sort((a, b) => b.l - a.l).slice(0, 6), alle: G, frei: null, bue: [], halte: [] }; NETZ.set(k, N);
    if (k.fahrwege) { N.gleise = k.fahrwege.map((f) => ({ ...f, l: laenge(f.pkt) })); N.frei = true; }
    const roh = []; if (k.quelle !== 'osm' || k.bahnuebergaenge) for (const s of k.strassen) { if (s.bruecke || s.typ === 'autobahn' || s.typ === 'weg') continue; for (let i = 1; i < s.pkt.length; i++) { const a = s.pkt[i - 1], b = s.pkt[i], dx = b[0] - a[0], dy = b[1] - a[1]; G.forEach((g) => { for (let j = 1; j < g.pkt.length; j++) { const p = g.pkt[j - 1], q = g.pkt[j]; if (Math.min(p[0], q[0]) > Math.max(a[0], b[0]) || Math.max(p[0], q[0]) < Math.min(a[0], b[0]) || Math.min(p[1], q[1]) > Math.max(a[1], b[1]) || Math.max(p[1], q[1]) < Math.min(a[1], b[1])) continue; const ex = q[0] - p[0], ey = q[1] - p[1], n = dx * ey - dy * ex; if (Math.abs(n) < 1e-6) continue; const t = ((p[0] - a[0]) * ey - (p[1] - a[1]) * ex) / n, v = ((p[0] - a[0]) * dy - (p[1] - a[1]) * dx) / n; if (t < 0 || t > 1 || v < 0 || v > 1) continue; roh.push({ x: a[0] + dx * t, y: a[1] + dy * t, w: Math.atan2(dy, dx), gw: Math.atan2(ey, ex), name: s.name || 'Bahnübergang', typ: s.typ }); } }); } }
    for (const q of roh) { if (k.quelle === 'osm' && !k.bahnuebergaenge.some((b) => abst(b, [q.x, q.y]) < 25)) continue; const b = N.bue.find((o) => abst([o.x, o.y], [q.x, q.y]) < 30); if (b) { b.P.push([q.x, q.y]); continue; } N.bue.push({ id: 'u' + N.bue.length, x: q.x, y: q.y, w: q.w, gw: q.gw, name: q.name, br: { haupt: 9, neben: 7.5, wohn: 6 }[q.typ] || 4.5, P: [[q.x, q.y]] }); }
    for (const b of N.bue) { [b.x, b.y] = mitte(b.P); b.t = Math.max(3, ...b.P.map((p) => abst(p, [b.x, b.y]) + 3)); b.s = N.gleise.map((g) => { const f = this._aufGleis(g, b.x, b.y); return f && f[1] < 14 ? f[0] : null; }); }
    for (const g of k.gebaeude) if (g.typ === 'bahnhof') { const m = mitte(g.pkt), s = N.gleise.map((q) => { const f = this._aufGleis(q, m[0], m[1]); return f && f[1] < 90 ? f[0] : null; }); if (s.some((q) => q !== null)) N.halte.push({ name: g.name || 'Bahnhof', x: m[0], y: m[1], s }); } return N;
  },
  _aufGleis(g, x, y) { let acc = 0, b = null; for (let i = 1; i < g.pkt.length; i++) { const p = g.pkt[i - 1], q = g.pkt[i], l = abst(p, q); if (Math.min(Math.abs(p[0] - x), Math.abs(q[0] - x)) < 400 + l) { const r = aufStrecke(x, y, p, q); if (!b || r[3] < b[1]) b = [acc + r[2] * l, r[3]]; } acc += l; } return b; },
  /** Gleisabschnitte, auf denen gerade nichts fahren darf oder nur auf Sicht */
  gleisLagen() { const N = this.zugNetz(), aus = []; for (const l of Object.values(this.L)) { if (!l.gleis || l.zug || l.status === 'beendet') continue; for (let i = 0; i < N.gleise.length; i++) { const f = this._aufGleis(N.gleise[i], l.x, l.y); if (f && f[1] < 45) aus.push({ gi: i, s: f[0], r: (l.radius || 12) + 70, zu: ['gesperrt', 'geerdet'].includes(l.gleis.st), l }); } } return aus; },

  /* ---------- Zuege ---------- */
  zugTick() {
    if (this.planung || this.ohneBahn || this.szenario?.anleitung) return; const N = this.zugNetz(); if (this.t % 5 < 1) { this.gleisTick(); this.amtTick(); } if (!N.gleise.length) return; const Z = this.zuege ||= []; this.naechsterZug ??= this.t + 40 + this.rp() * 120;
    if (this.t >= this.naechsterZug) { const h = this.stunde; this.naechsterZug = this.t + (150 + this.rp() * 260) * (h < 5 || h > 23 ? 2 : (h > 6 && h < 9) || (h > 15 && h < 19) ? 0.8 : 1) / (this.real ? 0.6 : 1); if (Z.filter((z) => z.stand > 60).length < 5) this.neuerZug(); /* bei vielen stehenden Zuegen haelt die Bahn weitere vorher zurueck */ }
    const G = this.gleisLagen(); for (const z of Z) this.fahreZug(z, G, 1); this.zuege = Z.filter((z) => !z.fertig); this.schrankenTick(N);
  },
  neuerZug(art, typ) {
    const F = this.zugNetz(); if (F.frei) { const Z = this.zuege ||= [], x = this.rp(); art ||= this.stunde < 5 || this.stunde > 22.5 ? (x < 0.3 ? 'regio' : x < 0.86 ? 'gueter' : 'fern') : x < 0.66 ? 'regio' : x < 0.84 ? 'gueter' : 'fern'; typ ||= waehleZugtyp(art, this.stunde, this._rz()()); const A = zugArt({ art, typ }), L = F.gleise.map((g, i) => ({ g, i })).filter(({ g, i }) => g.art.includes(art) && !(g.einzeln && Z.some((z) => F.gleise[z.gi].einzeln === g.einzeln)) && !Z.some((z) => (z.gi === i || F.gleise[z.gi].r === g.r) && z.weg < 900 + z.l)); if (!L.length) return null; const { g, i } = L[Math.floor(this.rp() * L.length)], z = { id: this.id('z'), art, typ, gi: i, r: g.r, weg: 0, v: A.v * 0.7, l: A.l, halte: [] };
      if (art !== 'gueter') for (const h of F.halte) if (h.s[i] !== null && (art !== 'fern' || /haupt/i.test(h.name))) z.halte.push(Math.round((g.r > 0 ? h.s[i] : g.l - h.s[i]) + z.l / 2)); z.halte.sort((a, b) => a - b); Z.push(z); return z; }
    const N = this.zugNetz(), n = Math.min(2, N.gleise.length), i = Math.floor(this.rp() * n), r = i ? 1 : -1, x = this.rp(); art ||= x < 0.62 ? 'regio' : x < 0.8 ? 'gueter' : 'fern'; typ ||= waehleZugtyp(art, this.stunde, this._rz()()); const A = zugArt({ art, typ }); if ((this.zuege || []).some((z) => z.gi === i && z.weg < 900)) return null; const g = N.gleise[i], z = { id: this.id('z'), art, typ, gi: i, r, weg: 0, v: A.v * 0.7, l: A.l, halte: [] };
    for (const h of N.halte) { if (h.s[i] === null || art === 'gueter' || (art === 'fern' && !/bahnhof/i.test(h.name))) continue; z.halte.push(Math.round((r > 0 ? h.s[i] : g.l - h.s[i]) + z.l / 2)); } z.halte.sort((a, b) => a - b); (this.zuege ||= []).push(z); return z;
  },
  /** weg: Strecke der Zugspitze seit der Einfahrt */
  fahreZug(z, G, dt) {
    const g = this.zugNetz().gleise[z.gi]; if (!g) { z.fertig = true; return; } let ziel = Math.min(zugArt(z).v, this.stoerTempo ? this.stoerTempo(z) : 99); const brems = (d, v = 0) => { ziel = Math.min(ziel, d <= 0.5 ? v : Math.sqrt(v * v + 2 * 0.75 * d)); };
    if (z.steht > this.t) { z.v = 0; return; } while (z.halte.length && z.halte[0] < z.weg - 3) z.halte.shift(); if (z.halte.length) { const d = z.halte[0] - z.weg; brems(d); if (d < 1.5 && z.v < 1.5) { z.halte.shift(); z.steht = this.t + 28 + this.rp() * 25; z.v = 0; return; } }
    z.wartet = null; for (const q of G) { if (q.gi !== z.gi) continue; const s = z.r > 0 ? q.s : g.l - q.s, a = s - q.r - 60 - z.weg, e = s + q.r + z.l - z.weg; if (e < 0) continue; if (q.zu) { if (a > -20) { brems(Math.max(0, a)); if (a < 900) z.wartet = q.l.id; } } else if (q.l.eintreffen || q.l.gleis.st === 'angefragt') { if (a > 0) brems(a, 6); else ziel = Math.min(ziel, 6); } }
    for (const o of this.zuege) if (o !== z && o.gi === z.gi && o.weg > z.weg) brems(Math.max(0, o.weg - o.l - 220 - z.weg));
    if (g.r) for (const o of this.zuege) if (o !== z && o.gi !== z.gi) { /* gemeinsamer Abschnitt mit einem Zug auf einem anderen Fahrweg */ const p = this.zugPunkt(o, o.l); if (!p) continue; const f = this._aufGleis(g, p[0], p[1]); if (!f || f[1] > 2.2) continue; const a = (z.r > 0 ? f[0] : g.l - f[0]) - z.weg; if (a > 0 && a < 1500) brems(Math.max(0, a - 160)); }
    z.v += Math.max(-1.1 * dt, Math.min(0.45 * dt, ziel - z.v)); if (ziel < 0.6 && z.v < 0.8) z.v = 0; z.weg += Math.max(0, z.v) * dt; if (z.weg > g.l + z.l) z.fertig = true;
  },
  /** Punkt und Richtung auf dem Gleis, d Meter hinter der Spitze */
  zugPunkt(z, d) { const g = this.zugNetz().gleise[z.gi], s = z.weg - d; if (s < 0 || s > g.l) return null; const p = punktAuf(g.pkt, z.r > 0 ? s : g.l - s); return [p[0], p[1], z.r > 0 ? p[2] : p[2] + Math.PI]; },

  /* ---------- Bahnuebergaenge ---------- */
  schrankenTick(N) {
    const B = this.schranken ||= {}; for (const b of N.bue) {
      let zu = false; for (const z of this.zuege) { const s0 = b.s[z.gi]; if (s0 === null || s0 === undefined) continue; const s = z.r > 0 ? s0 : N.gleise[z.gi].l - s0, d = s - z.weg; if (d < -(z.l + 14)) continue; if (z.steht > this.t && d > 30 && z.steht - this.t > 14) continue; if (d < 45 + z.v * 27) zu = true; }
      const def = Object.values(this.L).some((l) => l.typ === 'h215' && l.bue === b.id && l.status !== 'beendet' && !l.arbeit?.fertig); const q = B[b.id]; if (zu || def) { if (!q) B[b.id] = { seit: this.t, def }; else { q.def = def; q.bis = null; } } else if (q) { q.bis ??= this.t + 5; if (this.t > q.bis) delete B[b.id]; }
    }
  },
  /** 0 offen, 1 geschlossen; die Schranke braucht einige Sekunden */
  schrankeZu(id) { const q = this.schranken?.[id]; if (!q) return 0; return q.bis ? Math.max(0, (q.bis - this.t) / 5) : Math.min(1, Math.max(0, (this.t - q.seit - 4) / 5)); },
  /** Uebergaenge entlang einer Fahrstrecke, wird mit dem Fahrplan abgelegt */
  legeSchranken(w) { w.bue = []; for (const b of this.zugNetz().bue) for (let i = 1; i < w.pkt.length; i++) { const p = w.pkt[i - 1], q = w.pkt[i]; if (Math.min(p[0], q[0]) > b.x + 9 || Math.max(p[0], q[0]) < b.x - 9 || Math.min(p[1], q[1]) > b.y + 9 || Math.max(p[1], q[1]) < b.y - 9) continue; const r = aufStrecke(b.x, b.y, p, q); if (r[3] < 6) { w.bue.push([w.ab[i - 1] + r[2] * abst(p, q), b.id]); break; } } w.bue.sort((a, b) => a[0] - b[0]); },
  schrankenHalt(f, w, s, v) {
    while (w.bue?.length && w.bue[0][0] < s - 2) { w.bue.shift(); f.bueSeit = null; } if (!w.bue?.length) return v; const [ziel, id] = w.bue[0], q = this.schranken?.[id]; if (!q || q.bis) { if (f.bueSeit) { f.bueSeit = null; } return v; } const b = this.zugNetz().bue.find((o) => o.id === id), d = ziel - s - b.t - 6; if (d > 130 || d < -4) return v; v = Math.min(v, d <= 0.4 ? 0 : Math.sqrt(5 * d)); if (v < 0.6) { w.steht = true;
      if (!f.bueSeit) { f.bueSeit = this.t; if ([3, 7].includes(f.status) && !f.extern) this.sprich(f.ruf, `Stehen vor der geschlossenen Schranke, ${b.name}. ${q.def ? 'Kein Zug zu sehen, die Schranke öffnet nicht.' : 'Eintreffen verzögert sich.'}`, { prio: 1, x: f.x, y: f.y, lage: f.lage }); } const l = this.L[f.lage]; if (l) l.schrankeZeit = (l.schrankeZeit || 0) + 1;
      if (q.def && this.t - f.bueSeit > 25) { f.bueSeit = null; w.bue.shift(); if (!f.bueFrei) this.sprich(f.ruf, 'Fahrdienstleiter bestätigt: kein Zug auf der Strecke. Wir umfahren die Halbschranke im Schritttempo.', { prio: 1, lage: f.lage }); } } return v;
  },

  /* ---------- Einsaetze an der Strecke ---------- */
  gleisTick() {
    for (const l of Object.values(this.L)) { const Q = l.gleis; if (!Q || l.status === 'beendet' || l.alarmZeit == null) continue; const war = this.anfragen.some((a) => a.lage === l.id);
      if (Q.st === 'frei' && !Q.gefragt) { Q.gefragt = this.t; const f = this.F[l.erste]; this.anfrage({ von: l.eintreffen ? f?.ruf || 'Einsatzstelle' : 'Leitstelle', titel: 'Gleissperrung', lage: l.id, dringend: true, text: l.eintreffen ? 'Wir stehen direkt am Gleis, es kann jederzeit ein Zug kommen. Bitte Strecke sperren lassen und den Notfallmanager der Bahn anfordern.' : 'Einsatzort ist der Gleisbereich. Bevor jemand das Gleis betritt, muss die Strecke gesperrt sein. Bitte Strecke sperren lassen und den Notfallmanager der Bahn anfordern.', optionen: [{ text: 'Strecke sperren lassen und Notfallmanager anfordern', funk: 'Sperrung läuft über den Fahrdienstleiter. Abstand halten, bis sie bestätigt ist', tu: 'sperreGleis', a: [l.id], lob: 3 }, { text: 'Nur Sicherungsposten aufstellen', funk: 'Sicherungsposten in beide Richtungen aufstellen', tu: 'gleisPosten', a: [l.id], lob: -3 }], frist: 60, standard: 0 }); }
      if (Q.st === 'gesperrt' && l.eintreffen && !Q.zustand && !war && this.t - l.eintreffen > this.D(120) && this.mikro > 1) { Q.zustand = this.t; const zug = (l.objekte || []).some((o) => o.typ === 'waggon'), ol = l.typ === 'h202' || (zug && l.manv), leck = zug && this.rp() < 0.5; this.anfrage({ von: 'Notfallmanager der Bahn', titel: 'Zustand am Gleis', lage: l.id, text: `Bin auf der Anfahrt und brauche eine Rückmeldung: Ist die Oberleitung beschädigt, und treten an ${zug ? 'Lok oder Wagen' : 'der Strecke'} Betriebsstoffe aus?`, optionen: [{ text: `${ol ? 'Oberleitung beschädigt, Bereich abgesperrt' : 'Oberleitung äußerlich unbeschädigt'}, ${leck ? 'Diesel läuft aus, wir fangen auf' : 'keine Betriebsstoffe'}`, funk: `${ol ? 'Oberleitung ist beschädigt, Abstand zehn Meter eingehalten' : 'Oberleitung äußerlich in Ordnung, Abstand anderthalb Meter'}. ${leck ? 'Diesel tritt aus, wird aufgefangen' : 'Kein Austritt von Betriebsstoffen'}`, tu: 'gleisGeprueft', a: [l.id], lob: 2 }, { text: 'Dafür ist jetzt keine Zeit', funk: 'Rückmeldung folgt später', lob: -1 }], frist: 100, standard: 0 }); }
      if (Q.st === 'gesperrt' && !Q.nfm && !(l.extern?.notfallmanager > this.t) && !l.extern?.notfallmanager) this.fordereExtern('notfallmanager', l.id);
    }
  },
  /** Zustaendigkeiten: Bundespolizei auf Bahngelaende, Veterinaeramt bei Tieren, Zoll bei Waren und Tiertransporten */
  amtTick() {
    if (this.mikro < 2) return; const N = this.zugNetz(); for (const l of Object.values(this.L)) {
      if (l.status !== 'aktiv' || !l.eintreffen || l.amt || !(l.erkundet >= 0.99) || ['sanfall', 'wachdienst', 'kats', 'rd'].includes(l.art) || this.anfragen.some((a) => a.lage === l.id)) continue; const f = this.F[l.erste], von = f?.ruf || 'Einsatzstelle';
      if (l.tiere && !l.extern?.veterinaer) { l.amt = this.t; this.anfrage({ von, titel: 'Tiere', lage: l.id, text: 'Hier sind Tiere betroffen. Über Behandlung, Transport und Unterbringung entscheidet das Veterinäramt. Sollen wir es verständigen?', optionen: [{ text: 'Veterinäramt verständigen', funk: 'Amtstierarzt ist verständigt', tu: 'fordereExtern', a: ['veterinaer', l.id], lob: 2 }, { text: 'Ohne Amtstierarzt weitermachen', funk: 'Zunächst mit eigenen Mitteln', lob: -1 }], frist: 120, standard: 0 }); continue; }
      const h = N.halte.find((q) => Math.hypot(q.x - l.x, q.y - l.y) < 130); if (!(h || l.gleis) || Object.values(this.F).some((q) => q.lage === l.id && q.typ === 'BPOL')) continue; const v = this.verfuegbar('BPOL')[0]; l.amt = this.t; if (!v) continue;
      this.anfrage({ von, titel: 'Zuständigkeit', lage: l.id, text: `Wir sind ${h ? 'am ' + h.name : 'auf Bahngelände'}. Dort ist die Bundespolizei zuständig, sie kennt Anlagen und Ansprechpartner.`, optionen: [{ text: `${v.ruf} dazuholen`, funk: 'Bundespolizei kommt zur Einsatzstelle', tu: 'alarmiere', a: [[v.id], l.id], lob: 2 }, { text: 'Die Landespolizei übernimmt', funk: 'Wir arbeiten mit der Landespolizei weiter', lob: 0 }], frist: 120, standard: 0 });
    }
  },
  sperreGleis(lid) { const l = this.L[lid]; if (!l?.gleis || l.gleis.st !== 'frei') return; l.gleis.st = 'angefragt'; this.plane(this.D(170), { tu: 'gleisGesperrt', a: [lid] }); this.fordereExtern('notfallmanager', lid); this.melde('stand'); },
  gleisGeprueft(lid) { const l = this.L[lid]; if (l?.gleis) l.gleis.geprueft = true; },
  gleisPosten(lid) { const l = this.L[lid]; if (l?.gleis) l.gleis.posten = true; },
  gleisGesperrt(lid) { const l = this.L[lid]; if (!l?.gleis || l.status === 'beendet' || l.gleis.st === 'geerdet') return; l.gleis.st = 'gesperrt'; this.sprich('Leitstelle', 'Fahrdienstleiter bestätigt: Strecke ist in beide Richtungen gesperrt, Züge werden zurückgehalten. Oberleitung gilt weiter als spannungsführend, Abstand 1,5 Meter.', { rolle: 'lst', prio: 3, lage: lid, x: l.x, y: l.y }); this.melde('stand'); },
  gleisGeerdet(l, ruf) { if (!l?.gleis) return; l.gleis.st = 'geerdet'; l.gleis.nfm = this.t; this.sprich(ruf, 'Oberleitung ist abgeschaltet und an beiden Seiten geerdet. Der Gleisbereich ist freigegeben, ihr könnt ohne Einschränkung arbeiten.', { prio: 3, x: l.x, y: l.y, lage: l.id }); this.melde('stand'); },
  /** Ohne bestaetigte Sperrung und Erdung geht es nur mit Abstand voran, bei einem nahen Zug gar nicht */
  gleisBremse(l) { const Q = l.gleis; if (!Q || Q.st === 'geerdet') return 1; if (Q.st === 'gesperrt') return 1.3; return (this.zuege || []).some((z) => { const p = this.zugPunkt(z, 0) || this.zugPunkt(z, z.l); return p && z.v > 1 && Math.hypot(p[0] - l.x, p[1] - l.y) < 260; }) ? 3.5 : Q.posten ? 1.7 : 1.5; },
};
