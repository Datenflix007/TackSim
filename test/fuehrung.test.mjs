import test from 'node:test'; import assert from 'node:assert';
import karte from '../src/data/auenstadt.js';
import { starteFrei, starteEndlos, starteWachdienst, baueLage, Sim } from '../src/sim/spiel.js';
import { inPoly, flaeche, mitte } from '../src/karte/geo.js';
const neu = (o = {}) => { const s = starteFrei(karte, { seed: 7, einspielAuto: false, wetterAuto: false, ...o }); s.einsatzdichte = 0; s.naechste = 1e9; s.naechsteEnt = 1e9; return s; };
const laufe = (s, sek, f) => { const e = s.t + sek; while (s.t < e) { s.schritt(0.5); f?.(); } };
const HAUS = karte.gebaeude; const imHaus = (x, y) => HAUS.some((g) => Math.abs(g.pkt[0][0] - x) < 130 && Math.abs(g.pkt[0][1] - y) < 130 && inPoly(x, y, g.pkt));
const zug = (s) => { const l = baueLage(s, 'zug'); s.alarmiere(s.vorschlag(l.aao, l.id).ids, l.id); return l; };

test('Kräfte fahren neue Räume sofort an, auch vor dem ersten Eintreffen', () => {
  const s = neu(); const l = zug(s); laufe(s, 20); const p = s.graph.stellplaetze(l.x, l.y, { min: 120, max: 260 })[0];
  const fw = s.errichte('br', p.x + 12, p.y + 12, undefined, { fuer: 'fw' }); const rm = s.errichte('rmhp', p.x - 60, p.y + 10); laufe(s, 5);
  const rtw = Object.values(s.F).filter((f) => f.lage === l.id && f.status === 3 && f.typ === 'RTW'); assert.ok(rtw.length > 2); assert.ok(rtw.some((f) => f.stelle === rm.id), 'RTW steuern den Halteplatz an');
  let da = []; laufe(s, 500, () => { const D = Object.values(s.F).filter((f) => f.stelle === rm.id && f.status === 4 && !f.weg && f.slot); if (D.length > da.length) da = D.map((f) => ({ x: f.x, y: f.y, slot: f.slot })); }); /* spaeter ruft die Einsatzleitung sie zum Laden nach vorn */ assert.ok(da.length >= 2, 'RTW stehen am Halteplatz');
  for (const f of da) assert.ok(f.slot, 'im Stellplatz'); for (const a of da) for (const b of da) if (a !== b) assert.ok(Math.hypot(a.x - b.x, a.y - b.y) > 2.6, 'kein Fahrzeug steht im anderen'); assert.ok(fw.park.plaetze.length > 0);
});
test('Anfahrtsrichtung je Fachdienst wird eingehalten', () => {
  const s = neu(); const l = baueLage(s, 'grossbrand'); s.setzeAnfahrt(l.id, 'fw', { richtung: 90 }); s.setzeAnfahrt(l.id, 'pol', { richtung: 270 }); assert.ok(l.anfahrt.fw && l.anfahrt.pol); assert.notDeepEqual(l.anfahrt.fw, l.anfahrt.pol);
  s.alarmiere(s.vorschlag(['HLF20', 'LF20', 'FUSTW'], l.id).ids, l.id); const nah = {}; laufe(s, 700, () => { for (const f of Object.values(s.F)) if (f.lage === l.id && l.anfahrt[s.dienst(f)] && (f.weit ||= Math.hypot(f.x - l.x, f.y - l.y)) > 700) { const a = l.anfahrt[s.dienst(f)]; nah[f.id] = Math.min(nah[f.id] ?? 1e9, Math.hypot(f.x - a.x, f.y - a.y)); } }); const w = Object.values(nah); assert.ok(w.length >= 2); assert.ok(w.every((d) => d < 25), 'kommt am Anfahrtspunkt vorbei: ' + w.map(Math.round));
});
test('Fischgrätmuster passt sich gezogenen Flächen an', () => {
  const s = neu(); const l = zug(s); const p = s.graph.stellplaetze(l.x, l.y, { min: 120, max: 300 })[0]; const b = s.errichte('br', p.x, p.y); const vor = b.park.plaetze.length; const n = s.legeFlaeche(b.id, [[-1040, -1010], [-900, -1030], [-880, -920], [-1020, -910]]); assert.ok(n > vor && n > 20, `${vor} -> ${n}`);
  for (const q of b.park.plaetze) assert.ok(inPoly(q.x, q.y, b.pkt)); const g = b.park.gassen.length; assert.ok(g >= 1); const klein = s.legeFlaeche(b.id, [[-1040, -1010], [-1000, -1012], [-998, -970], [-1038, -968]]); assert.ok(klein < n);
});
test('Fahrzeuge fahren nicht durch Häuser oder den Fluss', () => {
  const s = neu({ seed: 21 }); const r = s.r; let drin = 0, ges = 0; for (let i = 0; i < 60; i++) { const a = s.graph.stellplaetze(r.zw(-1100, 1100), r.zw(-700, 700), { min: 1, max: 200 })[0], b = [r.zw(-1100, 1100), r.zw(-700, 700)]; if (!a) continue; const z = s.gel.freiFahrbar(b[0], b[1], 40); if (!z) continue; const R = s.fahrroute([a.x, a.y], z, {}); for (let k = 1; k < R.pkt.length; k++) { const p = R.pkt[k - 1], q = R.pkt[k], L = Math.hypot(q[0] - p[0], q[1] - p[1]); for (let m = 0; m < L; m += 3) { const x = p[0] + (q[0] - p[0]) * m / L, y = p[1] + (q[1] - p[1]) * m / L; ges++; if (imHaus(x, y) || s.gel.wert(x, y) === 0) drin++; } } } assert.ok(ges > 5000); assert.ok(drin / ges < 0.002, `${drin} von ${ges}`);
});
test('Trupps und Fahrzeuge halten befohlene Positionen', () => {
  const s = neu(); const l = baueLage(s, 'vu'); s.alarmiere(s.vorschlag(['HLF20', 'FUSTW', 'RTW'], l.id).ids, l.id); laufe(s, 420); const f = Object.values(s.F).find((q) => q.typ === 'HLF20' && q.lage === l.id); const t = s.T[f.trupps[1]]; const z = s.gel.frei(t.x + 25, t.y + 10, 20); s.haltePosition(t.id, ...z); laufe(s, 60); const p = [t.x, t.y]; laufe(s, 120); assert.deepEqual([t.x, t.y], p); assert.ok(Math.hypot(t.x - z[0], t.y - z[1]) < 1); s.gibTruppFrei(t.id); assert.equal(t.halt, null);
  const k = s.teile(t.id); assert.ok(k && s.T[k].n >= 1); s.verlege(f.id, f.x + 30, f.y, null, { stehen: true }); laufe(s, 200); assert.ok(f.trupps.every((i) => s.T[i].im), 'Besatzung wartet im Fahrzeug');
});
test('Einrücken wird gefragt, einzelne Fahrzeuge lassen sich weiter disponieren', () => {
  const s = neu(); const l = baueLage(s, 'baum'); s.alarmiere(s.vorschlag(l.aao, l.id).ids, l.id); laufe(s, 1500, () => { if (s.anfragen.some((a) => a.titel === 'Einrücken')) s.gef = true; if (s.gef) s.t += 0; }); assert.ok(s.gef, 'Anfrage kommt');
  const q = neu(); const a = baueLage(q, 'baum'), b = baueLage(q, 'keller'); q.alarmiere(q.vorschlag(['LF10', 'LF20'], a.id).ids, a.id); let fr = null; laufe(q, 1500, () => { if (!fr) { fr = q.anfragen.find((x) => x.titel === 'Einrücken'); if (fr) { q.antworte(fr.id, 1); q.versetzeZu(Object.values(q.F).find((f) => f.lage === a.id).id, b.id); } } }); assert.ok(fr); assert.ok(b.eintreffen, 'Fahrzeug arbeitet die nächste Lage ab');
});
test('Verstorbene: Kripo, Leichenschau, Freigabe', () => {
  const s = neu(); const l = baueLage(s, 'vu', { pat: { 1: 0, 2: 1, 3: 0, 4: 0, 5: 1 }, klemm: 0 }); s.alarmiere(s.vorschlag(l.aao, l.id).ids, l.id); let kdd = false, gef = false; laufe(s, 4000, () => { for (const a of [...s.anfragen]) { if (a.titel === 'Verstorbene') gef = true; s.antworte(a.id, a.standard || 0); } if (Object.values(s.F).some((f) => f.typ === 'KDD' && f.status === 4)) kdd = true; }); assert.ok(gef && kdd); assert.equal(l.status, 'beendet'); assert.ok(s.funk.some((m) => /Leichenschau abgeschlossen/.test(m.text)));
});
test('Sperren, Sichtschutz, Presse, Abschnitte, Stab, Material, Überregional', () => {
  const s = neu({ mikro: 3 }); const l = zug(s); s.alarmiere(s.vorschlag(['ELW2', 'VUD'], l.id).ids, l.id); laufe(s, 420); const p = s.graph.stellplaetze(l.x, l.y, { min: 60, max: 260 })[4]; const b = s.setzeBarriere('sperre', [[p.x, p.y]], l.id); const w = s.setzeBarriere('sicht', [[l.x - 30, l.y - 25], [l.x + 30, l.y - 25]], l.id); s.errichte('el', l.x + 60, l.y + 60); laufe(s, 700); assert.equal(s.B[b].status, 'ok'); assert.equal(s.B[w].status, 'ok');
  assert.ok(s.stabPlaetze(l.id) >= 4, 'ELW 2 bietet Stabsplätze'); s.setzeStab(l.id, 'S5', true); s.setzeStab(l.id, 'S3', true); assert.ok(l.stab.S5); for (let i = 0; i < 7; i++) s.bildeAbschnitt(l.id, { auftrag: 'med' }); assert.equal(l.ea.length, 5); s.pressemitteilung(l.id, 'sach'); assert.ok(l.mitteilung); s.fordereMaterial(l.id, 'pak'); s.fordereUeberregional('mtf', l.id); laufe(s, 1300); assert.ok(Object.values(s.F).some((f) => f.ueber)); const k = Sim.laden(karte, s.speichern()); laufe(k, 60); assert.ok(k.B[b]);
});
test('Gebäude nutzen und Patientenkette bauen', () => {
  const s = neu(); const l = zug(s); laufe(s, 5); const i = HAUS.findIndex((g) => g.name === 'Sporthalle'); assert.ok(s.nutzung(i).includes('bhp') && s.nutzung(i).includes('unterkunft')); const u = s.nutzeGebaeude(i, 'bhp'); const m = mitte(HAUS[i].pkt); assert.ok(Math.hypot(u.x - m[0], u.y - m[1]) < 12); const K = s.baueKette(-1020, -980, -860, -980); assert.equal(K.length, 4); s.setzeLaufweg(K[1], K[2], [[-980, -970]]); assert.ok(flaeche(s.S[K[3]].pkt) > 100); laufe(s, 900); assert.ok(l.eintreffen);
});
test('Wachdienst: Fahrzeuge stehen bereit und fahren über das Gelände', () => {
  const s = starteWachdienst(karte, { name: 'Fest', dauer: 5000, gebiet: karte.punkte.auefest }, { seed: 4, wetterAuto: false }); const F = Object.values(s.F).filter((f) => f.veranst); assert.ok(['RTW', 'KTW', 'UTV', 'HLF20', 'FUSTW'].every((t) => F.some((f) => f.typ === t)), F.map((f) => f.typ).join()); const l = s.sanfall(); s.alarmiere([F.find((f) => f.typ === 'RTW').id], l.id); const p = s.patienten(l.id)[0]; p.soll = 'rtw'; l.status = 'aktiv'; laufe(s, 260); const f = F.find((q) => q.typ === 'RTW'); assert.ok(f.pat.length || f.status !== 1, 'RTW fährt hin'); });
test('Endlosmodus läuft über Stunden stabil', () => {
  const s = starteEndlos(karte, { seed: 3, dichte: 150, auto: { alarm: true, transport: true, streife: true } }); let max = 0; laufe(s, 3 * 3600, () => { max = Math.max(max, s.anfragen.length); }); assert.ok(s.endlos.einsaetze > 25, 'Einsätze: ' + s.endlos.einsaetze); assert.ok(s.endlos.berichte.length >= 1); const offen = Object.values(s.L).filter((l) => l.status !== 'beendet'); const alt = offen.filter((l) => s.t - l.beginn > 5400); console.log('endlos', s.endlos.einsaetze, 'offen', offen.length, 'alt', alt.map((l) => `${l.titel}:${l.status}:${l.erkundet}`), 'Lagen', Object.keys(s.L).length, 'Pat', Object.keys(s.P).length, 'Anfr', max, 'Vertrauen', Math.round(s.vertrauen)); assert.ok(alt.length < 3, 'keine Karteileichen'); });
