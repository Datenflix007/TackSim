// Sprechgruppen: Alle Kraefte melden sich zuerst auf dem Leitstellenkanal ihres Funkkreises (F_XYZ_ILS, R_XYZ_ILS, K_XYZ_ILS).
// Die Einsatzleitung teilt den Diensten, Abschnitten und Stellen die Gruppen 1 bis 4 und je einen Fuehrungskanal zu. Sind
// Disponenten in der Einsatzleitung, hoeren sie die zugeteilten Gruppen ab, entscheiden Alltaegliches selbst und geben
// nur Wichtiges weiter. Dazu die Stufe der Fuehrungsunterstuetzung, nach der sich auch Post und Presse richten.
import { TYPEN } from '../data/fahrzeuge.js'; import { STELLEN } from '../data/tafeln.js'; import { ENTSCHEIDUNGEN } from '../data/entscheidungen.js';
export const NETZE = { F: 'Feuerwehr', R: 'Rettungsdienst', K: 'Katastrophenschutz', P: 'Polizei', Z: 'Zusammenarbeit' };
export const GRUPPEN = ['1', '2', '3', '4', 'F'];
/** Gruppen der taktisch-betrieblichen Zusammenarbeit (TBZ), dienstuebergreifend, vor Nutzung bei der Leitstelle anzufordern */
export const TBZ = ['1', '2'];
export const FUSTUFE = ['keine', 'Grundausstattung', 'ausgebaut', 'voll besetzt'];
/** Disponenten, die ein Fuehrungsfahrzeug mitbringt. Annahme, keine Vorgabe */
export const DISPONENTEN = { ELW1: 1, ELWSAN: 1, MTWTHW: 1, ELW2: 3 };
const RD = new Set(['RTW', 'KTW', 'NEF', 'LNA', 'ORGL', 'ITW', 'SRTW', 'RTH', 'ITH', 'UTV', 'ATV']);
/** Diese Fragen entscheidet immer der Mensch an der Spitze */
const CHEFSACHE = new Set(['Verstorbene', 'Pressekonferenz', 'Dekon-Platz', 'Patientenablage', 'Unwetter', 'Durchsage', 'Lageende', 'Entwarnung', 'Deich sichern', 'Klinikum schützen', 'Fluss nicht passierbar', 'Kritischer Patient']);
const ZURSTELLE = [[/Sanitäter|Sichtung|Notarzt|LNA|Rettungsdienst|Transportorg|Patienten|Ablage|Arzt/i, 'R'], [/THW|Betreuung|Verpflegung|Hunde|Küche|Logistik|Material|PSNV|Krisen/i, 'K']];
export const funkplan = {
  /** Kuerzel des Funkkreises, etwa AUE fuer Auenstadt */
  kreisCode() { return this.kuerzel ||= (this.karte.kennung || this.karte.name || 'XYZ').normalize('NFD').replace(/[^A-Za-z]/g, '').slice(0, 3).toUpperCase().padEnd(3, 'X'); },
  gruppenName(k) { return k[0] === 'Z' ? `TBZ_${this.kreisCode()}_${k.slice(1)}` : k === 'POL' ? `P_${this.kreisCode()}_ILS` : `${k[0]}_${this.kreisCode()}_${k.slice(1)}`; },
  netzVon(f) { const o = TYPEN[f.typ]?.org; return o === 'pol' ? 'P' : o === 'fw' ? 'F' : o === 'thw' ? 'K' : RD.has(f.typ) ? 'R' : 'K'; },
  /** Wer nutzt die Gruppe? alle | ea1 bis ea5 | s + Kennung der Stelle | fuehr */
  zweckName(l, z, N) { if (!z) return 'nicht zugeteilt'; if (z === 'alle') return N === 'Z' ? 'alle Dienste' : N ? NETZE[N] : 'alle Kräfte vor Ort'; if (z === 'fuehr') return 'Führungskräfte'; if (z.startsWith('ea')) { const e = l.ea?.find((q) => q.nr === +z.slice(2)); return e ? `EA ${e.nr} ${e.name}` : 'aufgelöster Abschnitt'; } const s = this.S[z.slice(1)]; return s ? this.sname(s) : 'aufgelöste Stelle'; },
  zwecke(l, k) { const N = k[0]; if (N === 'P') return [['alle', 'alle Polizeikräfte'], ['fuehr', 'Führungskräfte'], ...(l.ea || []).map((e) => ['ea' + e.nr, `EA ${e.nr} ${e.name}`])]; if (N === 'Z') return [['fuehr', 'Führungskräfte aller Dienste'], ['alle', 'alle Dienste'], ...(l.ea || []).map((e) => ['ea' + e.nr, `EA ${e.nr} ${e.name}`]), ...this.stellenVon(l.id, 'br').map((s) => ['s' + s.id, this.sname(s)])]; const st = Object.values(this.S).filter((s) => s.lage === l.id && (N === 'R' ? ['triage', 'pa', 'bhp', 'rmhp', 'uhs'] : N === 'K' ? ['betreuung', 'unterkunft', 'verpflegung', 'bhp', 'psnv', 'leuchtturm', 'br'] : ['br', 'dekon', 'el', 'eal']).includes(s.typ)); return [['alle', `alle ${NETZE[N]}`], ...(l.ea || []).map((e) => ['ea' + e.nr, `EA ${e.nr} ${e.name}`]), ...st.map((s) => ['s' + s.id, this.sname(s)]), ['fuehr', 'Führungskräfte']]; },
  /** Belegt ein anderer Einsatz die Gruppe? */
  gruppeBelegt(k, lid) { return Object.values(this.L).find((l) => l.id !== lid && l.status !== 'beendet' && l.funkplan?.[k]) || null; },
  setzeSprechgruppe(lid, k, z) {
    const l = this.L[lid]; if (!l || !/^([FRKP][1-4F]|Z[12])$/.test(k)) return; if (z && k[0] === 'Z' && !l.tbz) { this.melde('tipp', { text: 'TBZ-Gruppen gibt erst die Leitstelle frei. Fordere sie im Tableau Sprechgruppen an.' }); return; } if (z && k[0] === 'P' && !this.polVerbindung(lid)) { this.melde('tipp', { text: 'Zur Polizei besteht noch keine Funkverbindung.' }); return; } const P = l.funkplan ||= {}; if (!z) { if (!P[k]) return; delete P[k]; this.sprich(this.el, `${this.gruppenName(k)} ist aufgehoben, alle zurück auf ${k[0] === 'Z' ? 'die Gruppen ihrer Dienste' : this.gruppenName(k[0] === 'P' ? 'POL' : k[0] + 'ILS')}.`, { an: NETZE[k[0]], rolle: 'el', prio: 0, lage: lid, kanal: k }); this.melde('stand'); return; }
    const b = this.gruppeBelegt(k, lid); if (b) { this.melde('tipp', { text: `${this.gruppenName(k)} nutzt schon der Einsatz „${b.titel}“.` }); return; } if (!this.zwecke(l, k).some(([w]) => w === z)) return; for (const q in P) if (q !== k && q[0] === k[0] && P[q] === z) delete P[q]; P[k] = z; this.sprich(this.el, `${this.zweckName(l, z, k[0])}: Schaltet um auf ${this.gruppenName(k)}.`, { an: NETZE[k[0]], rolle: 'el', prio: 1, lage: lid, kanal: k[0] === 'P' ? 'POL' : k[0] === 'Z' ? 'FILS' : undefined }); this.melde('stand');
  },
  /** TBZ-Gruppen bei der Leitstelle anfordern. Sie prueft und gibt nach kurzer Zeit frei */
  fordereTbz(lid) { const l = this.L[lid]; if (!l || l.tbz || l.tbzT) return; l.tbzT = this.t; this.sprich(this.el, `Leitstelle von Einsatzleitung: Bitte ${this.gruppenName('Z1')} und ${this.gruppenName('Z2')} für die Zusammenarbeit mit Polizei und anderen Diensten freigeben.`, { an: 'Leitstelle', rolle: 'el', prio: 1, lage: lid, kanal: 'FILS' }); this.plane(this.D(110), { tu: 'gibTbzFrei', a: [lid] }); this.melde('stand'); },
  gibTbzFrei(lid) { const l = this.L[lid]; if (!l || l.status === 'beendet') return; const b = TBZ.map((q) => this.gruppeBelegt('Z' + q, lid)).filter(Boolean); if (b.length === TBZ.length) { l.tbzT = null; this.sprich('Leitstelle', `Die TBZ-Gruppen sind durch den Einsatz „${b[0].titel}“ belegt. Bitte später erneut anfragen.`, { rolle: 'lst', prio: 2, lage: lid }); return; } l.tbz = true; this.sprich('Leitstelle', `${this.gruppenName('Z1')} und ${this.gruppenName('Z2')} sind für euch freigegeben. Polizei ist informiert.`, { rolle: 'lst', prio: 2, lage: lid }); this.melde('stand'); },
  /** TBZ-Gruppe, auf der auch die Polizei mithoert */
  tbzGruppe(l) { const P = l?.funkplan; return P && Object.keys(P).find((k) => k[0] === 'Z' && P[k]) || null; },
  /** Uebliche Aufteilung: je Dienst eine Gruppe, Transport getrennt, Fuehrung auf eigenem Kanal */
  funkVorschlag(lid) {
    const l = this.L[lid]; if (!l) return; const P = l.funkplan ||= {}, frei = (k) => !P[k] && !this.gruppeBelegt(k, lid); const da = (n) => Object.values(this.F).some((f) => f.lage === lid && f.status !== 2 && this.netzVon(f) === n); const gib = (N, z) => { if (Object.keys(P).some((k) => k[0] === N && P[k] === z)) return 0; const k = (z === 'fuehr' ? ['F'] : ['1', '2', '3', '4']).map((q) => N + q).find(frei); if (k) P[k] = z; return k ? 1 : 0; }; let n = 0; for (const N of ['F', 'R', 'K']) if (da(N)) n += gib(N, 'alle');
    const h = this.stellenVon(lid, 'rmhp')[0]; if (h && da('R')) n += gib('R', 's' + h.id); n += gib('F', 'fuehr'); if (n) { const T = Object.keys(P).filter((k) => P[k]).sort().map((k) => `${this.zweckName(l, P[k], k[0])} auf ${this.gruppenName(k)}`); this.sprich(this.el, `An alle: Neue Funkskizze. ${T.join(', ')}.`, { an: 'alle', rolle: 'el', prio: 2, lage: lid, klar: true }); } this.melde('stand'); return n;
  },
  /** Sprechgruppe einer Einheit oder Stelle, sonst der Leitstellenkanal */
  gruppeFuer(l, N, o = {}) { const P = l?.funkplan; if (P) { const tb = (z) => z && Object.keys(P).find((k) => k[0] === 'Z' && P[k] === z), Z = (o.fuehr && tb('fuehr')) || tb(o.stelle && 's' + o.stelle) || tb(o.ea && 'ea' + o.ea); if (Z) return Z; const such = (z) => z && Object.keys(P).find((k) => k[0] === N && P[k] === z); const k = (o.fuehr && (such('fuehr') || (N !== 'P' && P.FF === 'fuehr' && 'FF'))) || such(o.stelle && 's' + o.stelle) || such(o.ea && 'ea' + o.ea) || such('alle') || tb('alle'); if (k) return k; } return N === 'P' ? 'POL' : N + 'ILS'; },
  /** Kanal eines Absenders: Fahrzeug, Stelle oder Funktion */
  kanalVon(von, l, f) {
    if (f) { const N = this.netzVon(f); return this.gruppeFuer(this.L[f.lage] || l, N, { stelle: f.zuteilung || f.stelle, ea: f.ea, fuehr: this.kann(f, 'fuehrung') || f.typ === 'VBEAMT' }); } if (!l) return 'FILS'; const s = Object.values(this.S).find((q) => q.lage === l.id && this.sname(q) === von); if (s) { const N = ['triage', 'pa', 'bhp', 'rmhp', 'uhs'].includes(s.typ) ? 'R' : ['betreuung', 'unterkunft', 'verpflegung', 'psnv', 'leuchtturm', 'sandsack'].includes(s.typ) ? 'K' : 'F'; return this.gruppeFuer(l, N, { stelle: s.id }); } return this.gruppeFuer(l, (ZURSTELLE.find(([r]) => r.test(von)) || [0, 'F'])[1]);
  },
  /** Kanalname fuer die Anzeige */
  kanalName(k) { return !k ? '' : k === 'TEL' ? 'Telefon' : this.gruppenName(k); },

  /* ---------- Disponenten in der Einsatzleitung ---------- */
  disponenten(lid) { const l = this.L[lid]; if (!l) return 0; if (!this.mensch.el) return 6; if (!Object.values(this.S).some((s) => s.lage === lid && s.typ === 'el' && s.status === 'ok')) return 0; let n = 0; for (const f of Object.values(this.F)) if (f.lage === lid && f.status === 4 && !f.weg && !f.defekt) n += DISPONENTEN[f.typ] || 0; if (n && l.stab?.S6) n++; return Math.min(6, n); },
  /** Jeder Disponent hoert zwei Gruppen. Reihenfolge: erste Gruppen aller Dienste, dann die uebrigen */
  besetzteGruppen(l) { const K = Object.keys(l.funkplan || {}).sort((a, b) => GRUPPEN.indexOf(a.slice(1)) - GRUPPEN.indexOf(b.slice(1)) || 'FRKPZ'.indexOf(a[0]) - 'FRKPZ'.indexOf(b[0])); return new Set(K.slice(0, (l.dispoN || 0) * 2)); },
  /** 0 keine, 1 Grundausstattung, 2 ausgebaut, 3 voll besetzt */
  fuStufe(l) { if (!l) return 0; if (!this.mensch.el) return 3; const n = l.dispoN || 0, st = Object.keys(l.stab || {}).length; return !n ? 0 : n >= 3 && st >= 3 ? 3 : n >= 2 || st >= 2 ? 2 : 1; },
  /** Hoert ein Disponent mit? Dann kommt ein Spruch nur durch, wenn er wichtig ist */
  gefiltert(m) { if (m.rolle !== 'einheit' || m.dringend || m.prio >= 2 || !/^[FRKPZ][1-4F]$/.test(m.kanal || '')) return false; const l = this.L[m.lage]; return !!l && this.besetzteGruppen(l).has(m.kanal); },
  chefsache(a) { return !!a.dringend || !!a.chef || CHEFSACHE.has(a.titel) || !!a.fuer; },
  /** Beste Antwort nach Bewertung, mit kleiner Fehlerquote */
  besteAntwort(a, guete = 0.9) { const E = a.optionen[0]?.tu === 'entscheide' && ENTSCHEIDUNGEN.find((e) => e.id === a.optionen[0].a[0]); const L = a.optionen.map((o, i) => [o.ui === 'dispo' ? -9 : E ? E.optionen[i]?.lob ?? 0 : o.lob ?? (i === (a.standard ?? 0) ? 0.5 : 0), i]).sort((x, y) => y[0] - x[0]); return (this.rp() < guete || L.length < 2 || L[1][0] < 0 ? L[0] : L[1])[1]; },
  funkplanTick() {
    if (this.t % 2 >= 1) return; for (const l of Object.values(this.L)) {
      if (l.status !== 'aktiv' || ['sanfall', 'wachdienst', 'rd'].includes(l.art)) continue; if (this.t % 10 < 1) { const n = this.disponenten(l.id), alt = l.dispoN || 0; if (n !== alt) { l.dispoN = n; if (this.mensch.el && n > alt && !alt) this.sprich('Fernmeldestelle', Object.keys(l.funkplan || {}).length ? 'Fernmeldeplätze sind besetzt, wir hören die zugeteilten Gruppen ab.' : 'Fernmeldeplätze sind besetzt. Teile Sprechgruppen zu, dann nehmen wir dir die Routine ab.', { prio: 2, lage: l.id, x: l.x, y: l.y }); } if (!this.mensch.el && l.manv && !Object.keys(l.funkplan || {}).length) this.funkVorschlag(l.id); if (l.funkplan) for (const k in l.funkplan) { const z = l.funkplan[k]; if ((z[0] === 's' && !this.S[z.slice(1)]) || (z.startsWith('ea') && !l.ea?.some((e) => e.nr === +z.slice(2)))) delete l.funkplan[k]; } }
      if (!l.dispoN || !l.funkplan || !this.mensch.el) continue; const B = this.besetzteGruppen(l); if (!B.size) continue;
      for (const a of [...this.anfragen]) if (a.lage === l.id && !this.chefsache(a) && B.has(a.kanal) && this.t - a.t > this.D(45)) { const i = this.besteAntwort(a), o = a.optionen[i]; (l.dispoLog ||= []).push({ t: Math.round(this.t), k: a.kanal, von: a.von, titel: a.titel || 'Anfrage', text: o.text }); if (l.dispoLog.length > 30) l.dispoLog.shift(); l.dispoZahl = (l.dispoZahl || 0) + 1; this.antworteAls(a.id, i, 'Fernmeldestelle'); }
      if ((l.dispoZahl || 0) > (l.dispoGemeldet || 0) && this.t > (l.dispoBericht || 0)) { const n = l.dispoZahl - (l.dispoGemeldet || 0), q = l.dispoLog.at(-1); if (l.dispoBericht) this.sprich('Fernmeldestelle', `Zwischenstand: ${n === 1 ? 'Eine Anfrage' : n + ' Anfragen'} selbst erledigt, zuletzt ${q.titel}: ${q.text.replace(/[.!?]+$/, '')}. Für dich liegt nichts an.`, { prio: 2, lage: l.id }); if (l.dispoBericht) l.dispoGemeldet = l.dispoZahl; l.dispoBericht = this.t + this.D(1500); }
    }
  },
};
void STELLEN;
