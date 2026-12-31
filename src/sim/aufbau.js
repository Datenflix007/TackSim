// Aufbau der Patientenkette in Stufen. Gebaut wird nur, was da ist: Der erste RTW legt eine behelfsmaessige Ablage an, der
// GW-San macht daraus eine richtige oder baut einen BHP 20, der AB-MANV bringt den BHP 50. Bauen darf die weisse Schiene.
// Material gibt der Maschinist einzeln aus. Bis dahin sammelt die Feuerwehr Verletzte an einer Ablagestelle und bleibt bei
// ihnen. Am Eingang des Behandlungsplatzes stehen die Tragetrupps an und bekommen erst nach der Registrierung ihren Platz.
import { TYPEN } from '../data/fahrzeuge.js';
export const MEDSTELLE = ['pa', 'bhp', 'uhs', 'triage'], WEISS = ['san', 'bt', 'psnv', 'kueche'];
/** Traeger mit Patient, die gleichzeitig zum Behandlungsplatz unterwegs sein duerfen */
export const ZUG = 4;
const ZELTE = 0.4; /* bis hier stehen die Huellen, danach kommt die Einrichtung */
export const aufbau = {
  /* ---------- Wer baut, womit? ---------- */
  materialFz(s) { const F = Object.values(this.F).filter((f) => f.lage === s.lage && f.status === 4 && !f.weg && !f.defekt), nah = (k) => F.filter((f) => this.kann(f, k)).sort((a, b) => Math.hypot(a.x - s.x, a.y - s.y) - Math.hypot(b.x - s.x, b.y - s.y))[0]; return (s.typ === 'bhp' ? (s.betten === 20 && s.status === 'bau' ? nah('pa25') : nah('bhp')) : s.typ === 'uhs' || s.status === 'ok' ? nah('pa25') : nah('pa5') || nah('pa25')) || null; },
  /** Ausgabestelle am Heck, beim Wechsellader am abgesetzten Behaelter */
  materialPunkt(s) { const f = this.materialFz(s); if (!f || Math.hypot(f.x - s.x, f.y - s.y) > 160) return this.lokal(s, s.typ === 'bhp' ? -31 : -11, 4); const d = TYPEN[f.typ].l / 2 + 1.4 + (f.abroll || 0) * 7, x = f.x - Math.cos(f.w) * d, y = f.y - Math.sin(f.w) * d; return this.gel.frei(x, y, 12); },
  /** Kann jetzt gebaut werden? bau: Ersteinrichtung, ausbau: naechste Stufe */
  baustand(s) {
    const wlf = s.typ === 'bhp' && this.wlfVon(s); if (s.status === 'bau') return s.typ === 'bhp' && !s.betten && !(wlf?.abroll >= 1) ? null : 'bau'; if (s.status !== 'ok') return null;
    if (s.typ === 'pa' && s.stufe === 1 && this.darfAusbau(s) && Object.values(this.F).some((f) => f.lage === s.lage && f.status === 4 && !f.weg && this.kann(f, 'pa25'))) return 'ausbau'; return s.typ === 'bhp' && s.betten === 20 && wlf?.abroll >= 1 ? 'ausbau' : null;
  },
  wlfVon(s) { const f = s.wlf && this.F[s.wlf]; if (f && f.lage === s.lage && f.status === 4 && !f.weg && !f.defekt) return f; const g = Object.values(this.F).find((q) => q.lage === s.lage && q.status === 4 && !q.weg && !q.defekt && this.kann(q, 'bhp') && Math.hypot(q.x - s.x, q.y - s.y) < 130 && !Object.values(this.S).some((o) => o !== s && o.wlf === q.id)); s.wlf = g?.id || null; return g || null; },
  aufbauBedarf(l, s, add) {
    const B = this.baustand(s); if (!B) return; const med = MEDSTELLE.includes(s.typ), lade = ['pa', 'bhp'].includes(s.typ);
    add({ prio: ['pa', 'triage'].includes(s.typ) && B === 'bau' ? 10.4 : 8.6, x: s.x, y: s.y, wer: med ? [...WEISS, 'fw', 'thw'] : s.typ === 'dekon' ? ['cbrn', 'fw'] : ['leuchtturm', 'infopunkt', 'sandsack'].includes(s.typ) ? ['fw', 'thw', 'bt', 'san', 'pol', 'fuehr', 'wr'] : s.typ === 'el' || s.typ === 'eal' ? ['fuehr', 'fw'] : ['san', 'fw', 'thw', 'bt', 'kueche', 'psnv'],
      nur: med ? (t) => WEISS.includes(t.art) || s.fwHilfe || (s.typ === 'bhp' && t.fz === s.wlf) : undefined, max: (s.typ === 'bhp' ? 6 : 3) - this.arbeitend('aufbau', 'stelle', s.id),
      tu: (t) => lade ? { art: 'aufbau', stelle: s.id, s: this.bauschritte(s, t) } : ({ art: 'aufbau', stelle: s.id, s: [{ g: { s: s.id, u: this.r.zw(-9, 9), v: this.r.zw(-6, 6) } }, { dauer: 1, txt: 'Aufbau ' + this.sname(s) }] }) }, 'aufbau', s.id);
  },
  bauschritte(s) { return [{ g: this.materialPunkt(s) }, { f: 'matAnstehen', a: [s.id] }]; },
  /** Der Maschinist gibt nacheinander aus */
  f_matAnstehen(t, sid) {
    const s = this.S[sid], B = s && this.baustand(s); if (!B) return false; const sek = this.D(12); s.ausgabeBis = Math.max(this.t, s.ausgabeBis || 0) + sek; const [u, v, hat, txt] = this.bauteil(s, B);
    t.auf.s.splice(t.auf.i, 0, { w: (s.ausgabeBis - this.t) / this.D(1) / this.bremse(t), txt: 'lässt sich Material ausgeben' }, { f: 'matHaben', a: [hat] }, { g: { s: sid, u, v } }, { w: hat === 'zelt' ? 45 : 30, txt }, { f: 'matStellen', a: [sid] });
  },
  f_matHaben(t, hat) { t.auf.hat = hat; },
  /** Etwa jeder dritte GW-San bringt ein Geruestzelt statt eines Luftzelts mit */
  geruestzelt(s) { const f = this.F[s.zeltFz] || this.materialFz(s); return f?.typ === 'GWSAN' && (parseInt(String(f.id).replace(/\D/g, ''), 10) || 0) % 3 === 0; },
  zeltText(s, k, sonst) { return !this.geruestzelt(s) ? sonst : k < 0.14 ? 'legt Rohre und Knoten aus' : k < 0.42 ? 'steckt das Dachgerüst zusammen' : k < 0.62 ? 'legt die Zelthaut über den First' : k < 0.76 ? 'hebt die erste Seite an und steckt die Beine ein' : k < 0.88 ? 'hebt die zweite Seite an' : 'richtet aus und schlägt Erdnägel ein'; },
  /** Was kommt als Naechstes, und wohin? */
  bauteil(s, B) {
    const q = B === 'bau' ? s.bau || 0 : s.ausbau || 0; if (s.typ === 'pa') { const m = B === 'ausbau' ? 11 : 0, k = Math.floor(this.rp() * 10), [u, v] = this.bettOrt(s, k); return [u, v + m, B === 'ausbau' && q < 0.3 ? 'zelt' : k % 2 ? 'trage' : 'kiste', B === 'ausbau' ? (q < 0.3 ? this.zeltText(s, q / 0.3, 'stellt das Zelt auf') : 'richtet die Ablage ein') : 'legt die behelfsmäßige Ablage an']; }
    const Z = this.bhpZonen(s, B === 'ausbau'), z = q < ZELTE ? q / ZELTE : (q - ZELTE) / (1 - ZELTE), i = Z[Math.min(Z.length - 1, Math.floor(z * Z.length))], [u, v] = this.bettOrt(s, i * 12 + Math.floor(this.rp() * 6)); return [u, v, q < ZELTE ? 'zelt' : this.rp() < 0.6 ? 'trage' : 'kiste', q < ZELTE ? this.zeltText(s, (z * Z.length) % 1, 'richtet das Zelt auf') : 'stellt Tragegestelle und Material auf'];
  },
  f_matStellen(t, sid) {
    const s = this.S[sid], B = s && this.baustand(s); t.auf.hat = null; if (!B) return false; if (!s.zeltFz) s.zeltFz = this.materialFz(s)?.id || null; const k = B === 'bau' ? 'bau' : 'ausbau', n = (s.typ === 'pa' ? (B === 'bau' ? 4 : 11) : s.betten && B === 'bau' ? 16 : 28) * (this.real ? 2.4 : 1);
    s[k] = Math.min(1, (s[k] || 0) + Math.min(1.6, t.n / 2.5) / n); if (s[k] >= 1) return; t.auf.s = this.bauschritte(s); t.auf.i = 0;
  },

  /* ---------- Stufen des Behandlungsplatzes ---------- */
  bhpZonen(s, alle) { return s.betten === 20 && !alle ? [0, 3, 4] : [0, 3, 1, 4, 2, 5]; },
  /** Aufstellen mit dem GW-San: zwanzig Plaetze in drei Zelten */
  kleinBauen(sid) { const s = this.S[sid]; if (!s || s.typ !== 'bhp' || s.status !== 'geplant') return; s.klein = true; this.sprich(this.el, 'GW-San baut einen Behandlungsplatz 20 auf. Der große folgt, sobald der Abrollbehälter da ist.', { an: 'Rettungsdienst', rolle: 'el', prio: 1, x: s.x, y: s.y, lage: s.lage }); this.melde('stand'); },
  bhpMaterial(s) {
    const F = Object.values(this.F).filter((f) => f.lage === s.lage && !f.defekt), da = (k) => F.some((f) => f.status === 4 && !f.weg && this.kann(f, k)); if (this.wlfVon(s)) { if (!s.klein) { s.betten = null; return true; } }
    if (!da('pa25')) return false; if (!s.klein) { const l = this.L[s.lage]; if (F.some((f) => this.kann(f, 'bhp')) || this.t - s.angelegt < this.D(400) || !l || this.stellenVon(l.id, 'pa').some((q) => q.status !== 'ok' || q.stufe === 1)) return false; s.klein = true; } s.betten = 20; return true;
  },
  /** Zur richtigen Sichtung gehoert mehr als der erste Notarzt */
  sichtungMaterial(s) { const A = Object.values(this.F).filter((f) => f.lage === s.lage && f.status === 4 && !f.weg && !f.defekt), n = A.filter((f) => this.kann(f, 'arzt') || f.trupps.some((i) => this.T[i].art === 'arzt')).length; return n > 1 || A.some((f) => ['ARZTKW', 'LNA', 'ORGL', 'GWSAN', 'MTWSAN'].includes(f.typ)) || (n > 0 && this.t - s.angelegt > this.D(600)); },
  /** Zu wenig Haende? Dann fragt die weisse Schiene nach Hilfe der Feuerwehr */
  aufbauTick() {
    this.abrollTick(); this.ablageTick(); if (this.t % 10 >= 1) return; for (const s of Object.values(this.S)) {
      if (!MEDSTELLE.includes(s.typ) || s.fwHilfe || s.hilfeFrage || !this.baustand(s) || (s.typ === 'pa' && s.status === 'ok')) { s.ohneBauer = null; continue; } const n = Object.values(this.T).reduce((q, t) => q + (t.auf?.art === 'aufbau' && t.auf.stelle === s.id && WEISS.includes(t.art) ? t.n : 0), 0); if (n >= (s.typ === 'bhp' ? 6 : 1)) { s.ohneBauer = null; continue; } s.ohneBauer ??= this.t; if (this.t - s.ohneBauer < this.D(s.typ === 'bhp' ? 260 : 200)) continue;
      s.hilfeFrage = true; if (!this.mensch.el || this.mikro < 2) { this.erlaubeFwHilfe(s.id); continue; }
      this.anfrage({ von: this.sname(s), titel: 'Hilfe beim Aufbau', lage: s.lage, text: `Beim Aufbau fehlen uns Leute, ${n ? 'wir sind nur ' + n : 'alle Sanitätskräfte sind an Patienten gebunden'}. Kann die Feuerwehr mit anpacken?`, optionen: [{ text: 'Ja, freie Trupps der Feuerwehr helfen', funk: 'Freie Trupps der Feuerwehr helfen beim Aufbau', tu: 'erlaubeFwHilfe', a: [s.id], lob: 1 }, { text: 'Nein, Feuerwehr wird vorn gebraucht', funk: 'Zurzeit keine Hilfe frei, baut mit eigenen Kräften', lob: 0 }], frist: 90, standard: 0 });
    }
  },
  erlaubeFwHilfe(sid) { const s = this.S[sid]; if (s) { s.fwHilfe = true; s.hilfeFrage = true; this.melde('stand'); } },
  /** Abrollbehaelter: Wechsellader setzt ihn hinter sich ab und nimmt ihn beim Rueckbau wieder auf */
  abrollTick() {
    for (const f of Object.values(this.F)) if (f.typ === 'WLF_MANV') {
      const da = f.status === 4 && !f.weg && f.lage, s = da && Object.values(this.S).find((q) => q.typ === 'bhp' && q.lage === f.lage && ['bau', 'ok', 'rueckbau'].includes(q.status) && this.wlfVon(q) === f), soll = s && !(s.status === 'rueckbau' && (s.ab || 0) > 0.75) ? 1 : 0; if (!da) { f.abroll = 0; continue; } const v = f.abroll || 0; if (v === soll) continue;
      if (!v) this.sprich(f.ruf, 'Abrollbehälter MANV wird abgesetzt. Danach geben wir das Material aus.', { prio: 1, x: f.x, y: f.y, lage: f.lage }); f.abroll = soll > v ? Math.min(1, v + 1 / this.D(90)) : Math.max(0, v - 1 / this.D(60));
    }
  },

  /* ---------- Ablagestelle der Feuerwehr ---------- */
  setzeAblagestelle(x, y, lid) { const l = this.L[lid] || this.lageFuer(x, y); if (!l) return; const p = this.gel.frei(x, y, 14), alt = l.ablage; l.ablage = { x: p[0], y: p[1], w: Math.atan2(l.y - p[1], l.x - p[0]) + Math.PI / 2, n: 0, t: this.t }; if (alt) for (const q of this.patienten(l.id, (r) => r.ablage)) q.ablage = false; this.sprich(this.el, 'Feuerwehr: Patientenablagestelle ist festgelegt. Verletzte dorthin bringen, ein Trupp bleibt bei ihnen, bis der Rettungsdienst übernimmt.', { an: 'Feuerwehr', rolle: 'el', prio: 1, x, y, lage: l.id }); this.melde('stand'); },
  ablageTick() {
    if (this.t % 5 >= 1) return; for (const l of Object.values(this.L)) {
      if (l.status !== 'aktiv') continue; if (l.ablage) { if (this.t - l.ablage.t > 60 && !this.patienten(l.id, (p) => p.ablage || p.laeuft === 'ablage').length && this.stellenVon(l.id).some((s) => ['pa', 'bhp'].includes(s.typ) && s.status === 'ok')) l.ablage = null; continue; }
      if (!l.manv || l.ablageAus || !this.auto.retten || !(l.erkundet > 0.5) || this.ketteWeg(l) || l.rueckbau === 'ja') continue; const S = this.stellenVon(l.id).filter((s) => MEDSTELLE.includes(s.typ)); if (S.some((s) => s.status === 'ok') || this.patienten(l.id, (p) => p.ort === 'feld' && p.entdeckt && p.zustand > 0 && !(p.klemm > 0) && !p.kontam).length < 4) continue; const T = Object.values(this.T).find((t) => t.lage === l.id && !t.im && t.art === 'fw'); if (!T) continue;
      const z = S.find((s) => s.typ === 'triage') || S.find((s) => s.typ === 'pa') || S.find((s) => s.typ === 'bhp'), f = this.F[l.erste] || T; let p; if (z) { const e = this.eingang(z); p = this.lokal(z, e.u - 8, e.v); } else { const w = Math.atan2(f.y - l.y, f.x - l.x), R = (l.radius || 16) + 14; p = [l.x + Math.cos(w) * R, l.y + Math.sin(w) * R]; } p = this.gel.frei(p[0], p[1], 20); if (this.zone(p[0], p[1])) continue;
      l.ablage = { x: p[0], y: p[1], w: Math.atan2(l.y - p[1], l.x - p[0]) + Math.PI / 2, n: 0, t: this.t }; this.sprich(this.F[T.fz]?.ruf || T.name, `Patientenablagestelle der Feuerwehr ${z ? 'vor der geplanten ' + (z.typ === 'triage' ? 'Sichtung' : 'Ablage') : 'am Rand der Einsatzstelle'} eingerichtet. Wir bleiben bei den Verletzten, bis der Rettungsdienst übernimmt.`, { prio: 1, x: p[0], y: p[1], lage: l.id });
    }
  },
  /** Kommt die weisse Schiene nicht zum Aufbau, wird direkt von der Ablagestelle gefahren */
  ablageLange(l) { return !!l.ablage && this.t - l.ablage.t > this.D(900) && !this.stellenVon(l.id).some((s) => ['pa', 'bhp', 'uhs'].includes(s.typ) && s.status === 'ok'); },
  ablageOrt(l, i) { const A = l.ablage, u = (i % 6 - 2.5) * 1.9, v = Math.floor(i / 6) * 2.8, c = Math.cos(A.w), s = Math.sin(A.w); return [A.x + u * c + v * s, A.y + u * s - v * c]; },
  f_ablegenFw(t, pid) { const p = this.P[pid], l = p && this.L[p.lage]; if (t) t.traegt = null; if (!p) return; p.traeger = null; p.ort = 'feld'; p.stelle = null; p.gerettet = true; if (!l?.ablage) return; p.ablage = true; [p.x, p.y] = this.ablageOrt(l, l.ablage.n++); p.w = l.ablage.w + Math.PI / 2; },
  /** Verletzte sammeln und betreuen, solange noch keine Stelle des Rettungsdienstes steht */
  ablageBedarf(l, P, add) {
    if (!l.ablage) return; const n = P.filter((p) => p.ablage && p.ort === 'feld' && p.zustand > 0).length; if (n) add({ prio: 9, x: l.ablage.x, y: l.ablage.y, wer: ['fw', 'thw'], max: Math.min(4, Math.ceil(n / 7)) - this.arbeitend('ablagewache', 'lage', l.id), tu: () => ({ art: 'ablagewache', lage: l.id, s: [{ g: [l.ablage.x + this.r.zw(-4, 4), l.ablage.y + this.r.zw(-2, 2)] }, { dauer: 1, txt: 'betreut Verletzte bis zur Übergabe' }] }) }, 'retten');
  },
  ablageRetten(l, p, rang, gefahr) { return { prio: 7.2 + rang + (gefahr ? 0.8 : 0), x: p.x, y: p.y, wer: gefahr === 'taeter' ? ['pol', 'sek'] : gefahr === 'gas' ? ['fw', 'cbrn'] : ['fw', 'thw'], max: 1, tu: () => ({ art: 'retten', p: p.id, s: [{ g: { p: p.id } }, { w: 22, txt: 'Patient aufnehmen' }, { f: 'aufnehmen', a: [p.id] }, { g: [l.ablage.x, l.ablage.y] }, { w: 6, txt: 'legt den Patienten ab' }, { f: 'ablegenFw', a: [p.id] }] }) }; },
  ablageWache(t, a) { const l = this.L[a.lage], P = l?.ablage ? this.patienten(l.id, (p) => p.ablage && p.ort === 'feld' && p.zustand > 0) : []; if (!P.length) return true; const n = Math.max(1, this.arbeitend('ablagewache', 'lage', l.id)); for (const p of P.sort((x, y) => (x.sk || 2) - (y.sk || 2)).slice(0, n * 7)) p.versorg = Math.max(p.versorg || 0, 0.35); return false; },

  /* ---------- Eingang des Behandlungsplatzes ---------- */
  bhpZug(s) { const Z = this._zug ||= {}; if (s.typ !== 'bhp') return true; Z[s.id] ??= Object.values(this.T).filter((t) => t.auf?.ziel === s.id && ['umlagern', 'verlegen', 'retten'].includes(t.auf.art) && t.auf.p && !t.auf.angemeldet).length; return Z[s.id]++ < ZUG; },
  schlangenOrt(s, i) { const p = this.lokal(s, -31 - i * 3.1, 0); return this.gel.frei(p[0], p[1], 6); },
  f_bhpAnstehen(t, sid, pid) {
    const s = this.S[sid]; if (!s) return false; const Q = s.schlange = (s.schlange || []).filter((id) => this.T[id]?.traegt && this.T[id].auf?.ziel === sid); if (!Q.includes(t.id)) Q.push(t.id); const i = Q.indexOf(t.id), a = t.auf;
    if (!i && !(s.anmeldBis > this.t)) { s.anmeldBis = this.t + 90; a.s.splice(a.i, 0, { g: { s: sid, u: -24.5, v: -1 }, direkt: true }, { w: 16, txt: 'Registrierung am Eingang, Platz wird zugewiesen' }, { f: 'bhpAngemeldet', a: [sid, pid] }); return; }
    a.s.splice(a.i, 0, { g: this.schlangenOrt(s, i) }, { w: 6, txt: `wartet am Eingang, ${i ? 'Platz ' + (i + 1) : 'als Nächster'}` }, { f: 'bhpAnstehen', a: [sid, pid] });
  },
  f_bhpAngemeldet(t, sid, pid) { const s = this.S[sid], p = this.P[pid], a = t.auf; if (!s || !p) return false; s.schlange = (s.schlange || []).filter((id) => id !== t.id); s.anmeldBis = 0; a.angemeldet = true; p.registriert = this.t; const n = this.freiesBett(s, p.sk || 3, p); p.bett = [sid, n]; const [u, v] = this.bettOrt(s, n), g = { s: sid, u, v: v - Math.sign(v) * 1.3 }; if (a.s[a.i]?.g?.s === sid) a.s[a.i] = { g }; else a.s.splice(a.i, 0, { g }); },
};
