// Alltagseinsatz mit wenigen Betroffenen: Versorgt wird am Patienten, nicht an einer Patientenablage. Der Fahrer des NEF
// uebernimmt als Organisatorischer Leiter die medizinische Fuehrung und teilt den Transport zu, ohne dass dafuer eine
// Einsatzleitung stehen muss. Die Polizei nimmt den Unfall auf und holt danach den Abschleppdienst.
import { TYPEN } from '../data/fahrzeuge.js';
/** Erst ab dieser Zahl lohnt sich eine Patientenablage */
export const ABLAGE_AB = 10;
const FEST = ['sanfall', 'wachdienst', 'kats'], MEDIZIN = ['pa', 'bhp', 'triage', 'uhs'], WRACK = ['pkw', 'lkw', 'bus', 'krad', 'traktor'], WEG = ['klinik', 'entlassen', 'fz'], AUFNAHME = ['fotografiert die Unfallstelle', 'befragt Zeugen und Beteiligte', 'vermisst Spuren und Endlagen', 'nimmt Personalien auf'];
export const regelrettung = {
  /** Fuenf bis neun Betroffene und keine Stelle geplant: jeder Trupp versorgt, wo der Patient liegt */
  direktAmPatienten(l) { return this.leben && !!l && !!l.manv && !l.ablage && !FEST.includes(l.art) && this.patienten(l.id, (p) => !p.kraft).length < ABLAGE_AB && !this.gefahren(l.id).some((g) => g.typ === 'gas') && !this.stellenVon(l.id).some((s) => MEDIZIN.includes(s.typ)); },
  /** Kleiner Einsatz: kein Massenanfall, keine Ablage, keine Einsatzleitung. Dann fuehrt der Rettungsdienst seinen Teil selbst */
  regelEinsatz(l) { return this.leben && !!l && !FEST.includes(l.art) && !l.hatEL && !this.stellenVon(l.id).some((s) => MEDIZIN.includes(s.typ) || s.typ === 'el') && (!l.manv || this.direktAmPatienten(l)); },
  /** NEF zuerst, sonst der erste Rettungswagen */
  medFuehrung(l) { const F = Object.values(this.F).filter((f) => f.lage === l.id && f.status === 4 && !f.weg && !f.extern && this.dienst(f) === 'rd'); return F.find((f) => f.id === l.medLeitung && f.typ === 'NEF') || F.find((f) => f.typ === 'NEF') || F.find((f) => f.id === l.medLeitung) || F.find((f) => f.id === l.ersteRTW) || F.find((f) => TYPEN[f.typ].platz) || null; },
  /** Transport laeuft im kleinen Einsatz von selbst, auch wenn er sonst von Hand zugeteilt wird */
  transportSelbst(l) { return this.auto.transport || (this.auto.regeltransport !== false && this.regelEinsatz(l)); },
  regelTick() {
    if (!this.leben || this.mikro < 2 || this.planung || this.szenario?.anleitung || this.t % 5 >= 1) return;
    for (const id in this.L) {
      const l = this.L[id]; if (l.status !== 'aktiv' || !l.eintreffen) continue; this.aufnahmeTick(l); if (!this.regelEinsatz(l)) { l.medLeitung = null; continue; }
      const f = this.medFuehrung(l); if (!f || f.id === l.medLeitung) continue; const alt = l.medLeitung; const rd = Object.values(this.F).filter((q) => q.lage === l.id && [3, 4].includes(q.status) && this.dienst(q) === 'rd').length; const n = this.patienten(l.id, (p) => p.entdeckt && p.zustand > 0 && !WEG.includes(p.ort)).length;
      if (!n || (f.typ !== 'NEF' && (rd < 2 || n < 2))) continue; l.medLeitung = f.id; if (alt && this.F[alt]?.typ === f.typ) continue;
      this.sprich(f.ruf, f.typ === 'NEF' ? `Der Notarzt geht zum Patienten, der Fahrer übernimmt als OrgL die medizinische Führung${n > 1 ? ' und teilt den Transport ein' : ''}.` : 'Wir führen den Rettungsdienst, bis das NEF da ist, und teilen den Transport ein.', { prio: 1, x: f.x, y: f.y, lage: l.id });
    }
  },
  /** Der Notarzt geht an den Patienten, auch wenn schon eine Besatzung dort arbeitet */
  arztBedarf(l, p, add) {
    if (!this.leben || !(l.art === 'rd' || this.regelEinsatz(l)) || !(p.sk === 1 || p.sk === 2) || p.versorgt || p.fz || p.zustand <= 0) return; if (Object.values(this.T).some((t) => t.art === 'arzt' && (t.auf?.pat === p.id || t.auf?.p === p.id))) return;
    add({ prio: 9.55 + (p.sk === 1 ? 0.3 : 0), x: p.x, y: p.y, wer: ['arzt'], max: 1, tu: () => ({ art: 'versorgen', p: p.id, pat: p.id, s: [{ g: { p: p.id } }, { dauer: 1, txt: 'Notarzt versorgt' }, { f: 'versorgt', a: [p.id] }] }) });
  },

  /* ---------- Unfallaufnahme ---------- */
  unfallstelle(l) { return l.art !== 'rd' && !FEST.includes(l.art) && (l.objekte || []).some((o) => WRACK.includes(o.typ)); },
  aufnahmeTick(l) {
    if (l.aufnahme || !this.unfallstelle(l) || !(l.erkundet >= 0.99) || this.gefahren(l.id).length || l.spusi) return; const P = Object.values(this.F).filter((f) => f.lage === l.id && f.status === 4 && !f.weg && this.dienst(f) === 'pol'); if (!P.length) return;
    l.aufnahme = { t: this.t, stand: 0, n: Math.min(10, 4 + (l.objekte || []).filter((o) => WRACK.includes(o.typ)).length) }; this.sprich(P[0].ruf, 'Wir beginnen mit der Unfallaufnahme.', { prio: 1, x: l.x, y: l.y, lage: l.id });
    /* Steht der einzige Trupp schon an der Absperrung, geht er jetzt an die Unfallstelle */ const T = P.flatMap((f) => f.trupps.map((i) => this.T[i])).filter((t) => t && !t.im && !t.fest); if (T.length && !T.some((t) => !t.auf)) { const t = T.find((q) => q.auf?.art === 'absperren'); if (t) this.brich(t); }
  },
  aufnahmeOffen(l) { return !!l.aufnahme && l.aufnahme.stand < 1 && this.t - l.aufnahme.t < this.D(2400) && Object.values(this.F).some((f) => f.lage === l.id && f.status === 4 && this.dienst(f) === 'pol'); },
  aufnahmeBedarf(l, add) {
    const q = l.aufnahme; if (!q || q.stand >= 1) return; add({ prio: 7.4, x: l.x, y: l.y, egal: true, wer: ['pol'], max: 2 - this.arbeitend('aufnahme', 'lage', l.id), tu: () => { const k = Math.floor(q.stand * q.n + 0.01) + this.arbeitend('aufnahme', 'lage', l.id), a = k * 2.4 + (l.beginn % 6), d = (l.radius || 12) * (0.35 + 0.5 * ((k * 0.618) % 1)); return { art: 'aufnahme', lage: l.id, s: [{ g: this.gel.frei(l.x + Math.cos(a) * d, l.y + Math.sin(a) * d, 14) }, { w: 70, txt: AUFNAHME[k % AUFNAHME.length] }, { f: 'aufnahme', a: [l.id] }] }; } }, 'absperren');
  },
  f_aufnahme(t, lid) { const l = this.L[lid], q = l?.aufnahme; if (!q || q.stand >= 1) return; q.stand += 1 / q.n; if (q.stand < 0.999) return; q.stand = 1; this.sprich(this.F[t.fz]?.ruf || t.name, 'Unfallaufnahme ist abgeschlossen, Spuren sind gesichert.', { prio: 1, x: l.x, y: l.y, lage: l.id }); },
};
