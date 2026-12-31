// Innenangriff mit Atemschutzueberwachung. Grundsaetze nach FwDV 7: Druckkontrolle nach einem und zwei Dritteln der erwarteten
// Einsatzzeit, doppelte Luftmenge des Hinwegs fuer den Rueckweg, Sicherheitstrupp, Ruhepause danach. Verbrauch, Reserve und
// Suchzeit je Raum sind Annahmen.
import { flaeche } from '../karte/geo.js'; import { streu } from './streu.js';
export const VOLL = 300, REST = 55;
export const atemschutz = {
  /** Arbeitet der Trupp im verrauchten Gebaeude? */
  imInnenangriff(t) { const a = t.auf; if (!a || t.im || t.art !== 'fw' || a.art !== 'loeschen' || !a.s[a.i]?.dauer) return false; const g = this.G[a.gef]; return !!g && !g.aus && !g.frei && !!a.zelle && this.gel.wert(a.zelle[0], a.zelle[1]) === 9; },
  innenTrupps(lid) { return Object.values(this.T).filter((t) => t.pa && t.lage === lid); },
  sicherheitsTrupp(lid) { return Object.values(this.T).find((t) => t.auf?.art === 'sicherheit' && t.auf.lage === lid && t.auf.s[t.auf.i]?.dauer); },
  /** Ab diesem Druck geht es hinaus: Rueckweg doppelt so viel wie hinein, dazu die Reserve */
  rueckzugsDruck(t) { return Math.min(170, REST + 2 * (t.pa?.hin || 25)); },
  /** Verbleibende Zeit bis zum Rueckzug in Sekunden */
  paRest(t) { return Math.max(0, (t.pa.d - this.rueckzugsDruck(t)) / this.paVerbrauch(t)); },
  paVerbrauch(t) { const erf = this.truppLeute(t)[0]?.erf ?? 2; return VOLL / this.D(1980) * [1.25, 1.12, 1, 0.94][erf] * (this.L[t.lage]?.gelueftet ? 0.88 : 1); },
  paTick() {
    if (!this.leben) return; const je = {}; for (const id in this.T) {
      const t = this.T[id]; if (t.pa && (t.im || !t.auf || !['loeschen', 'paRaus'].includes(t.auf.art))) t.pa = null; if (!this.imInnenangriff(t)) { if (t.pa && t.auf?.art === 'paRaus') t.pa.d = Math.max(0, t.pa.d - this.paVerbrauch(t)); continue; }
      const l = this.L[t.lage]; if (!l) continue; if (!t.pa) { t.pa = { d: VOLL - Math.round(streu(id + this.t) * 12), hin: 14 + Math.round(streu(id + 'h') * 22), t0: Math.round(this.t), m: 0 }; t.pa.d0 = t.pa.d; t.pa.d -= t.pa.hin; const L = this.truppLeute(t); this.sprich(t.name, `${L.length ? L.map((q) => q.name.split(' ').at(-1)).join(' und ') + ' ' : 'Trupp '}unter Atemschutz angeschlossen, ${t.pa.d0} bar. Gehen zur Brandbekämpfung vor.`, { prio: 0, lage: l.id }); }
      (je[l.id] ||= []).push(t); const p = t.pa; p.d -= this.paVerbrauch(t); const raus = this.rueckzugsDruck(t), k = (p.d0 - p.hin - p.d) / Math.max(20, p.d0 - p.hin - raus); if (p.m < 2 && k > (p.m + 1) / 3) { p.m++; this.sprich(t.name, `Druckkontrolle: ${Math.round(p.d / 5) * 5} bar.`, { prio: 0, lage: l.id }); }
      if (p.d <= raus && !p.gefragt) { p.gefragt = true; if (this.auto.atemschutz !== false) this.paZurueck(id); else this.anfrage({ von: t.name, titel: 'Atemschutz', lage: l.id, dringend: true, text: `Behälterdruck ${Math.round(p.d)} bar. Für den Rückweg brauchen wir ${2 * p.hin} bar plus Reserve. Sollen wir raus?`, optionen: [{ text: 'Rückzug antreten', funk: 'Rückzug antreten', tu: 'paZurueck', a: [id], lob: 2 }, { text: 'Noch kurz weiter', funk: 'Noch kurz weiter', tu: 'paWeiter', a: [id], lob: -4 }], frist: 60, standard: 0 }); }
      if (p.d <= 12) this.paMayday(t, l);
    }
    for (const lid in this.L) {
      const l = this.L[lid], I = je[lid]; if (!I) { l.ohneSi = null; if (l.status !== 'beendet' && this.t % 5 < 1 && !this.innenTrupps(lid).length) for (const t of Object.values(this.T)) if (t.auf?.art === 'sicherheit' && t.auf.lage === lid && this.t - (t.auf.seit || 0) > 40) { t.auf = null; t.fest = false; } continue; }
      if (l.haus >= 0) { l.raeume ||= { n: Math.max(2, Math.min(16, Math.round(flaeche(this.karte.gebaeude[l.haus].pkt) / 26))), k: 0 }; const R = l.raeume; if (R.k < R.n) { R.k = Math.min(R.n, R.k + I.length / this.D(150) * (l.gelueftet ? 1.35 : 1)); if (R.k >= R.n) this.sprich(I[0].name, `Alle ${R.n} Räume abgesucht und als kontrolliert markiert.`, { prio: 1, x: l.x, y: l.y, lage: lid }); } }
      if (this.sicherheitsTrupp(lid)) { l.ohneSi = null; continue; } l.ohneSi ??= this.t; if (this.t - l.ohneSi > this.D(240) && !l.siGemahnt) { l.siGemahnt = true; this.wertung(-1, `${l.titel}: Innenangriff ohne Sicherheitstrupp`); this.sprich('Atemschutzüberwachung', 'Für den Innenangriff steht kein Sicherheitstrupp bereit. Bitte einen Trupp abstellen oder Kräfte nachfordern.', { prio: 3, dringend: true, x: l.x, y: l.y, lage: lid }); this.tipp('sitr', 'Sobald ein Trupp unter Atemschutz im Gebäude ist, muss ein zweiter ausgerüstet bereitstehen. Fordere ein weiteres Löschfahrzeug nach.'); }
    }
  },
  paBedarf(l, add) {
    if (!this.leben || !Object.values(this.T).some((t) => t.lage === l.id && t.auf?.art === 'loeschen' && t.auf.zelle && this.gel.wert(...t.auf.zelle) === 9)) return; const f = this.F[l.erste] || { x: l.x + 14, y: l.y + 14 };
    add({ prio: 8.9, x: f.x, y: f.y, egal: true, wer: ['fw'], kann: 'loeschen', nur: (t) => !(t.paRuhe > this.t), max: Object.values(this.T).filter((t) => t.lage === l.id && !t.im && t.art === 'fw').length < 2 ? 0 : 1 - this.arbeitend('sicherheit', 'lage', l.id), tu: () => ({ art: 'sicherheit', lage: l.id, seit: this.t, s: [{ g: this.gel.frei(f.x + (l.x - f.x) * 0.35, f.y + (l.y - f.y) * 0.35, 12) }, { dauer: 1, txt: 'Sicherheitstrupp, ausgerüstet in Bereitschaft' }] }) }, 'sicherheit');
  },
  paZurueck(tid) {
    const t = this.T[tid], p = t?.pa; if (!p) return; const f = this.F[t.fz]; this.brich(t); t.pa = p; t.fest = true; this.gib(t, { art: 'paRaus', s: [...(f ? [{ g: { f: f.id } }] : [{ g: this.gel.frei(t.x + 12, t.y + 12, 14) }]), { f: 'paAb' }, { w: 540, txt: 'Ruhepause, neue Flasche und saubere Kleidung' }] }); this.sprich(t.name, `Treten den Rückzug an, ${Math.round(p.d / 5) * 5} bar.`, { prio: 1, lage: t.lage });
  },
  f_paAb(t) { const d = t.pa?.d; t.pa = null; t.paRuhe = this.t + this.D(540); this.sprich(t.name, `Trupp ist draußen und vom Gerät${d ? `, Restdruck ${Math.round(d / 5) * 5} bar` : ''}.`, { prio: 0, lage: t.lage }); },
  paWeiter(tid) { const t = this.T[tid]; if (t?.pa) this.plane(this.D(420), { tu: 'paNochmal', a: [tid] }); }, paNochmal(tid) { const t = this.T[tid]; if (t?.pa) t.pa.gefragt = false; },
  /** Luft ist aus. Mit Sicherheitstrupp geht es glimpflich ab */
  paMayday(t, l) {
    const si = this.sicherheitsTrupp(l.id); this.sprich(t.name, 'Mayday, Mayday, Mayday! Luft geht aus, wir brauchen sofort Hilfe!', { prio: 3, dringend: true, x: t.x, y: t.y, lage: l.id }); const [p] = this.streue(l, si ? { 3: 1 } : { 1: 1 }, 'brand', { punkte: [[t.x, t.y]], streuung: 1 }); Object.assign(p, { entdeckt: true, kraft: true, klemm: 0, verschuettet: false }); const L = this.truppLeute(t); p.name = (L.at(-1)?.name || p.name) + ' (Einsatzkraft)'; t.n = Math.max(1, t.n - 1); l.alleGesichtet = null; this.wertung(si ? -2 : -5, 'Atemluft im Innenangriff aufgebraucht');
    if (si) { this.brich(si); si.fest = true; this.gib(si, { art: 'paRaus', s: [{ g: this.gel.frei(t.x, t.y, 12) }, { w: 60, txt: 'rettet den verunglückten Trupp' }, { f: 'sprich', a: ['Trupp ist gerettet und draußen.', 2] }] }); } this.brich(t); t.pa = null; t.fest = true; t.paRuhe = this.t + this.D(900); this.gib(t, { art: 'paRaus', s: [{ w: 900, txt: 'wird betreut' }] });
  },
  /** Lueften: bessere Sicht, weniger Hitze. Vor dem Loeschangriff facht Luft das Feuer an */
  luefte(lid) { const l = this.L[lid], g = l && this.gefahren(lid).find((q) => q.typ === 'feuer'); if (!l || l.gelueftet || !g) return; const fahrzeug = Object.values(this.F).find((f) => f.lage === lid && f.status === 4 && this.kann(f, 'loeschen')); if (!fahrzeug) { this.melde('tipp', { text: 'Dafür muss erst ein Löschfahrzeug vor Ort sein.' }); return; } const frueh = !this.arbeitend('loeschen', 'gef', g.id); l.gelueftet = Math.round(this.t); if (frueh) { for (const z of g.zellen) if (z.i > 0) z.i = Math.min(100, z.i + 18); this.wertung(-2, 'Gelüftet, bevor ein Rohr am Feuer war'); } else this.wertung(1, 'Mit dem Löschangriff gelüftet'); this.sprich(fahrzeug.ruf, frueh ? 'Lüfter läuft. Das Feuer zieht an, wir brauchen sofort ein Rohr!' : 'Lüfter läuft, Abluft ist offen. Sicht wird besser.', { prio: frueh ? 3 : 1, lage: lid }); this.melde('stand'); },
};
