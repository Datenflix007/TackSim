import test from 'node:test'; import assert from 'node:assert';
import karte from '../src/data/auenstadt.js';
import { starteFrei, starteWachdienst, baueLage, Sim } from '../src/sim/spiel.js';
import { GROESSEN } from '../src/sim/wachdienst.js';
import { ZWISCHENFAELLE } from '../src/data/zwischenfaelle.js';
import { inPoly } from '../src/karte/geo.js';
const neu = (o = {}) => { const s = starteFrei(karte, { seed: 4, dichte: 1e9, ...o }); s.ohneVerkehr = o.verkehr !== true; return s; };
const laufe = (s, sek, f) => { const e = s.t + sek; while (s.t < e && !s.beendet) { s.schritt(0.5); f?.(s); } };
const antwort = (s, wahl) => { for (const a of [...s.anfragen]) if (s.t - a.t > 8) s.antworte(a.id, wahl?.(a) ?? a.standard ?? 0); };
const wd = (o = {}, p = {}) => starteWachdienst(karte, { groesse: 'mittel', dauer: 1500, ...o }, { seed: 2, auto: { streife: true }, ...p });

test('Rettungsmittel pendeln nur beim Massenanfall, sonst wird neu disponiert', () => {
  const s = neu(); const l = baueLage(s, 'vu', { pat: { 2: 3 }, klemm: 0 }); s.alarmiere(s.vorschlag(['RTW', 'HLF20'], l.id).ids, l.id); let frage = null; const zurueck = new Set(); const warKlinik = new Set();
  laufe(s, 3600, () => { for (const f of Object.values(s.F)) { if (f.status === 8) warKlinik.add(f.id); if (warKlinik.has(f.id) && f.status === 3 && !frage) zurueck.add(f.id); } for (const a of [...s.anfragen]) if (a.titel === 'Transport') { frage = a; } else if (s.t - a.t > 8) s.antworte(a.id, a.standard || 0); });
  assert.ok(warKlinik.size); assert.equal(zurueck.size, 0, 'kein Pendeln im Alltag'); assert.ok(frage, 'Rueckfrage zum weiteren Transport'); laufe(s, 5400, () => antwort(s)); assert.ok(s.patienten(l.id).every((p) => ['klinik', 'entlassen'].includes(p.ort)));
});
test('Rotieren beim Massenanfall lässt sich abschalten', () => {
  for (const an of [true, false]) { const s = neu({ seed: 6 }); const l = baueLage(s, 'bus'); s.alarmiere(s.vorschlag(l.aao, l.id).ids, l.id); s.setzePendel(l.id, an); const war = new Set(), her = new Set(); laufe(s, 2600, () => { for (const f of Object.values(s.F)) { if (f.status === 8 && f.lage === l.id) war.add(f.id); if (war.has(f.id) && f.status === 3 && f.lage === l.id) her.add(f.id); } for (const a of [...s.anfragen]) if (s.t - a.t > 8) s.antworte(a.id, a.titel === 'Transport' ? a.optionen.length - 1 : a.standard || 0); }); assert.ok(war.size, 'Transport'); assert.equal(her.size > 0, an); }
});
test('Bis zum Verladen bleibt jemand beim Patienten, eine Kraft holt die Trage', () => {
  const s = neu(); const l = baueLage(s, 'vu', { pat: { 2: 1 }, klemm: 0 }); s.alarmiere(s.vorschlag(['RTW'], l.id).ids, l.id); const p = s.patienten(l.id)[0]; let versorgt = 0, allein = 0, holt = false; laufe(s, 2400, () => { antwort(s); if (p.versorgt && p.ort === 'feld') { versorgt++; if (!Object.values(s.T).some((t) => !t.im && Math.hypot(t.x - p.x, t.y - p.y) < 4)) allein++; } if (Object.values(s.T).some((t) => t.auf?.s[t.auf.i]?.holt)) holt = true; }); assert.ok(versorgt > 20); assert.equal(allein, 0); assert.ok(holt); assert.equal(p.ort, 'klinik');
});
test('Vorplanung hält die Zeit an, Aufbau lässt sich umsetzen', () => {
  const s = wd({ planung: true }); const V = s.veranst; laufe; s.schritt(5); assert.equal(s.t, 0); const u = s.S[V.uhs], alt = [u.x, u.y]; let gut = false; for (let i = 0; i < 40 && !gut; i++) { const x = V.gebiet[0][0] + 60 + i * 5, y = V.gebiet[0][1] + 70; s.verschiebeAufbau(V.uhs, x, y); gut = Math.hypot(u.x - alt[0], u.y - alt[1]) > 30; } assert.ok(gut); const n = V.bau.length; const q = V.bau[0]; s.entferneEinrichtung(q.id); assert.equal(V.bau.length, n - 1); s.starteDienst(); s.schritt(1); assert.ok(s.t > 0); const k = Sim.laden(karte, JSON.parse(JSON.stringify(s.speichern()))); laufe(k, 120); assert.equal(k.S[k.veranst.uhs].x, u.x);
});
test('Standardaufbau aller Größen hält Wege frei', () => {
  for (const g in GROESSEN) for (const seed of [1, 5, 9]) { const s = starteWachdienst(karte, { groesse: g, planung: true }, { seed }); const V = s.veranst; for (const id of [V.uhs, V.halt]) { const o = s.S[id]; assert.ok(!s.gel.pfadNah(o.x, o.y), g); } for (const q of [...V.staende.filter((x) => !x.innen), ...V.bau]) assert.ok(!s.gel.pfadNah(q.x, q.y), `${g} ${q.name || q.typ}`); assert.equal(s.trupps().length, GROESSEN[g].streifen); if (g !== 'umzug') assert.ok(inPoly(s.S[V.uhs].x, s.S[V.uhs].y, V.gebiet)); else assert.ok(V.umzug.L > 300); }
});
test('Nur eingeteilte Trupps gehen auf Streife, die Bereitschaft rückt nach', () => {
  const s = wd({ abstand: 1e6 }); const T = s.trupps(); assert.ok(T.some((t) => t.modus === 'streife') && T.some((t) => t.modus === 'uhs') && T.some((t) => t.modus === 'trage')); s.auto.streife = false; laufe(s, 400, () => antwort(s)); const u = s.S[s.veranst.uhs]; for (const t of T) if (t.modus !== 'streife' && !t.auf) { const o = s.standVon(t) || u, p = s.wartePunkt(t, u); assert.ok(Math.hypot(t.x - o.x, t.y - o.y) < 25 || Math.hypot(t.x - p[0], t.y - p[1]) < 5, t.name); }
  for (const t of T.filter((q) => q.modus !== 'streife')) { const l = s.sanfall(); s.schicke(t.id, l.id); } laufe(s, 3); assert.ok(T.some((t) => t.ersatz), 'eine Streife rückt in die Bereitschaft nach'); s.streifeModus(T[0].id, 'uhs'); assert.equal(T[0].modus, 'uhs');
});
test('Eigene Fahrzeuge fahren nur mit Freigabe in die Klinik', () => {
  for (const tr of ['nie', 'immer']) { const s = wd({ transport: tr, abstand: 60 }, { seed: 3 }); let eigen = 0, regel = 0; const seen = new Set(); laufe(s, 1500, () => { antwort(s, (a) => { const i = a.optionen.findIndex((o) => o.tu === 'frageLst' || o.a?.[2] === 'eigen'); return i >= 0 ? i : undefined; }); for (const f of Object.values(s.F)) if (f.status === 7 && f.klinik && !f.uebergabe && !seen.has(f.id)) { seen.add(f.id); if (f.veranst) eigen++; else regel++; } }); if (tr === 'nie') { assert.equal(eigen, 0); assert.ok(regel > 0); } else assert.ok(eigen > 0, 'eigener Transport'); }
});
test('Fahrzeug direkt zum Patienten: Besatzung untersucht und bringt ihn in die UHS', () => {
  const s = wd({ abstand: 1e6 }); s.auto.streife = false; const l = s.sanfall(); const p = s.patienten(l.id)[0]; const f = s.eigenesFz(['KTW', 'RTW']); s.schickeFz(f.id, l.id); laufe(s, 900, () => { for (const a of [...s.anfragen]) if (s.t - a.t > 5) { const i = a.optionen.findIndex((o) => o.a?.[2] === 'fz'); s.antworte(a.id, i >= 0 ? i : a.standard || 0); } }); assert.ok(p.befundet); assert.ok(p.angemeldet, 'vorangemeldet'); assert.ok(p.uebergabe, 'am Zelteingang übergeben'); assert.ok(p.stelle === s.veranst.uhs || ['entlassen', 'klinik', 'fz', 'getragen'].includes(p.ort) || p.taxi);
});
test('Zeltleitung weist Betten zu, fordert Abtransporte an und bestellt Taxis', () => {
  const titel = new Set(); let taxi = false, abgeholt = 0; for (const seed of [1, 2, 3, 4]) { const s = wd({ abstand: 45 }, { seed }); laufe(s, 2400, () => { for (const a of s.anfragen) if (a.von === 'Zeltleitung') titel.add(a.titel); antwort(s, (a) => { const i = seed > 2 ? a.optionen.findIndex((o) => ['uhs', 'fz'].includes(o.a?.[2])) : -1; return i >= 0 ? i : undefined; }); for (const f of Object.values(s.F)) if (f.typ === 'TAXI') taxi = true; for (const id in s.P) if (s.P[id].taxi && s.P[id].ort === 'entlassen') abgeholt++; }); assert.equal(Object.values(s.F).filter((f) => f.typ === 'TAXI' && s.t - f.seit > 3000).length, 0); } assert.ok(titel.has('Abtransport')); assert.ok(titel.has('Heimweg')); assert.ok(taxi); assert.ok(abgeholt);
});
test('Räumung, Kontrollgang und Lageende bei der Leitstelle', () => {
  const s = wd({ abstand: 200 }); laufe(s, 700, () => antwort(s)); s.raeume(true); assert.ok(s.anfragen.some((a) => a.titel === 'Durchsage')); const V = s.veranst, P = []; laufe(s, 5000, () => { if (P.at(-1) !== V.phase) P.push(V.phase); antwort(s, (a) => a.titel === 'Durchsage' ? 0 : undefined); }); P.push(V.phase); assert.deepEqual([...new Set(P)], ['raeumung', 'absuche', 'ende']); assert.ok(V.fertigeSuche > 0 || V.sucheN > 0); assert.ok(s.beendet && V.abgemeldet); assert.ok(s.funk.some((f) => /Lageende/.test(f.text)));
});
test('Schlechte Durchsage bei vollem Gelände führt häufiger zum Unglück', () => {
  const n = [0, 0]; for (const g of [0, 1]) for (let seed = 1; seed < 9; seed++) { const s = wd({ groesse: 'gross', abstand: 1e6 }, { seed }); s.veranst.dichte = 0.9; s.raeume(true); s.durchsage(g ? 2 : 0); for (const a of [...s.anfragen]) s.antworte(a.id, a.titel === 'Durchsage' ? (g ? 0 : 2) : g ? 0 : 1); laufe(s, 600, () => { for (const a of [...s.anfragen]) if (s.t - a.t > 8) s.antworte(a.id, a.standard || 0); }); if (s.veranst.unglueck) n[g]++; } console.log('Unglücke schlecht/gut', n); assert.ok(n[0] >= 5 && n[1] <= 2);
});
test('Zu schnelles Fahren in der Menge: Beschwerde, Schritttempo hilft', () => {
  const fahrt = (schritt) => { const s = wd({ abstand: 1e6 }); s.auto.streife = false; const V = s.veranst; V.schritt = schritt; let max = 0, klage = false; const f = s.eigenesFz(['RTW', 'KTW']); for (let i = 0; i < 6; i++) { const l = s.sanfall(); s.schickeFz(f.id, l.id); s.setzeSignal?.(f.id, 3); laufe(s, 150, () => { V.dichte = 0.5; max = Math.max(max, f.vakt || 0); if (s.anfragen.some((a) => a.titel === 'Beschwerde')) klage = true; }); s.anfragen = []; } return { max, klage }; }; const a = fahrt(false), b = fahrt(true); console.log(a, b); assert.ok(a.klage); assert.ok(!b.klage); assert.ok(b.max <= a.max);
});
test('Zufahrtstor gilt für nachrückende Fahrzeuge', () => {
  const s = wd({ abstand: 1e6 }); s.auto.streife = false; const V = s.veranst; for (const t of V.tore) { s.setzeZufahrt(t.id); const l = s.sanfall(); const v = s.vorschlag(['RTW'], l.id).ids[0]; s.alarmiere([v], l.id); laufe(s, 260); const f = s.F[v]; assert.ok(!f.veranst); if (f.weg?.tor) assert.equal(f.weg.tor, t.id); s.einruecken(v); }
});
test('Verkehr und Tageszeit wirken auf Fahrt und Ausrückzeit der Freiwilligen', () => {
  const s = neu({ verkehr: true }); s.wetterAuto = false; const f = s.verfuegbar('RTW')[0]; const w = s.wachen.find((q) => s.ehrenamtlich(q)); assert.ok(w); const um = (h) => { s.uhr = h * 3600 - s.t; return [s.verkehrsFaktor({ ...f, status: 1 }, 14), s.helferFaktor(w)]; }; const nacht = um(3), abend = um(16.5); assert.ok(abend[0] < nacht[0]); assert.ok(abend[1] > nacht[1]); f.status = 3; f.signal = 3; assert.ok(s.verkehrsFaktor(f, 14) > abend[0]); f.x = 0; f.y = 0; s.stauNeu('Test', 100, 0, 0); assert.ok(s.verkehrsFaktor(f, 14) < 0.6);
});
test('Eigenunfall und alle Zwischenfälle laufen durch', () => {
  const s = neu({ verkehr: true }); const l = baueLage(s, 'vu'); const ids = s.vorschlag(['RTW', 'HLF20'], l.id).ids; s.alarmiere(ids, l.id); laufe(s, 130); const f = s.F[ids[0]]; s.eigenunfall(f); assert.ok(f.defekt); laufe(s, 1500, () => antwort(s)); assert.ok(!f.defekt); assert.ok(Object.values(s.F).filter((q) => q.lage === l.id && q.typ === 'RTW').length >= 1 || f.status < 9);
  for (const z of ZWISCHENFAELLE) for (let i = 0; i < z.optionen.length; i++) { const q = neu({ seed: 7 + i }); q.zwischenfall(z.id); const a = q.anfragen.find((x) => x.titel === z.titel); assert.ok(a, z.id); q.antworte(a.id, i); laufe(q, 500, () => antwort(q)); }
  const j = neu(); j.zwischenfall('praktikant'); j.antworte(j.anfragen[0].id, 0); assert.ok(Object.values(j.F).some((q) => q.dienst?.was === 'praktikant'));
});
test('Kräfte gehen zur Toilette und holen Essen, bei Alarm steigen sie ein', () => {
  const s = wd({ abstand: 1e6, dauer: 4000 }, { seed: 5 }); let kurz = new Set(); laufe(s, 3800, () => { for (const t of Object.values(s.T)) if (t.auf?.art === 'kurz') { kurz.add(t.auf.s[1].txt); if (t.fz && !t.im && !s._probe) { s._probe = s.F[t.fz]; const l = s.sanfall(); s.alarmiere([t.fz], l.id); } } antwort(s); }); assert.ok(kurz.size > 1, [...kurz].join()); assert.ok(s._probe, 'Besatzung war zu Fuß unterwegs'); assert.ok(s._probe.km > 0);
});
