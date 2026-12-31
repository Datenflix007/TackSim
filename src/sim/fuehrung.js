// Fuehrung: Einsatzabschnitte, Stabsfunktionen S1 bis S6, Entscheidungen, Materialhaushalt, Einzelbefehle an Trupps.
import { inPoly, mitte } from '../karte/geo.js';
import { ENTSCHEIDUNGEN } from '../data/entscheidungen.js';
import { VORRAT, TYPEN, DIENST } from '../data/fahrzeuge.js'; import { BESORGUNG } from './logistik.js'; import { BELADUNG } from './versorgung.js';

export const STAB = { S1: ['Personal, innerer Dienst', 'führt die Kräfteübersicht und organisiert Ablösung'], S2: ['Lage', 'führt Lagekarte und Tagebuch, Erkundung schneller'], S3: ['Einsatz', 'zieht Kräfte aus der Bereitstellung nach und ordnet Abschnitte'], S4: ['Versorgung', 'bestellt Material nach, bevor es ausgeht'], S5: ['Presse und Medien', 'übernimmt Medien und Bürgertelefon'], S6: ['Information und Kommunikation', 'entlastet das Funknetz'] };
/** Wie viele Stabsfunktionen ein Fuehrungsfahrzeug besetzen kann */
export const STABPLAETZE = { KDOW: 0, ELW1: 2, ELWSAN: 1, ORGL: 0, MTWTHW: 1, ELW2: 6 };
export const MATERIAL = { pak: 'Patientenanhängekarten', o2: 'Sauerstoff', verband: 'Verbandmaterial', decken: 'Decken', wasser: 'Trinkwasser', sprit: 'Kraftstoff', essen: 'Verpflegung', akku: 'Akkus und Funkgeräte', technik: 'Kabel und Leuchtmittel' };
export const AUFTRAG = { frei: 'Allgemein', brand: 'Brandbekämpfung', th: 'Technische Rettung', med: 'Medizinische Rettung', transport: 'Transport', betreuung: 'Betreuung', absperrung: 'Absperrung', cbrn: 'CBRN und Dekon' };
const PASST = { loeschen: 'brand', befreien: 'th', suchen: 'th', arbeit: 'th', retten: 'med', sichten: 'med', umlagern: 'med', verlegen: 'med', betreiben: 'med', versorgen: 'med', aufbau: 'med', betreuen: 'betreuung', sperren: 'absperrung', leichenschau: 'absperrung', absperren: 'absperrung', sichern: 'absperrung', abdichten: 'cbrn', dekon: 'cbrn' };
const EAFARBE = ['#c8102e', '#0a4a9b', '#17803a', '#b98300', '#7a3b9b'];
const HOLT = ['ELWSAN', 'WLF_LOG', 'GWLOG', 'BTLKW', 'FKH']; // geben Material nur auf Anforderung ab

export const fuehrung = {
  /* ---------- Abfragen fuer die Entscheidungen ---------- */
  hat(l, typ) { return !!l && Object.values(this.S).some((s) => s.lage === l.id && s.typ === typ && s.status === 'ok'); },
  gefahr(l, typ) { return !!l && Object.values(this.G).some((g) => g.lage === l.id && !g.aus && g.typ === typ); },
  vorOrt(l, was) { return l ? Object.values(this.F).filter((f) => f.lage === l.id && f.status === 4 && (f.typ === was || TYPEN[f.typ].org === was)).length : 0; },
  /** Rettung und Gefahrenabwehr sind fertig, es laufen nur noch Ermittlung, Bestatter oder Abschlepper: keine neuen Stoerungen mehr */
  abgearbeitet(l) { return !!l && !['wachdienst', 'kats', 'sanfall'].includes(l.art) && l.erkundet >= 0.99 && !(l.arbeit && !l.arbeit.fertig) && !(l.suche && !l.suche.fund) && !this.gefahren(l.id).length && !this.patienten(l.id, (p) => p.zustand > 0 && !['klinik', 'entlassen', 'fz'].includes(p.ort)).length; },
  offenePatienten(l) { return l ? this.patienten(l.id, (p) => p.entdeckt && p.zustand > 0 && !['klinik', 'entlassen', 'fz'].includes(p.ort)).length : 0; },

  /* ---------- Stab ---------- */
  stabPlaetze(lid) { const el = Object.values(this.S).some((s) => s.lage === lid && (s.typ === 'el' || s.sanEl) && s.status === 'ok'); if (!el) return 0; let n = 0; for (const f of Object.values(this.F)) if ((f.lage === lid && f.status === 4 && !f.weg) || (f.veranst && f.status === 1 && lid === this.veranst?.lage)) n += STABPLAETZE[f.typ] || 0; return Math.min(6, n); },
  setzeStab(lid, s, an) {
    const l = this.L[lid]; if (!l || !STAB[s]) return; l.stab ||= {}; if (!an) delete l.stab[s]; else { if (l.stab[s]) return; if (Object.keys(l.stab).length >= this.stabPlaetze(lid)) { this.melde('tipp', { text: 'Kein freier Platz im Stab. Ein ELW 2 bietet Platz für alle sechs Funktionen.' }); return; } l.stab[s] = { t: this.t, gemacht: 0 }; this.sprich(this.el, `${s} ${STAB[s][0]} ist besetzt.`, { an: 'alle', rolle: 'el', prio: 1 }); } this.melde('stand');
  },
  stabTick() {
    for (const l of Object.values(this.L)) { if (l.status !== 'aktiv') continue; const st = l.stab; if (st) { const n = this.stabPlaetze(l.id), K = Object.keys(st); while (K.length > n) { const k = K.pop(); delete st[k]; this.sprich('Einsatzleitung', `${k} kann nicht mehr besetzt werden, Führungsfahrzeug fehlt.`, { prio: 2 }); }
        if (st.S3 && this.t % 30 < 1) this.s3Tick(l); if (st.S4 && this.t % 25 < 1) this.s4Tick(l); if (st.S1) l.belastung = Math.max(0, (l.belastung || 0) - 0.02); }
      l.belastung = Math.min(100, (l.belastung || 0) + (l.nKraefte > 3 ? 0.006 : 0) * (this.real ? 0.4 : 1) + (this.wetter === 'hitze' ? 0.006 : 0)); }
  },
  /** S3 zieht Kraefte vor, sobald vorn Arbeit offen ist */
  s3Tick(l) { const frei = Object.values(this.T).some((t) => t.lage === l.id && !t.im && !t.auf && ['fw', 'thw'].includes(t.art)); if (frei) return; const f = Object.values(this.F).find((q) => q.lage === l.id && q.status === 4 && q.stelle && this.S[q.stelle]?.typ === 'br' && this.S[q.stelle].fuer !== 'fuehr' && ['fw', 'thw'].includes(TYPEN[q.typ].org) && !q.abgerufen); if (f && this.bedarf(l).some((b) => b.prio > 6 && b.wer.includes('fw'))) { l.stab.S3.gemacht++; this.sprich('S3', `${f.ruf} aus dem Bereitstellungsraum vorziehen.`, { an: f.ruf, rolle: 'el', prio: 0 }); this.abrufen(f.id); } },
  s4Tick(l) { if (this.mikro < 2) return; for (const k of ['pak', 'o2', 'verband', 'sprit']) if (this.anteil(l, k) < 35 && !(l.bestellt?.[k] > this.t)) { l.stab.S4.gemacht++; this.fordereMaterial(l.id, k, 'S4'); return; } },

  /* ---------- Entscheidungen ---------- */
  entscheidungTick() {
    if (this.t < this.naechsteEnt) return; const L = Object.values(this.L).filter((l) => l.status === 'aktiv' && l.eintreffen && !['sanfall', 'rd'].includes(l.art) && (l.nKraefte >= 2 || l.art === 'wachdienst') && !this.abgearbeitet(l)); const V = this.veranst && !this.veranst.zu ? this.L[this.veranst.lage] : null; if (V && !L.includes(V)) L.push(V);
    const abstand = { 1: 330, 2: 165, 3: 85 }[this.mikro] || 165; if (!L.length) { this.naechsteEnt = this.t + 30; return; } this.naechsteEnt = this.t + this.r.zw(0.7, 1.35) * abstand; if (this.anfragen.length > 2 + this.mikro) return;
    const l = this.r.aus(L), alter = this.t - (l.eintreffen ?? l.beginn); this.gehabt ||= {};
    const K = ENTSCHEIDUNGEN.filter((e) => { if (e.stufe > this.mikro || alter * (this.real ? 1 : 2.4) < e.phase[0] || alter > e.phase[1] || this.gehabt[e.id] > this.t - 5400) return false; try { return e.wenn(this, l); } catch { return false; } }); if (!K.length) return;
    let n = this.r() * K.reduce((s, e) => s + e.gewicht, 0); let e = K[0]; for (const q of K) { n -= q.gewicht; if (n <= 0) { e = q; break; } } this.gehabt[e.id] = this.t; this.stelleFrage(e, l);
  },
  stelleFrage(e, l) {
    const st = l.stab?.[e.stab]; if (st) { const O = e.optionen.map((o, i) => [o.lob, i]).sort((a, b) => b[0] - a[0]); const i = this.r() < 0.86 ? O[0][1] : O[Math.min(1, O.length - 1)][1]; st.gemacht++; this.sprich(e.stab, `${e.titel}: ${e.optionen[i].text}. Ist veranlasst.`, { prio: 1, rolle: 'el', klar: true }); this.entscheide(e.id, i, l.id, true); return; }
    this.anfrage({ von: e.von, titel: e.titel, lage: l.id, stab: e.stab, text: e.text, optionen: e.optionen.map((o, i) => ({ text: o.text, funk: o.funk, tu: 'entscheide', a: [e.id, i, l.id] })), frist: e.frist * (this.real ? 1.6 : 1), standard: e.standard });
  },
  entscheide(eid, i, lid, stab) {
    const e = ENTSCHEIDUNGEN.find((q) => q.id === eid), o = e?.optionen[i], l = this.L[lid]; if (!o) return; if (o.lob) this.wertung(stab ? Math.max(0, o.lob - 1) : o.lob, `${e.stab} ${e.titel}: ${o.text}`);
    for (const [w, a, b] of o.wirkung) {
      if (w === 'lager') this.buche(l, a, b); else if (w === 'alarm' && l) { const v = this.vorschlag(a, l.id); if (v.ids.length) this.alarmiere(v.ids, l.id); } else if (w === 'tempo' && l) l.tempo = { k: a, bis: this.t + b }; else if (w === 'netz') (this.netzExtra ||= []).push({ k: a, bis: this.t + b });
      else if (w === 'patienten' && l?.art === 'wachdienst') { if (this.veranst) this.sanfall(); } else if (w === 'patienten' && l && !this.abgearbeitet(l)) { const P = this.streue(l, a, l.ursache || 'panik', { radius: (l.radius || 20) + 12 }); for (const p of P) p.entdeckt = true; l.alleGesichtet = null; } else if (w === 'verschlechtern' && l) this.patienten(l.id, (p) => p.zustand > 0 && !['klinik', 'entlassen'].includes(p.ort)).sort((p, q) => p.zustand - q.zustand).slice(0, a).forEach((p) => { p.zustand = Math.max(8, p.zustand - 14); });
      else if (w === 'stabilisieren' && l) this.patienten(l.id, (p) => p.zustand > 0 && !['klinik', 'entlassen'].includes(p.ort)).sort((p, q) => p.zustand - q.zustand).slice(0, a).forEach((p) => { p.zustand = Math.min(95, p.zustand + 12); });
      else if (w === 'belastung' && l) l.belastung = Math.max(0, Math.min(100, (l.belastung || 0) + a)); else if (w === 'vertrauen') this.vertrauen = Math.max(0, Math.min(100, this.vertrauen + a)); else if (w === 'betroffene' && l) l.betroffene = Math.max(0, (l.betroffene || 0) + a);
    }
    if (o.folge) this.plane(this.r.zw(60, 140), { tu: 'folge', a: [e.von, o.folge, o.lob < 0 ? 2 : 1] });
  },
  folge(von, text, prio) { this.sprich(von, text, { prio }); },

  /* ---------- Material ---------- */
  vorrat(l) { const V = (l.vorrat ||= {}); for (const k in MATERIAL) V[k] ||= { ist: 0, soll: 0 }; return V; },
  /** Zelte, Beleuchtung und Funkgeraete verbrauchen laufend Technik und Akkus */
  materialTick() { if (this.mikro < 2 || this.t % 60 >= 1) return; for (const l of Object.values(this.L)) { if (l.status !== 'aktiv' || !l.vorrat) continue; const n = Object.values(this.S).filter((s) => s.lage === l.id && s.status === 'ok' && ['bhp', 'uhs', 'el', 'dekon', 'unterkunft', 'betreuung'].includes(s.typ)).length; const k = this.real ? 1 : 2.5; if (n) this.verbrauche(l, 'technik', n * 0.09 * k * (this.dunkel > 0.4 ? 2 : 1)); if (l.nKraefte > 3) this.verbrauche(l, 'akku', l.nKraefte * 0.035 * k); } },
  anteil(l, k) { const v = l?.vorrat?.[k]; return v && v.soll > 0 ? Math.round(v.ist / v.soll * 100) : 100; },
  buche(l, k, prozent) { if (!l) return; const v = this.vorrat(l)[k]; if (v?.soll) v.ist = Math.max(0, Math.min(v.soll, v.ist + v.soll * prozent / 100)); },
  /** Beim Eintreffen steht das mitgefuehrte Material bereit, Logistikfahrzeuge behalten es bis zum Abruf */
  entladeVorrat(f) { const M = VORRAT[f.typ], l = this.L[f.lage]; if (!l || f.vorratBei === l.id) return; this.ladeMed(l, BELADUNG[f.typ]); if (!M) { f.vorratBei = l.id; return; } f.vorratBei = l.id; f.ladung = { ...M }; if (HOLT.includes(f.typ) && !f.bringt) return; this.gibAb(f, l); },
  gibAb(f, l, nur) { const V = this.vorrat(l); for (const k in f.ladung || {}) { if (nur && k !== nur) continue; V[k].ist += f.ladung[k]; V[k].soll = Math.max(V[k].soll, V[k].ist); delete f.ladung[k]; } },
  verbrauche(l, k, n) { if (this.mikro < 2 || !l) return true; const v = this.vorrat(l)[k]; if (!v.soll) return true; if (v.ist < n) { v.ist = 0; if (!(l.leer?.[k])) { (l.leer ||= {})[k] = this.t; this.sprich('Material', `${MATERIAL[k]}: Vorrat aufgebraucht, wir brauchen Nachschub.`, { prio: 3, x: l.x, y: l.y }); } return false; } v.ist -= n; if (v.ist > v.soll * 0.25 && l.leer) l.leer[k] = 0; if (v.ist < v.soll * 0.25 && !(l.knapp?.[k] > this.t - 900)) { (l.knapp ||= {})[k] = this.t; this.sprich('Material', `${MATERIAL[k]} gehen zur Neige, noch ${Math.round(v.ist)}.`, { prio: 2, x: l.x, y: l.y }); } return true; },
  /** Moegliche Quellen fuer Material: Fahrzeug vor Ort oder nachzualarmieren */
  materialQuellen(lid, k) { const o = []; for (const f of Object.values(this.F)) { if (f.lage === lid && f.status === 4 && f.ladung?.[k]) o.push({ fid: f.id, menge: f.ladung[k], vorOrt: true }); } for (const typ of ['ELWSAN', 'GWLOG', 'WLF_LOG', 'GWSAN', 'WLF_MANV', 'BTLKW', 'GWBT', 'FKH', 'NEA', 'MZGW']) { const n = VORRAT[typ]?.[k]; const f = n && this.verfuegbar(typ)[0]; if (f) o.push({ fid: f.id, menge: n, vorOrt: false }); } return o; },
  fordereMaterial(lid, k, wer) {
    const l = this.L[lid]; if (!l) return; const q = this.materialQuellen(lid, k)[0]; (l.bestellt ||= {})[k] = this.t + 420; if (!q) { const B = Object.keys(BESORGUNG).find((b) => BESORGUNG[b].bringt[k]), bote = B && this.boten(lid)[0]; if (bote) { this.besorge(bote.id, B, lid); return; } this.sprich('Leitstelle', `${MATERIAL[k]}: Im Kreis ist nichts mehr verfügbar. Lieferung vom Nachbarkreis dauert.`, { rolle: 'lst', prio: 2 }); this.plane(this.D(2400), { tu: 'lieferung', a: [lid, k] }); return; }
    const f = this.F[q.fid]; if (q.vorOrt) { this.sprich(wer || this.el, `${MATERIAL[k]} am ${TYPEN[f.typ].kurz} abholen lassen.`, { an: 'alle', rolle: 'el', prio: 0 }); this.holeMaterial(lid, k, f.id); } else { this.sprich(wer || this.el, `${MATERIAL[k]} nachfordern, ${f.ruf} bringt Nachschub.`, { an: 'Leitstelle', rolle: 'el', prio: 1 }); f.bringt = true; this.alarmiere([f.id], lid, { still: true }); } this.melde('stand');
  },
  lieferung(lid, k) { const l = this.L[lid]; if (!l || l.status === 'beendet') return; if (k === 'verband') this.ladeMed(l, BELADUNG.GWSAN, 0.4); const v = this.vorrat(l)[k]; v.ist += 40; v.soll = Math.max(v.soll, v.ist); this.sprich('Leitstelle', `Lieferung ${MATERIAL[k]} ist an der Einsatzstelle eingetroffen.`, { rolle: 'lst', prio: 1 }); },
  /** Laeufer holt Material vom Fahrzeug zur Sichtung oder Ablage */
  holeMaterial(lid, k, fid) { const f = this.F[fid], l = this.L[lid]; const T = Object.values(this.T).filter((t) => t.lage === lid && !t.im && !t.traegt && !t.halt && ['san', 'fw', 'thw', 'bt'].includes(t.art) && !(t.auf?.bindung)); const t = T.filter((q) => !q.auf)[0] || T.filter((q) => ['warten', 'absperren', 'betreiben'].includes(q.auf?.art))[0]; if (!t) { this.gibAb(f, l, k); return; } this.brich(t); const s = Object.values(this.S).find((q) => q.lage === lid && ['triage', 'pa', 'bhp'].includes(q.typ)); this.gib(t, { art: 'material', eil: true, s: [{ g: { f: fid } }, { w: 40, txt: `${MATERIAL[k]} entladen` }, { f: 'uebernommen', a: [fid, lid, k] }, ...(s ? [{ g: { s: s.id, u: -6, v: 3 } }] : []), { w: 10, txt: 'Übergabe' }] }); },
  f_uebernommen(t, fid, lid, k) { const f = this.F[fid], l = this.L[lid]; if (f && l) { this.gibAb(f, l, k); this.sprich(t.name, `${MATERIAL[k]} übernommen.`, { prio: 0 }); } },

  /* ---------- Einsatzabschnitte ---------- */
  bildeAbschnitt(lid, o = {}) { const l = this.L[lid]; if (!l) return null; l.ea ||= []; if (l.ea.length >= 5) { this.melde('tipp', { text: 'Mehr als fünf Einsatzabschnitte führt eine Stelle nicht sinnvoll.' }); return null; } let n = 1; while (l.ea.some((e) => e.nr === n)) n++; const e = { nr: n, id: lid + 'ea' + n, name: o.name || AUFTRAG[o.auftrag || 'frei'], auftrag: o.auftrag || 'frei', farbe: EAFARBE[n - 1], pkt: o.pkt || null, leiter: null }; l.ea.push(e); this.sprich(this.el, `An alle: Einsatzabschnitt ${n}, ${e.name}, ist gebildet.`, { an: 'alle', rolle: 'el', prio: 1 }); this.melde('stand'); return e; },
  aendereAbschnitt(lid, nr, o) { const e = this.L[lid]?.ea?.find((q) => q.nr === nr); if (e) for (const k of ['name', 'auftrag', 'pkt', 'leiter']) if (o[k] !== undefined) e[k] = o[k]; if (e && o.auftrag && !o.name) e.name = AUFTRAG[o.auftrag]; this.melde('stand'); },
  loeseAbschnitt(lid, nr) { const l = this.L[lid]; if (!l?.ea) return; l.ea = l.ea.filter((e) => e.nr !== nr); for (const f of Object.values(this.F)) if (f.lage === lid && f.ea === nr) f.ea = null; this.melde('stand'); },
  weiseAbschnitt(fids, nr) { for (const id of [].concat(fids)) { const f = this.F[id]; if (!f) continue; f.ea = nr || null; const l = this.L[f.lage], e = l?.ea?.find((q) => q.nr === nr); if (e && this.kann(f, 'fuehrung') && !e.leiter) { e.leiter = f.id; this.sprich(f.ruf, `Übernehme Führung Einsatzabschnitt ${nr}.`, { prio: 1 }); } for (const t of f.trupps) { const q = this.T[t]; if (q.auf && !q.traegt && !q.halt && ['absperren', 'warten', 'betreiben', 'arbeit'].includes(q.auf.art)) this.brich(q); } } this.melde('stand'); },
  /** Zuschlag bei der Aufgabenwahl: eigener Abschnitt und passender Auftrag zuerst */
  eaZuschlag(l, t, b) { const nr = this.F[t.fz]?.ea; if (!nr) return 0; const e = l.ea?.find((q) => q.nr === nr); if (!e) return 0; let z = 0; if (e.auftrag !== 'frei') z += PASST[b.auf] === e.auftrag ? 3 : -2.5; if (e.pkt) z += inPoly(b.x, b.y, e.pkt) ? 2 : -3; return z; },
  /** Fuehrungsspanne: viele Einheiten ohne Abschnitte bremsen */
  spanne(l) { const n = l.nKraefte || 0; if (n < 7) return 1; const e = (l.ea || []).filter((q) => q.leiter && this.F[q.leiter]?.lage === l.id).length; const je = n / (1 + e * 1.0); return je <= 6 ? 0.94 : Math.min(1.35, 1 + (je - 6) * 0.02); },
  eaMitte(e, l) { if (e.pkt) return mitte(e.pkt); const f = this.F[e.leiter]; return f ? [f.x, f.y] : [l.x, l.y]; },

  /* ---------- Einzelbefehle an Trupps ---------- */
  /** Trupp geht zum Punkt und bleibt dort, bis er freigegeben wird */
  haltePosition(tid, x, y) { const t = this.T[tid]; if (!t || t.im) return; this.brich(t); t.fest = true; t.halt = [x, y]; this.gib(t, { art: 'halten', eil: true, s: [{ g: this.gel.frei(x, y, 20) }, { dauer: 1, txt: 'hält Position' }] }); },
  geheZu(tid, x, y) { const t = this.T[tid]; if (!t || t.im) return; this.brich(t); t.halt = null; t.fest = true; this.gib(t, { art: 'gehen', eil: true, s: [{ g: this.gel.frei(x, y, 20) }, { w: 15, txt: 'Erkundung' }] }); },
  gibTruppFrei(tid) { const t = this.T[tid]; if (!t) return; if (!t.traegt) this.brich(t); t.halt = null; t.fest = !!t.bsw; },
  sitzAuf(tid) { const t = this.T[tid], f = t && this.F[t.fz]; if (!f || t.im) return; this.brich(t); t.halt = null; t.fest = true; this.gib(t, { art: 'aufsitzen', eil: true, s: [{ g: { f: f.id } }, { f: 'einsteigen' }] }); },
  sitzAb(fid) { const f = this.F[fid]; if (!f || f.status !== 4 || f.weg) return; f.haelt = false; this.absitzen(f); },
  /** Besatzung bleibt im Fahrzeug und wartet am Standort */
  warte(fid) { const f = this.F[fid]; if (!f || f.status !== 4) return; f.haelt = true; f.bereit = !!this.typ(f).platz; for (const id of f.trupps) if (!this.T[id].im) this.sitzAuf(id); },
  /** Trupp in zwei kleinere Trupps teilen */
  teile(tid) { const t = this.T[tid]; if (!t || t.im || t.traegt || t.n < 2) return null; const id = this.id('t'), n = Math.floor(t.n / 2); t.n -= n; this.T[id] = { ...t, id, n, nr: t.nr + 5, auf: null, pfad: null, rest: null, traegt: null, x: t.x + 1.4, y: t.y + 0.6, halt: null, fest: false }; if (t.fz) this.F[t.fz].trupps.push(id); this.melde('stand'); return id; },
  besetze(tid, sid) { const t = this.T[tid], s = this.S[sid]; if (!t || !s) return; this.brich(t); t.halt = null; t.fest = true; t.lage = s.lage; const q = this.zelt(s, 1) || [0, 0]; this.gib(t, { art: 'betreiben', stelle: s.id, bindung: true, s: [{ g: { s: s.id, u: q[0], v: q[1] } }, { dauer: 1, txt: 'Patienten versorgen' }] }); },
  uebernimm(tid, pid) { const t = this.T[tid], p = this.P[pid], l = p && this.L[p.lage]; if (!t || !p) return; const z = l && this.zielstelle(l, p); if (!p.sk && ['san', 'arzt'].includes(t.art)) { this.brich(t); t.halt = null; t.fest = true; this.gib(t, { art: 'sichten', p: pid, s: [{ g: { p: pid } }, { w: 35, txt: 'Sichtung' }, { f: 'gesichtet', a: [pid] }] }); } else if (!z || (t.art === 'arzt' && p.ort === 'feld') || (['san', 'arzt'].includes(t.art) && p.ort === 'feld' && !l.manv)) this.versorgeVorOrt(t, p, l); else { this.brich(t); t.halt = null; t.fest = true; this.gib(t, { art: 'retten', p: pid, ziel: z.id, s: [{ g: { p: pid } }, { w: 20, txt: 'Patient aufnehmen' }, { f: 'aufnehmen', a: [pid] }, { g: { s: z.id, ...this.eingang(z) } }, { f: 'ablegen', a: [pid, z.id] }] }); } },
  /** Kein Ziel noetig: Rettungsdienst behandelt am Patienten, alle anderen leisten Erste Hilfe und bleiben bei ihm */
  versorgeVorOrt(t, p, l) { this.brich(t); t.halt = null; t.fest = true; if (l) t.lage = l.id; const rd = ['san', 'arzt'].includes(t.art); this.gib(t, { art: rd ? 'versorgen' : 'ersthilfe', p: p.id, pat: p.id, s: [{ g: { p: p.id } }, { dauer: 1, txt: t.art === 'arzt' ? 'Notarzt versorgt' : rd ? 'Versorgung am Einsatzort' : 'Erste Hilfe, bleibt beim Patienten' }] }); },
  setzeSchwerpunkt(lid, k) { const l = this.L[lid]; if (!l) return; l.schwerpunkt = k; this.sprich(this.el, `An alle: Schwerpunkt ${{ retten: 'Menschenrettung', brand: 'Brandbekämpfung' }[k] || 'ausgewogen'}.`, { an: 'alle', rolle: 'el' }); this.melde('stand'); },
  entlasseFreie(lid) { for (const f of Object.values(this.F)) if (f.lage === lid && f.status === 4 && !f.pat.length && !f.laedt.length && !f.gebunden && !f.zuteilung && f.trupps.every((t) => !this.T[t].auf)) this.einruecken(f.id); },
  dienstVon(id) { const f = this.F[id] || this.F[this.T[id]?.fz]; return f ? DIENST[TYPEN[f.typ].org] : this.T[id]?.art === 'pol' ? 'pol' : 'rd'; },
};
