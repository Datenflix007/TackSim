// Version 5.3: neue Karte Auenstadt, Stellen im Gebaeude, Kreisverkehre, Rauchfahne im Wind.
import test from 'node:test'; import assert from 'node:assert';
import karte from '../src/data/auenstadt.js'; import { starteFrei, starteSzenario, SZENARIEN, baueLage, Sim } from '../src/sim/spiel.js'; import { BEFEHLE } from '../src/sim/bedienung.js'; import { inPoly, polyUeberlappt } from '../src/karte/geo.js'; import { wandle } from '../src/karte/osm.js'; import { feuerSzene } from '../src/ui/szene-feuer.js';
const neu = (o = {}) => { const s = starteFrei(karte, { seed: 3, dichte: 1e9, einspielAuto: false, uhr: 12 * 3600, ...o }); s.naechste = 1e9; s.naechsteEnt = 1e9; s.stoerAb = 1e9; return s; };

test('Karte: Bahnhof mit sechs Gleisen, drei Personenbahnhöfe, Tunnel, Kreisverkehre, viele Namen', () => {
  const B = karte.gebaeude; assert.equal(B.filter((g) => g.typ === 'bahnhof' && /bahnhof|Bahnhof/.test(g.name || '')).length, 3); assert.ok(karte.linien.some((l) => l.typ === 'mauer')); assert.ok(B.filter((g) => g.name).length > 900); assert.ok(B.filter((g) => g.nr).length > 5000);
  const s = neu(); assert.ok(s.graph.ka.some((k) => k.tunnel)); assert.ok(karte.fahrwege.length >= 6); for (const P of karte.fahrwege) assert.ok((P.pkt || P).length > 5);
});
test('Kreisverkehr: eine Fahrspur, alle Kanten laufen in dieselbe Richtung', () => {
  const s = neu(), K = s.graph.ka.filter((k) => k.kreis); assert.ok(K.length > 20); for (const k of K) assert.ok(k.ein, 'Einbahn'); const aus = new Map(); for (const k of K) { const a = k.ein > 0 ? k.a : k.b; assert.ok(!aus.has(a), 'nur eine Ausfahrt im Ring'); aus.set(a, k.ein > 0 ? k.b : k.a); }
  const start = [...aus.keys()][0]; let n = start, i = 0, f = 0; do { const m = aus.get(n), [p, q] = [s.graph.kn[n], s.graph.kn[m]]; f += p[0] * q[1] - q[0] * p[1]; n = m; } while (n !== start && ++i < 400); assert.equal(n, start, 'Ring ist geschlossen'); assert.ok(f < 0, 'gegen den Uhrzeigersinn (y zeigt nach Sueden)');
});
test('Kreisverkehr aus OpenStreetMap: mehrere Spuren nur mit Angabe', () => {
  const box = { s: 51, w: 11.8, n: 51.01, e: 11.82 }, ring = (id, lat, tags) => ({ type: 'way', id, tags: { highway: 'secondary', junction: 'roundabout', ...tags }, geometry: Array.from({ length: 13 }, (_, i) => ({ lat: lat + Math.sin(i * Math.PI / 6) * 0.0002, lon: 11.81 + Math.cos(i * Math.PI / 6) * 0.0003 })) });
  const k = wandle({ elements: [ring(1, 51.003, {}), ring(2, 51.007, { lanes: '2' }), ...[1, 2, 3, 4, 5].map((i) => ({ type: 'way', id: 10 + i, tags: { highway: 'residential', name: 'Weg ' + i }, geometry: [{ lat: 51 + i * 0.0015, lon: 11.801 }, { lat: 51 + i * 0.0015, lon: 11.819 }] }))] }, box), R = k.strassen.filter((q) => q.kreis); assert.equal(R.length, 2); assert.ok(R.some((q) => !(q.spuren > 1)) && R.some((q) => q.spuren === 2));
});
test('Leuchtturm und Unterkunft stehen im Gebäude und lassen sich nach draußen erweitern', () => {
  const s = starteSzenario(karte, 'hochwasser', { seed: 3 }); for (let i = 0; i < 20; i++) s.schritt(1); const O = s.standorte(); let n = 0;
  for (const typ of ['leuchtturm', 'unterkunft']) { const o = O.filter((q) => q.gross)[n + 3]; s.katsStelle(typ, 0, 0, o.gi); const q = Object.values(s.S).find((x) => x.geb === o.gi && x.typ === typ); assert.ok(q, typ); n++; }
  const q = Object.values(s.S).find((x) => x.typ === 'leuchtturm' && x.geb != null), g = karte.gebaeude[q.geb]; const m = g.pkt.reduce((a, p) => [a[0] + p[0] / g.pkt.length, a[1] + p[1] / g.pkt.length], [0, 0]); assert.ok(Math.hypot(q.x - m[0], q.y - m[1]) < 40, 'Lage am Gebäude'); assert.ok(!q.aussen, 'draußen erst auf Wunsch');
  assert.ok('erweitereStelle' in BEFEHLE); const X = Object.values(s.S).filter((x) => x.geb != null); for (const x of X) s.erweitereStelle(x.id); const w = X.find((x) => x.aussen); assert.ok(w, 'erweitert'); assert.ok(!inPoly(w.aussen.x, w.aussen.y, karte.gebaeude[w.geb].pkt), 'Zelt vor dem Haus');
  const k = Sim.laden(karte, JSON.parse(JSON.stringify(s.speichern()))); assert.deepEqual(k.S[w.id].aussen, w.aussen); s.erweitereStelle(w.id); assert.equal(w.aussen, null);
});
test('Neue Szenarien starten und ziehen Kräfte zusammen', () => {
  for (const id of ['kirschfest', 'weihnachtsmarkt', 'pokalspiel', 'tunnel', 'hbf', 'altstadt', 'chemiewerk']) { assert.ok(SZENARIEN.some((z) => z.id === id), id); const s = starteSzenario(karte, id, { seed: 2 }); for (let i = 0; i < 400; i++) { s.schritt(1); for (const l of Object.values(s.L)) if (l.status === 'offen' && l.alarmZeit == null && l.aao?.length) s.alarmiere(s.vorschlag(l.aao, l.id).ids, l.id); } assert.ok(Object.keys(s.L).length > 0, id); if (!s.veranst) assert.ok(Object.values(s.L).some((l) => l.eintreffen), id + ': erste Kräfte vor Ort'); }
});
test('Rauchfahne folgt Brandgröße und Wind, der Festplatz behält sein Publikum', () => {
  const lauf = (I, w) => { const L = []; const c = new Proxy({}, { get: (_, n) => n === 'drawImage' ? (b, ...a) => L.push(a.slice(-4)) : n === 'globalAlpha' ? 1 : () => ({ addColorStop() {} }), set: () => true }); const s = { t: 0, wind: { w, v: 5 }, L: {}, G: { a: { id: 'a', typ: 'feuer', x: 0, y: 0, zellen: [{ x: 0, y: 0, i: I }, { x: 3, y: 0, i: I }, { x: 0, y: 3, i: I }] } } }; const S = Object.assign(Object.create(feuerSzene), { sim: s, c, s: { z: 0.5, x: 0, y: 0, w: 1000, h: 800 }, zeit: 0, sichtbar: () => true }); for (let t = 0; t <= 240; t += 1) { s.t = t; L.length = 0; S._rauchfahne(); } return { S, L: L.map(([x, y, b]) => [x + b / 2, y + b / 2, b]) }; };
  if (typeof document === 'undefined') globalThis.document = { createElement: () => ({ getContext: () => new Proxy({}, { get: (_, n) => n === 'createImageData' || n === 'getImageData' ? (a, b, w, h) => ({ data: new Uint8ClampedArray((w || a) * (h || b) * 4), width: w || a, height: h || b }) : () => ({ addColorStop() {} }), set: () => true }) }) };
  const weit = (L) => Math.max(...L.map(([x, y]) => Math.hypot(x, y))), k = lauf(10, 0), g = lauf(100, 0), n = lauf(100, Math.PI / 2); assert.ok(weit(g.L) > weit(k.L) * 1.3, 'großer Brand, lange Fahne'); assert.ok(Math.max(...g.L.map((q) => q[0])) > 300); assert.ok(Math.max(...n.L.map((q) => q[1])) > 300, 'dreht mit dem Wind'); assert.notEqual(typeof feuerSzene._masse, 'number');
});
