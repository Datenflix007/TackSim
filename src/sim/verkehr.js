// Alltagsverkehr: Tageslauf, Staus und Unfaelle bremsen die Anfahrt. Freiwillige muessen erst zur Wache kommen.
// Die sichtbaren Autos malt die Oberflaeche selbst, hier zaehlt nur ihre Wirkung.
import { TYPEN } from '../data/fahrzeuge.js'; import { zufall } from '../karte/geo.js';
import { ZWISCHENFAELLE } from '../data/zwischenfaelle.js';
/** Tempo und Risiko unter Sonderrechten */
export const FAHRWEISE = [{ name: 'vorsichtig', v: 0.86, risiko: 0.35, rot: 5 }, { name: 'normal', v: 1, risiko: 1, rot: 8.5 }, { name: 'zügig', v: 1.18, risiko: 3, rot: 13 }];
export const UMLAUF = 60; // Sekunden je Ampelumlauf
const EHRENAMT = ['hiorg', 'thw']; const STUNDE = [5, 3, 2, 3, 7, 24, 62, 98, 90, 54, 44, 48, 58, 56, 58, 78, 98, 100, 76, 48, 33, 25, 17, 9];
/** Einsatzaufkommen je Stunde, 1 ist der Tagesschnitt. Spitzen im Berufsverkehr und am fruehen Abend. Annahme */
const AUFKOMMEN = [0.5, 0.42, 0.36, 0.34, 0.4, 0.6, 1.05, 1.75, 1.6, 1.15, 1.1, 1.15, 1.3, 1.2, 1.15, 1.45, 1.95, 2.1, 1.75, 1.35, 1.15, 1, 0.8, 0.62];
export const TAGESPHASE = (h) => h < 5 ? 'Nacht' : h < 6.5 ? 'früher Morgen' : h < 9 ? 'Berufsverkehr' : h < 11.5 ? 'Vormittag' : h < 13.5 ? 'Mittag' : h < 15.5 ? 'Nachmittag' : h < 18.75 ? 'Feierabendverkehr' : h < 22 ? 'Abend' : 'Nacht';
export const verkehr = {
  /** Auslastung der Strassen 0 bis 1 */
  verkehrsdichte() { if (this.ohneVerkehr) return 0; const h = this.stunde, i = Math.floor(h), k = h - i; let v = (STUNDE[i] * (1 - k) + STUNDE[(i + 1) % 24] * k) / 100; if (['schnee', 'regen', 'gewitter'].includes(this.wetter)) v = Math.min(1, v * 1.15); return v; },
  /** Wie viel zurzeit passiert. Zu den Stosszeiten gibt es Wellen, dazwischen ruhigere Minuten */
  aufkommen() { const h = this.stunde, i = Math.floor(h), k = h - i, a = AUFKOMMEN[i] * (1 - k) + AUFKOMMEN[(i + 1) % 24] * k; return a * (1 + 0.3 * Math.sin(this.t / 410 + (this.seed % 7)) * Math.min(1, a)); },
  stosszeit() { const h = this.stunde; return !this.ohneVerkehr && ((h >= 6.5 && h < 9) || (h >= 15.5 && h < 18.75)); },
  /** Passt dieses Einsatzbild zur Tageszeit? Faktor auf die Haeufigkeit */
  tageszeitFaktor(k, v) {
    const h = this.stunde, stoss = this.stosszeit(), ort = v.ort || ''; let g = 1; if (['strasse', 'hauptstrasse', 'autobahn'].includes(ort) || v.ursache === 'verkehr' || k === 'vu') g *= stoss ? 2.8 : h < 5 || h > 22 ? 0.6 : 1; if (ort === 'schule') g *= h > 7 && h < 15.5 ? 2.2 : 0.05; if (['industrie', 'gleis', 'bahnhof'].includes(ort)) g *= h > 6 && h < 19 ? 1.4 : 0.6; if (ort === 'bad') g *= h > 10 && h < 20 ? 1.5 : 0.05; if (v.gruppe === 'Brand' && ort === 'gebaeude') g *= h > 16.5 && h < 21 ? 1.7 : h > 11 && h < 13.5 ? 1.4 : 1; if (v.gruppe === 'Polizeilage') g *= h > 20 || h < 4 ? 1.9 : 0.9; if (['wald', 'sport', 'wasser'].includes(ort)) g *= h > 9 && h < 20 ? 1.3 : 0.5; return g;
  },
  /** Faktor auf das Tempo eines Fahrzeugs im Strassenverkehr */
  verkehrsFaktor(f, grund) { if (grund < 9.5 || TYPEN[f.typ].luft) return 1; const s = [3, 7].includes(f.status) ? f.signal ?? 3 : 0; let k = 1 - this.verkehrsdichte() * [0.3, 0.3, 0.14, 0.08][s]; for (const q of this.staus || []) if (Math.hypot(q.x - f.x, q.y - f.y) < q.r) k = Math.min(k, [0.12, 0.14, 0.3, 0.42][s]); return k; },
  /* ---------- Ampeln ---------- */
  /** Ampeln stehen, wo Hauptstrassen aufeinander oder auf eine Nebenstrasse treffen. Folgt allein aus der Karte */
  ampeln() {
    if (this._ampeln) return this._ampeln; const g = this.graph, L = new Map(), nah = []; const K = []; g.adj.forEach((A, n) => { if (A.length < 3 || g.netz[n] !== g.haupt || A.some(([, e]) => g.ka[e].kreis)) return; const T = A.map(([, e]) => g.ka[e].typ), h = T.filter((t) => t === 'haupt').length, q = T.filter((t) => t === 'neben').length; if (T.includes('autobahn') || h + q < 3 || !(h || q >= 4)) return; K.push([h * 10 + q, n, A]); }); K.sort((a, b) => b[0] - a[0] || a[1] - b[1]);
    for (const [, n, A] of K) { const [x, y] = g.kn[n]; if (nah.some(([a, b]) => Math.hypot(a - x, b - y) < 65)) continue; nah.push([x, y]); const arme = A.map(([m, e]) => ({ e, w: Math.atan2(g.kn[m][1] - y, g.kn[m][0] - x), typ: g.ka[e].typ })); const h = arme.find((q) => q.typ === 'haupt') || arme[0]; for (const q of arme) q.g = Math.abs(Math.cos(q.w - h.w)) > 0.72 ? 0 : 1; if (arme.every((q) => q.g === arme[0].g)) arme.at(-1).g = 1; L.set(n, { n, x, y, arme, vers: (n * 17) % UMLAUF }); } return this._ampeln = L;
  },
  ampelAus() { return !!(this.kats?.art === 'blackout' && !this.kats.strom); },
  /** Farbe fuer eine Richtung: gruen, gelb, rot oder aus */
  ampelFarbe(a, gruppe) { if (this.ampelAus()) return 'aus'; const z = (this.t + a.vers + (gruppe ? UMLAUF / 2 : 0)) % UMLAUF; return z < 25 ? 'gruen' : z < 28 ? 'gelb' : 'rot'; },
  /** Ampeln und enge Kurven einer Fahrstrecke mit ihrem Abstand vom Start */
  legeFahrplan(w) {
    const g = this.graph; this._knoten ||= new Map(g.kn.map((q, i) => [q[0].toFixed(1) + ',' + q[1].toFixed(1), i])); const A = this.ohneVerkehr ? new Map() : this.ampeln(); let s = 0; w.halte = []; w.kurven = []; w.ab = [0]; const P = w.pkt; for (let i = 1; i < P.length; i++) { const dx = P[i][0] - P[i - 1][0], dy = P[i][1] - P[i - 1][1]; s += Math.hypot(dx, dy); w.ab.push(Math.round(s * 10) / 10); if (i + 1 >= P.length) break; const an = Math.atan2(dy, dx), n = Math.atan2(P[i + 1][1] - P[i][1], P[i + 1][0] - P[i][0]), d = Math.abs(Math.atan2(Math.sin(n - an), Math.cos(n - an))); if (d > 0.5) w.kurven.push([w.ab[i], d > 1 ? 6.5 : 10]); const a = A.get(this._knoten.get(P[i][0].toFixed(1) + ',' + P[i][1].toFixed(1))); if (a) { let b = a.arme[0], bw = 9; for (const q of a.arme) { const e = Math.abs(Math.atan2(Math.sin(q.w - an - Math.PI), Math.cos(q.w - an - Math.PI))); if (e < bw) { bw = e; b = q; } } w.halte.push([w.ab[i], a.n, b.g]); } } if (!this.ohneBahn) this.legeSchranken(w);
  },
  /** Tempo an Kurven, Ampeln und in blockiertem Verkehr */
  fahrLage(f, w, grund, v, dt) {
    if (!w.ab) return v; w.steht = false; const s = w.ab[w.i] + w.s, sosi = [3, 7].includes(f.status) && (f.signal ?? 3) > 1, fw = FAHRWEISE[f.fahrweise ?? 1]; while (w.kurven.length && w.kurven[0][0] < s) w.kurven.shift(); if (w.kurven.length) { const vk = w.kurven[0][1] * (sosi ? 0.75 + fw.v * 0.4 : 1); v = Math.min(v, Math.sqrt(vk * vk + 9 * (w.kurven[0][0] - s))); }
    v = this.gegenHalt(f, w, s, v); if (w.steht) return v; if (w.bue?.length) { v = this.schrankenHalt(f, w, s, v); if (w.steht) return v; } v = this.baustellenTempo(f, v); if (this.ohneVerkehr) return v; const VR = this._vr ||= zufall(this.seed + 77);
    while (w.halte.length && w.halte[0][0] < s - 1) { const [, n, g] = w.halte.shift(); const a = this.ampeln().get(n); if (sosi && a && this.ampelFarbe(a, g) === 'rot' && this.mikro > 1 && !(this.unfallSperre > this.t) && !f.extern) { const p = 0.0016 * fw.risiko * (0.25 + this.verkehrsdichte()) * (f.signal === 2 ? 1.7 : 1); if (VR() < p) { this.eigenunfall(f); return 0; } } }
    if (w.halte.length) { const [ziel, n, g] = w.halte[0], rest = ziel - s, a = this.ampeln().get(n), c = a && rest < 70 ? this.ampelFarbe(a, g) : 'gruen'; if (c === 'rot' || (c === 'gelb' && rest > 16)) { if (sosi) v = Math.min(v, Math.sqrt(fw.rot * fw.rot + 7 * rest)); else { const d = rest - 7; if (d > -1.5) { v = Math.min(v, d <= 0.4 ? 0 : Math.sqrt(5 * d)); w.steht = v < 0.6; } } } else if (c === 'aus') v = Math.min(v, Math.sqrt(36 + 7 * rest)); }
    // Dichter Verkehr: Vor dem Einsatzfahrzeug kommt niemand zur Seite, bis sich eine Gasse bildet
    if (f.block) { if (this.t > f.block) f.block = null; else { w.steht = true; return 0; } } else if (sosi && grund > 9 && !(f.frei > this.t) && !(this.veranst?.strecke && this.imGedraenge(f.x, f.y))) { const q = this.verkehrsdichte(), nahStau = (this.staus || []).some((z) => Math.hypot(z.x - f.x, z.y - f.y) < z.r); if (VR() < dt * (nahStau ? 0.05 : 0.0075) * q * (f.signal === 2 ? 1.8 : 1)) { f.block = this.t + VR.zw(5, f.signal === 2 ? 20 : 13); f.frei = f.block + 45; } } return v;
  },
  setzeFahrweise(fids, n) { n = Math.max(0, Math.min(2, Math.round(+n || 0))); for (const id of [].concat(fids)) if (this.F[id]) this.F[id].fahrweise = n; this.melde('stand'); },

  ehrenamtlich(w) { return !!w && !w.extern && (EHRENAMT.includes(w.typ) || (w.typ === 'fw' && /freiwillig/i.test(w.name))); },
  /** Wie lange brauchen die Helfer bis zur Wache, verglichen mit dem Ueblichen? */
  helferFaktor(w) { if (!this.ehrenamtlich(w) || this.ohneVerkehr) return 1; const h = this.stunde; return (0.82 + this.verkehrsdichte() * 0.6) * (this.wetter === 'schnee' ? 1.3 : 1) * (h > 8 && h < 16 ? 1.15 : h < 5.5 || h > 23 ? 1.15 : 1); },
  stauNeu(grund, sek, x, y) { const L = this.graph.ka.filter((k) => ['haupt', 'neben'].includes(k.typ) && k.l > 30); if (!L.length) return null; let k; if (x === undefined) { k = this.r.aus(L); const a = this.graph.kn[k.a], b = this.graph.kn[k.b]; x = (a[0] + b[0]) / 2; y = (a[1] + b[1]) / 2; } else { const f = this.graph.fang(x, y); k = f && this.graph.ka[f.e]; } const q = { id: this.id('v'), x, y, r: 55 + this.verkehrsdichte() * 70, bis: this.t + (sek || 900), grund, strasse: k?.name || 'der Hauptstraße' }; (this.staus ||= []).push(q); this.sprich('Verkehrsmeldung', `${grund} auf ${q.strasse}, dort staut es sich.`, { rolle: 'lst', prio: 1, x, y }); return q; },
  verkehrTick() {
    if (this.planung || this.ohneVerkehr || this.szenario?.anleitung) return; if (this.staus?.length) this.staus = this.staus.filter((q) => q.bis > this.t); this.naechsterStau ??= this.t + 500 + this.r() * 900; if (this.t > this.naechsterStau) { this.naechsterStau = this.t + this.r.zw(900, 2400) / (0.3 + this.verkehrsdichte() * (this.stosszeit() ? 1.7 : 1)); if ((this.staus || []).filter((q) => !q.lage).length < (this.stosszeit() ? 4 : 2) && this.r() < 0.25 + this.verkehrsdichte() * 0.7) this.stauNeu(this.r.aus(['Liegengebliebener Lkw', 'Auffahrunfall ohne Verletzte', 'Baustelle', 'Defekte Ampel']), this.r.zw(700, 1600)); }
    if (this.mikro > 1) for (const id in this.F) { const f = this.F[id]; if (!f.weg || f.defekt || f.extern || TYPEN[f.typ].luft || (f.vakt || 0) < 9 || ![3, 7].includes(f.status) || this.unfallSperre > this.t) continue; if (this.r() < 0.00002 * (1 + 3 * this.verkehrsdichte()) * ((f.signal ?? 3) > 1 ? 1.5 * FAHRWEISE[f.fahrweise ?? 1].risiko : 0.7) * (this.wetter === 'schnee' ? 2.5 : 1)) { this.eigenunfall(f); break; } }
    if (this.t > (this.naechsterFall ??= this.t + this.D(1500) + this.r() * 1500)) { this.naechsterFall = this.t + this.r.zw(900, 2600); if (this.mikro > 1 && this.anfragen.length < 3) this.zwischenfall(); }
  },
  /** Ein eigenes Fahrzeug ist auf der Fahrt in einen Unfall verwickelt */
  eigenunfall(f) { this.unfallSperre = this.t + 5400; f.defekt = true; f.vakt = 0; const l = this.L[f.lage], fuer = f.pat.length > 0; this.stauNeu('Unfall mit einem Einsatzfahrzeug', 1200, f.x, f.y); this.anfrage({ von: f.ruf, titel: 'Eigenunfall', fuer: 'lst', dringend: true, lage: l?.id, text: `Wir hatten an der Kreuzung einen Zusammenstoß mit einem Pkw. ${fuer ? 'Unser Patient ist stabil, wir können aber nicht weiter. ' : ''}Der Fahrer steht unter Schock, bei uns ist niemand verletzt.`, optionen: [{ text: 'Ersatzfahrzeug und Streife schicken', funk: 'Ersatz und Polizei sind unterwegs', tu: 'nachUnfall', a: [f.id, true], lob: 2 }, { text: 'Nur Polizei schicken, Ersatz später', funk: 'Polizei kommt', tu: 'nachUnfall', a: [f.id, false], lob: 0 }, { text: 'Weiterfahren, Unfall später melden', funk: 'Weiterfahren', tu: 'fahrerflucht', a: [f.id], lob: -3 }], frist: 120, standard: 0 }); },
  nachUnfall(fid, ersatz) { const f = this.F[fid]; if (!f) return; const l = this.L[f.lage]; const pol = this.verfuegbar('FUSTW')[0]; this.unfallHilfe = pol?.id; if (ersatz && l && !f.pat.length) { const v = this.vorschlag([f.typ], l.id); if (v.ids.length) this.alarmiere(v.ids, l.id); } this.plane(this.D(f.pat.length ? 900 : 2400), { tu: 'unfallFrei', a: [fid] }); },
  unfallFrei(fid) { const f = this.F[fid]; if (!f) return; f.defekt = false; this.sprich(f.ruf, 'Unfallaufnahme ist fertig, Fahrzeug ist fahrbereit.', { prio: 1 }); },
  fahrerflucht(fid) { const f = this.F[fid]; if (f) f.defekt = false; this.vertrauen = Math.max(0, this.vertrauen - 8); },

  /* ---------- Zwischenfaelle ---------- */
  zwischenfall(id) {
    this.gehabtZ ||= {}; const L = ZWISCHENFAELLE.filter((z) => (id ? z.id === id : !this.gehabtZ[z.id] && z.wenn(this))); if (!L.length) return; const z = this.r.aus(L); this.gehabtZ[z.id] = this.t; this.anfrage({ von: z.von, titel: z.titel, fuer: 'lst', kreis: 'tel', text: z.text, optionen: z.optionen.map((o) => ({ text: o.text, funk: o.funk, lob: o.lob, tu: 'zwischenfallFolge', a: [z.id, z.optionen.indexOf(o)] })), frist: 150, standard: 0 });
  },
  zwischenfallFolge(id, i) { const z = ZWISCHENFAELLE.find((q) => q.id === id), o = z?.optionen[i]; if (!o) return; if (o.tu) this[o.tu](...(o.a || [])); if (o.folge) this.plane(this.r.zw(70, 170), { tu: 'folge', a: [z.von, o.folge, 1] }); },
  holePraktikant() { const l = Object.values(this.L).find((q) => q.status !== 'beendet') || { x: this.orte.markt[0].x, y: this.orte.markt[0].y, id: null }; const f = this.boten(l.id)[0] || Object.values(this.F).find((q) => ['MTW', 'MTWSAN', 'KTW', 'KDOW'].includes(q.typ) && this.dienstFrei(q) && q.status === 2); if (!f) { this.sprich('Leitstelle', 'Jonas, gerade ist kein Fahrzeug frei. Setz dich in den Rollstuhl, wir kommen.', { rolle: 'lst', prio: 1 }); return; } const o = this.r.aus([...this.orte.markt, ...this.orte.tanke]); this.dienstfahrt(f, { art: 'besorgen', was: 'praktikant', x: o.x, y: o.y, ort: o.name, sek: 90, lage: null }); },
  staerkung() { for (const l of Object.values(this.L)) if (l.belastung) l.belastung = Math.max(0, l.belastung - 20); for (const t of Object.values(this.T)) t.hunger = 0; this.plane(400, { tu: 'folge', a: ['Einsatzstelle', 'Pizza ist da. Die Stimmung steigt merklich.', 1] }); },
};
