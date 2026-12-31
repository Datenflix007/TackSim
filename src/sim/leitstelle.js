// Leitstelle: Auftraege per Statusbuchstabe an Einsatzmittel, Rollen (Leitstelle, Einsatzleitung, beides) und die
// Automatik fuer die jeweils unbesetzte Funktion. Buchstaben nach den Schulungsunterlagen (FMS, Leitstelle an Fahrzeug).
import { TYPEN } from '../data/fahrzeuge.js';
export const BUCHSTABEN = {
  A: ['Sammelruf', 'Alle Einheiten der Lage melden sich, danach folgt die Durchsage'], E: ['Einrücken, Abbruch', 'Einsatz abbrechen, sofort wieder Status 1'], C: ['Melden für Einsatzübernahme', 'Besatzung hält sich bereit, rückt schneller aus'], F: ['Melden über Draht', 'Rückmeldung per Telefon, entlastet das Funknetz'], H: ['Wache anfahren', 'Wird draußen nicht mehr gebraucht'], J: ['Sprechaufforderung', 'Antwort auf Status 5, Einheit darf sprechen'], L: ['Lagemeldung geben', 'Vor allem an Führungskräfte'], P: ['Pause nehmen', 'Besatzung ruht, Status 6'], U: ['Unerlaubte Statusfolge', 'Etwa 7, 8, 4 oder 7, 2'], c: ['Status korrigieren', 'Besatzung prüft und berichtigt ihren Status'], d: ['Transportziel mitteilen', 'Nach Status 7: Zielklinik nennen oder ändern'], h: ['Zielklinik ist verständigt', 'Voranmeldung, Übergabe geht schneller'], o: ['Arbeitsplätze belegt', 'Abfrageplätze für zwei Minuten gesperrt'],
};
export const FUNKTION = { beide: ['Leitstelle und Einsatzleitung', 'Du alarmierst, führst vor Ort und entscheidest alles selbst.'], lst: ['Nur Leitstelle', 'Du nimmst Notrufe an, alarmierst, vergibst Transportziele und hältst Kontakt über Status und Funk. Vor Ort führt die Automatik.'], el: ['Nur Einsatzleitung', 'Du führst an der Einsatzstelle. Alarmierung und Nachforderungen laufen über die Leitstelle.'] };
/** Anfragen, die die Leitstelle beantwortet */
const LST = new Set(['Nachforderung', 'Transport', 'Fahrzeugpanne', 'Betriebsstoff', 'Abschleppdienst', 'Statuskorrektur', 'Anforderung', 'Rückfrage der Klinik', 'Notaufnahme voll', 'Gefährliche Stelle']);

export const leitstelle = {
  setzeRolle(r) { this.mensch = { lst: r !== 'el', el: r !== 'lst' }; this.melde('stand'); },
  fuerLst(a) { return a.fuer ? a.fuer === 'lst' : LST.has(a.titel); },
  /** Wer sieht die Anfrage? Ist die andere Funktion unbesetzt, antwortet die Automatik */
  sieht(a, rolle) { if (rolle === 'beide') return true; if (rolle === 'lst') return this.fuerLst(a); if (rolle === 'el') return !this.fuerLst(a) || (!this.mensch.lst && a.titel === 'Nachforderung'); if (rolle === 'zu') return false; return !a.dienst || a.dienst === rolle; },

  /* ---------- Statusbuchstaben ---------- */
  sendeStatus(fids, b, arg) {
    const B = BUCHSTABEN[b]; if (!B) return; const L = [].concat(fids).map((i) => this.F[i]).filter(Boolean); if (!L.length && b !== 'o') return; const wer = b === 'A' ? 'alle' : L.map((f) => f.ruf).join(', '); this.status.push({ t: this.t, ruf: wer || 'alle', id: L[0]?.id, s: b, text: B[0], kreis: 'bos', lst: true }); this.melde('fms', this.status.at(-1)); this.verkehr = (this.verkehr || 0) + 0.006;
    if (b === 'o') { this.lstBelegt = this.t + 120; for (const f of L) void f; return; }
    if (b === 'A') { for (const f of L) this.melde('fms', { t: this.t, ruf: f.ruf, id: f.id, s: 'A', text: 'Sammelruf bestätigt', kreis: 'bos' }); if (arg) this.sprich('Leitstelle', `Durchsage an alle: ${String(arg).slice(0, 200)}`, { an: 'alle', rolle: 'lst', prio: 2, klar: true, frei: true }); return; }
    for (const f of L) this.wirke(f, b, arg); this.melde('stand');
  },
  wirke(f, b, arg) {
    const l = this.L[f.lage]; if (b === 'E' || b === 'H') { if (f.pause || f.status === 6) return this.ablehnen(f, 'Zurzeit Status 6, wir melden uns.'); if (f.pat.length) return this.ablehnen(f, 'Patient an Bord, erst nach der Übergabe.'); return this.einruecken(f.id); }
    if (b === 'C') { f.vorAlarm = this.t + 300; this.melde('fms', { t: this.t, ruf: f.ruf, id: f.id, s: 5, text: 'Bereit zur Einsatzübernahme', kreis: 'bos' }); return; }
    if (b === 'J') { const a = this.anfragen.find((q) => q.von === f.ruf); if (a) { a.gerufen = this.t; this.melde('sprechen', { id: a.id }); } else this.sprich(f.ruf, this.kurzlage(f), { prio: 1 }); return; }
    if (b === 'F') return void this.sprich(f.ruf, this.kurzlage(f), { prio: 1, kreis: 'tel', klar: true });
    if (b === 'L') { if (!l || f.status !== 4 || !l.eintreffen) return this.ablehnen(f, 'Wir sind noch nicht vor Ort, Lagemeldung folgt.'); l.lagebericht = this.t; l.zahlen = this.zaehle(l.id); return void this.sprich(f.ruf, this.lagebericht(l), { prio: 2, x: l.x, y: l.y }); }
    if (b === 'P') { if (![1, 2].includes(f.status) || f.ab !== null) return this.ablehnen(f, 'Pause geht erst, wenn wir frei sind.'); f.pause = { art: 'pause', bis: this.t + this.D(1500), txt: 'macht Pause' }; f.weg = null; f.vorPause = f.status; f.status = 6; return; }
    if (b === 'U' || b === 'c') { if (f.fmsFehler) { f.fmsFehler = null; f.fms = -1; this.wertung(1, `${f.ruf}: Falscher Status berichtigt`); } else this.sprich(f.ruf, `Status ${f.status} ist richtig.`, { prio: 0 }); return; }
    if (b === 'd') { const k = this.kliniken.find((q) => q.id === arg); if (!k || k.zu || !f.pat.length || f.status !== 7) return this.ablehnen(f, 'Kein Patient an Bord.'); return this.leiteUm(f, k); }
    if (b === 'h') { if (!f.pat.length || !f.klinik) return this.ablehnen(f, 'Kein Patient an Bord.'); f.vorangemeldet = true; return; }
  },
  ablehnen(f, text) { this.sprich(f.ruf, text, { prio: 1 }); },
  leiteUm(f, k) { if (f.klinik === k.id) { f.zielGenannt = true; return; } const alt = this.kliniken.find((q) => q.id === f.klinik); for (const i of f.pat) { const q = this.P[i], s = Math.min(3, q.sk || 2); if (alt) alt.belegt[s]--; k.belegt[s]++; q.klinik = k.id; } f.klinik = k.id; f.zielGenannt = true; f.vorangemeldet = false; this.fahre(f, this.klinikZiel(k, f), { art: 'klinik' }); this.sprich(f.ruf, `Verstanden, neues Ziel ${k.name}.`, { prio: 0 }); },
  kurzlage(f) { const l = this.L[f.lage]; if (f.pause) return `Wir sind noch gebunden: ${f.pause.txt || 'Status 6'}.`; if (f.status === 2) return 'Einsatzbereit auf Wache, keine Besonderheiten.'; if (f.weg) return `Wir sind unterwegs, noch etwa ${Math.max(1, Math.round(this.restzeit(f) / 60))} Minuten.`; if (!l) return 'Einsatzbereit, keine Besonderheiten.'; const t = f.trupps.map((i) => this.T[i]).filter((q) => q.auf); return t.length ? `${t.length} ${t.length > 1 ? 'Trupps arbeiten' : 'Trupp arbeitet'} an der Einsatzstelle ${l.titel}, Kraftstoff ${Math.round((f.tank ?? 1) * 100)} Prozent.` : `Wir stehen an der Einsatzstelle ${l.titel} ohne Auftrag.`; },
  lagebericht(l) { const z = this.zaehle(l.id), G = this.gefahren(l.id); return `Lage ${l.titel}: ${z.gesamt ? `${z.gesamt} Patienten, davon ${z[1]} rot, ${z[2]} gelb, ${z[3]} grün, ${z.transport + z.klinik} abtransportiert` : 'keine Verletzten'}. ${G.length ? { feuer: 'Brandbekämpfung läuft', gas: 'Stoffaustritt besteht', taeter: 'Polizeilage läuft' }[G[0].typ] + '. ' : ''}${l.arbeit && !l.arbeit.fertig ? `${l.arbeit.name} zu ${Math.round((l.arbeit.stand || 0) * 100)} Prozent erledigt. ` : ''}${l.nKraefte} Fahrzeuge im Einsatz.`; },
  /** Selten rutscht ein falscher Status durch: Das Fahrzeug bleibt gebucht, bis die Leitstelle nachfragt */
  statusFehler(f, falsch) { if (this.mikro < 3 && !(this.mikro === 2 && this.mensch.lst && !this.mensch.el)) return; if (this.szenario?.anleitung || this.r() > 0.07) return; f.fmsFehler = falsch; this.plane(this.D(1500), { tu: 'statusHeilt', a: [f.id] }); },
  statusHeilt(fid) { const f = this.F[fid]; if (f?.fmsFehler) { f.fmsFehler = null; f.fms = -1; } },

  /* ---------- Nachforderung der Einsatzleitung ---------- */
  /** Einsatzleitung alarmiert nicht selbst, sondern fordert bei der Leitstelle an */
  fordereNach(ids, lid) {
    const l = this.L[lid], F = [].concat(ids).map((i) => this.F[i]).filter(Boolean); if (!l || !F.length) return; const n = F.map((f) => TYPEN[f.typ].kurz); const text = [...new Set(n)].map((k) => `${n.filter((q) => q === k).length} ${k}`).join(', '); this.sprich(this.el, `Nachforderung für ${l.titel}: ${text}.`, { an: 'Leitstelle', rolle: 'el', prio: 1 });
    if (this.mensch.lst) this.anfrage({ von: this.el, titel: 'Anforderung', fuer: 'lst', lage: lid, text: `${l.titel}: Benötigen ${text}.`, optionen: [{ text: 'Vorgeschlagene Fahrzeuge alarmieren', funk: 'Kräfte sind alarmiert', tu: 'alarmiere', a: [F.map((f) => f.id), lid], lob: 1 }, { text: 'Zurzeit nicht verfügbar', funk: 'Zurzeit nicht verfügbar', lob: 0 }] }); else this.plane(this.D(60), { tu: 'alarmiere', a: [F.map((f) => f.id), lid] });
  },

  /* ---------- Automatik fuer unbesetzte Funktionen ---------- */
  rollenTick() {
    if (this.lstBelegt > this.t) for (const a of this.anfragen) if (!a.dringend) a.t += 1; if (this.t % 4 >= 1) return; const m = this.mensch;
    if (!m.lst || !m.el) { for (const a of [...this.anfragen]) { const lst = this.fuerLst(a) && !(!m.lst && m.el && a.titel === 'Nachforderung'); if ((lst ? m.lst : m.el) || this.t - a.t < this.D(45)) continue; const b = a.optionen.reduce((q, o, i) => (o.lob ?? 0) > (a.optionen[q].lob ?? 0) && o.ui !== 'dispo' ? i : q, a.standard ?? 0); this.antworte(a.id, b); } }
    if (!m.lst) this.lstKi(); if (!m.el) this.elKi();
  },
  lstKi() {
    for (const l of Object.values(this.L)) if (l.status === 'offen' && l.alarmZeit == null && !l.verdeckt && !['sanfall', 'wachdienst'].includes(l.art) && this.t - l.beginn > this.D(70)) { const v = this.vorschlag(l.aao || [], l.id); this.alarmiere(v.ids, l.id); const fehlt = v.fehlt.filter((t) => !TYPEN[t].luft), n = fehlt.length && this.nachbarFuer(fehlt); if (n) this.frageNachbar(n.id, l.id, fehlt); }
    for (const f of Object.values(this.F)) { if (f.status === 7 && f.klinik && !f.vorangemeldet && f.pat.some((i) => this.P[i].sk === 1 || this.P[i].infekt)) this.sendeStatus(f.id, 'h'); if (f.fmsFehler) this.sendeStatus(f.id, 'c'); }
  },
  /** Wachdienst ohne menschliche Einsatzleitung: naechste freie Streife schicken, sonst Rettungsmittel */
  wachKi() { for (const l of Object.values(this.L)) { if (l.art !== 'sanfall' || l.status !== 'offen' || l.zugewiesen || l.alarmZeit != null || this.t - l.beginn < this.D(60)) continue; const t = Object.values(this.T).filter((q) => q.streife && !q.bsw && !q.auf && !q.halt).sort((a, b) => Math.hypot(a.x - l.x, a.y - l.y) - Math.hypot(b.x - l.x, b.y - l.y))[0]; if (t) this.schicke(t.id, l.id); else if (this.t - l.beginn > this.D(420)) this.direktTransport(l.id, ['RTW']); } },
  elKi() {
    Object.assign(this.auto, { retten: true, sichten: true, verlegen: true, transport: true, streife: true }); if (this.veranst) this.wachKi(); for (const l of Object.values(this.L)) {
      if (l.status !== 'aktiv' || !l.eintreffen || ['sanfall', 'wachdienst', 'rd', 'kats'].includes(l.art) || l.kiZeit > this.t || l.rueckbau === 'ja' || this.abgearbeitet(l)) continue; l.kiZeit = this.t + 12; const hat = (t) => this.stellenVon(l.id, t)[0]; const da = (k) => Object.values(this.F).find((f) => f.lage === l.id && f.status === 4 && !f.weg && this.kann(f, k)); const weg = (s, d) => { const w = Math.atan2(s.y - l.y, s.x - l.x); return [s.x + Math.cos(w) * d, s.y + Math.sin(w) * d]; };
      if (da('fuehrung') && !hat('el') && l.nKraefte > 2) { const f = da('fuehrung'); this.errichte('el', f.x, f.y, undefined, { lage: l.id }); continue; }
      if (this.gefahren(l.id).some((g) => g.typ === 'gas')) { if (da('dekon') && !hat('dekon')) { this.notDekon(l.id); continue; } }
      if (l.manv && l.erkundet > 0.5) { if (!hat('pa') && !hat('bhp')) { this.notAblage(l.id); continue; } const p = hat('pa') || hat('bhp'); if (!hat('rmhp')) { this.errichte('rmhp', ...weg(p, 48), undefined, { lage: l.id }); continue; } if (da('bhp') && !hat('bhp')) { this.errichte('bhp', ...weg(p, 75), undefined, { lage: l.id }); continue; } }
      if (l.betroffene) { if (da('betreuung') && !hat('betreuung')) { const f = da('betreuung'); this.errichte('betreuung', f.x, f.y, undefined, { lage: l.id }); continue; } if (da('verpflegung') && !hat('verpflegung')) { const f = da('verpflegung'); this.errichte('verpflegung', f.x, f.y, undefined, { lage: l.id }); continue; } }
      if (hat('el')?.status === 'ok') { const n = this.stabPlaetze(l.id), st = Object.keys(l.stab || {}); const k = ['S3', 'S4', 'S5', 'S2', 'S1', 'S6'].find((q) => !st.includes(q)); if (st.length < n && k) this.setzeStab(l.id, k, true); }
      if (l.nKraefte > 7 && !(l.ea || []).length && (this.mikro < 2 || this.auto.abschnitte === false)) this.bildeAbschnitt(l.id, { auftrag: l.gruppe === 'Brand' ? 'brand' : 'med' });
      if (l.medien > 45 && !(l.mitteilung > this.t - 900)) this.pressemitteilung(l.id, 'sach', 'Pressesprecher');
    }
  },
};
