// Umwelt: dynamisches Wetter, Besucheraufkommen, Betroffene, Endlosmodus.
import { inPoly } from '../karte/geo.js';
import { UEBERREGIONAL } from '../data/fahrzeuge.js';

const FOLGE = { heiter: ['bedeckt', 'heiter', 'hitze'], hitze: ['heiter', 'gewitter', 'bedeckt'], bedeckt: ['regen', 'heiter', 'nebel', 'sturm'], regen: ['bedeckt', 'gewitter', 'sturm', 'regen'], gewitter: ['regen', 'bedeckt'], sturm: ['regen', 'bedeckt'], nebel: ['bedeckt', 'heiter'], schnee: ['schnee', 'bedeckt'] };
const TEXT = { heiter: 'Es klart auf.', hitze: 'Hitzewarnung, gefühlt über 34 Grad.', bedeckt: 'Wolken ziehen auf, vorerst trocken.', regen: 'Regen setzt ein, Fahrbahnen werden rutschig.', gewitter: 'Gewitter mit Starkregen und Böen, Höhen und freie Flächen meiden.', sturm: 'Sturmböen bis Windstärke neun, Zelte sichern.', nebel: 'Dichter Nebel, Sicht unter hundert Metern. Luftrettung nicht verfügbar.', schnee: 'Schneefall, verlängerte Fahrzeiten.' };
const WIND = { heiter: [1, 4], hitze: [0, 3], bedeckt: [2, 6], regen: [3, 8], gewitter: [7, 13], sturm: [11, 17], nebel: [0, 2], schnee: [2, 7] };
export const WETTER = Object.keys(FOLGE);

export const umwelt = {
  setzeWetter(w, still) {
    if (!FOLGE[w]) return; const alt = this.wetter; this.wetter = w; const [a, b] = WIND[w]; this.wind.v = this.r.zw(a, b); if (w !== alt && this.r() < 0.6) this.wind.w += this.r.zw(-0.7, 0.7);
    if (w !== alt && !still) this.sprich('Leitstelle', `Wetterlage: ${TEXT[w]}`, { rolle: 'lst', prio: ['gewitter', 'sturm', 'nebel'].includes(w) ? 2 : 1, klar: true }); this.melde('stand');
  },
  wetterTick() {
    if (!this.wetterAuto || this.t < this.naechstesWetter) return; this.naechstesWetter = this.t + this.r.zw(500, 1300) * (this.real ? 2.2 : 1);
    if (!this._warm) { this._warm = true; return; } this.setzeWetter(this.saisonWetter(this.r.aus(FOLGE[this.wetter] || ['heiter'])));
    const V = this.veranst; if (V && !V.zu && ['gewitter', 'sturm'].includes(this.wetter) && !this.anfragen.some((q) => q.titel === 'Unwetter')) this.anfrage({ von: 'Veranstalter', titel: 'Unwetter', text: 'Über uns zieht ein Unwetter auf. Sollen wir das Programm unterbrechen und das Gelände räumen?', optionen: [{ text: 'Unterbrechen und geordnet räumen', tu: 'raeume', a: [true], lob: 3 }, { text: 'Abwarten und weiter beobachten', tu: 'raeume', a: [false], lob: -3 }] });
  },

  /* ---------- Besucheraufkommen ---------- */
  /** Dichte 0 bis 1 aus Tageslauf und Programmspitzen */
  besucherTick() {
    const V = this.veranst; if (!V || V.zu) { if (V) V.dichte = Math.max(0, (V.dichte ?? 0.5) - 0.004); return; } const T = V.schluss ? V.schluss - (V.start ?? 0) : 3600, k = Math.max(0, Math.min(1, (this.t - (V.start ?? 0)) / T));
    let z = k < 0.2 ? 0.22 + k * 1.5 : k < 0.85 ? 0.5 : 0.5 - (k - 0.85) * 2; for (const p of V.spitzen || []) z += p.h * Math.exp(-(((this.t - p.t) / p.b) ** 2)); if (V.einlassstopp) z = Math.min(z, 0.66); if (['regen', 'gewitter', 'sturm'].includes(this.wetter)) z *= 0.72;
    V.dichte = Math.max(0.05, Math.min(1, (V.dichte ?? 0.25) + (z - (V.dichte ?? 0.25)) * 0.02));
    if (V.dichte > 0.86 && !V.dichtWarn) { V.dichtWarn = true; this.anfrage({ von: 'Veranstalter', titel: 'Gedränge', dringend: true, text: `Vor der ${V.staende.find((q) => ['buehne', 'grossbuehne'].includes(q.typ))?.name || 'Bühne'} wird es sehr eng, die Leute stehen dicht an dicht. Was empfehlt ihr?`, optionen: [{ text: 'Einlassstopp und Zugänge entzerren', tu: 'einlass', a: [true], lob: 3 }, { text: 'Streifen näher an die Bühne verlegen', tu: 'streifenBuehne', a: [], lob: 1 }, { text: 'Weiter beobachten', lob: -2, tu: 'gedraengeRisiko', a: [] }], standard: 2, frist: 180 }); }
  },
  einlass(an) { if (!this.veranst) return; this.veranst.einlassstopp = !!an; this.sprich('Veranstalter', an ? 'Einlassstopp ist veranlasst, wir leiten die Besucher um.' : 'Einlass ist wieder geöffnet.', { prio: 1 }); },
  streifenBuehne() { const V = this.veranst, b = V?.staende.find((q) => ['buehne', 'grossbuehne'].includes(q.typ)); if (!b) return; Object.values(this.T).filter((t) => t.streife && !t.bsw && !t.auf).slice(0, 2).forEach((t, i) => this.haltePosition(t.id, b.x + (i ? 16 : -16), b.y + 12)); },
  gedraengeRisiko() { if (this.r() < 0.45) this.plane(this.D(500), { tu: 'szGedraenge', a: [this.veranst?.staende.find((q) => ['buehne', 'grossbuehne'].includes(q.typ))?.name] }); },
  tempoFuss(x, y) { let k = { schnee: 0.8, sturm: 0.88, gewitter: 0.9, regen: 0.95 }[this.wetter] || 1; const V = this.veranst; if (V && !V.zu && inPoly(x, y, V.gebiet) && !this.schutzBei(x, y)) k *= 1.05 - 0.5 * V.dichte; return k; },

  /* ---------- Betroffene: Betreuung, Unterkunft, Verpflegung, PSNV ---------- */
  betroffeneTick() {
    for (const l of Object.values(this.L)) { if (!l.betroffene || l.status !== 'aktiv') continue; const S = Object.values(this.S).filter((s) => s.lage === l.id && s.status === 'ok'); const T = (a, s) => Object.values(this.T).filter((t) => t.auf?.art === a && t.auf.stelle === s.id && t.auf.s[t.auf.i]?.dauer).length;
      let platz = (l.busse || 0) * 50, essen = false, seele = 0; for (const s of S) { if (s.typ === 'betreuung') platz += (s.aussen ? 50 : 25) + 25 * T('betreuen', s); if (s.typ === 'unterkunft') platz += (s.aussen ? 100 : 60) + 45 * T('betreuen', s); if (s.typ === 'sammel') platz += 30; if (s.typ === 'verpflegung' && (s.lokal || T('betreuen', s))) essen = s.lokal ? 2 : essen || 1; if (s.typ === 'psnv') seele += T('betreuen', s); }
      l.betreut = Math.min(l.betroffene, platz, (l.betreut || 0) + platz / this.D(700)); { const plus = Math.min(l.betroffene - (l.verpflegt || 0), l.betroffene / this.D(1500)); if (essen === 2 || (essen && plus > 0 && this.verbrauche(l, 'essen', plus))) l.verpflegt = (l.verpflegt || 0) + plus; else l.verpflegt ||= 0; } this.essenFrage(l, essen); l.psnv = Math.min(1, (l.psnv || 0) + seele / this.D(1800));
      const offen = l.betroffene - l.betreut; if (l.eintreffen && offen > 4) { l.unruhe = (l.unruhe || 0) + 1; if (l.unruhe % Math.round(this.D(1500)) === 0) { this.vertrauen = Math.max(0, this.vertrauen - 3); this.sprich('Einsatzstelle', `${Math.round(offen)} unverletzte Betroffene stehen ohne Betreuung herum${['regen', 'schnee', 'gewitter', 'sturm'].includes(this.wetter) ? ' und frieren' : ''}.`, { prio: 2, x: l.x, y: l.y }); this.tipp('betr' + l.id, 'Unverletzte brauchen einen Ort: Sammelstelle, Betreuungsstelle oder eine Schule als Notunterkunft. Rechtsklick auf ein öffentliches Gebäude zeigt, wofür es taugt.'); } }
      if (l.betreut >= l.betroffene * 0.98 && !l.betreutZeit) { l.betreutZeit = this.t; this.sprich('Betreuungsdienst', `Alle ${l.betroffene} Betroffenen sind untergebracht und registriert.`, { prio: 1 }); this.wertung(2, `${l.titel}: Betroffene vollständig betreut`); }
    }
  },

  /** Vorraete der Betreuung gehen aus: einkaufen lassen */
  essenFrage(l, essen) {
    if (this.mikro < 2 || l.essenFrage > this.t || this.anteil(l, 'essen') > 25 || (l.verpflegt || 0) >= l.betroffene * 0.95 || essen !== 1 || l.bestellt?.essen > this.t) return; l.essenFrage = this.t + 900; const f = this.boten(l.id)[0];
    this.anfrage({ von: 'Betreuungsdienst', titel: 'Verpflegung', lage: l.id, text: 'Die Lebensmittel reichen nicht für alle Betroffenen. Woher bekommen wir Nachschub?', optionen: [...(f ? [{ text: `${f.ruf} zum Einkaufen in den Supermarkt schicken`, funk: 'Einkaufsfahrt zum Supermarkt läuft', tu: 'besorge', a: [f.id, 'essen', l.id], lob: 2 }] : []), { text: 'Über die Leitstelle nachfordern', funk: 'Nachschub kommt über die Leitstelle', tu: 'fordereMaterial', a: [l.id, 'essen'], lob: 1 }, { text: 'Nur noch Getränke ausgeben', funk: 'Vorerst nur Getränke ausgeben', lob: -1 }], frist: 150, standard: 0 });
  },

  /* ---------- Ueberregionale Kraefte ---------- */
  /** seite: Flussseite, auf der die Kraefte gebraucht werden */
  fordereUeberregional(id, lid, seite) {
    const U = UEBERREGIONAL.find((q) => q.id === id), l = this.L[lid]; if (!U || !l) return; if (this.ueberUnterwegs?.[id] > this.t) { this.melde('tipp', { text: `${U.name} ist bereits angefordert.` }); return; } (this.ueberUnterwegs ||= {})[id] = this.t + this.D(5400);
    const v = this.D(U.vorlauf * this.r.zw(0.85, 1.2) * (this.kstab('VL') ? 0.6 : 1)); this.plane(v, { tu: 'ueberDa', a: [id, lid, seite] }); (l.erwartet ||= []).push({ id, name: U.name, an: this.t + v }); this.sprich('Leitstelle', `${U.name} ist angefordert, Eintreffen in etwa ${Math.max(1, Math.round(v / 60))} Minuten.`, { rolle: 'lst', prio: 2 }); this.melde('stand');
  },
  /** Stand einer Anforderung: frei, vorlauf, anfahrt, da oder gesperrt. zeit in Sekunden bis zum Eintreffen */
  ueberStand(id, lid) {
    const l = this.L[lid], U = UEBERREGIONAL.find((q) => q.id === id), weg = (x, y) => Math.hypot(x - l.x, y - l.y) * 1.35 / 13; const e = (l?.erwartet || []).find((q) => q.id === id); if (e) { this.randweg ??= (() => { const w = this.randwache(); return [w.x, w.y]; })(); return { k: 'vorlauf', zeit: Math.max(0, e.an - this.t) + weg(...this.randweg), text: 'angefordert, sammelt sich' }; }
    const F = Object.values(this.F).filter((f) => f.verband === id && f.lage === lid), an = F.filter((f) => f.status === 3 || f.ab !== null); if (an.length) { const d = an.map((f) => weg(f.x, f.y)).sort((a, b) => a - b); return { k: 'anfahrt', zeit: d.at(-1), text: F.length > an.length ? `${F.length - an.length} von ${F.length} Fahrzeugen sind da` : `${F.length} Fahrzeuge auf der Anfahrt` }; }
    if (F.length) return { k: 'da', text: `vor Ort mit ${F.length} ${F.length === 1 ? 'Fahrzeug' : 'Fahrzeugen'}` }; if (this.ueberUnterwegs?.[id] > this.t) return { k: 'weg', zeit: this.ueberUnterwegs[id] - this.t, text: 'schon eingesetzt, wieder verfügbar in' }; return { k: 'frei', zeit: this.D(U.vorlauf) };
  },
  /** Gedachte Wache am Kartenrand, von der auswaertige Fahrzeuge kommen */
  randwache() {
    let w = this.wachen.find((q) => q.id === 'ueber');
    if (!w) { const G = this.karte.grenzen, m = [(G[0] + G[2]) / 2, (G[1] + G[3]) / 2]; const W = this.wachen.filter((q) => !q.extern), sx = W.length ? W.reduce((a, q) => a + q.x, 0) / W.length : m[0], breit = G[2] - G[0] > 2 * (G[3] - G[1]); let p = null, b = -1; for (const s of this.karte.strassen) if (['autobahn', 'haupt'].includes(s.typ)) for (const q of [s.pkt[0], s.pkt.at(-1)]) { const d = breit ? (Math.min(q[0] - G[0], G[2] - q[0]) < 40 ? 1e5 - Math.abs(q[0] - sx) : 0) : Math.hypot(q[0] - m[0], q[1] - m[1]); const e = this.graph.fang(q[0], q[1]), k = e && this.graph.ka[e.e], rein = !k?.ein || (k.ein > 0 ? e.t < 0.5 : e.t > 0.5); if (d > b && e?.d < 3 && rein) { b = d; p = q; } } p ||= m; w = { id: 'ueber', typ: 'rd', name: 'Überregionale Kräfte', x: p[0], y: p[1], extern: true, verzug: 0 }; this.wachen.push(w); } return w;
  },
  ueberDa(id, lid, seite) {
    const U = UEBERREGIONAL.find((q) => q.id === id), l = this.L[lid]; if (l) l.erwartet = (l.erwartet || []).filter((e) => e.id !== id); if (!l || l.status === 'beendet') return; const rw = this.randwache(), ea = seite != null && this.kats?.ea?.find((e) => e.nr === seite), zx = ea?.x ?? l.x, zy = ea?.y ?? l.y, ein = this.erreichbar(rw.x, rw.y, zx, zy) && seite == null ? null : this.randzufahrt(zx, zy);
    const n = (this.ueberNr = (this.ueberNr || 0) + 1), ids = []; U.typen.forEach((t, i) => { const f = this.neuesFahrzeug(t, `Überörtlich ${n}/${i + 1}`, 'ueber'); if (f) { f.ueber = true; f.verband = id; if (ein) { f.x = ein[0]; f.y = ein[1]; } ids.push(f.id); } }); const S = seite != null && this.kats ? this.eaStellen(seite) : []; this.alarmiere(ids, lid, { still: true }); ids.forEach((i, k) => { const f = this.F[i]; f.ab = 1 + k * 4; const zu = (id === 'bhp' && S.find((q) => q.typ === 'bhp')) || S.find((q) => q.typ === 'br'); if (zu) f.zuteilung = zu.id; }); this.sprich('Leitstelle', `${U.name} erreicht das Stadtgebiet und fährt den Bereitstellungsraum an.`, { rolle: 'lst', prio: 3 });
  },

  /* ---------- Endlosmodus ---------- */
  endlosTick() {
    if (this.modus !== 'endlos') return; const E = this.endlos; this.einsatzdichte = E.dichte / Math.max(0.3, this.aufkommen()) / (1 + Math.min(0.6, E.schicht * 0.05)) * (['sturm', 'gewitter', 'schnee'].includes(this.wetter) ? 0.7 : 1);
    if (this.t > E.gross) { E.gross = this.t + this.r.zw(3600, 7800); this.grosslage?.(); }
    for (const id in this.L) { const l = this.L[id]; if (l.status !== 'beendet' || l.verbucht) { if (l.verbucht && this.t - l.ende > 1500) this.raeumeAuf(id); continue; } if (this.t - l.ende < 60) continue; l.verbucht = true; if (l.art === 'sanfall' || l.art === 'wachdienst') continue; const P = this.patienten(id), g = P.filter((p) => p.zustand > 0).length, tot = P.filter((p) => p.zustand <= 0 && !p.vorOrtTot).length; E.einsaetze++; E.gerettet += g; E.tote += tot; const p = Math.max(0, 10 + g * 4 - tot * 12 - Math.max(0, ((l.eintreffen ?? l.ende) - l.beginn - 420) / 60)); E.punkte += Math.round(p); this.vertrauen = Math.max(0, Math.min(100, this.vertrauen + (tot ? -2 * tot : 0.6))); }
    for (const l of Object.values(this.L)) if (l.status === 'offen' && l.alarmZeit == null && l.art !== 'sanfall' && this.t - l.beginn > this.D(1500) && !l.vergessen) { l.vergessen = true; this.vertrauen = Math.max(0, this.vertrauen - 4); this.sprich('Leitstelle', `${l.titel}, ${l.ort}: Seit längerer Zeit ist niemand alarmiert. Der Anrufer hat erneut angerufen.`, { rolle: 'lst', prio: 3 }); }
    if (this.t > E.wechsel) { E.schicht++; E.wechsel += 7200; const d = { einsaetze: E.einsaetze - (E.alt?.einsaetze || 0), gerettet: E.gerettet - (E.alt?.gerettet || 0), tote: E.tote - (E.alt?.tote || 0), punkte: E.punkte - (E.alt?.punkte || 0) }; E.alt = { einsaetze: E.einsaetze, gerettet: E.gerettet, tote: E.tote, punkte: E.punkte }; const seit = this.t - 7200, praegend = this.rueckblick(seit); E.berichte.push({ schicht: E.schicht - 1, ...d, praegend }); if (E.berichte.length > 40) E.berichte.shift(); this.melde('schicht', { schicht: E.schicht, ...d, praegend }); }
  },
  raeumeAuf(lid) { for (const id in this.P) if (this.P[id].lage === lid && !['fz'].includes(this.P[id].ort)) delete this.P[id]; for (const id in this.G) if (this.G[id].lage === lid) delete this.G[id]; if (!Object.values(this.F).some((f) => f.lage === lid) && !Object.values(this.P).some((p) => p.lage === lid)) delete this.L[lid]; for (const k of this.kliniken) for (const s of [1, 2, 3]) if (k.belegt[s] > 0 && this.r() < 0.5) k.belegt[s]--; },
};
