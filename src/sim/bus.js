// Bus als warmer Behandlungsraum: Leichtverletzte gehen selbst hin, sitzen auf den Plaetzen und werden dort von
// Sanitaetstrupps versorgt. Auf Anordnung faehrt der Bus alle gemeinsam in eine Klinik.
export const BUSREIHEN = 10, BUSMAX = 3;
export const bus = {
  /** Sitzplatz im Bus: Reihen zu vier Plaetzen, Mittelgang frei */
  busSitz(i) { return [3.6 - Math.floor(i / 4) * 0.92, [-0.98, -0.52, 0.52, 0.98][i % 4]]; },
  /** Busse dieser Lage: am Platz, in der Bereitstellung, auf der Anfahrt oder bestellt */
  busZahl(l) { return Object.values(this.F).filter((f) => f.lage === l.id && f.extern === 'bus' && [3, 4].includes(f.status)).length + (l.erwartet || []).filter((e) => e.id === 'xbus').length; },
  /** Bus fuer die Gruenen an Behandlungsplatz oder Ablage einplanen; ein wartender Bus rueckt sofort vor */
  planeBus(sid) {
    const s = this.S[sid], l = s && this.L[s.lage]; if (!l || !['bhp', 'pa', 'betreuung'].includes(s.typ)) return; s.busGruen = true; const f = Object.values(this.F).filter((q) => q.lage === l.id && q.extern === 'bus' && q.busWartet).sort((a, b) => a.busWartet - b.busWartet)[0]; if (!f) { this.melde('tipp', { text: `Eingeplant: Der nächste Linienbus fährt direkt zu ${this.sname(s)}.` }); this.melde('stand'); return; }
    f.busWartet = null; f.busZiel = sid; f.stelle = f.slot = null; f.status = 3; const p = this.busPlatz(f, s); f.zw = p.w; this.sprich('Meldekopf', `${f.ruf}, vorrücken zu ${this.sname(s)}, dort Leichtverletzte aufnehmen.`, { an: f.ruf, prio: 1, x: f.x, y: f.y, lage: l.id }); this.fahre(f, [p.x, p.y], { art: 'lage' }, true); this.melde('stand');
  },
  busPlatz(f, s) { const [x, y] = this.lokal(s, s.typ === 'bhp' ? 36 : 14, 0); return this.anfahrpunkt(f, x, y, 8); },
  busZielFuer(f, l) { const S = this.stellenVon(l.id), z = this.S[f.busZiel] || S.filter((q) => q.busGruen).sort((a, b) => this._busseBei(a) - this._busseBei(b))[0]; if (z) { f.busZiel = z.id; const p = this.busPlatz(f, z); return { p: [p.x, p.y, p.w], art: 'lage' }; } const b = this.bereitstellung(l, 'rd') || S.find((q) => q.typ === 'br' && q.fuer !== 'fuehr'); if (b) { f.stelle = b.id; return { p: this.stellplatzAn(b, f), art: 'stelle' }; } const q = S.find((o) => o.typ === 'bhp') || S.find((o) => o.typ === 'pa'), p = q ? this.busPlatz(f, q) : this.parkplatz(f, l.x, l.y, Math.max(70, (l.abstand || 0) + 35)); return { p: [p.x, p.y, p.w], art: 'lage' }; },
  _busseBei(s) { return Object.values(this.F).filter((f) => f.busZiel === s.id).length; },
  /** Wartet ein Bus in der Bereitstellung, fragt der Meldekopf nach. Nach Einsatzende faehrt er heim */
  busWarteTick() {
    if (this.t % 10 >= 1) return; for (const f of Object.values(this.F)) { if (f.extern !== 'bus' || !f.busWartet || f.status !== 4) continue; const l = this.L[f.lage]; if (!l || l.status !== 'aktiv' || l.rueckbau === 'ja' || this.abgearbeitet(l)) { f.busWartet = null; this.heim(f); continue; }
      const S = this.stellenVon(l.id), z = S.find((s) => s.typ === 'bhp' && s.status === 'ok') || S.find((s) => s.typ === 'pa' && s.status === 'ok'); if (!z || f.busGefragt > this.t) continue; f.busGefragt = this.t + this.D(1500); this.anfrage({ von: 'Meldekopf', titel: 'Bus einplanen', lage: l.id, text: `${f.ruf} steht in der Bereitstellung, vierzig Sitzplätze. Soll er die Leichtverletzten an ${this.sname(z)} aufnehmen?`, optionen: [{ text: `Ja, zu ${this.sname(z)} vorziehen`, funk: 'Bus rückt vor und nimmt Leichtverletzte auf', tu: 'planeBus', a: [z.id], lob: 1 }, { text: 'Noch in Bereitstellung lassen', funk: 'Bus bleibt vorerst in Bereitstellung', lob: 0 }], frist: 120, standard: 0 }); }
  },
  busStelle(f, l) { const id = this.id('s'), n = Object.values(this.S).filter((s) => s.typ === 'bus').length; this.S[id] = { id, typ: 'bus', x: f.x, y: f.y, w: f.w, lage: l.id, status: 'ok', bau: 0, stufe: 1, strom: 'ok', fuer: null, name: 'Bus für Leichtverletzte' + (n ? ` ${n + 1}` : ''), angelegt: this.t, fertig: this.t, betten: BUSREIHEN * 4, fz: f.id, gruen: true }; this.melde('stand'); return this.S[id]; },
  setzeBusGruen(sid, an) { const s = this.S[sid]; if (s?.typ === 'bus') { s.gruen = !!an; this.sprich(this.el, an ? 'Leichtverletzte in den Bus bringen und dort versorgen.' : 'Keine weiteren Leichtverletzten in den Bus.', { an: 'alle', rolle: 'el', prio: 0, lage: s.lage }); this.melde('stand'); } },
  busFuer(l, p) { return p.sk === 3 && !p.kontam && !(p.klemm > 0) ? Object.values(this.S).find((s) => s.typ === 'bus' && s.lage === l.id && s.status === 'ok' && s.gruen && this.frei(s) > 0) : null; },
  /** Gehfaehige Leichtverletzte fahren mit dem Bus, sie belegen dann keine Krankenwagen */
  mitBus(l, p) { if (p.sk !== 3) return false; const s = this.S[p.stelle]; return s?.typ === 'bus' ? !!s.gruen : !!p.geh && (!!this.busFuer(l, p) || (l.erwartet || []).some((e) => e.id === 'xbus' && e.an - this.t < this.D(900)) || Object.values(this.F).some((f) => f.lage === l.id && f.extern === 'bus' && f.status === 3)); },
  busWartet(sid) { const s = this.S[sid]; if (s) s.busFrage = this.t + this.D(1200); },
  /** Sind alle versorgt und niemand mehr unterwegs zum Bus, meldet er sich abfahrbereit */
  busBereit(l, s, G) {
    const im = G.filter((p) => p.stelle === s.id && p.ort === 'platz'); if (!im.length || !s.gruen || s.busFrage > this.t) return; const spaet = this.t - s.fertig > this.D(3000); if (!spaet && (im.some((p) => p.behandelt < 0.95 || this.t - (p.imBus ?? this.t) < this.D(500)) || G.some((p) => p.stelle !== s.id && p.geh && !p.kontam))) return; if (this.mikro < 2 || !this.mensch.el) { this.busAbfahrt(s.id); return; } s.busFrage = this.t + this.D(1200);
    this.anfrage({ von: s.name, titel: 'Bus abfahrbereit', lage: l.id, text: `${im.length} Leichtverletzte sind versorgt und sitzen im Bus. Sollen wir sie gemeinsam in eine Klinik bringen?`, optionen: [{ text: 'Abfahren', funk: 'Bus fährt mit allen Leichtverletzten in die Klinik', tu: 'busAbfahrt', a: [s.id], lob: 1 }, { text: 'Noch warten', funk: 'Bus wartet noch', tu: 'busWartet', a: [s.id], lob: 0 }], frist: 120, standard: 0 });
  },
  gruenTick() {
    this.busWarteTick();
    if (this.t % 5 >= 1) return; for (const l of Object.values(this.L)) {
      if (l.status !== 'aktiv' || !l.manv) continue; const G = this.patienten(l.id, (p) => p.sk === 3 && p.zustand > 0 && !p.fz && !['klinik', 'entlassen', 'fz'].includes(p.ort)); const B = Object.values(this.S).filter((s) => s.typ === 'bus' && s.lage === l.id);
      if (!B.length) { if (this.busZahl(l)) continue; if (this.mikro > 1 && G.length >= 8 && !l.busFrage && !(l.extern?.bus > this.t) && this.t - l.eintreffen > this.D(this.bhpFuer(l) ? 420 : 700)) { l.busFrage = this.t; this.anfrage({ von: 'Rettungsdienst', titel: 'Bus für Leichtverletzte', lage: l.id, text: `${G.length} Leichtverletzte belegen Plätze und stehen im Freien. Ein Linienbus wäre warm, dort könnten Sanitätstrupps sie versorgen.`, optionen: [{ text: 'Bus über die Leitstelle anfordern', funk: 'Bus ist angefordert', tu: 'fordereExtern', a: ['bus', l.id], lob: 1 }, { text: 'Weiter ohne Bus', funk: 'Versorgt sie weiter an der Ablage', lob: 0 }], frist: 120, standard: 0 }); } continue; }
      // Zwei auf einmal: Gehfaehige Leichtverletzte verlassen Ablage oder Wartebereich zu Fuss
      let n = 0; for (const p of G) { if (n > 1) break; const s = this.S[p.stelle]; if (!p.geh || p.res || p.kontam || !s || !(p.ort === 'wartet' || (p.ort === 'platz' && ['pa', 'bhp', 'uhs'].includes(s.typ)))) continue; const b = this.busFuer(l, p); if (!b) break; Object.assign(p, { ort: 'feld', stelle: null, platz: null, sitzt: false, laeuft: b.id, pfad: null }); n++; }
      for (const s of B) for (const p of this.patienten(l.id, (q) => q.stelle === s.id && q.ort === 'platz')) if (p.behandelt >= 1 && !p.fz && p.nr % 5 < 3 && this.t - (p.imBus ??= this.t) > this.D(500)) this.entlasse(p);
      for (const s of B) this.busBereit(l, s, this.patienten(l.id, (p) => p.sk === 3 && p.zustand > 0 && !p.fz && !['klinik', 'entlassen', 'fz'].includes(p.ort)));
    }
  },
  /** Alle Leichtverletzten gemeinsam in die Klinik mit den meisten freien Plaetzen */
  busAbfahrt(sid) {
    const s = this.S[sid], f = s && this.F[s.fz], l = s && this.L[s.lage]; if (s?.typ !== 'bus' || !f || f.status !== 4) return false; const P = this.patienten(null, (p) => p.stelle === sid && p.ort === 'platz' && p.zustand > 0 && !p.fz); if (!P.length) { this.melde('tipp', { text: 'Im Bus sitzt noch niemand.' }); return false; } const k = this.kliniken.filter((q) => !q.zu).sort((a, b) => (b.betten[3] - b.belegt[3]) - (a.betten[3] - a.belegt[3]))[0]; for (const p of P) { if (p.res && this.T[p.res]) this.brich(this.T[p.res]); Object.assign(p, { ort: 'fz', fz: f.id, stelle: null, platz: null, sitzt: false, res: null }); }
    for (const p of this.patienten(null, (q) => q.laeuft === sid)) { p.laeuft = null; p.pfad = null; } for (const p of this.patienten(null, (q) => q.stelle === sid)) Object.assign(p, { ort: 'feld', stelle: null, platz: null, sitzt: false }); this.entferne(sid); if (l) { l.busse = Math.max(0, (l.busse || 1) - 1); l.ersterTransport ||= this.t; } f.pat = P.map((p) => p.id); f.klinikWunsch = k?.id || null; this.zurKlinik(f); this.melde('stand'); return P.length;
  },
};
