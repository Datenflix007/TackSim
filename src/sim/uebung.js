// Eingriffe der Uebungsleitung: Einsatzstopp und Abbruch einzelner Einsaetze. Dazu die Zuordnung neuer Stellen zum
// richtigen Einsatz, das Umparken auf den Halteplatz und der technische Bericht fuer Fehlermeldungen.
import { TYPEN } from '../data/fahrzeuge.js';
import { VERSION } from '../projekt.js';
const FEST = ['wachdienst', 'kats']; // Rahmenlagen, die das ganze Spiel tragen
export const uebung = {
  /* ---------- Einsatzstopp ---------- */
  /** Haelt neue Einsaetze und Stoerungen an. Laufende Einsaetze gehen weiter */
  setzeStopp(an) { an = !!an; if (!!this.stopp === an) return; this.stopp = an; this.sprich('Übungsleitung', an ? 'Einsatzstopp: Es kommen vorerst keine neuen Einsätze.' : 'Einsatzstopp ist aufgehoben, neue Einsätze sind wieder möglich.', { prio: 2 }); this.melde('stand'); },
  stoppTick() {
    if (!this.stopp) return; const spaeter = (o, k, n) => { if (o && o[k] != null) o[k] = Math.max(o[k], this.t + n); }; spaeter(this, 'naechste', 45); spaeter(this, 'naechsteEinsp', 60); spaeter(this, 'naechsterFall', 60); spaeter(this, 'naechsterStau', 60); spaeter(this.endlos, 'gross', 300); spaeter(this.veranst, 'naechster', 45); spaeter(this.kats, 'naechsterFall', 60);
    for (const q of this.plan) if (q.einsp || /^sz[A-Z]/.test(q.tu || '')) q.t += 1; this.plan.sort((a, b) => a.t - b.t);
  },
  abbrechbar() { return Object.values(this.L).filter((l) => l.status !== 'beendet' && !FEST.includes(l.art)); },
  /** Bricht einen Einsatz ab: Patienten und Gefahren verschwinden, alle Kraefte ruecken ein, nichts wird gewertet */
  brichAb(lid) {
    const l = this.L[lid]; if (!l || l.status === 'beendet' || FEST.includes(l.art)) return false; const weg = new Set([lid]); for (const id in this.P) if (this.P[id].lage === lid) weg.add(id); for (const id in this.G) if (this.G[id].lage === lid) weg.add(id); for (const id in this.S) if (this.S[id].lage === lid && !this.S[id].bleibt) weg.add(id);
    for (const t of Object.values(this.T)) { const a = t.auf; const mein = t.lage === lid || (t.fz && this.F[t.fz]?.lage === lid); if (weg.has(t.traegt)) t.traegt = null; if (a && (mein || ['p', 'pat', 'stelle', 'ziel', 'gef', 'lage'].some((k) => weg.has(a[k])))) this.brich(t); if (mein) { t.fest = false; t.halt = null; t._pf = null; } }
    for (const id of Object.keys(this.B)) if (this.B[id].lage === lid) this.entferneBarriere(id);
    for (const f of Object.values(this.F)) { const hatte = f.pat.some((i) => weg.has(i)); f.pat = f.pat.filter((i) => !weg.has(i)); f.laedt = f.laedt.filter((i) => !weg.has(i)); for (const k of ['stelle', 'zuteilung', 'gebunden', 'fuerPA', 'uebergabe']) if (weg.has(f[k])) { f[k] = null; if (k === 'stelle') f.slot = null; } if (f.lage !== lid && !hatte) continue; f.haelt = f.befohlen = false; f.dann = null; if ([7, 8].includes(f.status)) { f.warte = null; f.begleiter = null; f.klinik = null; f.sammelt = null; if (!f.pat.length) { f.lage = null; this.heim(f); } } else f.sammelt = null; }
    for (const id in this.P) if (weg.has(id)) delete this.P[id]; for (const id in this.G) if (weg.has(id)) delete this.G[id];
    const trifft = (q) => weg.has(q.lage) || weg.has(q.pat) || (q.a || []).some((x) => weg.has(x)); this.plan = this.plan.filter((q) => !trifft(q)); this.anfragen = this.anfragen.filter((a) => !trifft(a)); if (this.anrufe) this.anrufe = this.anrufe.filter((a) => a.lage !== lid);
    l.verdeckt = false; l.abgebrochen = l.verbucht = true; l.still = true; this.beende(l); this.hindernisse(); this.sprich('Übungsleitung', `Einsatz ${l.titel}, ${l.ort} ist abgebrochen. Alle Kräfte rücken ein.`, { prio: 2 }); this.melde('stand'); return true;
  },
  brichAlleAb() { let n = 0; for (const l of this.abbrechbar()) if (this.brichAb(l.id)) n++; return n; },

  /* ---------- Welche Lage bekommt die neue Stelle? ---------- */
  /** Nicht die naechste Lage zaehlt allein: Ein Massenanfall geht einem kleinen Einsatz nebenan vor */
  lageFuer(x, y, wunsch, R = 900) {
    let b = null, bw = 1e9; for (const l of Object.values(this.L)) { if (l.status === 'beendet' || l.art === 'sanfall' || l.verdeckt) continue; const d = Math.hypot(l.x - x, l.y - y); if (d > R) continue; const n = this.patienten(l.id, (p) => p.entdeckt && p.zustand > 0 && !['klinik', 'entlassen'].includes(p.ort)).length; let w = d - (l.manv || n >= 5 ? 500 : 0) - Math.min(200, (l.nKraefte || 0) * 20) + (l.art === 'rd' ? 250 : 0) + (l.alarmZeit == null ? 150 : 0) + (l.art === 'wachdienst' ? 400 : 0) - (l.id === wunsch ? 250 : 0); if (Object.values(this.S).some((s) => s.lage === l.id && Math.hypot(s.x - x, s.y - y) < 160)) w -= 150; if (w < bw) { bw = w; b = l; } } return b;
  },
  /** Einsaetze, zu denen eine Stelle gehoeren kann */
  lagenNahe(x, y, R = 900) { return Object.values(this.L).filter((l) => l.status !== 'beendet' && !l.verdeckt && l.art !== 'sanfall' && Math.hypot(l.x - x, l.y - y) <= R); },
  stelleZuLage(sid, lid) { const s = this.S[sid], l = this.L[lid]; if (!s || !l || l.status === 'beendet' || s.lage === lid || s.bleibt) return; if (this.patienten(null, (p) => p.stelle === sid).length) { this.melde('tipp', { text: 'Dort liegen Patienten. Die Stelle bleibt bei ihrem Einsatz.' }); return; } const alt = s.lage; s.lage = lid; for (const f of Object.values(this.F)) if (f.lage === alt && f.stelle === sid) { f.stelle = null; f.slot = null; } this.sprich(this.el, `An alle: ${this.sname(s)} gehört jetzt zum Einsatz ${l.titel}, ${l.ort}.`, { an: 'alle', rolle: 'el', prio: 1 }); this.verteileNeu(s); this.melde('stand'); },
  /** Massenanfall auch dann erkennen, wenn die erste Lagemeldung noch zu wenige Verletzte nannte */
  pruefManv(l, typ) {
    if (!l || l.manv || ['sanfall', ...FEST].includes(l.art)) return; const n = this.patienten(l.id, (p) => p.entdeckt && !p.kraft).length; if (n >= 5) { l.manv = true; if (l.gemeldet) this.sprich('Einsatzstelle', `Nachmeldung ${l.titel}: inzwischen ${n} Verletzte, Stufe MANV ${n > 25 ? 50 : n > 10 ? 25 : 10}.`, { prio: 2, x: l.x, y: l.y }); this.melde('stand'); } else if (['pa', 'bhp', 'triage'].includes(typ) && n >= 3) l.manv = true;
  },

  /* ---------- Halteplatz ---------- */
  /** Wer beim Einrichten des Halteplatzes noch beschaeftigt war, parkt um, sobald er frei ist */
  halteplatzTick() {
    if (this.t % 5 >= 1) return; for (const l of Object.values(this.L)) if (l.status === 'aktiv' && !l.manv && l.eintreffen) this.pruefManv(l);
    for (const h of Object.values(this.S)) { if (h.typ !== 'rmhp' || h.bleibt) continue; const l = this.L[h.lage]; if (!l || l.status === 'beendet') continue; let frei = (h.park?.plaetze.length || 0) - Object.values(this.F).filter((f) => f.stelle === h.id).length;
      for (const f of Object.values(this.F)) { if (frei <= 0) break; const T = TYPEN[f.typ]; if (f.lage !== l.id || f.status !== 4 || !T.platz || T.luft || f.weg || f.sammelt || f.stelle === h.id || f.gebunden || f.fuerPA || f.haelt || f.befohlen || f.zuteilung || f.defekt || f.pat.length || f.laedt.length || f.pause || f.dienst || this.S[f.stelle]?.typ === 'rmhp') continue; if (f.id === l.ersteRTW && this.stellenVon(l.id, 'pa').some((s) => s.stufe === 1)) continue;
        if (!f.trupps.every((i) => { const t = this.T[i], a = t.auf; return t.im || (!t.traegt && !t.fest && !t.halt && (!a || a.art === 'warten' || (a.art === 'betreiben' && !a.bindung))); })) continue; for (const i of f.trupps) if (this.T[i].auf) this.brich(this.T[i]); if (this.S[f.stelle]?.typ === 'br') this.sprich('Transportorganisation', `${f.ruf}, Platz am Halteplatz ist frei, bitte vorrücken.`, { an: f.ruf, prio: 0, x: f.x, y: f.y, lage: l.id }); this.verlege(f.id, h.x, h.y, h.id); f.befohlen = false; frei--; } }
  },

  /* ---------- Bericht fuer Fehlermeldungen ---------- */
  /** Technischer Stand als Text. Enthaelt nur Spieldaten, keine Angaben zur Person oder zum Geraet */
  fehlerbericht(lid) {
    const l = this.L[lid], z = []; const Z = (s) => z.push(s); Z(`Version ${VERSION}, ${this.titel}, Modus ${this.modus}, Karte ${this.karte.name}`); Z(`Startwert ${this.seed}, Übungszeit ${Math.floor(this.t / 60)}:${String(Math.floor(this.t % 60)).padStart(2, '0')}, Uhrzeit ${this.uhrzeit()}, ${this.real ? 'realistisch' : 'gerafft'}, Umfang ${this.mikro}`); Z(`Automatik: ${Object.entries(this.auto).filter(([, v]) => v).map(([k]) => k).join(', ') || 'keine'}`); Z(`Weitere Einsätze: ${Object.values(this.L).filter((q) => q.status !== 'beendet' && q.id !== lid).length}`); { const sp = (n) => { for (const m of this.funk.filter((q) => !q.frei).slice(-n)) Z(`- ${m.kanal || m.kreis} ${m.von}: ${String(m.text).slice(0, 140)}`); }; Z(`Post: ${this.post.filter((m) => m.stand === 'offen').length} offen von ${this.post.length}${this.konferenz ? `, Pressekonferenz ${this.konferenz.phase} (${this.konferenz.wer})` : ''}, offene Fragen: ${this.anfragen.map((a) => a.titel || '?').join(', ') || 'keine'}`); if (!l) { Z(''); Z('Einsätze:'); for (const q of Object.values(this.L).filter((x) => x.status !== 'beendet').slice(-14)) Z(`- ${q.titel} (${q.art}, ${q.status}) seit ${Math.round((this.t - q.beginn) / 60)} min, ${q.nKraefte || 0} Fahrzeuge vor Ort, ${this.patienten(q.id).length} Patienten${q.kripo ? `, Verstorbene: ${q.kripo}` : ''}`); Z(''); Z('Letzte Funksprüche:'); sp(16); return z.join('\n'); } }
    Z(''); Z(`Einsatz: ${l.titel} (${l.stichwort}), ${l.ort}, ${l.status}${l.manv ? ', MANV' : ''}, seit ${Math.round((this.t - l.beginn) / 60)} min`); Z(`Stab: ${Object.keys(l.stab || {}).join(', ') || 'keiner'}; Disponenten: ${l.dispoN || 0}; Sprechgruppen: ${Object.entries(l.funkplan || {}).map(([k, v]) => k + '=' + v).join(', ') || 'keine'}${l.kripo ? `; Verstorbene: ${l.kripo}${l.kvdRuf ? ' (Bereitschaftsdienst)' : ''}` : ''}`); const P = this.patienten(lid), je = {}; for (const p of P) { const k = `SK ${p.sk || '?'} ${p.ort}${p.stelle ? ' ' + (this.S[p.stelle]?.typ || '?') : ''}${p.fz ? ' (zugeteilt)' : ''}`; je[k] = (je[k] || 0) + 1; } Z(`Patienten ${P.length}: ${Object.entries(je).map(([k, n]) => `${n}x ${k}`).join('; ') || 'keine'}`);
    Z('Stellen: ' + (Object.values(this.S).filter((s) => Math.hypot(s.x - l.x, s.y - l.y) < 900).map((s) => `${s.typ} ${s.status}${s.stufe > 1 ? ' Stufe ' + s.stufe : ''}${s.lage === lid ? '' : ' (anderer Einsatz)'}`).join('; ') || 'keine')); const F = Object.values(this.F).filter((f) => f.lage === lid); Z(`Fahrzeuge ${F.length}:`); for (const f of F.slice(0, 40)) Z(`- ${TYPEN[f.typ].kurz} ${f.ruf.split(' ').at(-1)}: Status ${f.status}${f.stelle ? ' an ' + (this.S[f.stelle]?.typ || '?') : ''}${['bereit', 'haelt', 'befohlen', 'gebunden', 'zuteilung', 'sammelt', 'defekt'].filter((k) => f[k]).map((k) => ' ' + k).join('')}, ${f.trupps.map((i) => this.T[i].im ? 'im Fahrzeug' : this.T[i].auf?.art || 'frei').join('/')}`);
    Z(''); Z('Letzte Funksprüche:'); for (const m of this.funk.filter((q) => !q.frei).slice(-10)) Z(`- ${m.von}: ${String(m.text).slice(0, 140)}`); return z.join('\n');
  },
};
