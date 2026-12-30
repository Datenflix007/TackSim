// Rueckbau: Sind die Patienten weg, fragt der Einsatzabschnitt nach, ob abgebaut werden darf. Die Fuehrung kann den Abbau
// auch selbst anordnen. Erst danach ruecken die Kraefte ein. Dazu das Nachziehen aus dem Bereitstellungsraum: Wird vorn
// Geraet gebraucht, faehrt das ganze Fahrzeug vor, statt dass nur der Trupp zu Fuss geht.
import { STELLEN } from '../data/tafeln.js'; import { TYPEN } from '../data/fahrzeuge.js';
const WEG = ['klinik', 'entlassen'], OHNE = ['wachdienst', 'kats', 'sanfall', 'rd'];
const MED = ['triage', 'pa', 'bhp', 'uhs', 'rmhp', 'dekon', 'hlp', 'tot', 'bus'], BETREU = ['betreuung', 'unterkunft', 'verpflegung', 'psnv', 'sammel', 'aufenthalt', 'presse'], FUEHR = ['el', 'eal', 'br'];
/** Wer baut was ab? */
const WER = { dekon: ['cbrn', 'fw', 'thw'], el: ['fuehr', 'fw', 'thw'], eal: ['fuehr', 'fw', 'thw'] };
/** Diese Arbeiten brauchen das Fahrzeug selbst: Pumpe, Rettungsgeraet, Leiter, Kran */
const GERAET = ['befreien', 'loeschen', 'arbeit', 'abdichten'];
export const rueckbau = {
  /** Stellen, die niemand mehr braucht. alles: auf Anordnung auch die Betreuung und die Fuehrung */
  rueckbaubar(l, alles) {
    if (!l || OHNE.includes(l.art) || l.status !== 'aktiv' || !l.eintreffen || !(l.erkundet >= 0.99) || (l.suche && !l.suche.fund)) return []; if (Object.values(this.plan).some((q) => q.lage === l.id) || this.patienten(l.id, (p) => p.zustand > 0 && !WEG.includes(p.ort) && p.ort !== 'fz').length) return [];
    const S = this.stellenVon(l.id).filter((s) => !s.bleibt && !s.gesamt && !s.leitung && s.id !== this.veranst?.uhs && s.status !== 'rueckbau' && !this.patienten(null, (p) => p.stelle === s.id).length); const med = S.filter((s) => MED.includes(s.typ) && !(s.typ === 'tot' && this.offeneTote(l).length)); const versorgt = !l.betroffene || alles || (l.betreutZeit && this.t - l.betreutZeit > this.D(900)); const bt = versorgt ? S.filter((s) => BETREU.includes(s.typ)) : [];
    if (med.length || bt.length) return [...med, ...bt]; return (this.abgearbeitet(l) && !this.offeneTote(l).length && !this.externOffen(l) && !this.rueckbauLaeuft(l) && versorgt) ? S.filter((s) => FUEHR.includes(s.typ)) : [];
  },
  rueckbauLaeuft(l) { return Object.values(this.S).some((s) => s.lage === l.id && s.status === 'rueckbau'); },
  /** Muessen die Kraefte noch warten? Frage offen oder Abbau im Gang */
  rueckbauOffen(l) { if (this.mikro > 1 && this.schlaucheOffen(l).length && Object.values(this.T).some((t) => t.lage === l.id && !t.im && t.art === 'fw')) { l.schlauchSeit ??= this.t; if (this.t - l.schlauchSeit < this.D(1800)) return true; } return this.rueckbauLaeuft(l) || l.rueckbau === 'frage' || (l.rueckbau !== 'bleibt' && this.rueckbaubar(l).length > 0); },
  /** Anordnung der Einsatzleitung, fuer eine Stelle oder fuer alle, die frei sind */
  ordneRueckbau(lid, sid) {
    const l = this.L[lid]; if (!l) return 0; let S; if (sid) { const s = this.S[sid]; if (!s || s.lage !== lid || s.status === 'rueckbau') return 0; if (this.patienten(null, (p) => p.stelle === sid).length) { this.melde('tipp', { text: 'Dort liegen noch Patienten. Erst verlegen oder abtransportieren.' }); return 0; } S = [s]; } else { S = this.rueckbaubar(l, true); if (S.length) l.rueckbau = 'ja'; if (S.length) this.anfragen = this.anfragen.filter((a) => !(a.lage === lid && a.titel === 'Rückbau')); if (!S.length) { this.melde('tipp', { text: 'Zurzeit kann nichts abgebaut werden, es sind noch Patienten vor Ort.' }); return 0; } }
    this.sprich(this.el, S.length > 1 ? 'An alle: Alle Patienten sind abtransportiert, Einsatzstelle wird zurückgebaut.' : `${this.sname(S[0])} zurückbauen.`, { an: 'alle', rolle: 'el', prio: 1, lage: lid }); for (const s of S) this.baueAb(s); this.melde('stand'); return S.length;
  },
  /** Nach der Freigabe folgt der Rest: Abschnitte, Sperren, Bereitstellungsraum und zuletzt die Einsatzleitung. Sind noch
      Verstorbene da, uebernimmt die Polizei die Einsatzstelle, dafuer braucht es keinen Aufbau der Feuerwehr mehr */
  rueckbauRest(l) {
    if (l.rueckbau !== 'ja' || !this.abgearbeitet(l) || this.lebendeOffen(l) || this.bergungOffen(l) || (l.suche && !l.suche.fund)) return; const S = this.stellenVon(l.id).filter((s) => !s.bleibt && !s.gesamt && !s.leitung), tot = this.totenStelle(l), offen = this.offeneTote(l).length;
    if (l.ea?.length) { const N = l.ea.map((e) => e.nr); for (const n of N) this.loeseAbschnitt(l.id, n); this.sprich(this.el, `${N.length > 1 ? 'Alle Einsatzabschnitte sind' : 'Der Einsatzabschnitt ist'} aufgelöst.`, { an: 'alle', rolle: 'el', prio: 1, lage: l.id }); }
    const br = S.filter((s) => s.typ === 'br' && s.status !== 'rueckbau'); if (br.length) { for (const s of br) { for (const f of Object.values(this.F)) if (f.stelle === s.id && f.lage === l.id && this.dienst(f) !== 'pol' && !(offen && this.kann(f, 'arzt'))) this.einruecken(f.id); this.entferne(s.id); } this.sprich(this.el, 'Bereitstellungsraum ist aufgelöst, alle Kräfte dort rücken ein.', { an: 'alle', rolle: 'el', prio: 1, lage: l.id }); }
    if (this.rueckbauLaeuft(l) || this.externOffen(l) && !offen) return; if (!this.spusiOffen(l)) { let n = 0; for (const b of Object.values(this.B)) if (b.lage === l.id && !(offen && tot && (b.fuerTot || Math.hypot(b.x - tot.x, b.y - tot.y) < 30)) && !(offen && !tot && b.typ === 'sicht')) { this.entferneBarriere(b.id); n++; } if (n) this.sprich(this.el, 'Absperrungen sind abgebaut, die Straße ist wieder frei.', { an: 'Polizei', rolle: 'el', prio: 1, lage: l.id }); }
    const el = S.filter((s) => ['el', 'eal'].includes(s.typ) && s.status !== 'rueckbau'); if (el.length && !S.some((s) => ![...FUEHR, 'tot'].includes(s.typ))) { if (offen) this.sprich(this.el, 'Rettung und Rückbau sind abgeschlossen. Die Einsatzstelle ist an die Polizei übergeben.', { an: 'Polizeiführer', rolle: 'el', prio: 2, lage: l.id }); for (const s of el) this.baueAb(s); this.melde('stand'); }
  },
  stelleBleibt(lid) { const l = this.L[lid]; if (l) l.rueckbau = 'bleibt'; },
  baueAb(s) {
    if (s.typ === 'bus') { const f = this.F[s.fz]; this.entferne(s.id); if (f?.lage) { const l = this.L[f.lage]; if (l?.busse) l.busse--; this.einruecken(f.id); } return; } const D = STELLEN[s.typ]; if (!D.bau || s.status === 'geplant' || s.status === 'schluessel') { this.entferne(s.id); return; }
    for (const t of Object.values(this.T)) if (t.auf && (t.auf.stelle === s.id || t.auf.ziel === s.id)) { this.brich(t); t.fest = false; } for (const f of Object.values(this.F)) if (f.gebunden === s.id) f.gebunden = null; s.vorher = s.status === 'bau' ? s.bau : 1; s.status = 'rueckbau'; s.personal = 0; s.arzt = false; s.ab = 0; s.bau = s.vorher;
  },
  rueckbauBedarf(l, add) {
    for (const s of Object.values(this.S)) if (s.lage === l.id && s.status === 'rueckbau') add({ prio: 8.8, x: s.x, y: s.y, egal: true, wer: WER[s.typ] || ['san', 'fw', 'thw', 'bt', 'kueche', 'psnv', 'arzt'], max: (s.typ === 'bhp' ? 6 : 3) - this.arbeitend('abbau', 'stelle', s.id), tu: () => ({ art: 'abbau', stelle: s.id, s: [{ g: { s: s.id, u: this.r.zw(-7, 7), v: this.r.zw(-4, 4) } }, { dauer: 1, txt: 'Rückbau ' + this.sname(s) }] }) }, 'abbau', s.id);
  },
  rueckbauTick() {
    for (const s of Object.values(this.S)) { if (s.status !== 'rueckbau') continue; const n = Object.values(this.T).reduce((q, t) => q + (t.auf?.art === 'abbau' && t.auf.stelle === s.id && t.auf.s[t.auf.i]?.dauer ? t.n : 0), 0); s.ab = Math.min(1, (s.ab || 0) + Math.max(0.5, Math.min(12, n)) / 4 / this.D((STELLEN[s.typ].bau || 60) * 0.5)); s.bau = Math.max(0, (s.vorher ?? 1) * (1 - s.ab)); if (s.ab >= 1) { this.sprich(this.sname(s), 'Rückbau abgeschlossen, Material ist verlastet.', { prio: 1, x: s.x, y: s.y, lage: s.lage }); this.entferne(s.id); } }
    if (this.t % 4 >= 1) return; for (const l of Object.values(this.L)) {
      if (l.status === 'aktiv' && l.rueckbau === 'ja') this.rueckbauRest(l); if (l.rueckbau === 'bleibt' || l.rueckbau === 'frage' || l.status !== 'aktiv') continue; const S = this.rueckbaubar(l); if (!S.length) { l.leerSeit = null; continue; } l.leerSeit ??= this.t; if (this.t - l.leerSeit < 16) continue; if (l.rueckbau === 'ja' || !S.some((s) => STELLEN[s.typ].bau || s.typ === 'bus') || this.mikro < 2 || !this.mensch.el || this.auto.einruecken) { for (const s of S) this.baueAb(s); this.melde('stand'); continue; }
      l.rueckbau = 'frage'; const chef = Object.values(this.F).find((f) => f.lage === l.id && f.status === 4 && f.typ === 'ORGL') || Object.values(this.F).find((f) => f.lage === l.id && f.status === 4 && this.kann(f, 'fuehrung')); const N = S.filter((s) => STELLEN[s.typ].bau || s.typ === 'bus').map((s) => this.sname(s)); const n = this.patienten(l.id).length;
      this.anfrage({ von: chef?.ruf || 'Einsatzstelle', titel: 'Rückbau', lage: l.id, text: `${n ? 'Alle Patienten sind abtransportiert. ' : ''}${N.length > 1 ? `${N.slice(0, -1).join(', ')} und ${N.at(-1)} werden` : `${N[0]} wird`} nicht mehr gebraucht. Sollen wir zurückbauen?`, optionen: [{ text: 'Alles zurückbauen', funk: 'Rückbau freigegeben, Material verlasten und Vollzug melden', tu: 'ordneRueckbau', a: [l.id], lob: 1 }, { text: 'Vorerst stehen lassen', funk: 'Bleibt vorerst aufgebaut', tu: 'stelleBleibt', a: [l.id], lob: 0 }], frist: 120, standard: 0 });
    }
  },

  /* ---------- Vorziehen aus der Bereitstellung ---------- */
  inBereitstellung(f) { const s = f.stelle && this.S[f.stelle]; return f.status === 4 && !f.weg && s?.typ === 'br' && s.fuer !== 'fuehr' && !(f.anmeldung > this.t); },
  /** Das Fahrzeug faehrt nahe an die Arbeitsstelle, dort sitzt die Besatzung ab */
  vorruecken(fid, x, y, auf) {
    const f = this.F[fid], l = f && this.L[f.lage]; if (!l || f.status !== 4 || f.weg || f.defekt || f.pause) return false; const ab = auf === 'loeschen' ? 20 : auf === 'befreien' ? 10 : 15; const p = this.anfahrpunkt(f, x, y, Math.max(ab, this.zone(x, y) === 'gas' ? 60 : 0)); if (!p) return false; f.stelle = f.slot = null; f.abgerufen = true; f.haelt = false; f.vorAuf = auf || 'vor'; f.zw = p.w; const los = { art: 'fahre', p: [p.x, p.y], w: p.w, dann: { art: 'halt' } };
    if (f.trupps.every((t) => this.T[t].im)) { f.sammelt = los; this.pruefSammeln(f); } else this.aufsitzen(f, los); return true;
  },
  vorrueckTick() {
    if (this.t % 10 >= 1) return; for (const l of Object.values(this.L)) {
      if (l.status !== 'aktiv' || !l.eintreffen || OHNE.includes(l.art) || l.erkundet < 0.5) continue; const A = Object.values(this.F).filter((f) => f.lage === l.id); for (const f of A) if (f.vorAuf && f.status === 4 && !f.weg && !f.sammelt) { const n = f.nachAuf; f.vorAuf = f.nachAuf = null; if (n?.p) this.fzZu(f.id, n.p); else if (n?.auf) this.fzAuftrag(f.id, n.auf); }
      const R = A.filter((f) => this.inBereitstellung(f) && !f.sammelt && !f.haelt && ['fw', 'thw'].includes(TYPEN[f.typ].org) && f.trupps.every((i) => this.T[i].im)); if (!R.length) continue; const frei = Object.values(this.T).filter((t) => t.lage === l.id && !t.im && !t.auf && !t.fest); const B = this.bedarf(l).filter((b) => b.max > 0 && GERAET.includes(b.auf) && !frei.some((t) => b.wer.includes(t.art) && (!b.kann || this.kann(this.F[t.fz], b.kann)))).sort((a, b) => b.prio - a.prio);
      for (const b of B) { if (A.some((f) => f.vorAuf === b.auf)) continue; const kann = b.auf === 'befreien' ? 'th' : b.kann; const f = R.filter((q) => q.trupps.some((i) => b.wer.includes(this.T[i].art)) && (!kann || this.kann(q, kann))).sort((p, q) => Math.hypot(p.x - b.x, p.y - b.y) - Math.hypot(q.x - b.x, q.y - b.y))[0]; if (!f || !this.vorruecken(f.id, b.x, b.y, b.auf)) continue; this.sprich(f.ruf, `Rücken aus dem Bereitstellungsraum vor zur ${{ befreien: 'technischen Rettung', loeschen: 'Brandbekämpfung', abdichten: 'Gefahrenabwehr' }[b.auf] || 'Einsatzstelle'}.`, { an: this.el, prio: 1, x: f.x, y: f.y, lage: l.id }); break; }
    }
  },
};
