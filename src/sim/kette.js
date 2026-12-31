// Patientenkette mit Blick nach vorn: Steht oder kommt ein Behandlungsplatz, bleibt die Patientenablage klein und leistet
// nur die Erstversorgung. Dazu die Verstorbenen: Sind alle Lebenden an ihrem Platz, bringen Trupps sie nach Ruecksprache
// mit der Polizei in die Totenablage. Dort warten sie hinter Sichtschutz auf Kripo, Leichenschau und Bestatter.
import { MASS } from './raum.js';
const WEG = ['klinik', 'entlassen', 'fz'], AMPLATZ = ['bhp', 'pa', 'bus', 'uhs'];
export const kette = {
  /** Behandlungsplatz dieser Lage: er steht, wird gebaut oder sein Material ist da oder unterwegs */
  bhpFuer(l) { return !l ? null : Object.values(this.S).find((s) => s.lage === l.id && s.typ === 'bhp' && (['ok', 'bau'].includes(s.status) || (['geplant', 'schluessel'].includes(s.status) && Object.values(this.F).some((f) => f.lage === l.id && f.status !== 2 && this.kann(f, 'bhp'))))) || null; },
  bhpFrei(l) { return Object.values(this.S).some((s) => s.lage === l.id && s.typ === 'bhp' && s.status === 'ok' && this.frei(s) > 0); },
  /** Zweites Modul der Ablage nur, wenn kein Behandlungsplatz folgt oder die Einsatzleitung zugestimmt hat */
  darfAusbau(s) { return s.ausbauFrei || this.mikro < 2 || !this.mensch.el || !this.bhpFuer(this.L[s.lage]); },
  erlaubeAusbau(sid) { const s = this.S[sid]; if (s) { s.ausbauFrei = true; this.melde('stand'); } },
  /** Erstversorgung reicht: Ablage gibt an den Behandlungsplatz ab und transportiert nur Kritische selbst */
  /** Ablage und Behandlungsplatz sind schon abgebaut: Wer jetzt noch verletzt wird, wird wie im Alltag direkt versorgt */
  ketteWeg(l) { return this.direktAmPatienten(l) || !!l.manv && l.rueckbau === 'ja' && !this.stellenVon(l.id).some((s) => ['pa', 'bhp', 'triage'].includes(s.typ) && s.status !== 'rueckbau'); },
  nurErstversorgung(p) { const s = p.stelle && this.S[p.stelle]; return !!s && s.typ === 'pa' && this.mikro > 1 && !!this.bhpFuer(this.L[p.lage]); },
  paAbtransport(l, p) { if (!this.nurErstversorgung(p)) return true; if (p.soll === 'rtw' || (p.sk === 1 && p.zustand < 45)) return true; const b = this.bhpFuer(l); return b.status === 'ok' && !this.bhpFrei(l); },
  ketteTick() {
    if (this.t % 10 >= 1 || this.mikro < 2) return; for (const s of Object.values(this.S)) {
      if (s.typ !== 'pa' || s.status !== 'ok' || s.stufe !== 1 || s.ausbauFrage || s.ausbauFrei || !this.mensch.el || this.darfAusbau(s)) continue; const l = this.L[s.lage]; if (!l || l.status !== 'aktiv' || !Object.values(this.F).some((f) => f.lage === l.id && f.status === 4 && !f.weg && this.kann(f, 'pa25'))) continue;
      const W = this.patienten(l.id, (p) => p.zustand > 0 && [1, 2].includes(p.sk) && ['feld', 'wartet'].includes(p.ort)).length, b = this.bhpFuer(l), fertig = b.status === 'ok'; s.ausbauFrage = true; const ja = { text: 'Ja, zweites Modul aufbauen', funk: 'Ablage erweitern, danach weiter zum Behandlungsplatz', tu: 'erlaubeAusbau', a: [s.id], lob: W > 6 && !fertig ? 1 : 0 }, nein = { text: 'Nein, Ablage klein halten und zum Behandlungsplatz abgeben', funk: 'Ablage bleibt klein, Patienten gehen weiter zum Behandlungsplatz', lob: 1 };
      this.anfrage({ von: this.sname(s), titel: 'Ablage erweitern', lage: l.id, text: `Der Gerätewagen Sanität ist da. Der Behandlungsplatz 50 ${fertig ? 'steht schon' : 'ist im Aufbau'}, zurzeit warten ${W} Rote und Gelbe. Sollen wir die Ablage auf 25 Plätze erweitern?`, optionen: [nein, ja], frist: 100, standard: W > 6 && !fertig ? 1 : 0 });
    }
  },

  /* ---------- Totenablage ---------- */
  /** Lebende, die noch nicht an Ablage, Behandlungsplatz oder im Fahrzeug sind */
  lebendeDraussen(l) { return this.patienten(l.id, (p) => p.zustand > 0 && !WEG.includes(p.ort) && !(p.ort === 'platz' && AMPLATZ.includes(this.S[p.stelle]?.typ))).length; },
  toteDraussen(l) { return this.patienten(l.id, (p) => p.zustand <= 0 && !p.freigabe && !WEG.includes(p.ort) && this.S[p.stelle]?.typ !== 'tot'); },
  totenStelle(l) { return this.stellenVon(l.id, 'tot').find((s) => s.status !== 'rueckbau') || null; },
  /** Liefert true, solange die Verstorbenen noch nicht dort liegen, wo Kripo und Arzt arbeiten sollen */
  bergungOffen(l) {
    if (this.mikro < 2 || l.art === 'rd' || !(l.manv || this.totenStelle(l)) || l.totBergen === 'liegen') return false; const T = this.toteDraussen(l); if (!T.length) return false; if (this.lebendeDraussen(l) || this.gefahren(l.id).length || !(l.erkundet >= 0.99)) return true;
    if (l.totBergen === 'ja') { if (this.t - l.totSeit > this.D(4200)) { l.totBergen = 'liegen'; return false; } return true; } if (l.totBergen === 'gefragt') return true;
    l.totBergen = 'gefragt'; const n = T.length; this.anfrage({ von: 'Polizeiführer', titel: 'Totenablage', lage: l.id, chef: true, text: `Alle Lebenden sind versorgt. ${n > 1 ? n + ' Verstorbene liegen' : 'Ein Verstorbener liegt'} noch an der Einsatzstelle. Die Auffindeorte sind fotografiert und markiert. ${n > 1 ? 'Können eure Trupps sie' : 'Kann ein Trupp ihn'} in die Totenablage bringen?`, optionen: [{ text: 'Ja, mit Sichtschutz in die Totenablage bringen', funk: 'Trupps bringen die Verstorbenen in die Totenablage', tu: 'bergeTote', a: [l.id], lob: 2 }, { text: 'Nein, liegen lassen, bis die Kripo fertig ist', funk: 'Verstorbene bleiben liegen, Bereich absperren', tu: 'toteLiegen', a: [l.id], lob: 0 }], frist: 90, standard: 0 }); return true;
  },
  toteLiegen(lid) { const l = this.L[lid]; if (l) l.totBergen = 'liegen'; },
  bergeTote(lid) {
    const l = this.L[lid]; if (!l || l.status === 'beendet') return; l.totBergen = 'ja'; l.totSeit = this.t; let s = this.totenStelle(l);
    if (!s) { const S = this.stellenVon(lid).filter((q) => AMPLATZ.includes(q.typ) || q.typ === 'triage'), mx = S.reduce((a, q) => a + q.x, 0) / (S.length || 1), my = S.reduce((a, q) => a + q.y, 0) / (S.length || 1), w = S.length ? Math.atan2(l.y - my, l.x - mx) : 0, R = (l.radius || 20) + 22; /* Platz suchen, auf dem kein Fahrzeug steht */
      const voll = (x, y) => Object.values(this.F).filter((f) => f.ab === null && f.status !== 2 && !f.weg && Math.hypot(f.x - x, f.y - y) < 11).length, K = []; for (const d of [0, 12, 24]) for (const a of [0, 0.5, -0.5, 1, -1, 1.6, -1.6]) { const x = l.x + Math.cos(w + a) * (R + d), y = l.y + Math.sin(w + a) * (R + d); if (this.gel.fahrbar(x, y)) K.push([voll(x, y) * 100 + d + Math.abs(a) * 6, x, y]); } K.sort((a, b) => a[0] - b[0]); const [, zx, zy] = K[0] || [0, l.x + Math.cos(w) * R, l.y + Math.sin(w) * R]; s = this.errichte('tot', zx, zy, undefined, { lage: lid }); }
    if (s && !Object.values(this.B).some((b) => b.fuerTot === s.id)) { const [a, b, c, d] = MASS.tot, id = this.setzeBarriere('sicht', [[a - 1.5, d + 1], [a - 1.5, b - 1.5], [c + 1.5, b - 1.5], [c + 1.5, d + 1]].map(([u, v]) => this.lokal(s, u, v)), lid); if (id) this.B[id].fuerTot = s.id; } this.melde('stand');
  },
  totenBergung(l, add) {
    const s = l.totBergen === 'ja' && this.totenStelle(l); if (s) for (const p of this.toteDraussen(l)) {
      if (p.ort === 'getragen' || p.res || (p.verschuettet && !p.geortet)) continue; if (p.klemm > 0) { add({ prio: 6.4, x: p.x, y: p.y, wer: ['fw', 'thw'], kann: 'th', max: 1 - this.arbeitend('befreien', 'pat', p.id), tu: () => ({ art: 'befreien', pat: p.id, s: [{ g: [p.x + 1, p.y + 1.4] }, { dauer: 1, txt: 'Verstorbene Person bergen' }] }) }, 'bergen'); continue; }
      add({ prio: 6.8, x: p.x, y: p.y, wer: ['fw', 'thw', 'bt', 'san'], max: 1, tu: () => ({ art: 'bergen', p: p.id, ziel: null, s: [{ g: { p: p.id } }, { w: 40, txt: 'Verstorbene Person abdecken und aufnehmen' }, { f: 'bergen', a: [p.id] }, { g: { s: s.id, u: 0, v: 5 } }, { w: 12, txt: 'würdevoll ablegen' }, { f: 'ablegen', a: [p.id, s.id] }] }) }, 'bergen');
    }
    const T = this.totenStelle(l); if (T && this.offeneTote(l).some((p) => p.stelle === T.id)) add({ prio: 7.6, x: T.x, y: T.y, egal: true, wer: ['pol'], nur: (t) => this.F[t.fz]?.typ !== 'KDD', max: 1 - this.arbeitend('totenwache', 'stelle', T.id), tu: () => ({ art: 'totenwache', stelle: T.id, s: [{ g: { s: T.id, u: 4.4, v: 5.6 } }, { dauer: 1, txt: 'bewacht die Totenablage' }] }) }, 'absperren', T.id);
    this.spusiBedarf(l, add);
  },
  f_bergen(t, pid) { const p = this.P[pid]; if (!p || p.zustand > 0) return false; if (p.sk !== 5) { p.sk = 5; p.befundet = true; p.gesichtet ||= this.t; if (!p.nr) { const l = this.L[p.lage]; p.nr = l ? (l.lauf = (l.lauf || 0) + 1) : 0; } } return this.f_aufnehmen(t, pid); },

  /* ---------- Spurensicherung an der Einsatzstelle ---------- */
  /** Kripo und Streifen nummerieren Spuren, fotografieren und vermessen. Die Marken bleiben, bis die Arbeit fertig ist */
  spusiBedarf(l, add) {
    if (!['ja', 'fertig'].includes(l.kripo) || l.art === 'rd' || !(l.manv || ['Polizeilage'].includes(l.gruppe))) return; const q = l.spusi ||= { t: this.t, stand: 0, n: Math.min(12, 5 + Math.round((l.radius || 15) / 7)) }; if (q.stand >= 1) return;
    add({ prio: 7.4, x: l.x, y: l.y, egal: true, wer: ['pol'], max: 2 - this.arbeitend('spusi', 'lage', l.id), tu: () => { const k = Math.floor(this.rp() * q.n), [x, y] = this.spusiMarke(l, k); return { art: 'spusi', lage: l.id, s: [{ g: [x + 0.8, y + 0.5] }, { w: 60, txt: ['fotografiert Spuren', 'nummeriert Spuren', 'vermisst die Einsatzstelle'][k % 3] }, { f: 'spusi', a: [l.id] }] }; } }, 'leichenschau');
  },
  spusiMarke(l, i) { const q = l.spusi, a = i * 2.4 + (l.beginn % 6), d = (l.radius || 15) * (0.25 + 0.6 * ((i * 0.618) % 1)); void q; return this.gel.frei(l.x + Math.cos(a) * d, l.y + Math.sin(a) * d, 14); },
  f_spusi(t, lid) { const l = this.L[lid], q = l?.spusi; if (!q || q.stand >= 1) return; q.stand = Math.min(1, q.stand + 1 / q.n); if (q.stand >= 0.999) { q.stand = 1; this.sprich(t.name, 'Spurensicherung an der Einsatzstelle ist abgeschlossen, Bereich kann geräumt werden.', { prio: 2, x: l.x, y: l.y, offen: true, lage: l.id }); } },
  spusiOffen(l) { return !!l.spusi && l.spusi.stand < 1 && this.t - l.spusi.t < this.D(2200); },

  /* ---------- Nach dem Einsatz: Zeugen und Belastung ---------- */
  /** Wie nah eine Besatzung am Geschehen war. Betreuung und Fuehrung selten, die PSNV selbst nie */
  _nachsorgeNaehe(f) { const T = this.typ(f), hat = (...k) => k.some((q) => T.kann.includes(q)); if (T.luft || T.org === 'ext' || hat('psnv') || ['KDD', 'VUD'].includes(f.typ)) return 0; if (hat('betreuung', 'verpflegung', 'fuehrung', 'verbindung')) return 0.4; return { fw: 3, thw: 2.4, pol: 2 }[T.org] ?? (hat('transport', 'arzt') ? 3 : 1); },
  nachsorgeTick(l) {
    if (this.mikro < 2 || l.art === 'rd' || !l.kripoZeit || this.anfragen.some((a) => a.lage === l.id) || l.nachsorgeAb > this.t) return; const G = l.nachsorge ||= [], wer = l.nachsorgeFz ||= []; if (G.length > 2) return; const F = Object.values(this.F).filter((f) => f.lage === l.id && f.status === 4 && !f.weg && !f.sammelt && !f.pat.length && !f.laedt.length && !wer.includes(f.id) && f.trupps.some((i) => !this.T[i].im) && this._nachsorgeNaehe(f) > 0); if (!F.length) return;
    l.nachsorgeAb = this.t + this.D(500 + this.rp() * 700); const O = ['zeugen', 'psnv', 'abschied'].filter((k) => !G.includes(k) && (k !== 'abschied' || this.totenStelle(l))); if (!O.length) return; const w = O[Math.floor(this.rp() * O.length)]; G.push(w); if (w !== 'zeugen' && this.rp() < 0.25) return;
    const K = F.filter((f) => w !== 'zeugen' || this.typ(f).org !== 'pol'); let z = this.rp() * K.reduce((a, f) => a + this._nachsorgeNaehe(f), 0); const f = K.find((q) => (z -= this._nachsorgeNaehe(q)) <= 0) || K.at(-1); if (!f) return; wer.push(f.id); const eins = (L) => L[Math.floor(this.rp() * L.length)];
    if (w === 'zeugen') this.anfrage({ von: 'Polizeiführer', titel: 'Zeugen', lage: l.id, chef: true, text: `Die Besatzung ${f.ruf} hat die Auffindesituation als Erste gesehen. Wir brauchen ihre Aussagen.`, optionen: [{ text: 'Kurz vor Ort befragen, Besatzung bleibt so lange', funk: 'Die Besatzung bleibt für die Befragung vor Ort', tu: 'befrageZeugen', a: [f.id], lob: 1 }, { text: 'Personalien aufnehmen, Aussage morgen auf der Wache', funk: 'Personalien jetzt, Aussage folgt auf der Wache', lob: 1 }, { text: 'Ablehnen, die Besatzung wird gebraucht', funk: 'Zurzeit nicht möglich', tu: 'folge', a: ['Polizeiführer', 'Dann laden wir die Kräfte vor. Das kostet euch später mehr Zeit.', 1], lob: -2 }], frist: 120, standard: 1 });
    else if (w === 'psnv') { const v = this.stellenVon(l.id, 'psnv').length ? { ids: [] } : this.vorschlag(['KIT'], l.id); const text = eins(['Zwei von uns sind nach der Bergung sehr still geworden. Einer zittert. Wir machen weiter, wenn du willst, aber gut ist das nicht.', 'Unser Jüngster sitzt auf dem Trittbrett und starrt vor sich hin. Das war sein erster Toter.', 'Einer von uns kannte den Verstorbenen. Er sagt, es geht schon, aber er macht Fehler.', 'Wir kriegen die Bilder gerade nicht aus dem Kopf. Hier braucht jemand ein Gespräch.']); this.anfrage({ von: f.ruf, titel: 'Belastung im Team', lage: l.id, chef: true, text, optionen: [{ text: 'Rausziehen, PSNV für Einsatzkräfte, danach einrücken', funk: 'Ihr seid raus, die PSNV kommt zu euch, danach rückt ihr ein', tu: 'psnvKraefte', a: [f.id, v.ids], lob: 3 }, { text: 'Pause und Gespräch mit der Zugführung', funk: 'Macht Pause, die Zugführung kommt vorbei', tu: 'ruheKraefte', a: [f.id], lob: 1 }, { text: 'Weiterarbeiten, darüber reden wir auf der Wache', funk: 'Haltet noch durch', tu: 'folge', a: [f.ruf, 'Verstanden.', 0], lob: -2 }], frist: 120, standard: 0 }); }
    else { const text = eins(['Wir haben lange um diese Menschen gekämpft. Der Trupp möchte noch einmal zur Totenablage, um damit abzuschließen. Ist das in Ordnung?', 'Bevor wir fahren, möchten zwei von uns noch kurz zur Totenablage. Geht das?', 'Wir haben ihn herausgeholt und würden uns gern verabschieden, bevor wir einrücken.']); this.anfrage({ von: f.ruf, titel: 'Abschied nehmen', lage: l.id, chef: true, text, optionen: [{ text: 'Ja, mit der Polizei abgesprochen, danach einrücken', funk: 'Ist abgesprochen, ihr werdet begleitet und rückt danach ein', tu: 'abschiedNehmen', a: [f.id, l.id], lob: 2 }, { text: 'Lieber ein Gespräch mit der PSNV, danach einrücken', funk: 'Die PSNV nimmt sich Zeit für euch, danach rückt ihr ein', tu: 'psnvKraefte', a: [f.id, []], lob: 1 }, { text: 'Nein, rückt ein', funk: 'Bitte einrücken', tu: 'einruecken', a: [f.id], lob: -1 }], frist: 120, standard: 0 }); }
  },
  /** Letzter Auftrag vor dem Einruecken. Sind alle Trupps fertig, rueckt das Fahrzeug ein */
  _dannHeim(f, L, auftrag) { if (!L.length) { this.einruecken(f.id); return; } f.feierabend = L.length; L.forEach((t, i) => { this.brich(t); t.fest = true; this.gib(t, auftrag(i)); }); },
  f_feierabend(t) { t.fest = false; const f = this.F[t.fz]; if (!f?.feierabend || --f.feierabend > 0) return; f.feierabend = null; if (f.status !== 4 || f.pat.length || f.laedt.length) return; this.sprich(f.ruf, 'Danke. Wir rücken ein.', { an: this.el, prio: 0, x: f.x, y: f.y, lage: f.lage }); this.einruecken(f.id); },
  _draussen(f) { return (f?.trupps || []).map((i) => this.T[i]).filter((t) => t && !t.im && !t.traegt && (!t.auf || ['warten', 'absperren', 'betreiben', 'aufbau'].includes(t.auf.art))); },
  befrageZeugen(fid) { const f = this.F[fid], l = f && this.L[f.lage]; if (!l) return; for (const t of this._draussen(f)) { this.brich(t); t.fest = true; this.gib(t, { art: 'zeuge', s: [{ w: 420, txt: 'Befragung durch die Polizei' }, { f: 'frei' }] }); } },
  ruheKraefte(fid) { const f = this.F[fid], l = f && this.L[f.lage]; if (!l) return; l.belastung = Math.max(0, (l.belastung || 0) - 8); for (const t of this._draussen(f)) { this.brich(t); t.fest = true; this.gib(t, { art: 'kurz', s: [{ g: { f: f.id } }, { w: 360, txt: 'Pause und Gespräch' }, { f: 'frei' }] }); } },
  psnvKraefte(fid, ids) { const f = this.F[fid], l = f && this.L[f.lage]; if (!l) return; if (ids?.length) this.alarmiere(ids, l.id); l.belastung = Math.max(0, (l.belastung || 0) - 23); this._dannHeim(f, this._draussen(f), () => ({ art: 'kurz', s: [{ g: { f: f.id } }, { w: 480, txt: 'Gespräch mit der PSNV' }, { f: 'feierabend' }] })); },
  abschiedNehmen(fid, lid) { const f = this.F[fid], l = this.L[lid], s = l && this.totenStelle(l); if (!f || !s) return; l.belastung = Math.max(0, (l.belastung || 0) - 12); this._dannHeim(f, this._draussen(f).slice(0, 2), (i) => ({ art: 'abschied', s: [{ g: { s: s.id, u: -1.6 + i * 3.2, v: 6.4 } }, { w: 200, txt: 'nimmt Abschied' }, { f: 'feierabend' }] })); },
};
