// Fuehrungsfunktionen: Wer fuehrt, traegt eine Funktionsweste und steht dort, wo er fuehrt. Der erste Fuehrungstrupp besetzt
// die Einsatzleitung, die uebrigen leiten den Behandlungsplatz und die Einsatzabschnitte. Ein ELW 2 faehrt seine Seiten aus,
// Stab und Disponenten arbeiten dann im Fahrzeug. Westenfarben sind regional verschieden, hier gilt eine verbreitete Form.
import { TYPEN } from '../data/fahrzeuge.js';
const OHNE = ['sanfall', 'wachdienst', 'rd', 'kats'];
/** Runde der Leitung durch den Behandlungsplatz: vom Fuehrungsplatz zu den Bereichen und zurueck */
const RUNDE = [[-24.9, -8.4, 55, 'Leitung BHP'], [-14, -1.8, 14, 'Rundgang SK I'], [0, 1.8, 12, 'Rundgang SK III'], [14, -1.8, 12, 'Rundgang SK IV'], [22, 1.4, 16, 'Abstimmung an der Ausgangssichtung'], [-14, 1.8, 12, 'Rundgang SK II']];
/** ELW 2 in Fahrzeugkoordinaten: vorn Disponenten, hinten Stab. [u, v, Blick] */
export const ELW2 = { l0: -4.6, l1: 2.9, b: 2.45, trenn: 0.2, dispo: [[0.85, -1.75, -1.57], [2.05, -1.75, -1.57], [0.85, 1.75, 1.57], [2.05, 1.75, 1.57]], stab: [[-3.5, -1.35, 1.57], [-2.4, -1.35, 1.57], [-1.3, -1.35, 1.57], [-3.5, 1.35, -1.57], [-2.4, 1.35, -1.57], [-1.3, 1.35, -1.57]], chef: [-0.35, 0, 3.14] };
export const funktionen = {
  /** Funktion eines Trupps fuer Weste, Beschriftung und Funk. null heisst: keine Fuehrungsfunktion */
  funktionVon(t) {
    const a = t.auf, f = t.fz && this.F[t.fz], l = this.L[t.lage]; if (a?.art === 'leiten') return { name: a.titel, farbe: 'weiss' }; if (a?.art === 'meldekopf') return { name: 'Meldekopf', farbe: 'weiss' }; if (a?.art === 'fuehren') return l?.elT === t.id || !l?.elT ? { name: this.S[a.stelle]?.typ === 'eal' ? 'Abschnittsleitung' : 'Einsatzleitung', farbe: 'gelb' } : { name: 'Führungsstab', farbe: 'gruen' };
    if (f?.typ === 'LNA') return { name: 'LNA', farbe: 'orange' }; if (f?.typ === 'ORGL') return { name: 'OrgL', farbe: 'orange' }; if (t.art !== 'fuehr') return null; return this.dienst(f || { typ: 'ELW1' }) === 'fw' ? { name: f?.typ === 'ELW2' ? 'Führungsstab' : 'Zugführung', farbe: f?.typ === 'ELW2' ? 'gruen' : 'rot' } : { name: 'Führung', farbe: 'rot' };
  },
  elwOffen(l) { return Object.values(this.F).find((f) => f.lage === l.id && f.typ === 'ELW2' && f.status === 4 && !f.weg && f.aus >= 1) || null; },
  /** Platz im ELW 2 in Weltkoordinaten */
  elwOrt(f, u, v) { const c = Math.cos(f.w), s = Math.sin(f.w); return [f.x + u * c - v * s, f.y + u * s + v * c]; },
  fuehrenBedarf(l, s, add) {
    const elw = this.elwOffen(l), da = this.arbeitend('fuehren', 'stelle', s.id); const tu = (i) => () => { if (elw && s.typ === 'el') { const q = i ? ELW2.stab[(i * 2) % 6] : ELW2.chef; return { art: 'fuehren', stelle: s.id, elw: elw.id, s: [{ g: this.elwOrt(elw, 3.4, 2.9) }, { g: this.elwOrt(elw, q[0], q[1]), direkt: true }, { dauer: 1, txt: i ? 'Stabsarbeit im ELW 2' : 'Einsatzleitung im ELW 2' }] }; } return { art: 'fuehren', stelle: s.id, s: [{ g: { s: s.id, u: this.r.zw(-3, 3), v: s.elFz ? 3.7 : 3 } }, { dauer: 1, txt: 'Führung' }] }; };
    const andere = Object.values(this.F).some((f) => f.lage === l.id && f.typ !== 'ORGL' && f.status === 4 && f.trupps.some((i) => this.T[i].art === 'fuehr')); const n = elw && s.typ === 'el' ? 5 : 2; for (let i = da; i < n; i++) add({ prio: i ? 8.2 : 10, x: s.x, y: s.y, wer: ['fuehr'], max: 1, nur: (t) => i > 2 ? t.fz === elw.id : i || !andere || this.F[t.fz]?.typ !== 'ORGL', tu: tu(i) }, 'fuehren', s.id);
  },
  /** Leitungsfunktionen, die ein eigener Kopf ausfuellt */
  leitBedarf(l, S, add) {
    for (const s of S) if (s.typ === 'bhp' && s.status === 'ok') { const n = 1 - this.arbeitend('leiten', 'stelle', s.id), spaet = this.t - (s.fertig || 0) > this.D(150); add({ prio: 9.6, x: s.x, y: s.y, wer: spaet ? ['fuehr', 'san'] : ['fuehr'], max: n, nur: (t) => t.art === 'fuehr' ? spaet || TYPEN[this.F[t.fz]?.typ]?.org !== 'fw' : t.n > 1, tu: () => ({ art: 'leiten', stelle: s.id, titel: 'Leitung BHP', s: [...RUNDE.flatMap(([u, v, w, txt]) => [{ g: { s: s.id, u, v } }, { w: w / (this.real ? 1 : 0.35), txt }]), { f: 'leitRunde' }] }) }, 'leiten', s.id); }
    if (!l.besprechung) for (const e of l.ea || []) { const f = e.leiter && this.F[e.leiter]; if (!f || f.lage !== l.id || f.status !== 4 || f.weg || f.typ === 'ELW2') continue; const [x, y] = this.eaPosten(l, e); add({ prio: 9.4, x, y, wer: ['fuehr', 'arzt'], max: 1 - this.arbeitend('leiten', 'eaId', e.id), nur: (t) => t.fz === f.id, tu: () => ({ art: 'leiten', eaId: e.id, titel: `Leitung EA ${e.nr} ${e.name}`, s: [[0, 0, 60], [6, 3, 25], [-5, 4, 25]].flatMap(([u, v, w]) => [{ g: this.gel.frei(x + u, y + v, 14) }, { w: w / (this.real ? 1 : 0.35), txt: `führt ${e.name}` }]).concat({ f: 'leitRunde' }) }) }, 'leiten'); }
  },
  f_leitRunde(t) { t.auf.i = 0; },
  /** Standort der Abschnittsleitung: am Schwerpunkt des Abschnitts, ausserhalb der Gefahr */
  eaPosten(l, e) {
    if (e.pkt) return this.eaMitte(e, l); const S = this.stellenVon(l.id), s = e.auftrag === 'med' ? S.find((q) => q.typ === 'bhp') || S.find((q) => q.typ === 'pa') || S.find((q) => q.typ === 'triage') : e.auftrag === 'transport' ? S.find((q) => q.typ === 'rmhp') : e.auftrag === 'betreuung' ? S.find((q) => ['betreuung', 'unterkunft'].includes(q.typ)) : null; if (s) return this.lokal(s, s.typ === 'bhp' ? -31 : -11, s.typ === 'bhp' ? -6 : -6); const f = this.F[l.erste] || this.F[e.leiter]; const w = f ? Math.atan2(f.y - l.y, f.x - l.x) : 0, R = Math.max((l.radius || 14) + 9, l.abstand || 0); return this.gel.frei(l.x + Math.cos(w + e.nr * 0.35) * R, l.y + Math.sin(w + e.nr * 0.35) * R, 24);
  },
  funktionTick() {
    for (const f of Object.values(this.F)) if (f.typ === 'ELW2') { const auf = f.status === 4 && !f.weg && !f.sammelt && this.L[f.lage] && !this.inBereitstellung(f); if (auf) f.aus = Math.min(1, (f.aus || 0) + 1 / this.D(150)); else if (f.aus) f.aus = f.weg ? 0 : Math.max(0, f.aus - 0.2); }
    if (this.t % 5 >= 1) return; for (const l of Object.values(this.L)) { if (l.status !== 'aktiv' || OHNE.includes(l.art)) continue; this.fuehrerOrdnen(l); if (this.t % 10 < 1) this.abschnittTick(l); }
  },
  /** Einsatzleiter festhalten; wer im Stab ueberzaehlig ist, uebernimmt offene Leitungsposten */
  fuehrerOrdnen(l) {
    if (l.besprechung) return;
    const F = Object.values(this.T).filter((t) => t.lage === l.id && !t.im && t.auf?.art === 'fuehren' && t.auf.s[t.auf.i]?.dauer); if (this.T[l.elT]?.auf?.art !== 'fuehren') l.elT = null; if (!l.elT && F.length) l.elT = (F.find((t) => this.F[t.fz]?.typ === 'ELW1') || F[0]).id; const elw = this.elwOffen(l);
    if (elw) for (const t of F) if (this.S[t.auf.stelle]?.typ === 'el' && t.auf.elw !== elw.id) { this.brich(t); return; } if (!elw) for (const t of F) if (t.auf.elw) { this.brich(t); return; }
    for (const e of l.ea || []) { const t = F.find((q) => q.fz === e.leiter && q.id !== l.elT); if (t) { this.brich(t); return; } } for (const t of Object.values(this.T)) if (t.auf?.eaId && t.lage === l.id && !l.ea?.some((e) => e.id === t.auf.eaId && e.leiter === t.fz)) this.brich(t);
    const b = Object.values(this.S).find((s) => s.lage === l.id && s.typ === 'bhp' && s.status === 'ok' && !this.arbeitend('leiten', 'stelle', s.id)); if (b) { const t = F.find((q) => q.id !== l.elT && TYPEN[this.F[q.fz]?.typ]?.org !== 'fw') || (this.t - (b.fertig || 0) > this.D(150) && F.find((q) => q.id !== l.elT && this.F[q.fz]?.typ !== 'ELW2')); if (t) this.brich(t); }
    // Leitet noch ein Sanitaetstrupp den Behandlungsplatz, loest ihn eine freie Fuehrungskraft ab
    const v = Object.values(this.T).find((t) => t.lage === l.id && t.auf?.art === 'leiten' && t.auf.stelle && t.art === 'san'); if (v && Object.values(this.T).some((t) => t.lage === l.id && !t.im && t.art === 'fuehr' && this.F[t.fz]?.typ !== 'ELW2' && ((!t.auf && !t.fest) || (t.auf?.art === 'fuehren' && t.id !== l.elT)))) this.brich(v);
  },
  /** Abschnitte nach dem, was vor Ort zu tun ist, mit freien Fuehrungskraeften */
  abschnittTick(l) {
    if (this.auto.abschnitte === false || this.mikro < 2) return; const A = Object.values(this.F).filter((f) => f.lage === l.id && f.status === 4 && !f.weg), hatEl = this.hat(l, 'el'); if (!hatEl) return; const elF = l.elT && this.T[l.elT]?.fz, vergeben = new Set((l.ea || []).map((e) => e.leiter)); for (const e of l.ea || []) if (e.leiter && this.F[e.leiter]?.lage !== l.id) e.leiter = null;
    const frei = A.filter((f) => f.id !== elF && f.typ !== 'ELW2' && !f.elStelle && !f.meldekopf && !vergeben.has(f.id) && this.kann(f, 'fuehrung') && this.dienst(f) !== 'pol' && f.trupps.some((i) => this.T[i].art === 'fuehr')); const nimm = (auf) => { const L = frei.filter((f) => auf === 'med' || auf === 'transport' ? this.dienst(f) === 'rd' : auf === 'betreuung' ? true : ['fw', 'thw'].includes(TYPEN[f.typ].org)); const f = L.find((q) => q.typ === 'ORGL') || L[0]; if (f) frei.splice(frei.indexOf(f), 1); return f; };
    for (const e of l.ea || []) if (!e.leiter) { const f = nimm(e.auftrag); if (f) { e.leiter = f.id; f.ea = e.nr; this.sprich(f.ruf, `Übernehme Führung Einsatzabschnitt ${e.nr}, ${e.name}.`, { prio: 1, lage: l.id }); } }
    const G = this.gefahren(l.id), P = this.patienten(l.id, (p) => p.zustand > 0 && !['klinik', 'entlassen', 'fz'].includes(p.ort)); const hat = (a) => l.ea?.some((e) => e.auftrag === a); const grund = { med: P.length > (hat('med') ? 0 : 4) && this.stellenVon(l.id).some((s) => ['pa', 'bhp', 'triage'].includes(s.typ)), brand: G.some((g) => g.typ === 'feuer'), th: P.some((p) => p.klemm > 0) };
    for (const e of l.ea || []) if (e.auto) { if (grund[e.auftrag]) e.ohne = null; else if ((e.ohne ??= this.t) < this.t - 90) { this.loeseAbschnitt(l.id, e.nr); this.sprich(this.el, `Einsatzabschnitt ${e.nr}, ${e.name}, ist aufgelöst.`, { an: 'alle', rolle: 'el', prio: 0, lage: l.id }); return; } }
    if (l.nKraefte < 7 || (l.ea || []).some((e) => !e.auto)) return; for (const auf of ['med', 'brand', 'th']) { if (!grund[auf] || l.ea?.some((e) => e.auftrag === auf)) continue; const f = nimm(auf); if (!f) continue; const e = this.bildeAbschnitt(l.id, { auftrag: auf }); if (!e) return; e.auto = true; e.leiter = f.id; f.ea = e.nr; this.sprich(f.ruf, `Übernehme Führung Einsatzabschnitt ${e.nr}, ${e.name}.`, { prio: 1, lage: l.id }); }
    for (const f of A) { if (f.ea || f.elStelle || f.meldekopf || f.id === elF || f.typ === 'ELW2' || this.dienst(f) === 'pol') continue; const E = l.ea || [], rd = this.dienst(f) === 'rd', e = rd ? E.find((q) => q.auftrag === 'med' && q.auto) : (this.kann(f, 'th') && !this.kann(f, 'loeschen') && E.find((q) => q.auftrag === 'th' && q.auto)) || E.find((q) => q.auftrag === 'brand' && q.auto) || E.find((q) => q.auftrag === 'th' && q.auto); if (e) f.ea = e.nr; }
  },
};
