// Tragehilfe: Der Rettungsdienst faehrt erst allein an und fordert vor Ort nach. Stufen: Tragehilfe durchs Treppenhaus, selten
// Drehleiter, ganz selten Dachoeffnung mit dem THW und Feuerwehrkran. Haeufigkeiten sind Annahmen.
import { TYPEN } from '../data/fahrzeuge.js';
export const STUFEN = {
  1: { name: 'Patient durchs Treppenhaus tragen', sek: 420, typen: ['HLF20'], text: 'Patient ist unten und wird umgelagert.', frage: 'Der Patient muss liegend aus dem Obergeschoss, das Treppenhaus ist eng. Zu zweit schaffen wir das nicht. Bitte Tragehilfe.' },
  2: { name: 'Patient über die Drehleiter retten', sek: 540, kann: 'leiter', typen: ['DLK'], text: 'Patient ist mit der Drehleiter sicher unten.', frage: 'Wir kommen mit der Trage nicht um den Treppenabsatz. Das Fenster zur Straße ist breit genug. Bitte die Drehleiter.' },
  3: { name: 'Dach öffnen', sek: 900, kann: 'bergung', typen: ['GKW'], ueber: 'kran', text: 'Dachöffnung ist fertig und gesichert.', frage: 'Der Korb trägt das Gewicht nicht, und kein Fenster ist groß genug. Es bleibt nur der Weg durchs Dach: THW öffnet, der Feuerwehrkran hebt.' },
  4: { name: 'Patient mit dem Kran herausheben', sek: 600, kann: 'kran', text: 'Patient ist mit dem Kran sicher am Boden.' },
};
export const tragehilfe = {
  /** Lage vorbereiten: Patient bleibt oben, bis der Weg nach unten geschafft ist */
  legeTrage(l, stufe) { const z = this.rp(); l.trage = { st: 0, bis: stufe || (z < 0.03 ? 3 : z < 0.17 ? 2 : 1) }; for (const p of this.patienten(l.id)) { p.oben = true; p.klemm = 0; p.entdeckt = true; } },
  trageTick() {
    if (this.t % 5 >= 1) return; for (const l of Object.values(this.L)) {
      const H = l.trage; if (!H || l.status !== 'aktiv' || !l.eintreffen || H.fertig) continue; const P = this.patienten(l.id, (p) => p.oben && p.zustand > 0); if (!P.length) { H.fertig = true; if (l.arbeit && !l.arbeit.fertig) l.arbeit = null; continue; }
      const rd = Object.values(this.F).find((f) => f.lage === l.id && f.status === 4 && !f.weg && TYPEN[f.typ].platz > 0), a = l.arbeit; if (!rd) continue;
      if (!H.st) { if (this.t - l.eintreffen > this.D(240) && !this.anfragen.some((q) => q.lage === l.id)) this.trageFrage(l, 1, rd); continue; }
      if (a && !a.fertig && !a.rd && !(a.stand > 0) && !Object.values(this.F).some((f) => f.lage === l.id && ['fw', 'thw'].includes(TYPEN[f.typ].org))) { /* Hilfe war gerufen, ist aber nie gekommen */
        H.leer ??= this.t; if (this.t - H.leer > this.D(600)) { H.leer = null; const v = this.vorschlag(STUFEN[H.st].typen || ['HLF20'], l.id); if (v.ids.length && (H.nochmal = (H.nochmal || 0) + 1) < 3) { this.sprich(rd.ruf, 'Die Tragehilfe ist noch nicht da. Bitte noch einmal alarmieren.', { prio: 2, x: l.x, y: l.y, lage: l.id }); this.alarmiere(v.ids, l.id); } else this.trageStufe(l, Math.min(2, H.st), true); } continue; } H.leer = null;
      if (H.wartet) continue; if (a && !a.fertig && (a.stand || 0) > 0.45 && H.st < Math.min(3, H.bis)) { this.trageFrage(l, H.st + 1, rd); continue; }
      if (a?.fertig) { if (H.st === 3) { this.trageStufe(l, 4); continue; } for (const p of P) p.oben = false; H.fertig = true; this.wertung(H.st > 1 ? 3 : 1, 'Patient schonend heruntergebracht'); }
    }
  },
  trageFrage(l, st, f) {
    const S = STUFEN[st], v = this.vorschlag(S.typen, l.id), H = l.trage; H.wartet = true; if (l.arbeit) l.arbeit = null; const namen = v.ids.map((i) => `${this.F[i].ruf} (${TYPEN[this.F[i].typ].kurz})`).join(', '); const o = [];
    if (S.ueber || v.ids.length) o.push({ text: st === 3 ? 'THW und Feuerwehrkran anfordern' : `${namen} alarmieren`, funk: st === 3 ? 'THW und Kran sind angefordert, haltet den Patienten stabil' : 'Kräfte sind unterwegs', tu: 'trageJa', a: [l.id, st, v.ids], lob: 2 }); o.push({ text: st === 1 ? 'Ihr müsst es allein versuchen' : 'Weiter durchs Treppenhaus versuchen', funk: 'Zurzeit niemand frei, versucht es allein', tu: 'trageAllein', a: [l.id, st], lob: -2 });
    this.anfrage({ von: f.ruf, titel: 'Tragehilfe', lage: l.id, text: S.frage, optionen: o, frist: 120, standard: 0 });
  },
  trageJa(lid, st, ids) { const l = this.L[lid]; if (!l) return; if (ids?.length) this.alarmiere(ids, lid); const S = STUFEN[st]; if (S.ueber) this.fordereUeberregional(S.ueber, lid); this.trageStufe(l, st); },
  trageAllein(lid, st) { const l = this.L[lid]; if (!l?.trage) return; this.trageStufe(l, st, true); },
  trageStufe(l, st, allein) { const S = STUFEN[st]; l.trage.wartet = false; if (allein) { l.trage.st = st; l.trage.bis = st; l.arbeit = { name: 'Patient allein heruntertragen', sek: STUFEN[1].sek * (st > 1 ? 4 : 2.5), text: 'Patient ist unten, das war Schwerstarbeit.', rd: true }; } else { l.trage.st = st; l.arbeit = { name: S.name, sek: S.sek, kann: S.kann || null, text: S.text }; if (st > 1) this.sprich(this.el, `${l.titel}: Nächster Schritt „${S.name}“.`, { rolle: 'el', prio: 1, lage: l.id }); } this.melde('stand'); },
};
