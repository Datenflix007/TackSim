// Verstorbene: Todesermittlung in drei Schritten, die jeder einzeln sichtbar sind. Erst sichert die Kripo Spuren, dann
// macht ein Arzt vor Ort die Leichenschau, danach uebernimmt der Bestatter. Eine Aufsicht (totenTick) prueft laufend, ob
// fuer den naechsten Schritt jemand da oder unterwegs ist, und holt sonst Ersatz. So bleibt kein Einsatz haengen.
import { TYPEN } from '../data/fahrzeuge.js';
const WEG = ['klinik', 'entlassen', 'fz'];
const FREI = ['spusi', 'totenwache', 'absperren', 'warten', 'betreiben', 'halten', 'sperren', 'sichtungsstelle', 'fuehren'];
export const leiche = {
  offeneTote(l) { if (this.mikro < 2 || this.szenario?.anleitung) return []; return this.patienten(l.id, (p) => p.zustand <= 0 && !p.freigabe && !WEG.includes(p.ort)); },
  /** Freigegeben, aber noch nicht vom Bestatter uebernommen */
  freigegebeneTote(l) { return this.patienten(l.id, (p) => p.zustand <= 0 && p.freigabe && !WEG.includes(p.ort)); },
  lebendeOffen(l) { return this.patienten(l.id, (p) => p.zustand > 0 && !WEG.includes(p.ort)).length; },
  /** Braucht der Einsatz noch einen Arzt fuer die Leichenschau? Dann rueckt der letzte Notarzt nicht ein */
  haeltArzt(l) { return !['arzt', 'kvd'].includes(l.kripo) && this.offeneTote(l).length > 0; },
  aerzte(l, da) { return Object.values(this.F).filter((f) => f.lage === l.id && this.kann(f, 'arzt') && !TYPEN[f.typ].luft && !f.extern && !f.defekt && !f.pat.length && ![7, 8].includes(f.status) && f.sammelt?.art !== 'heim' && (!da || (f.status === 4 && !f.weg))); },
  ermittler(l, da) { const F = Object.values(this.F).filter((f) => f.lage === l.id && this.dienst(f) === 'pol' && !f.defekt && f.sammelt?.art !== 'heim' && (!da || (f.status === 4 && !f.weg))); const K = F.filter((f) => f.typ === 'KDD'); return K.length ? K : F; },
  /** Stand fuer die Anzeige: Schritte mit erledigt, gesamt und Hinweis */
  leichenStand(l) {
    const A = this.patienten(l.id, (p) => p.zustand <= 0 && (p.freigabe || !WEG.includes(p.ort)) && !(p.ort === 'klinik')); if (!A.length || this.mikro < 2 || this.szenario?.anleitung) return null; const n = A.length, sp = A.filter((p) => p.spuren || p.freigabe).length, fr = A.filter((p) => p.freigabe).length, ab = A.filter((p) => p.ort === 'entlassen').length; const kommt = (F) => F.length ? (F.some((f) => f.status === 4 && !f.weg) ? 'vor Ort' : 'auf Anfahrt') : ''; const ohneKripo = ['arzt', 'kvd'].includes(l.kripo); const B = Object.values(this.F).find((f) => f.extern === 'bestatter' && f.lage === l.id);
    return { phase: l.kripo || 'wartet', schritte: [...(ohneKripo ? [] : [{ name: 'Spuren sichern', wer: 'Kriminaldauerdienst', n: sp, von: n, stand: sp >= n ? 'fertig' : kommt(this.ermittler(l)) || (l.kripo === 'spaeter' ? 'wird nachgezogen' : 'noch nicht angefordert') }]), { name: 'Leichenschau', wer: l.kripo === 'arzt' || l.kvdRuf ? 'Ärztlicher Bereitschaftsdienst' : 'Notarzt', n: fr, von: n, stand: fr >= n ? 'fertig' : l.kripo === 'arzt' || l.kvdRuf ? 'auf Anfahrt oder vor Ort' : kommt(this.aerzte(l)) || 'noch nicht angefordert' }, { name: 'Überführung', wer: 'Bestatter', n: ab, von: n, stand: ab >= n ? 'fertig' : B ? (B.status === 4 ? 'vor Ort' : 'auf Anfahrt') : l.extern?.bestatter > this.t ? 'ist verständigt' : 'erst nach der Freigabe' }] };
  },
  totenTick(l) {
    const T = this.offeneTote(l), F = this.freigegebeneTote(l);
    /* Freigegeben, aber kein Bestatter unterwegs: nachbestellen */
    if (F.length && !T.length && !(l.extern?.bestatter > this.t) && !Object.values(this.F).some((f) => f.extern === 'bestatter' && f.lage === l.id && f.status !== 2)) this.fordereExtern('bestatter', l.id);
    if (this.bergungOffen(l)) return; if (l.kripo === 'ja' || l.kripo === 'fertig') this.nachsorgeTick(l);
    if (!T.length || this.gefahren(l.id).length || this.lebendeOffen(l)) return;
    if (!l.kripo) return this.totenFrage(l, T);
    /* Weitere Verstorbene nach einer Freigabe laufen im selben Verfahren weiter */
    if (l.kripo === 'fertig') { l.kripo = 'ja'; l.kvdRuf = null; this.sprich('Polizeiführer', T.length > 1 ? 'Weitere Verstorbene an der Einsatzstelle, wir ermitteln weiter.' : 'Ein weiterer Verstorbener an der Einsatzstelle, wir ermitteln weiter.', { prio: 2, x: l.x, y: l.y, lage: l.id }); }
    if (l.kripo === 'arzt' && !(l.extern?.kvd > this.t) && !Object.values(this.F).some((f) => f.extern === 'kvd' && f.lage === l.id && f.status !== 2)) return this.fordereExtern('kvd', l.id);
    if (l.kripo === 'ja') this.leichenAufsicht(l, T);
  },
  totenFrage(l, T) {
    l.kripo = 'gefragt'; const rd = l.art === 'rd', innen = rd || l.gruppe === 'Medizin'; const natur = { text: 'Natürlicher Tod: ärztlichen Bereitschaftsdienst für den Totenschein holen', funk: 'Ärztlicher Bereitschaftsdienst wird verständigt', tu: 'natuerlich', a: [l.id], lob: 1 }; const hier = this.aerzte(l).length > 0;
    const O = [{ text: `Spuren durch den Kriminaldauerdienst, Leichenschau durch ${hier ? 'den Notarzt vor Ort' : 'einen Notarzt'}, danach Bestatter`, funk: 'Kriminaldauerdienst wird angefordert, der Notarzt bleibt für die Leichenschau', tu: 'kripo', a: [l.id], lob: innen ? 1 : 2 }, ...(innen ? [natur] : []), { text: 'Streife sichert ab, Kriminaldauerdienst später nachziehen', funk: 'Bereich absperren, Kriminaldauerdienst folgt', tu: 'kripoSpaeter', a: [l.id], lob: 0 }, { text: 'Gleich durch den Bestatter abholen lassen', funk: 'Bestatter wird verständigt', tu: 'bestatterSofort', a: [l.id], lob: -3 }];
    this.anfrage({ von: rd ? this.F[l.erste]?.ruf || 'Rettungsdienst' : 'Polizeiführer', titel: 'Verstorbene', lage: l.id, text: `${T.length > 1 ? T.length + ' Verstorbene' : 'Ein Verstorbener'} an der Einsatzstelle${innen ? '' : ', nicht natürlicher Tod ist nicht auszuschließen'}. Die Lage muss bis zur Freigabe unverändert bleiben. Wie verfahren wir?`, optionen: O, frist: 180, standard: innen ? 1 : 0 });
  },
  /** Haelt das Verfahren in Gang: erst Kripo, dann Arzt, jeweils mit Ersatz */
  leichenAufsicht(l, T) {
    for (const p of T) if (p.ort === 'getragen' && this.T[p.traeger]?.traegt !== p.id) { p.ort = 'feld'; p.traeger = null; }
    const M = T.filter((p) => p.ort !== 'getragen'), ohne = M.filter((p) => !p.spuren), bereit = M.filter((p) => p.spuren);
    if (ohne.length) { const da = this.ermittler(l, true); if (da.length) this.setzeAn(da, ohne, 'spuren'); else if (!this.ermittler(l).length && !(l.kripoRuf > this.t)) this.rufeKripo(l); }
    if (bereit.length && !l.kvdRuf) { const da = this.aerzte(l, true); if (da.length) this.setzeAn(da, bereit, 'schau'); }
    if (!l.kvdRuf && !this.aerzte(l).length && !(l.arztRuf > this.t)) this.rufeArzt(l);
    if (l.kvdRuf && !(l.extern?.kvd > this.t) && !Object.values(this.F).some((f) => f.extern === 'kvd' && f.lage === l.id && f.status !== 2) && !ohne.length) this.fordereExtern('kvd', l.id);
  },
  /** Teilt einen Trupp direkt ein, auch wenn er gerade nur absperrt, wartet oder eine leere Ablage besetzt */
  setzeAn(F, P, was) {
    for (const p of P) { if (this.arbeitend('leichenschau', 'pat', p.id)) continue; for (const f of F) if (f.trupps.every((i) => this.T[i].im)) this.absitzen(f); const t = F.flatMap((f) => f.trupps.map((i) => this.T[i])).filter((q) => !q.im && !q.traegt && (!q.auf || FREI.includes(q.auf.art)) && (was === 'spuren' ? ['pol', 'sek'] : ['arzt']).includes(q.art)).sort((a, b) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y))[0]; if (!t) return; this.brich(t); t.halt = null; t.fest = false; this.gib(t, this.leichenAuftrag(p, was)); }
  },
  leichenAuftrag(p, was) { return { art: 'leichenschau', pat: p.id, s: [{ g: [p.x + (was === 'spuren' ? 1.2 : -1.2), p.y] }, was === 'spuren' ? { w: 150, txt: 'Spuren sichern, Todesermittlung' } : { w: 240, txt: 'Ärztliche Leichenschau' }, { f: was === 'spuren' ? 'spuren' : 'leichenschau', a: [p.id] }] }; },
  leichenBedarf(l, add) {
    if (l.kripo !== 'ja') return; const kdd = this.ermittler(l).some((f) => f.typ === 'KDD'); for (const p of this.offeneTote(l)) { if (p.ort === 'getragen') continue; const max = 1 - this.arbeitend('leichenschau', 'pat', p.id); if (!p.spuren) add({ prio: 8.8, x: p.x, y: p.y, egal: true, wer: ['pol'], max, nur: (t) => !kdd || this.F[t.fz]?.typ === 'KDD', tu: () => this.leichenAuftrag(p, 'spuren') }, 'leichenschau'); else if (!l.kvdRuf) add({ prio: 9.7, x: p.x, y: p.y, egal: true, wer: ['arzt'], max, tu: () => this.leichenAuftrag(p, 'schau') }, 'leichenschau'); }
  },
  rufeKripo(l) { const v = this.vorschlag(['KDD'], l.id).ids; l.kripoRuf = this.t + this.D(v.length ? 1200 : 300); if (!v.length) return; this.alarmiere(v, l.id); for (const i of v) this.F[i].abgerufen = true; },
  /** Erst ein weiterer Notarzt, findet sich keiner oder ist er wieder weg, kommt der aerztliche Bereitschaftsdienst */
  rufeArzt(l) {
    const N = l.arztRuf ? [] : [...this.verfuegbar('NEF'), ...this.verfuegbar('ARZTKW')].filter((f) => !f.veranst && !(this.graph.zu.size && !this.erreichbar(f.x, f.y, l.x, l.y))).sort((a, b) => Math.hypot(a.x - l.x, a.y - l.y) - Math.hypot(b.x - l.x, b.y - l.y)); l.arztRuf = this.t + this.D(1500);
    if (N[0]) { this.sprich('Leitstelle', `${N[0].ruf} kommt zur Leichenschau.`, { rolle: 'lst', prio: 1, lage: l.id }); this.alarmiere([N[0].id], l.id, { still: true }); N[0].abgerufen = true; } else { l.kvdRuf = this.t; this.sprich('Leitstelle', 'Zurzeit ist kein Notarzt frei. Die Leichenschau übernimmt der ärztliche Bereitschaftsdienst.', { rolle: 'lst', prio: 2, lage: l.id }); }
  },
  kripo(lid) { const l = this.L[lid]; if (!l || l.status === 'beendet') return; l.kripo = 'ja'; l.kripoZeit = this.t; if (!this.ermittler(l).some((f) => f.typ === 'KDD')) this.rufeKripo(l); },
  natuerlich(lid) { const l = this.L[lid]; if (!l) return; l.kripo = 'arzt'; this.fordereExtern('kvd', lid); if (l.art === 'rd') for (const f of Object.values(this.F)) if (f.lage === lid && !f.extern && [3, 4].includes(f.status) && !f.pat.length) this.einruecken(f.id); },
  kripoSpaeter(lid) { const l = this.L[lid]; if (l) { l.kripo = 'spaeter'; l.kripoZeit = this.t; this.plane(this.D(900), { tu: 'kripo', a: [lid] }); } },
  bestatterSofort(lid) { const l = this.L[lid]; if (!l) return; l.kripo = 'spaeter'; this.vertrauen = Math.max(0, this.vertrauen - 6); this.plane(this.D(300), { tu: 'kripo', a: [lid] }); this.sprich('Polizeiführer', 'Der Bestatter darf ohne Leichenschau nicht tätig werden. Die Staatsanwaltschaft fragt nach, wir holen das Verfahren nach.', { prio: 3 }); },
  /** Nur noch fuer aeltere Spielstaende, in denen dieser Zeitpunkt schon geplant war */
  leichenNot(lid) { const l = this.L[lid]; if (l && l.status !== 'beendet' && this.offeneTote(l).length && !['ja', 'arzt', 'spaeter', 'gefragt'].includes(l.kripo)) l.kripo = 'ja'; },
  f_spuren(t, pid) { const p = this.P[pid], l = p && this.L[p.lage]; if (!l) return; p.spuren = true; if (this.offeneTote(l).every((q) => q.spuren)) this.sprich(t.name, 'Spuren sind gesichert, der Arzt kann mit der Leichenschau beginnen.', { prio: 2, x: p.x, y: p.y, offen: true, lage: l.id }); },
  f_leichenschau(t, pid) { const p = this.P[pid]; if (!p) return; if (t.art !== 'arzt') return this.f_spuren(t, pid); this.leicheFrei(pid, t.name); },
  leicheFrei(pid, wer) { const p = this.P[pid], l = p && this.L[p.lage]; if (!l || p.freigabe) return; p.freigabe = this.t; if (!this.offeneTote(l).length) this.nachFreigabe(l, wer); },
  nachFreigabe(l, wer) {
    l.kripo = 'fertig'; this.sprich(wer || 'Kriminaldauerdienst', 'Leichenschau abgeschlossen, Totenschein ist ausgestellt. Der Bereich ist freigegeben, der Bestatter kann übernehmen.', { prio: 2, x: l.x, y: l.y, lage: l.id }); const B = Object.values(this.F).find((f) => f.extern === 'bestatter' && f.lage === l.id && f.status !== 2);
    if (B) { if (B.pause) { B.pause.bis = Math.min(B.pause.bis, this.t + this.D(300)); B.pause.txt = 'übernimmt Verstorbene'; } } else if (!(l.extern?.bestatter > this.t)) this.fordereExtern('bestatter', l.id);
  },
  bestattet(lid) { let n = 0; for (const p of this.patienten(lid)) if (p.freigabe && !WEG.includes(p.ort)) { p.ort = 'entlassen'; p.stelle = null; p.platz = null; n++; } this.melde('stand'); return n; },
};
