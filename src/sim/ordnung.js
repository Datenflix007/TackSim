// Ordnung an Patientenablage, Behandlungsplatz und Einsatzleitung: Bettenplan, Ladezone am Ausgang, Stellreihen fuer
// Betriebsfahrzeuge. Dazu Dokumentationsboegen, Einsatztagebuch und das MANV-Konzept der Notaufnahme.
import { fischgraet, MASSE } from './parken.js';
import { inPoly, abst } from '../karte/geo.js';
import { TYPEN, staerke } from '../data/fahrzeuge.js';
import { FALL } from '../data/tafeln.js';
/** Behandlungsbereiche des BHP 50 zwischen Eingangssichtung (links) und Ausgangssichtung (rechts) */
export const BHPZONE = [{ sk: 1, name: 'I, Teil 1', u: -14, v: -7.6 }, { sk: 1, name: 'I, Teil 2', u: 0, v: -7.6 }, { sk: 4, name: 'IV', u: 14, v: -7.6 }, { sk: 2, name: 'II', u: -14, v: 7.6 }, { sk: 3, name: 'III, Teil 1', u: 0, v: 7.6 }, { sk: 3, name: 'III, Teil 2', u: 14, v: 7.6 }];
const ZONEN = { 1: [0, 1, 2], 2: [3, 1, 2], 3: [4, 5, 3], 4: [2, 1] }; const PAFOLGE = { 1: [5, 6, 7, 8, 9, 0, 1, 2, 3, 4], 2: [4, 3, 2, 1, 0, 9, 8, 7, 6, 5], 4: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9] };
export const LADEPLAETZE = 4;
const REIHE = { bhp: 12, el: 8, eal: 5, triage: 4, pa: 5, dekon: 4, unterkunft: 6, betreuung: 4, verpflegung: 4 };
const RAND = { bhp: [13, 13], el: [0, 6], eal: [0, 6], triage: [5, 5], pa: [6, 6], dekon: [6, 6], unterkunft: [8, 8], betreuung: [5, 5], verpflegung: [5, 5] };
export const ordnung = {
  /* ---------- Bettenplan ---------- */
  /** Platznummer → Lage im Plan [u, v, Drehung, sitzt] */
  bettOrt(s, i) {
    if (s.typ === 'bhp') { const z = BHPZONE[Math.min(5, Math.floor(i / 18))], k = i % 18; return [z.u + (k % 6 - 2.5) * 2.05, z.v + (Math.floor(k / 6) - 1) * 2.95, Math.PI / 2, false]; }
    if (i >= 100) { const k = i - 100, m = Math.floor(k / 16), q = k % 16; return [3.9 + (q % 4) * 1.15, [-4, -2.4, 2.4, 4][Math.floor(q / 4)] + m * 11, (q * 1.7) % 6, true]; }
    const m = Math.floor(i / 10), k = i % 10, oben = k < 5; return [-6.2 + (k % 5) * 1.95, (oben ? -3.1 : 3.1) + m * 11, oben ? -Math.PI / 2 : Math.PI / 2, false];
  },
  /** Naechster freier Platz fuer eine Sichtungskategorie, je Bereich der Reihe nach */
  freiesBett(s, sk, ausser) {
    const b = new Set(); for (const id in this.P) { const q = this.P[id]; if (q.stelle === s.id && q.ort === 'platz' && q !== ausser && q.platz != null) b.add(q.platz); } if (s.typ === 'bhp') { for (const z of [...(ZONEN[sk] || ZONEN[3]), 0, 1, 2, 3, 4, 5]) for (let k = 0; k < 18; k++) if (!b.has(z * 18 + k)) return z * 18 + k; return 107; }
    if (sk === 3) for (let i = 100; i < 200; i++) if (!b.has(i)) return i; for (let m = 0; m < 9; m++) for (const k of PAFOLGE[sk] || PAFOLGE[2]) if (!b.has(m * 10 + k)) return m * 10 + k; return 0;
  },
  /** Bereich je Patient fuer Anzeige und Funk */
  bereichName(s, i) { return s.typ === 'bhp' && i != null ? 'SK ' + BHPZONE[Math.min(5, Math.floor(i / 18))].name : ''; },

  /* ---------- Ladezone am Ausgang ---------- */
  /** Vier Stellplaetze nebeneinander, Heck zur Ausgangssichtung. Faehrt vorwaerts wieder ab */
  ladezone(s) {
    if (!s || s.typ !== 'bhp' || s.status !== 'ok') return null; if (s.lade) return s.lade; const probe = (u0, v0, dw) => { const L = []; for (let i = 0; i < LADEPLAETZE; i++) { const q = (i - (LADEPLAETZE - 1) / 2) * 4.5, c = Math.cos(dw), n = Math.sin(dw), an = (a, b) => this.lokal(s, u0 + a * c - b * n, v0 + a * n + b * c); const [x, y] = an(5.6, q), [gx, gy] = an(13.6, q); if (this.platzFrei(s, x, y, s.w + dw, gx, gy)) L.push({ x, y, w: s.w + dw, gx, gy, e: an(13.6, q + (q < 0 ? -7 : 7)), i }); } return L; };
    let B = s.geb === undefined ? [probe(28, 0, 0), probe(24, 13, Math.PI / 2), probe(24, -13, -Math.PI / 2)].sort((a, b) => b.length - a.length)[0] : []; if (B.length < 2) { const [ax, ay] = this.lokal(s, 28, 0); B = this.graph.stellplaetze(ax, ay, { min: 6, max: 130, abstand: 9 }).filter((p) => this.gel.fahrbar(p.x, p.y)).slice(0, LADEPLAETZE).map((p, i) => ({ x: p.x, y: p.y, w: p.w, gx: p.x + Math.cos(p.w) * 5, gy: p.y + Math.sin(p.w) * 5, e: [p.x + Math.cos(p.w) * 5, p.y + Math.sin(p.w) * 5], i })); } for (const p of B) { for (const k of ['x', 'y', 'w', 'gx', 'gy']) p[k] = Math.round(p[k] * 100) / 100; p.e = p.e.map((v) => Math.round(v * 10) / 10); } return s.lade = B;
  },
  /** Passt hier ein Fahrzeug hin, und kommt es wieder weg? */
  platzFrei(s, x, y, w, gx, gy, l = 7) { const c = Math.cos(w), n = Math.sin(w), gut = (a, b) => { const X = x + a * c - b * n, Y = y + a * n + b * c; return this.gel.fahrbar(X, Y) > 0 && !Object.values(this.S).some((q) => q !== s && q.pkt && inPoly(X, Y, q.pkt)); }; return gut(-l / 2, -1.2) && gut(-l / 2, 1.2) && gut(l / 2, -1.2) && gut(l / 2, 1.2) && gut(0, 0) && this.gel.fahrbar(gx, gy) > 0 && !this.zone(x, y); },
  ladeBelegt(s, i, f) { return Object.values(this.F).some((q) => q !== f && q.stelle === s.id && q.slot?.n === 1000 + i); },
  ladeFrei(s) { const L = this.ladezone(s); return L ? L.filter((p) => !this.ladeBelegt(s, p.i)).length : 9; },
  nimmLadeplatz(f, s) { const p = (this.ladezone(s) || []).find((q) => !this.ladeBelegt(s, q.i, f)); if (!p) return null; f.stelle = s.id; f.slot = { ...p, n: 1000 + p.i }; return p; },
  /** Wer keinen Ladeplatz bekam, bleibt am Halteplatz und wird nachgezogen */
  ladeTick() {
    if (this.t % 5 >= 1) return;
    /* Spaete Patienten: Ist kein Sanitaetstrupp mehr draussen, sitzt eine wartende Besatzung zur Sichtung ab */
    if (this.t % 20 < 1) for (const l of Object.values(this.L)) { if (l.status !== 'aktiv' || !l.manv) continue; const W = this.patienten(l.id, (p) => p.zustand > 0 && !p.sk && !p.res && (p.ort === 'wartet' || (p.ort === 'feld' && p.entdeckt))); if (!W.length) { l.unbesetzt = null; continue; } if (Object.values(this.T).some((t) => t.lage === l.id && !t.im && ['san', 'arzt'].includes(t.art) && !t.halt && !t.traegt)) { l.unbesetzt = null; continue; } l.unbesetzt ??= this.t; if (this.t - l.unbesetzt < 60) continue; const f = Object.values(this.F).filter((q) => q.lage === l.id && q.status === 4 && !q.weg && !q.sammelt && !q.laedt.length && !q.pat.length && !q.haelt && !q.defekt && q.trupps.some((i) => this.T[i].art === 'san' && this.T[i].im)).sort((a, b) => Math.hypot(a.x - W[0].x, a.y - W[0].y) - Math.hypot(b.x - W[0].x, b.y - W[0].y))[0]; if (f) { l.unbesetzt = null; this.absitzen(f); } } for (const id in this.F) { const f = this.F[id], w = f.wunschLaden; if (!w) continue; const P = w[0].map((i) => this.P[i]).filter((p) => p && p.zustand > 0 && !p.fz && p.ort === 'platz'); if (!P.length || f.status !== 4 || f.pat.length || f.laedt.length) { f.wunschLaden = null; continue; } if (this.ladeFrei(this.S[P[0].stelle]) > 0) { f.wunschLaden = null; this.bestelle(f, P.map((p) => p.id), w[1], w[2]); } } },
  /** Ausgangssichtung: einer nach dem anderen am Dokumentationstisch */
  f_ausgang(t, sid, pid) { const s = this.S[sid], p = this.P[pid]; if (!s || !p) return; const sek = this.D(26); s.tischBis = Math.max(this.t, s.tischBis || 0) + sek; t.auf.s.splice(t.auf.i, 0, { w: (s.tischBis - this.t) / this.D(1) / this.bremse(t), txt: 'Ausgangssichtung und Dokumentation' }, { f: 'ausgecheckt', a: [sid, pid] }); },
  f_ausgecheckt(t, sid, pid) { const s = this.S[sid], p = this.P[pid]; if (!s || !p) return; p.ausgecheckt = this.t; s.durch = (s.durch || 0) + 1; const e = s.bogen?.findLast((q) => q.i === pid); if (e) { e.a = this.t; e.z = this.F[t.fz]?.ruf || t.name; } },

  /* ---------- Stellreihen fuer Betriebsfahrzeuge ---------- */
  /** Senkrecht geparkt neben der Stelle, Bug nach aussen */
  reihenplatz(s, f) {
    const n = REIHE[s.typ]; if (!n || s.geb !== undefined || this.typ(f).luft) return null; const R = RAND[s.typ], lang = this.typ(f).l > 8.4; const b = new Set(Object.values(this.F).filter((q) => q !== f && q.stelle === s.id && q.slot).map((q) => q.slot.n)); for (const seite of s.typ === 'el' || s.typ === 'eal' ? [1, -1] : [-1, 1]) for (let i = 0; i < n; i++) { const k = 2000 + (seite > 0 ? 100 : 0) + i; if (b.has(k)) continue; const u = (i - (n - 1) / 2) * 4.4, l = this.typ(f).l, r = (seite < 0 ? R[0] : R[1]) + 2.6 + l / 2; const [x, y] = this.lokal(s, u, seite * r), [gx, gy] = this.lokal(s, u, seite * (r + l / 2 + 4.5)), w = s.w + seite * Math.PI / 2; if (!this.platzFrei(s, x, y, w, gx, gy, l) || this.belegt(x, y, f.id)) continue; if (s.typ === 'bhp' && s.lade?.some((p) => Math.hypot(p.x - x, p.y - y) < 7)) continue; void lang; return { x, y, w, gx, gy, e: this.lokal(s, u, seite * (r + l / 2 + 6)), n: k }; } return null;
  },
  nimmReihe(f, s) { const p = this.reihenplatz(s, f); if (!p) return null; f.stelle = s.id; f.slot = p; return p; },
  /** Flaeche nur fuer Fuehrungsfahrzeuge in der Naehe der Einsatzleitung */
  fuehrungsFlaeche(l) { return this.stellenVon(l.id, 'br').find((s) => s.fuer === 'fuehr'); },
  baueFuehrungsflaeche(sid, pkt) {
    const e = this.S[sid]; if (!e || !['el', 'eal'].includes(e.typ)) return null; if (!pkt) { let best = null, bn = 0; const zu = Object.values(this.S).filter((o) => o.pkt).map((o) => o.pkt), sperr = (x, y) => this.gel.fahrbar(x, y) > 0 && !zu.some((q) => inPoly(x, y, q)); for (const R of [0, 9, 20]) { for (const [u, v] of [[0, 20 + R], [0, -14 - R], [23 + R, 3], [-23 - R, 3], [20 + R, 20 + R], [-20 - R, 20 + R], [20 + R, -14 - R], [-20 - R, -14 - R]]) for (const [b, h] of [[16, 12], [12, 16]]) { const P = [[-b, -h], [b, -h], [b, h], [-b, h]].map(([x, y]) => this.lokal(e, u + (u ? Math.sign(u) * (b - 16) : 0) + x, v + (v > 4 ? h - 12 : v < 0 ? 12 - h : 0) + y)); const n = fischgraet(P, MASSE.fuehr, sperr).plaetze.length; if (n > bn) { bn = n; best = P; } } if (bn >= 7) break; } pkt = best; } if (!pkt) return null;
    const alt = this.stellenVon(e.lage, 'br').find((s) => s.fuer === 'fuehr'); if (alt) this.entferne(alt.id); const m = [pkt.reduce((a, q) => a + q[0], 0) / pkt.length, pkt.reduce((a, q) => a + q[1], 0) / pkt.length]; const s = this.errichte('br', m[0], m[1], 0, { fuer: 'fuehr', pkt, lage: e.lage, still: true }); s.name = s.schild = 'Führungsfahrzeuge'; s.gesamt = false; this.sprich(this.el, 'Führungsfahrzeuge stellen sich geordnet auf der Fläche an der Einsatzleitung auf.', { an: 'alle', rolle: 'el', prio: 1 });
    for (const f of Object.values(this.F)) if (f.lage === e.lage && this.istFuehrung(f) && !f.weg && f.status === 4 && !f.defekt && f.stelle !== s.id) this.parkeUm(f, s); this.melde('stand'); return s;
  },
  istFuehrung(f) { const T = this.typ(f); return !T.luft && (T.kann.includes('verbindung') || (T.kann.includes('fuehrung') && this.dienst(f) !== 'pol')); },
  /** Fahrzeug faehrt allein um, die Besatzung arbeitet weiter */
  parkeUm(f, s) { f.stelle = s.id; const p = this.stellplatzAn(s, f); f.zw = p[2]; f.raus = null; const draussen = f.trupps.filter((i) => !this.T[i].im).map((i) => [this.T[i], this.T[i].x, this.T[i].y]); this.fahre(f, [p[0], p[1]], { art: 'umgeparkt' }, true); f.signal = 0; for (const [t, x, y] of draussen) { t.im = false; t.x = x; t.y = y; } },

  /* ---------- Dokumentation ---------- */
  bogenTick() {
    if (this.t % 2 >= 1) return; for (const id in this.S) {
      const s = this.S[id], fz = s.typ === 'br' || s.typ === 'rmhp'; if (!fz && !['pa', 'bhp', 'triage', 'uhs'].includes(s.typ)) continue; const B = s.bogen ||= []; const da = new Map(); if (fz) { for (const f of Object.values(this.F)) if (f.stelle === id && !f.weg && f.status !== 2 && f.slot) da.set(f.id, f); } else for (const pid in this.P) { const p = this.P[pid]; if (p.stelle === id) da.set(pid, p); }
      for (const e of B) { if (e.a == null) { const o = da.get(e.i); if (o) { if (!fz) { if (o.sk && e.sk !== o.sk) e.sk = o.sk; if (!e.n && o.nr) e.n = o.nr; if (!e.m && o.befundet) e.m = FALL[o.fall].titel; if (o.platz != null && s.typ === 'bhp') e.b = this.bereichName(s, o.platz); } da.delete(e.i); continue; } e.a = Math.round(this.t); } else da.delete(e.z && fz ? null : e.i === undefined ? null : (fz ? null : (this.P[e.i]?.stelle === id ? e.i : null))); if (!e.z) e.z = fz ? this.auftragVon(this.F[e.i]) : this.verbleibVon(this.P[e.i], id); if (!fz && !e.k) { const p = this.P[e.i]; if (p?.klinik) e.k = this.kliniken.find((k) => k.id === p.klinik)?.name; } }
      for (const [i, o] of da) { const e = fz ? { i, n: o.ruf, t: TYPEN[o.typ].kurz, s: staerke(o.typ).join('/'), e: Math.round(this.t) } : { i, n: o.nr || 0, sk: o.sk || 0, m: o.befundet ? FALL[o.fall].titel : '', e: Math.round(this.t) }; B.push(e); if (B.length > 260) B.shift(); }
      if (s.typ === 'br' && s.fuer !== 'fuehr' && B.length && !(s.meldung > this.t)) { if (s.meldung) { const D = B.filter((e) => e.a == null), S = D.reduce((q, e) => e.s.split('/').map((v, i) => +v + q[i]), [0, 0, 0, 0]); this.sprich(this.sname(s), `Lagemeldung: ${D.length} Fahrzeuge in Bereitstellung, Stärke ${S.join('/')}, ${B.length - D.length} Einheiten abgegeben.`, { prio: 1, lage: s.lage, x: s.x, y: s.y }); } s.meldung = this.t + this.D(1200); }
    }
  },
  auftragVon(f) { if (!f) return 'eingerückt'; if (f.laedt?.length || f.wunschLaden) return 'Patient am Ausgang übernehmen'; if (f.status === 7) return 'Transport ' + (this.kliniken.find((k) => k.id === f.klinik)?.name || ''); const l = this.L[f.lage]; if (!l) return f.weg ? 'eingerückt' : ''; const e = f.ea && l.ea?.find((q) => q.nr === f.ea), z = f.zuteilung && this.S[f.zuteilung]; return z ? this.sname(z) : e ? `EA ${e.nr} ${e.name}` : l.titel; },
  verbleibVon(p, von) { if (!p) return ''; if (p.zustand <= 0) return 'verstorben'; if (p.ort === 'fz') return this.F[p.fz]?.ruf || ''; if (p.ort === 'klinik') return 'Klinik'; if (p.ort === 'entlassen') return 'entlassen'; return p.stelle && p.stelle !== von && this.S[p.stelle] ? this.sname(this.S[p.stelle]) : ''; },
  /** Funkspruch dem Einsatz zuordnen und im Tagebuch festhalten */
  notiere(m) { if (m.fremd) return; (this.etb ||= []).push({ t: Math.round(m.t), l: m.lage || null, von: m.von, an: m.an, text: m.text, w: m.prio > 1 ? 1 : 0 }); if (this.etb.length > 1500) this.etb.splice(0, 200); },
  lageVonSpruch(von, o) { if (o.lage && this.L[o.lage]) return o.lage; const f = Object.values(this.F).find((q) => q.ruf === von); if (f?.lage) return f.lage; const s = Object.values(this.S).find((q) => this.sname(q) === von); if (s?.lage) return s.lage; if (o.x !== undefined) { let b = null, d = 260; for (const l of Object.values(this.L)) { const e = Math.hypot(l.x - o.x, l.y - o.y); if (l.status !== 'beendet' && e < d) { d = e; b = l.id; } } if (b) return b; } const G = Object.values(this.L).filter((l) => l.status === 'aktiv' && !['rd', 'sanfall'].includes(l.art)).sort((a, b) => (b.nKraefte || 0) - (a.nKraefte || 0)); return G.length === 1 || o.rolle === 'el' ? G[0]?.id || null : null; },
  schreibeTagebuch(lid, text) { text = String(text || '').trim().slice(0, 300); if (!text || !this.L[lid]) return; this.notizen = [...(this.notizen || []).slice(-79), { t: Math.round(this.t), l: lid, von: this.el, an: 'Tagebuch', text, w: 1 }]; this.melde('stand'); },
  tagebuch(lid) { const E = (this.etb || []).filter((e) => e.l === lid), N = (this.notizen || []).filter((e) => e.l === lid); return N.length ? [...E, ...N].sort((a, b) => a.t - b.t) : E; },

  faelle(id) { return FALL[id]?.titel || ''; },

  /* ---------- Staerke ---------- */
  /** Staerke [Fuehrer, Unterfuehrer, Helfer, gesamt] und Zahl der Fahrzeuge */
  staerkeVon(F) { const S = [0, 0, 0, 0]; for (const f of F) staerke(f.typ).forEach((v, i) => { S[i] += v; }); return S; },
  lageStaerke(lid, da) { const F = Object.values(this.F).filter((f) => f.lage === lid && TYPEN[f.typ].org !== 'ext' && f.status !== 2 && (!da || f.status === 4)); return { n: F.length, S: this.staerkeVon(F) }; },

  /* ---------- MANV-Konzept der Klinik ---------- */
  /** Alarmiert Personal im Haus und ausser Dienst. Die Aufnahmefaehigkeit waechst in drei Wellen */
  alarmiereKlinik(kid, lid) { const k = this.kliniken.find((q) => q.id === kid); if (!k || k.extern || k.stelle || k.manv) return; k.basis ||= { ...k.betten }; k.manv = { t: Math.round(this.t), lage: lid || null, stufe: 0, personal: k.dienst || 26 }; this.sprich('ZNA ' + k.name, 'MANV-Konzept ist ausgelöst. Wir räumen die Notaufnahme, stoppen planbare Eingriffe und alarmieren unser Personal außer Dienst.', { prio: 3, x: k.x, y: k.y, lage: lid }); this.melde('stand'); },
  klinikNormal(kid) { const k = this.kliniken.find((q) => q.id === kid); if (!k?.manv) return; k.betten = { ...k.basis }; k.manv = null; this.sprich('ZNA ' + k.name, 'MANV-Alarm ist aufgehoben, wir gehen in den Regelbetrieb zurück.', { prio: 1 }); this.melde('stand'); },
  klinikenTick() {
    if (this.t % 10 >= 1) return; for (const k of this.kliniken) {
      if (k.extern || k.stelle) continue; if (!k.manv) { const l = k.konzept && Object.values(this.L).find((q) => q.manv && q.status === 'aktiv' && q.eintreffen && q.erkundet > 0.5 && !q.znaFrei && this.patienten(q.id).length >= 10); if (l) { l.znaFrei = true; this.alarmiereKlinik(k.id, l.id); } continue; }
      const m = k.manv, seit = this.t - m.t, W = [[this.D(300), 1.4, 'Schockräume frei, zusätzliche Teams aus dem Haus stehen bereit.'], [this.D(1300), 1.9, 'Die ersten Kolleginnen und Kollegen außer Dienst sind da, zwei weitere Operationssäle laufen.'], [this.D(2700), 2.5, 'Voll besetzt: alle Säle in Betrieb, Behandlungsbereiche rot, gelb und grün sind getrennt aufgebaut.']]; const n = W.filter((w) => seit >= w[0]).length; m.personal = Math.round((k.dienst || 26) * (1 + Math.min(1, seit / this.D(2700)) * 2.6)); if (n > m.stufe) { m.stufe = n; for (const i of [1, 2, 3]) k.betten[i] = Math.round(k.basis[i] * W[n - 1][1]); this.sprich('ZNA ' + k.name, `${W[n - 1][2]} Aufnahme möglich: ${k.betten[1]} rot, ${k.betten[2]} gelb, ${k.betten[3]} grün.`, { prio: 2, x: k.x, y: k.y, lage: m.lage }); }
      if (seit > this.D(1800) && !Object.values(this.L).some((q) => q.manv && q.status !== 'beendet')) this.klinikNormal(k.id);
    }
  },
};
void abst;
