// Wo gefuehrt wird: An der Einsatzleitung steht immer das groesste Fuehrungsfahrzeug vor Ort (Stehkreis, KdoW, ELW 1, ELW 2).
// Rueckt ein groesseres nach, loest es ab und das kleinere wird frei, etwa als Meldekopf am Bereitstellungsraum. Dazu die
// Lagebesprechungen im Stehkreis und die Ruecksprachen auf dem Fuehrungskanal.
import { TYPEN, staerke } from '../data/fahrzeuge.js';
const RANG = { ELW2: 3, ELW1: 2, KDOW: 1 }, ERSATZ = { ELWSAN: 0.9, KDOWWR: 0.8, MTWTHW: 0.7, ORGL: 0.3 }, OHNE = ['sanfall', 'rd', 'kats', 'wachdienst'];
export const FUEHRUNGSSTUFE = (f) => (f ? { ELW2: 'ELW 2', ELW1: 'ELW 1', KDOW: 'KdoW', ELWSAN: 'ELW San', MTWTHW: 'Zugtrupp', KDOWWR: 'KdoW', ORGL: 'OrgL' }[f.typ] : null) || 'Stehkreis';
export const fuehrungsorte = {
  /** Fahrzeug, das gerade die Einsatzleitung bildet, sonst null: dann ist es ein Stehkreis */
  elFahrzeug(s) { const f = s?.elFz && this.F[s.elFz]; return f && f.lage === s.lage && f.status === 4 && !f.weg && !f.sammelt && Math.hypot(f.x - s.x, f.y - s.y) < 12 ? f : null; },
  _stehtFrei(f) { return f.status === 4 && !f.weg && !f.sammelt && !f.defekt && !f.pause && !f.haelt && !f.pat.length; },
  elPlatz(s) { const p = this.lokal(s, 0, 0.6), q = this.gel.fahrbar(...p) ? p : this.gel.freiFahrbar(p[0], p[1], 7); return q ? [q[0], q[1], s.w] : null; },
  fuehrungsortTick() {
    if (this.mikro > 1 && !this.szenario?.anleitung) for (const l of Object.values(this.L)) if (l.rundgang || (this.t % 5 < 1 && l.status === 'aktiv' && l.eintreffen && !OHNE.includes(l.art))) this.rundgangTick(l);
    if (this.t % 5 >= 1 || this.mikro < 2 || this.szenario?.anleitung) return; for (const l of Object.values(this.L)) {
      if (l.art === 'wachdienst') { if (l.status !== 'beendet') this.besprechungTick(l); continue; } if (l.status !== 'aktiv' || !l.eintreffen) continue; if (OHNE.includes(l.art)) continue; const el = this.stellenVon(l.id, 'el').find((s) => s.status === 'ok' && !s.gesamt && s.geb === undefined);
      if (el && l.rueckbau !== 'ja') this.elAbloesen(l, el); if (el || !this.stellenVon(l.id, 'el').length) this.meldekopfTick(l, el); this.besprechungTick(l, el); this.ruecksprache(l, el);
    }
  },
  elAbloesen(l, s) {
    if (s.elWarte > this.t || l.besprechung) return; const da = Object.values(this.F).filter((f) => f.lage === l.id && this._stehtFrei(f) && !f.befohlen && !(f.zuteilung && f.zuteilung !== s.id)), rang = (f) => RANG[f?.typ] || ERSATZ[f?.typ] || 0; if (s.elFz && (!this.F[s.elFz] || this.F[s.elFz].lage !== l.id || this.F[s.elFz].status !== 4)) s.elFz = null; const alt = this.F[s.elFz]; if (alt && (alt.weg || alt.sammelt)) return;
    const b = da.filter((f) => rang(f) > rang(alt) && !(f.meldekopf && rang(f) < 2)).sort((p, q) => rang(q) - rang(p) || !!(l.ea || []).some((e) => e.leiter === p.id) - !!(l.ea || []).some((e) => e.leiter === q.id))[0]; if (!b) return; const p = this.elPlatz(s); if (!p) { s.elWarte = this.t + 300; return; }
    s.elWarte = this.t + this.D(240); if (alt) { alt.elStelle = null; const q = this.anfahrpunkt(alt, s.x, s.y, 13); this.umsetzen(alt, [q.x, q.y, q.w]); } if (b.meldekopf) { const m = this.S[b.meldekopf]; if (m) m.mkFz = null; b.meldekopf = null; } for (const e of l.ea || []) if (e.leiter === b.id) e.leiter = null; s.elFz = b.id; b.elStelle = s.id; b.ea = null; b.blauAus = true; if (Math.hypot(b.x - p[0], b.y - p[1]) > 2.5) this.umsetzen(b, p);
    this.sprich(b.ruf, alt ? `${TYPEN[b.typ].kurz} übernimmt die Einsatzleitung. ${alt.ruf} wird frei für einen Abschnitt oder den Meldekopf.` : `${TYPEN[b.typ].kurz} steht an der Einsatzleitung.`, { an: 'alle', prio: alt ? 2 : 0, x: s.x, y: s.y, lage: l.id });
  },
  /** Kurzes Umsetzen an der Einsatzstelle, die Besatzung sitzt dafuer auf */
  umsetzen(f, p) { f.stelle = f.slot = null; const los = { art: 'fahre', p: [p[0], p[1]], w: p[2], dann: { art: 'umgesetzt' } }; if (f.trupps.every((t) => this.T[t].im)) { f.sammelt = los; this.pruefSammeln(f); } else this.aufsitzen(f, los); },

  /* ---------- Meldekopf am Bereitstellungsraum ---------- */
  meldekopfVon(s) { const f = s?.mkFz && this.F[s.mkFz]; return f && f.lage === s.lage && f.status === 4 && !f.weg && !f.sammelt ? f : null; },
  meldekopfTick(l, el) {
    for (const s of this.stellenVon(l.id, 'br')) {
      if (s.fuer === 'fuehr' || s.gesamt) continue; if (s.mkFz && (!this.F[s.mkFz] || this.F[s.mkFz].lage !== l.id || this.F[s.mkFz].meldekopf !== s.id)) s.mkFz = null; if (s.mkFz || (el && !this.elFahrzeug(el)) || l.besprechung || l.rueckbau === 'ja') continue;
      const f = Object.values(this.F).filter((q) => q.lage === l.id && this._stehtFrei(q) && !q.befohlen && !q.meldekopf && !q.elStelle && !q.zuteilung && ['KDOW', 'ELW1', 'MTWTHW', 'KDOWWR', 'ELWSAN'].includes(q.typ) && !(l.ea || []).some((e) => e.leiter === q.id && !e.auto)).sort((p, q) => Object.keys({ KDOW: 1, ELW1: 1, MTWTHW: 1, KDOWWR: 1, ELWSAN: 1 }).indexOf(p.typ) - Object.keys({ KDOW: 1, ELW1: 1, MTWTHW: 1, KDOWWR: 1, ELWSAN: 1 }).indexOf(q.typ))[0]; if (!f) continue;
      if (!s.park) this.legeAus(s); const e = s.park.gassen[0]?.[0] || [s.x, s.y], q = this.anfahrpunkt(f, e[0], e[1], 7); for (const k of l.ea || []) if (k.leiter === f.id) k.leiter = null; f.ea = null; s.mkFz = f.id; f.meldekopf = s.id; s.register ||= []; this.umsetzen(f, [q.x, q.y, q.w]); this.sprich(f.ruf, 'Wir übernehmen den Meldekopf am Bereitstellungsraum. Alle eintreffenden Kräfte melden sich zuerst bei uns.', { an: 'alle', prio: 2, x: s.x, y: s.y, lage: l.id });
    }
    for (const f of Object.values(this.F)) if (f.meldekopf && (!this.S[f.meldekopf] || f.lage !== l.id && f.lage !== this.S[f.meldekopf].lage)) f.meldekopf = null;
  },
  meldekopfBedarf(l, s, add) { const f = this.meldekopfVon(s); if (!f) return; const x = f.x - Math.sin(f.w) * 2.4, y = f.y + Math.cos(f.w) * 2.4; add({ prio: 9.7, x, y, egal: true, wer: ['fuehr'], max: 1 - this.arbeitend('meldekopf', 'stelle', s.id), nur: (t) => t.fz === f.id, tu: () => ({ art: 'meldekopf', stelle: s.id, s: [{ g: [x, y] }, { dauer: 1, txt: 'führt den Meldekopf' }] }) }, 'leiten'); },
  /** Eintreffende Fahrzeuge werden mit Staerke und Platz aufgenommen, erst danach ruecken sie vor */
  registriere(f, s) {
    const m = this.meldekopfVon(s); if (!m || f.id === m.id || f.registriert === s.id) return; f.registriert = s.id; f.anmeldung = this.t + this.D(60); const S = staerke(f.typ); (s.register ||= []).push({ t: Math.round(this.t), ruf: f.ruf, typ: TYPEN[f.typ].kurz, st: S.join('/') }); if (s.register.length > 80) s.register.shift();
    this.sprich('Meldekopf', `${f.ruf}, ${TYPEN[f.typ].kurz}, Stärke ${S.join(' zu ')} registriert${f.slot ? `, Platz ${f.slot.n + 1}` : ''}. Bitte warten und erreichbar bleiben.`, { an: f.ruf, prio: 0, x: s.x, y: s.y, lage: s.lage });
  },

  /* ---------- Lagebesprechung im Stehkreis ---------- */
  besprechungTick(l, el) {
    const B = l.besprechung; if (B) { if (this.t < B.bis) return; l.besprechung = null; if (l.rundgang?.st === 1) l.rundgang.bis = this.t; for (const id of B.T) { const t = this.T[id]; if (t?.auf?.art === 'besprechen') { this.brich(t); t.fest = false; if (B.wd) this.gib(t, { art: 'aufsitzen', s: [{ g: { f: t.fz } }, { f: 'einsteigen' }] }); } } l.belastung = Math.max(0, (l.belastung || 0) - 6); l.naechsteBespr = this.t + this.D(2400); this.sprich(this.el, `Lagebesprechung beendet, ${this._schwerpunktText(l)} Nächste Besprechung um ${this.uhrzeit(l.naechsteBespr)} Uhr.`, { an: 'Führungskräfte', rolle: 'el', prio: 1, lage: l.id }); return; }
    const V = this.veranst, wd = l.art === 'wachdienst'; if (wd && (!V || V.zu || this.planung)) return; if (!wd && (!el || !(l.manv || l.nKraefte > 11) || this.abgearbeitet(l) || l.rueckbau === 'ja')) return; l.naechsteBespr ??= this.t + this.D(wd ? 1300 : 1700); if (this.t < l.naechsteBespr) return;
    let T; if (wd) { const org = new Set(); T = Object.values(this.F).filter((f) => f.veranst && f.status === 1 && !f.weg && !f.lage && f.ab === null && !f.pause && !f.dienst && f.trupps.every((i) => this.T[i].im)).sort((a, b) => this.kann(b, 'fuehrung') - this.kann(a, 'fuehrung')).filter((f) => { const k = f.typ === 'NEF' ? 'arzt' : TYPEN[f.typ].org; return !org.has(k) && org.add(k); }).slice(0, 5).map((f) => { const t = this.T[f.trupps[0]]; t.im = false; t.x = f.x + 1.6; t.y = f.y + 1.4; return t; }); }
    else { const F = Object.values(this.F).filter((f) => f.lage === l.id && this._stehtFrei(f) && (this.kann(f, 'fuehrung') || f.typ === 'LNA' || f.typ === 'VBEAMT') && !(f.typ === 'ELW2' && this.elwBesetzt(l))); T = F.map((f) => f.trupps.map((i) => this.T[i]).find((t) => !t.im && !t.traegt && !t.halt && !t.fest && ['fuehr', 'arzt', 'pol'].includes(t.art) && !(t.auf?.art === 'leiten' && t.auf.stelle) && !t.auf?.elw)).filter(Boolean).slice(0, 8); }
    if (T.length < (!wd && this.elwBesetzt(l) ? 1 : 3)) { if (wd) for (const t of T) t.im = true; l.naechsteBespr = this.t + this.D(500); return; } const o = wd ? this.S[V.fuehrung] || this.S[V.uhs] || l : el, [x, y] = o.typ ? this.besprechungsort(o, l) : [l.x, l.y], R = 1.15 + T.length * 0.14; l.besprechung = { x, y, bis: this.t + this.D(420) + 45, T: T.map((t) => t.id), wd };
    if (!wd && this.elwBesetzt(l)) this.starteRundgang(l, (() => { const f = this.elwOffen(l), d = Math.hypot(f.x - x, f.y - y) || 1; return [x + (f.x - x) / d * 1.2, y + (f.y - y) / d * 1.2]; })(), 'Lagebesprechung', this.D(420) + 60); T.forEach((t, i) => { this.brich(t); if (wd) t.fest = true; const a = i / T.length * 6.283, p = [x + Math.cos(a) * R, y + Math.sin(a) * R]; this.gib(t, { art: 'besprechen', lage: l.id, s: [{ g: p }, { dauer: 1, txt: 'Lagebesprechung', blick: [x, y] }] }); });
    this.sprich(this.el, `An alle Führungskräfte: Lagebesprechung im Stehkreis ${wd ? 'am Führungsplatz' : 'an der Einsatzleitung'}.`, { an: 'Führungskräfte', rolle: 'el', prio: 2, x, y, lage: l.id });
  },
  /** Der ELW 2 ist offen und besetzt: Stab und Disponenten bleiben an ihren Plaetzen */
  elwBesetzt(l) { const f = this.elwOffen(l); return f && Object.values(this.T).some((t) => t.auf?.elw === f.id && t.auf.s[t.auf.i]?.dauer) ? f : null; },
  /** Nur Einsatzleiter und Fuehrungsassistent verlassen den ELW 2, zur Erkundung oder Lagebesprechung */
  starteRundgang(l, ziel, txt, dauer) { const f = this.elwBesetzt(l); if (!f) return; const a = l.rundgang?.elw === f.id ? [l.rundgang.x, l.rundgang.y] : this.elwOrt(f, 3.4, 2.9); l.rundgang = { elw: f.id, x: a[0], y: a[1], w: 0, st: 0, txt, dauer, pfad: this.gel.weg(a, ziel).map((p) => [p[0], p[1]]) }; },
  rundgangTick(l) {
    if (l.status === 'beendet') { l.rundgang = null; return; } const R = l.rundgang, f = this.elwBesetzt(l); if (!R) { if (!f) { l.naechsteRunde = null; return; } l.naechsteRunde ??= this.t + this.D(500); if (this.t < l.naechsteRunde || l.besprechung || l.rueckbau === 'ja') return; const S = this.stellenVon(l.id).filter((s) => ['pa', 'bhp', 'triage'].includes(s.typ) && Math.hypot(s.x - f.x, s.y - f.y) < 220), s = S[Math.floor(this.rp() * S.length)]; const w = Math.atan2(f.y - l.y, f.x - l.x), r = (l.radius || 15) + 12; let z = s ? this.lokal(s, this.eingang(s).u - 3, 4) : [l.x + Math.cos(w) * r, l.y + Math.sin(w) * r]; z = this.gel.frei(z[0], z[1], 16); if (!this.zone(z[0], z[1]) && Math.hypot(z[0] - f.x, z[1] - f.y) < 260) this.starteRundgang(l, z, 'Erkundung', this.D(120)); l.naechsteRunde = this.t + this.D(1500); return; }
    if (!f || f.id !== R.elw) { l.rundgang = null; return; } if (R.st === 1) { if (this.t < R.bis) return; R.st = 2; R.txt = 'zurück zum ELW 2'; R.pfad = this.gel.weg([R.x, R.y], this.elwOrt(f, 3.4, 2.9)).map((p) => [p[0], p[1]]); return; }
    let w = 1.55; while (w > 0 && R.pfad.length) { const z = R.pfad[0], d = Math.hypot(z[0] - R.x, z[1] - R.y); if (d <= w) { [R.x, R.y] = z; w -= d; R.pfad.shift(); } else { R.w = Math.atan2(z[1] - R.y, z[0] - R.x); R.x += (z[0] - R.x) / d * w; R.y += (z[1] - R.y) / d * w; w = 0; } } if (R.pfad.length) return; if (R.st === 2) { l.rundgang = null; return; } R.st = 1; R.bis = this.t + R.dauer;
  },
  /** Freier Fleck neben der Fuehrungsstelle, auf dem kein Fahrzeug steht */
  besprechungsort(o, l) {
    const el = o.typ === 'el', K = el ? [[-6.5, 5], [-7.5, 0], [6.5, 9], [0, 11], [9, 3], [-11, 6], [10, 10], [-4, 14], [14, 4]] : [[-9, 6.5], [9, 6.5], [-13, 0], [0, 14]], voll = (x, y) => { let b = 0; for (const f of Object.values(this.F)) if (f.ab === null && f.status !== 2) { const dx = x - f.x, dy = y - f.y, c = Math.cos(f.w), s = Math.sin(f.w), u = Math.max(0, Math.abs(dx * c + dy * s) - (TYPEN[f.typ].l || 7) / 2 - 1), v = Math.max(0, Math.abs(-dx * s + dy * c) - 1.6 - (f.typ === 'ELW2' ? 0.8 : 0)); if (Math.hypot(u, v) < 2.3) b++; } return b; };
    /* Am liebsten am Heck des ELW 2 vor dem Lagebildschirm, nie auf der Fahrbahn */
    const elw = el && this.elwOffen(l), P = [...(elw ? [[-8.4, 0], [-8.6, 1.8], [-8.6, -1.8], [-1, 6.4], [-1, -6.4]].map(([u, v]) => this.elwOrt(elw, u, v)) : []), ...K.map(([u, v]) => this.lokal(o, u, v)), ...[12, 18, 24].flatMap((r) => [0, 1, 2, 3, 4, 5, 6, 7].map((a) => this.lokal(o, Math.cos(a * 0.785) * r, Math.sin(a * 0.785) * r)))], fahrbahn = (x, y) => [[0, 0], [2.2, 0], [-2.2, 0], [0, 2.2], [0, -2.2]].filter(([a, b]) => this.gel.fahrbar(x + a, y + b) === 1).length;
    let best = null; for (const [i, q] of P.entries()) { const p = this.gel.frei(q[0], q[1], 14), n = voll(...p) * 3 + fahrbahn(...p) * 2 + i * 0.01; if (n < 0.5) return p; if (!best || n < best[0]) best = [n, p]; } return best[1];
  },
  _schwerpunktText(l) { const z = this.zaehle(l.id); if (l.art === 'wachdienst') return this.veranst?.zu ? 'Schwerpunkt ist das geordnete Räumen.' : 'keine besonderen Vorkommnisse, Posten bleiben besetzt.'; if (this.gefahren(l.id).some((g) => g.typ === 'feuer')) return 'Schwerpunkt bleibt die Brandbekämpfung.'; if (z[0] + z[1]) return `Schwerpunkt sind die ${z[1]} Roten.`; if (z.vorOrt) return `noch ${z.vorOrt} Patienten vor Ort, Schwerpunkt Transport.`; return 'Rückbau wird vorbereitet.'; },

  /* ---------- Ruecksprachen auf dem Fuehrungskanal ---------- */
  ruecksprache(l, el) {
    if (!el || l.besprechung) return; l.ruecksprache ??= this.t + this.D(1000); if (this.t < l.ruecksprache) return; l.ruecksprache = this.t + this.D(this.rp.zw(800, 1500)); const E = (l.ea || []).filter((e) => this.F[e.leiter]?.lage === l.id && this.F[e.leiter].status === 4); const mk = this.stellenVon(l.id, 'br').find((s) => this.meldekopfVon(s)); const L = [...E, ...(mk ? [{ mk }] : [])]; if (!L.length) return; const e = L[(l.rspNr = (l.rspNr || 0) + 1) % L.length], f = e.mk ? this.meldekopfVon(e.mk) : this.F[e.leiter];
    this.sprich(this.el, `${e.mk ? 'Meldekopf' : `Einsatzabschnitt ${e.nr}`} von Einsatzleitung: Bitte kurze Lage.`, { an: f.ruf, rolle: 'el', prio: 1, lage: l.id }); this.plane(6, { tu: 'abschnittsLage', a: [l.id, f.id, e.mk ? null : e.nr, e.mk?.id] });
  },
  abschnittsLage(lid, fid, nr, mkId) {
    const l = this.L[lid], f = this.F[fid]; if (!l || !f || l.status !== 'aktiv') return; let t; if (mkId) { const s = this.S[mkId], F = Object.values(this.F).filter((q) => q.stelle === mkId && q.status === 4); if (!s) return; t = `${F.length} Fahrzeuge stehen bereit, ${(s.register || []).length} sind durchgelaufen.`; } else { const e = l.ea?.find((q) => q.nr === nr); if (!e) return; const P = this.patienten(lid, (p) => p.zustand > 0 && !['klinik', 'entlassen'].includes(p.ort)), g = this.gefahren(lid).find((q) => q.typ === 'feuer'), n = Object.values(this.F).filter((q) => q.lage === lid && q.ea === nr && q.status === 4).length; t = { med: () => { const z = this.zaehle(lid); return `noch ${z.vorOrt} Patienten vor Ort, davon ${z[1]} rot und ${z[2]} gelb gesichtet, ${z.transport} auf dem Weg.`; }, transport: () => { const z = this.zaehle(lid); return `${z.klinik} Patienten sind abtransportiert, ${z.transport} unterwegs.`; }, th: () => { const k = P.filter((p) => p.klemm > 0).length; return k ? `noch ${k} Personen eingeklemmt, Rettung läuft.` : 'alle Personen sind befreit.'; }, brand: () => g ? `Feuer ${g.kontrolle ? 'in Gewalt' : 'noch nicht in Gewalt'}, ${this.arbeitend('loeschen', 'gef', g.id)} Trupps im Einsatz.` : 'Feuer aus, Nachlöscharbeiten.' }[e.auftrag]?.() || `${n} Fahrzeuge im Abschnitt, Aufträge laufen.`; }
    this.sprich(f.ruf, `Verstanden, ${t}`, { an: this.el, prio: 1, x: f.x, y: f.y, lage: lid });
  },
};
