// Versorgung im Alltag: Kraftstoff, Besorgungsfahrten zu Wache, Supermarkt und Tankstelle, externe Dienste ueber die Leitstelle.
import { abst, mitte, flaeche } from '../karte/geo.js';
import { BELADUNG } from './versorgung.js'; import { TYPEN, VORRAT } from '../data/fahrzeuge.js';

export const BESORGUNG = {
  essen: { name: 'Lebensmittel und Getränke', text: 'Einkauf für die Betreuung', wo: 'markt', sek: 600, bringt: { essen: 80, wasser: 90 } },
  hygiene: { name: 'Hygiene, Decken, Kleidung', text: 'Einkauf für die Unterkunft', wo: 'markt', sek: 540, bringt: { decken: 40 } },
  med: { name: 'Medizinisches Material', text: 'Nachschub für UHS, BHP und Fahrzeuge', wo: 'rd', sek: 300, bringt: { verband: 45, o2: 24, pak: 30, decken: 10 } },
  tus: { name: 'Technik und Sicherheit', text: 'Kabel, Leuchtmittel, Kraftstoffkanister', wo: 'fw', sek: 300, bringt: { technik: 30, sprit: 40 } },
  praktikant: { name: 'Praktikant Jonas', text: 'Abholung', wo: 'markt', sek: 90, bringt: {}, still: true },
  iuk: { name: 'Information und Kommunikation', text: 'Akkus, Funkgeräte, Ladegeräte', wo: 'hiorg', sek: 240, bringt: { akku: 30 } },
};
const BOTEN = ['MTW', 'MTWSAN', 'GWLOG', 'KDOW', 'GWBT', 'MTWTHW', 'WLF_LOG', 'BTLKW', 'KIT', 'HUND'];
/** Externe Dienste: Vorlauf und Arbeitszeit in realen Sekunden */
export const EXTERN = {
  taxi: { name: 'Taxi', typ: 'TAXI', text: 'Bringt Patienten ohne Klinikbedarf nach Hause', vorlauf: 700, sek: 60, still: true },
  abschlepp: { name: 'Abschleppdienst', typ: 'ABSCHLEPP', text: 'Räumt Unfallfahrzeuge von der Fahrbahn', vorlauf: 900, sek: 600 },
  bestatter: { name: 'Bestatter', typ: 'BESTATTER', text: 'Überführt Verstorbene nach der Freigabe', vorlauf: 1200, sek: 480 },
  kvd: { name: 'Ärztlicher Bereitschaftsdienst', typ: 'KVD', text: 'Leichenschau und Totenschein bei natürlichem Tod', vorlauf: 1500, sek: 600 },
  werke: { name: 'Stadtwerke', typ: 'STADTWERKE', text: 'Stellen Strom, Gas oder Wasser ab', vorlauf: 900, sek: 420 },
  bauhof: { name: 'Bauhof', typ: 'BAUHOF', text: 'Sperrmaterial, Sand und Räumgerät', vorlauf: 1100, sek: 480 },
  notfallmanager: { name: 'Notfallmanager der Bahn', typ: 'DBNFM', text: 'Lässt die Strecke sperren, schaltet die Oberleitung ab und erdet sie', vorlauf: 1000, sek: 300 },
  veterinaer: { name: 'Veterinäramt', typ: 'VETAMT', text: 'Amtstierarzt für verletzte, beschlagnahmte oder entlaufene Tiere', vorlauf: 1100, sek: 600 },
  bus: { name: 'Linienbus', typ: 'BUS', text: 'Warmer Raum für 50 Betroffene oder zum Versorgen von Leichtverletzten', vorlauf: 700, sek: 0 },
};
const WRACK = ['pkw', 'lkw', 'bus', 'krad', 'traktor'];
const streu = (s) => { let h = 7; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return ((h ^ (h >>> 13)) >>> 0) % 1000 / 1000; };

import { BUSMAX } from './bus.js';
export const logistik = {
  /** Tankstellen und Maerkte aus der Karte, sonst passende Gewerbebauten an Hauptstrassen */
  sucheOrte() {
    const k = this.karte, o = { tanke: [], markt: [] }; const dazu = (art, g, name) => { const m = mitte(g.pkt), s = this.graph.stellplaetze(m[0], m[1], { min: 0, max: 90 })[0]; if (s) o[art].push({ name: name || g.name, x: s.x, y: s.y, hx: m[0], hy: m[1] }); };
    for (const g of k.gebaeude) { const n = `${g.name || ''} ${g.nutzung || ''}`; if (/tankstelle|aral|shell|\besso|\bjet\b|\btotal\b|\bfuel/i.test(n)) dazu('tanke', g); else if (/supermarkt|\brewe|edeka|aldi|lidl|netto|penny|kaufland|konsum|-center|supermarket/i.test(n)) dazu('markt', g); }
    const G = k.gebaeude.filter((g) => g.typ === 'gewerbe' && !g.name).map((g) => ({ g, m: mitte(g.pkt), f: flaeche(g.pkt) })); const nah = (q) => { const f = this.graph.fang(q.m[0], q.m[1]); return f && f.d < 32 && ['haupt', 'neben', 'autobahn'].includes(this.graph.ka[f.e].typ) ? f.d : 99; };
    const fuelle = (art, soll, name, L) => { let i = 0; for (const q of L) { if (o[art].length >= soll) break; if (o[art].some((p) => abst([p.hx, p.hy], q.m) < 550) || (art === 'markt' && o.tanke.some((p) => p.hx === q.m[0]))) continue; dazu(art, q.g, name[i++ % name.length]); } };
    fuelle('tanke', 3, ['Tankstelle Ring', 'Tankstelle Süd', 'Autohof'], G.filter((q) => q.f > 90).sort((a, b) => nah(a) - nah(b))); fuelle('markt', 3, ['Supermarkt Mitte', 'Frischemarkt', 'Getränkemarkt'], G.slice().sort((a, b) => b.f - a.f)); if (!o.tanke.length) { const w = this.wachen.find((q) => !q.extern) || this.wachen[0]; if (w) o.tanke.push({ name: 'Betriebstankstelle', x: w.x, y: w.y, hx: w.x, hy: w.y }); } if (!o.markt.length) o.markt.push({ ...(o.tanke[0] || { x: 0, y: 0, hx: 0, hy: 0 }), name: 'Tankstellenshop' });
    return o;
  },
  ortFuer(wo, x, y) { const L = this.orte[wo] ? this.orte[wo] : this.wachen.filter((w) => !w.extern && (w.typ === wo || (wo === 'rd' && w.typ === 'hiorg') || (wo === 'hiorg' && w.typ === 'rd'))); const M = L.length ? L : this.wachen; return M.slice().sort((a, b) => abst([a.x, a.y], [x, y]) - abst([b.x, b.y], [x, y]))[0]; },

  /* ---------- Dienstfahrten ---------- */
  dienstFrei(f) { return !!f && !f.defekt && !f.pause && !f.dienst && !f.extern && f.ab === null && [1, 2, 4].includes(f.status) && !f.pat.length && !f.laedt.length && !f.sammelt && !TYPEN[f.typ].luft; },
  dienstfahrt(f, d) { f.dienst = { ...d, lage: d.lage ?? f.lage ?? null }; if (f.gebunden) f.gebunden = null; f.bereit = false; this.aufsitzen(f, { art: 'dienst' }); },
  beginneFahrt(f) { const d = f.dienst; if (!d) return this.heim(f); f.lage = null; f.stelle = f.slot = f.zuteilung = f.fuerPA = null; f.haelt = f.befohlen = false; for (const t of f.trupps) { this.T[t].lage = null; this.T[t].halt = null; } f.status = d.art === 'tanken' ? 6 : 3; f.signal = 0; f.signalFest = false; this.fahre(f, [d.x, d.y], { art: 'dienst' }); },
  dienstAngekommen(f) { const d = f.dienst; f.status = d.art === 'tanken' ? 6 : 4; f.pause = { art: d.art, bis: this.t + this.D(d.sek), txt: d.art === 'tanken' ? 'tankt' : 'besorgt ' + (BESORGUNG[d.was]?.name || 'Material') }; },
  fahrtFertig(f) {
    const d = f.dienst; f.dienst = null; f.pause = null; if (d.art === 'laut' && this.lautWeiter(f, d)) return; if (d.art === 'tanken') { f.tank = 1; f.tankFrage = 0; } const l = d.lage && this.L[d.lage]; if (d.art === 'besorgen' && l && l.status !== 'beendet') { f.mitbringsel = d.was; this.sprich(f.ruf, `${BESORGUNG[d.was].name} an Bord, Rückfahrt zur Einsatzstelle.`, { prio: 0 }); }
    if (l && l.status !== 'beendet' && l.art !== 'sanfall') { f.lage = l.id; f.signal = 0; this.losfahren(f); } else this.heim(f);
  },
  /** Auftrag: Material beschaffen und zur Lage bringen */
  besorge(fid, was, lid) {
    const f = this.F[fid], B = BESORGUNG[was], l = this.L[lid]; if (!B || !l) return; if (!this.dienstFrei(f)) { this.melde('tipp', { text: 'Dieses Fahrzeug ist gerade gebunden.' }); return; } const o = this.ortFuer(B.wo, l.x, l.y); if (!o) return; (l.bestellt ||= {}); for (const k in B.bringt) l.bestellt[k] = this.t + 420;
    this.sprich(this.el, `${f.ruf}: ${B.name} besorgen, ${o.name}.`, { an: f.ruf, rolle: 'el', prio: 0 }); this.dienstfahrt(f, { art: 'besorgen', was, x: o.x, y: o.y, ort: o.name, sek: B.sek, lage: lid }); this.melde('stand');
  },
  /** Geeignete Fahrzeuge: vor Ort untaetige zuerst, dann freie von den Wachen */
  boten(lid) { return Object.values(this.F).filter((f) => BOTEN.includes(f.typ) && this.dienstFrei(f) && (f.lage === lid || (!f.lage && !this.wachen.find((w) => w.id === f.wache)?.extern))).sort((a, b) => (b.lage === lid) - (a.lage === lid) || BOTEN.indexOf(a.typ) - BOTEN.indexOf(b.typ)); },
  gibMitbringsel(f, l) { const B = BESORGUNG[f.mitbringsel]; f.mitbringsel = null; if (!B) return; const V = this.vorrat(l); for (const k in B.bringt) { V[k] ||= { ist: 0, soll: 0 }; V[k].ist += B.bringt[k]; V[k].soll = Math.max(V[k].soll, V[k].ist); if (l.leer) l.leer[k] = 0; } if (B === BESORGUNG.med) this.ladeMed(l, BELADUNG.GWSAN, 0.45); l.besorgt = (l.besorgt || 0) + 1; this.sprich(f.ruf, `${B.name} übergeben.`, { prio: 1, x: l.x, y: l.y }); },

  /* ---------- Kraftstoff ---------- */
  tanke(fid) { const f = this.F[fid]; if (!this.dienstFrei(f)) { this.melde('tipp', { text: 'Dieses Fahrzeug ist gerade gebunden.' }); return; } const o = this.ortFuer('tanke', f.x, f.y); this.dienstfahrt(f, { art: 'tanken', x: o.x, y: o.y, ort: o.name, sek: 300 }); this.melde('stand'); },
  tankSpaeter(fid) { const f = this.F[fid]; if (f) f.tankFrage = this.t + 900; },
  tankTick() { const REICHWEITE = 260000; /* Meter je Tankfuellung, Annahme */
    for (const id in this.F) { const f = this.F[id]; f.tank ??= f.ueber ? 1 : 0.7 + streu(f.ruf + this.seed) * 0.3; const laeuft = f.status === 4 && !f.weg && (this.kann(f, 'nea') || this.kann(f, 'licht') || this.kann(f, 'loeschen')); const km = f.km - (f.kmTank ?? f.km); f.kmTank = f.km; f.tank -= (f.ueber ? 0 : km / REICHWEITE) + (laeuft ? 1 / 21600 : 0);
      if (f.status === 2 && f.ab === null && !TYPEN[f.typ].luft && f.tank < 0.3) { if (this.mikro < 2 || TYPEN[f.typ].luft) f.tank = 1; else if (this.auto.tanken !== false && this.dienstFrei(f)) this.tanke(id); continue; } if (TYPEN[f.typ].luft) { if (f.status === 2) f.tank = 1; continue; } if (this.mikro < 2) { f.tank = Math.max(0.2, f.tank); continue; }
      if (f.tank < 0.16 && !(f.tankFrage > this.t) && this.dienstFrei(f) && f.status !== 2 && !f.ueber) { f.tankFrage = this.t + 1200; this.anfrage({ von: f.ruf, titel: 'Betriebsstoff', lage: f.lage, text: `Kraftstoff geht zur Neige, noch ${Math.max(1, Math.round(f.tank * 100))} Prozent. Dürfen wir zur Betriebsmittelaufnahme?`, optionen: [{ text: 'Tanken fahren', funk: 'Fahrt tanken, danach zurückmelden', tu: 'tanke', a: [id], lob: 0 }, { text: 'Noch warten', funk: 'Bleibt noch in Bereitschaft', tu: 'tankSpaeter', a: [id], lob: 0 }], frist: 150, standard: 0 }); }
      if (f.tank <= 0 && !f.defekt && !f.pat.length) { f.tank = 0; if (f.weg) { f.defekt = true; this.sprich(f.ruf, 'Wir stehen, der Tank ist leer.', { prio: 3, dringend: true }); this.plane(this.D(1500), { tu: 'nachgetankt', a: [id] }); } }
      if (f.tank < 0) f.tank = 0; }
  },
  nachgetankt(fid) { const f = this.F[fid]; if (f) { f.tank = 0.4; f.defekt = false; this.sprich(f.ruf, 'Kanister ist da, wir fahren weiter.', { prio: 1 }); } },
  /** Unterbrechungen ohne Fahrt: tanken, einkaufen, desinfizieren, Pause */
  pausenTick() {
    for (const id in this.F) { const f = this.F[id], p = f.pause; if (!p || this.t < p.bis) continue; if (f.dienst) { this.fahrtFertig(f); continue; } if (p.art === 'extern') { this.externFertig(f); continue; } f.pause = null; for (const t of f.trupps) this.T[t].psa = 0; if (p.art === 'pause') { f.muede = 0; this.sprich(f.ruf, 'Pause beendet, wieder einsatzbereit.', { prio: 0 }); } this.nachKlinik(f, p.lage); }
  },

  /* ---------- Externe Dienste ---------- */
  fordereExtern(k, lid) {
    const E = EXTERN[k], l = this.L[lid]; if (!E || !l || l.status === 'beendet') return; if (k === 'bus' && this.busZahl(l) >= BUSMAX) { this.melde('tipp', { text: 'Drei Linienbusse sind schon da oder unterwegs, mehr stellt der Verkehrsbetrieb nicht.' }); return; } if (k !== 'bus' && l.extern?.[k] > this.t) { this.melde('tipp', { text: `${E.name} ist bereits verständigt.` }); return; } const v = this.D(E.vorlauf * this.r.zw(0.8, 1.25)); (l.extern ||= {})[k] = this.t + v + this.D(E.sek) + 900; (l.erwartet ||= []).push({ id: 'x' + k, name: E.name, an: this.t + v }); this.plane(v, { tu: 'externDa', a: [k, lid] });
    this.sprich('Leitstelle', `${E.name} ist verständigt, Eintreffen in etwa ${Math.max(1, Math.round(v / 60))} Minuten.`, { rolle: 'lst', prio: 1 }); this.melde('stand');
  },
  externDa(k, lid) {
    const E = EXTERN[k], l = this.L[lid]; if (l) { const i = (l.erwartet || []).findIndex((e) => e.id === 'x' + k); if (i >= 0) l.erwartet.splice(i, 1); } if (!l || l.status === 'beendet') return; this.randwache(); const n = (this.externNr = (this.externNr || 0) + 1); const f = this.neuesFahrzeug(E.typ, `${E.name} ${n}`, 'ueber'); f.ueber = true; f.extern = k; f.signal = 0; f.signalFest = true; f.lage = lid; f.status = 3; f.tank = 1; this.losfahren(f);
  },
  externAngekommen(f) { const E = EXTERN[f.extern]; f.status = 4; const l = this.L[f.lage]; if (!l) return this.heim(f); if (f.extern === 'bus') { (l.extern ||= {}).bus = 0; if (this.S[f.stelle]?.typ === 'br') { f.busWartet = this.t; this.registriere(f, this.S[f.stelle]); this.sprich(f.ruf, 'Linienbus steht im Bereitstellungsraum und wartet auf seinen Platz.', { prio: 1, x: f.x, y: f.y, lage: l.id }); return; } f.busWartet = null; l.busse = (l.busse || 0) + 1; this.busStelle(f, l); this.sprich(f.ruf, 'Bus steht bereit, Türen sind offen, Heizung läuft.', { prio: 1, x: f.x, y: f.y }); return; } f.pause = { art: 'extern', bis: this.t + this.D(E.sek), txt: { abschlepp: 'lädt auf', bestatter: 'übernimmt Verstorbene', kvd: 'führt Leichenschau durch', werke: 'stellt Versorgung ab', bauhof: 'baut Absperrung auf', notfallmanager: 'schaltet ab und erdet', veterinaer: 'untersucht die Tiere' }[f.extern] }; },
  externFertig(f) {
    const l = this.L[f.lage], k = f.extern; f.pause = null; const fertig = () => { if (l?.extern) l.extern[k] = 0; this.heim(f); }; if (!l) return fertig();
    if (k === 'bestatter') { const T = this.offeneTote(l); if (T.length && !(f.gewartet > 3)) { f.gewartet = (f.gewartet || 0) + 1; f.pause = { art: 'extern', bis: this.t + this.D(420), txt: 'wartet auf Freigabe' }; if (f.gewartet === 1) this.sprich(f.ruf, 'Die Leiche ist noch nicht freigegeben, wir warten.', { prio: 1 }); return; } const n = this.bestattet(l.id); this.sprich(f.ruf, n ? 'Überführung läuft, wir verlassen die Einsatzstelle.' : 'Es ist noch nichts freigegeben. Wir fahren zurück, bitte nach der Freigabe erneut verständigen.', { prio: n ? 0 : 1 }); }
    if (k === 'notfallmanager') { if (l.gleis && !['gesperrt', 'geerdet'].includes(l.gleis.st) && !(f.gewartet > 4)) { f.gewartet = (f.gewartet || 0) + 1; l.gleis.st = 'angefragt'; this.gleisGesperrt(l.id); f.pause = { art: 'extern', bis: this.t + this.D(120), txt: 'schaltet ab und erdet' }; return; } if (l.gleis) this.gleisGeerdet(l, f.ruf); else this.sprich(f.ruf, 'Hier ist kein Gleis betroffen, wir fahren wieder ab.', { prio: 0 }); }
    if (k === 'veterinaer') { l.tiereVersorgt = this.t; this.sprich(f.ruf, /tier|welpe|stall|schwan|rind|hund/i.test(`${l.titel} ${l.lagetext || ''}`) ? 'Die Tiere sind untersucht und versorgt. Weitere Unterbringung organisieren wir.' : 'Keine Tiere betroffen, wir rücken wieder ab.', { prio: 1, x: l.x, y: l.y }); }
    if (k === 'abschlepp') { const i = (l.objekte || []).findIndex((o) => WRACK.includes(o.typ)); if (i >= 0) l.objekte.splice(i, 1); if ((l.objekte || []).some((o) => WRACK.includes(o.typ)) && !(f.gewartet > 5)) { f.gewartet = (f.gewartet || 0) + 1; f.pause = { art: 'extern', bis: this.t + this.D(240), txt: 'lädt auf' }; this.hindernisse(); return; } l.geraeumt = this.t; this.hindernisse(); this.sprich(f.ruf, 'Fahrbahn ist geräumt.', { prio: 1, x: l.x, y: l.y }); }
    if (k === 'kvd') { const T = this.offeneTote(l); for (const p of T) p.freigabe = this.t; if (T.length) this.nachFreigabe(l, f.ruf); }
    if (k === 'werke') { if (l.arbeit && !l.arbeit.fertig) l.arbeit.sek *= 0.55; for (const g of this.gefahren(l.id)) { if (g.typ === 'gas') { g.staerke *= 0.55; g.aufwand = (g.aufwand || 800) * 0.6; } if (g.typ === 'feuer') g.hart = (g.hart || 0.24) * 1.15; } this.sprich(f.ruf, 'Versorgung ist abgestellt und gesichert.', { prio: 1 }); }
    if (k === 'bauhof') { if (l.arbeit && !l.arbeit.fertig) l.arbeit.sek *= 0.65; for (const b of Object.values(this.B)) if (b.lage === l.id) b.status = 'ok'; this.sprich(f.ruf, 'Sperrmaterial steht, Fahrbahn ist abgestreut.', { prio: 1 }); }
    fertig();
  },
  externOffen(l) { for (const k in l.extern || {}) if (l.extern[k] > this.t && k !== 'bus') return true; return false; },
  /** Nach Abschluss der Rettung fragt die Polizei nach dem Abschleppdienst */
  externTick() {
    if (this.t % 5 >= 1 || this.mikro < 2) return; for (const l of Object.values(this.L)) { if (l.status !== 'aktiv' || l.wrackFrage || l.geraeumt || this.szenario?.anleitung || !l.eintreffen || l.erkundet < 0.99 || !(l.objekte || []).some((o) => WRACK.includes(o.typ)) || l.extern?.abschlepp > this.t) continue; if (this.gefahren(l.id).length || this.aufnahmeOffen(l) || this.patienten(l.id, (p) => p.zustand > 0 && !['klinik', 'entlassen', 'fz'].includes(p.ort)).length) continue; const da = Object.values(this.F).filter((f) => f.lage === l.id && f.status === 4 && ['pol', 'fw'].includes(TYPEN[f.typ].org)), pol = (l.aufnahme && da.find((f) => TYPEN[f.typ].org === 'pol')) || da[0]; if (!pol) continue; l.wrackFrage = this.t; if (l.aufnahme && this.regelEinsatz(l)) { this.fordereExtern('abschlepp', l.id); this.sprich(pol.ruf, 'Der Verkehrsunfall ist aufgenommen. Der Abschleppdienst ist bestellt, wir sichern bis dahin ab.', { prio: 1, x: l.x, y: l.y, lage: l.id }); continue; }
      this.anfrage({ von: pol.ruf, titel: 'Abschleppdienst', lage: l.id, text: 'Die Verletzten sind versorgt, die Unfallfahrzeuge blockieren die Fahrbahn. Sollen wir einen Abschleppdienst anfordern?', optionen: [{ text: 'Abschleppdienst über die Leitstelle anfordern', funk: 'Abschleppdienst wird verständigt', tu: 'fordereExtern', a: ['abschlepp', l.id], lob: 1 }, { text: 'Um die Fahrzeuge kümmern sich die Halter', funk: 'Halter kümmern sich selbst, ihr könnt aufheben', lob: 0 }], frist: 150, standard: 0 }); }
  },
};
void VORRAT;
