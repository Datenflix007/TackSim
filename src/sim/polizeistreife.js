// Polizeistreifen: Freie Streifenwagen fahren ohne Sondersignal durch die Strassen rund um ihre Wache und sind dabei alarmierbar.
// f.streife merkt den Auftrag, nach einem Einsatz geht es von der Wache aus weiter. Eigener Zufall, andere Ablaeufe bleiben gleich.
import { zufall } from '../karte/geo.js'; import { TYPEN } from '../data/fahrzeuge.js';
/** Umkreis der Streife in Metern und Halt zwischen zwei Zielen in Sekunden, Annahmen */
export const STREIFRADIUS = 1300, STREIFHALT = [15, 70];
export const polizeistreife = {
  kannStreife(f) { return !!f && f.typ === 'FUSTW' && !f.extern && !f.veranst && !f.ueber && !f.gbr && !TYPEN[f.typ].luft; },
  setzeStreife(fids, an) {
    const L = [].concat(fids).map((i) => this.F[i]).filter((f) => this.kannStreife(f) && !!f.streife !== !!an); if (!L.length) return; for (const f of L) { f.streife = !!an; f.streifBis = 0; f.streifAus = !an; if (!an && f.status === 1 && !f.lage && f.ab === null && !f.dienst && !f.pause && !f.defekt) this.heim(f); }
    const wer = L.length > 3 ? `${L.length} Streifenwagen` : L.map((f) => f.ruf).join(', '); this.sprich('Leitstelle', an ? `${wer}: Bitte Streife im Revier fahren.` : `${wer}: Streife beenden, zurück zur Wache.`, { an: wer, rolle: 'lst', prio: 0, kreis: 'pol' }); this.melde('stand');
  },
  aufStreife(f) { return !!f?.streife && f.status === 1 && !f.lage && f.ab === null && !f.dienst; },
  streifenTick() {
    if (this.planung || this.t % 3 >= 1) return; if (this.auto.polstreife && this.t >= (this.naechsteStreife ??= 20)) { /* von selbst faehrt je Wache hoechstens die Haelfte der freien Wagen */ this.naechsteStreife = this.t + 120; for (const w of this.wachen) { if (w.extern || w.typ !== 'pol') continue; const F = Object.values(this.F).filter((f) => f.wache === w.id && this.kannStreife(f)), soll = Math.ceil(F.length / 2), da = F.filter((f) => f.streife).length; for (const f of F.filter((q) => !q.streife && !q.streifAus && q.status === 2 && q.ab === null && !q.pause && !q.defekt).slice(0, Math.max(0, soll - da))) f.streife = true; } }
    for (const id in this.F) { const f = this.F[id]; if (!f.streife || ![1, 2].includes(f.status) || f.weg || f.ab !== null || f.lage || f.pause || f.dienst || f.defekt || f.sammelt || f.fmsFehler || (f.streifBis || 0) > this.t) continue; const z = this.streifZiel(f); if (!z) { f.streifBis = this.t + 60; continue; } f.status = 1; f.signal = 0; this.fahre(f, z, { art: 'streife' }); }
  },
  /** Naechstes Ziel: eine Strasse im Umkreis der Wache, nicht zu nah am eigenen Standort */
  streifZiel(f) {
    const w = this.wachen.find((q) => q.id === f.wache), r = this._rst ||= zufall(this.seed + 6007 + Math.floor(this.t)), g = this.graph; if (!w) return null; const K = (this._revier ||= new Map()).get(w.id) || g.ka.filter((k) => { if (!['haupt', 'neben', 'wohn'].includes(k.typ) || g.netz[k.a] !== g.haupt || k.l < 12) return false; const a = g.kn[k.a]; return Math.hypot(a[0] - w.x, a[1] - w.y) < STREIFRADIUS; }); this._revier.set(w.id, K); if (!K.length) return null;
    for (let i = 0; i < 12; i++) { const k = r.aus(K), a = g.kn[k.a], b = g.kn[k.b], p = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; if (Math.hypot(p[0] - f.x, p[1] - f.y) > 250 || i > 10) return p; } return null;
  },
  streifHalt(f) { const r = this._rst ||= zufall(this.seed + 6007 + Math.floor(this.t)); f.status = 1; f.streifBis = this.t + r.zw(...STREIFHALT); },
};
