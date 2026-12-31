// Stoerungen im Bahnbetrieb und was daraus wird: Zuege stauen sich, Reisende brauchen Betreuung, spaeter gibt es Patienten.
// Haeufigkeit, Auslastung und Fristen sind Annahmen. Grosse Unfaelle entstehen hier nicht, die bleiben den Szenarien vorbehalten.
import { zugArt } from './zugverkehr.js'; import { baueLage, MUSTER } from '../data/szenarien.js';
/** art: g Gleis eines Zuges, s alle Gleise, z ein einzelner Zug. halt: Zuege stehen, sonst fahren sie langsam auf Befehl */
export const BAHNSTOERUNG = {
  signal: { name: 'Signalstörung', wo: 'g', gewicht: 5, von: 700, bis: 2400 }, weiche: { name: 'Weichenstörung', wo: 'g', gewicht: 4, von: 900, bis: 3000 },
  stellwerk: { name: 'Stellwerksstörung', wo: 's', halt: true, gewicht: 1, von: 1500, bis: 5400 }, oberleitung: { name: 'Oberleitungsstörung', wo: 's', halt: true, strom: true, gewicht: 1.2, von: 2400, bis: 7200 },
  zug: { name: 'technische Störung am Zug', wo: 'z', halt: true, gewicht: 3, von: 900, bis: 4500 }, bremse: { name: 'festsitzende Bremse', wo: 'z', halt: true, gewicht: 0.6, von: 1500, bis: 3600, brand: true },
};
const AUSLASTUNG = [0.12, 0.08, 0.06, 0.08, 0.15, 0.35, 0.7, 0.95, 0.8, 0.55, 0.5, 0.52, 0.55, 0.58, 0.66, 0.8, 0.95, 1, 0.85, 0.6, 0.45, 0.35, 0.28, 0.2];
export const bahnlage = {
  /** Zahl der Reisenden, einmal je Zug festgelegt */
  reisende(z) { return z.leute ??= Math.round((zugArt(z).plaetze || 0) * AUSLASTUNG[Math.floor(this.stunde)] * this._rz().zw(0.7, 1.1)); },
  /** Haelt die laufende Stoerung diesen Zug auf? 0 steht, sonst Hoechsttempo */
  stoerTempo(z) {
    for (const id in this.L) { const l = this.L[id]; if (l.zug === z.id && l.status !== 'beendet') return 0; } const Q = this.bahnstoer; if (!Q) return 99; const S = BAHNSTOERUNG[Q.art]; if (S.wo === 'z' ? Q.zug !== z.id : S.wo === 'g' && Q.gi !== z.gi) return 99;
    if (S.strom && zugArt(z).diesel) return 99; return S.halt || this.t - Q.seit < this.D(260) ? 0 : 11;
  },
  starteBahnstoerung(art) {
    const S = BAHNSTOERUNG[art], r = this._rz(), Z = (this.zuege || []).filter((z) => !(z.steht > this.t) && this.zugPunkt(z, zugArt(z).l) && this.zugPunkt(z, 0)); if (!S || this.bahnstoer || !Z.length) return false; const z = Z[Math.floor(r() * Z.length)], p = this.zugPunkt(z, zugArt(z).l / 2) || this.zugPunkt(z, 0);
    this.bahnstoer = { art, zug: z.id, gi: z.gi, seit: this.t, bis: this.t + this.D(r.zw(S.von, S.bis)), x: p[0], y: p[1] }; if (S.brand) { this.bahnstoer.brandT = this.t + this.D(120); }
    this.sprich('Leitstelle', `Information der Bahn: ${S.name}${S.wo === 'z' ? ` bei einem Zug (${zugArt(z).name})` : ''}. ${S.halt ? 'Züge werden zurückgehalten.' : 'Züge fahren langsam auf Befehl.'} Derzeit kein Einsatz.`, { rolle: 'lst', prio: 1, x: p[0], y: p[1] }); return true;
  },
  bahnlageTick() {
    if (this.t % 5 >= 1 || this.planung || this.ohneBahn || this.szenario?.anleitung || !this.zugNetz().gleise.length) return; const r = this._rz(), Z = this.zuege || [];
    for (const z of Z) z.stand = z.v > 0.3 || z.steht > this.t ? 0 : (z.stand || 0) + 5; const Q = this.bahnstoer; if (Q) {
      if (Q.brandT && this.t > Q.brandT) { Q.brandT = null; const z = Z.find((o) => o.id === Q.zug), k = Object.keys(MUSTER).find((n) => MUSTER[n].name === 'Bahndammbrand'), p = z && this.zugPunkt(z, zugArt(z).l + 60); if (p && k) baueLage(this, k, { x: p[0], y: p[1] }); }
      if (this.t > Q.bis || (BAHNSTOERUNG[Q.art].wo === 'z' && !Z.some((z) => z.id === Q.zug))) { this.bahnstoer = null; this.sprich('Leitstelle', `Die Bahn meldet: ${BAHNSTOERUNG[Q.art].name} behoben, der Verkehr läuft wieder an.`, { rolle: 'lst', prio: 1 }); }
    } else if (this.modus !== 'szenario' && this.bahnDichte !== 0) { this.naechsteStoerung ??= this.t + this.D(r.zw(2400, 7200)); if (this.t > this.naechsteStoerung) { this.naechsteStoerung = this.t + this.D(r.zw(5400, 14400)); const L = Object.entries(BAHNSTOERUNG).map(([k, S]) => [k, S.gewicht * (k === 'bremse' && this.wetter === 'hitze' ? 4 : k === 'oberleitung' && ['sturm', 'gewitter'].includes(this.wetter) ? 5 : 1)]); let n = r() * L.reduce((s, q) => s + q[1], 0); for (const [k, g] of L) if ((n -= g) <= 0) { this.starteBahnstoerung(k); break; } } }
    const offen = Object.values(this.L).filter((l) => l.zug && l.status !== 'beendet'); for (const l of offen) this.zugFrei(l); if (offen.length + this.anfragen.filter((a) => a.titel === 'Reisende im stehenden Zug').length >= 2) return;
    const hart = ['hitze', 'schnee'].includes(this.wetter) ? 0.6 : 1; for (const z of Z) {
      if (this.mikro < 2 || Object.values(this.L).some((l) => l.zug === z.id && l.status !== 'beendet')) continue; if (z.v > 0.3 || !z.stand) continue; const n = this.reisende(z); if (n < 25) continue;
      if (!z.gefragt && z.stand > this.D(1800) * hart && this.anfragen.length < 4) { z.gefragt = this.t; this.frageZugstau(z, n); return; } else if (z.wartet2 && z.stand > z.wartet2 && this.anfragen.length < 5) { z.wartet2 = null; this.betreueZug(z.id, 'zug', Math.max(2, Math.min(9, Math.round(n / 45)))); }
    }
  },
  /** Hat sich die Ursache erledigt, bevor jemand da war, faehrt der Zug weiter und der Einsatz entfaellt */
  zugFrei(l) { const z = (this.zuege || []).find((q) => q.id === l.zug); if (l.eintreffen && (l.arbeit?.stand > 0 || this.t - l.eintreffen < this.D(1500))) return; if (this.patienten(l.id, (p) => p.zustand > 0).length) return; if (z && (this.bahnstoer || z.wartet)) return; if (l.eintreffen) { this.sprich('Leitstelle', `Die Bahn meldet: Der Zug fährt weiter, an ${l.titel} wird niemand mehr gebraucht.`, { rolle: 'lst', prio: 2, lage: l.id }); this.beende(l); return; } l.status = 'beendet'; l.ende = this.t; for (const f of Object.values(this.F)) if (f.lage === l.id && f.status === 3) this.heim(f); this.sprich('Leitstelle', `Die Bahn meldet: Der Zug fährt weiter, ${l.titel} hat sich erledigt.`, { rolle: 'lst', prio: 2, lage: l.id }); this.melde('stand'); },
  frageZugstau(z, n) {
    const A = zugArt(z), min = Math.round(z.stand / this.D(60)), wie = { hitze: ' Die Klimaanlage schafft es nicht mehr.', schnee: ' Im Zug wird es kalt.' }[this.wetter] || '';
    this.anfrage({ von: 'Notfallmanager der Bahn', titel: 'Reisende im stehenden Zug', fuer: 'lst', kreis: 'tel', lage: this.L[z.wartet] ? z.wartet : undefined, text: `${A.die ? 'Eine' : 'Ein'} ${A.name} steht seit etwa ${Math.max(10, min)} Minuten auf freier Strecke, rund ${n} Reisende sind an Bord.${wie} Wie sollen wir sie versorgen?`, optionen: [
      { text: 'Betreuungsdienst zum Zug, Reisende bleiben sitzen', funk: 'Betreuung kommt zum Zug, bitte Türen geschlossen halten', tu: 'betreueZug', a: [z.id, 'zug', 0], lob: 3 }, { text: 'Zug räumen, Reisende in eine Betreuungsstelle bringen', funk: 'Zug wird geordnet geräumt, Nachbargleis bitte sperren', tu: 'betreueZug', a: [z.id, 'raus', 0], lob: n > 150 && hartStehend(z, this) ? 2 : 1 }, { text: 'Abwarten, es geht sicher bald weiter', funk: 'Bitte noch Geduld', tu: 'zugAbwarten', a: [z.id], lob: -2 }], frist: 200, standard: 0 });
  },
  zugAbwarten(id) { const z = (this.zuege || []).find((q) => q.id === id); if (z) z.wartet2 = z.stand + this.D(1500); },
  /** wie: zug (versorgen, wo sie sitzen) oder raus (raeumen und unterbringen). krank: Zahl der Kreislaufpatienten */
  betreueZug(id, wie, krank) {
    const z = (this.zuege || []).find((q) => q.id === id), A = z && zugArt(z), p = z && (this.zugPunkt(z, A.l / 2) || this.zugPunkt(z, 0) || this.zugPunkt(z, A.l)); if (!p) return null; const n = this.reisende(z), l = baueLage(this, 'zugstau', { x: p[0] - Math.sin(p[2]) * 5, y: p[1] + Math.cos(p[2]) * 5, titel: `${A.name} steht, ${n} Reisende`, text: `${n} Reisende sitzen in einem stehenden Zug fest`, anrufer: 'Notfallmanager der Bahn', anruf: krank ? `Im Zug sind ${krank} Leute umgekippt, wir brauchen Rettungsdienst und Betreuung!` : `Wir brauchen Betreuung für ${n} Reisende in einem stehenden Zug.` });
    l.zug = id; l.gleis = { st: 'gesperrt', nfm: this.t, geprueft: true }; if (l.arbeit) l.arbeit.sek = Math.round(700 + n * 4); if (wie === 'raus') { l.betroffene = n; l.arbeit = { ...l.arbeit, name: 'Zug räumen', text: 'Alle Reisenden sind aus dem Zug.' }; }
    if (krank) { this.streue(l, { 1: krank > 6 ? 1 : 0, 2: Math.round(krank * 0.3), 3: krank - Math.round(krank * 0.3) - (krank > 6 ? 1 : 0) }, 'panik', { radius: 9 }); l.aao = [...l.aao, 'RTW', 'RTW', 'NEF']; l.stichwort = 'MANV Reisende im Zug'; } this.melde('stand'); return l;
  },
};
const hartStehend = (z, s) => ['hitze', 'schnee'].includes(s.wetter) || z.stand > s.D(3600);
