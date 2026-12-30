// Ausrichten, Ein- und Ausgaenge, Ladeplaetze am Behandlungsplatz.
import test from 'node:test'; import assert from 'node:assert';
import karte from '../src/data/auenstadt.js';
import { starteFrei, baueLage, Sim } from '../src/sim/spiel.js'; import { TUEREN } from '../src/sim/bauplatz.js'; import { MASS } from '../src/sim/raum.js';
const neu = () => { const s = starteFrei(karte, { seed: 3, dichte: 1e9, einspielAuto: false }); s.ohneVerkehr = true; const l = baueLage(s, 'bus', { x: 60, y: 330 }); return [s, l]; };
test('Ladeplätze: sechs von Anfang an, zwei bis zwölf einstellbar', () => {
  const [s, l] = neu(), b = s.errichte('bhp', l.x + 60, l.y - 90, undefined, { lage: l.id }); s.setzeLadeplaetze(b.id, 8); assert.equal(b.ladeSoll, 8, 'schon vor dem Aufbau einstellbar'); b.ladeSoll = undefined; b.status = 'ok'; b.bau = 1; assert.equal(s.ladezone(b).length, 6);
  for (const [n, soll] of [[2, 2], [9, 9], [12, 12], [40, 12], [0, 6]]) { s.setzeLadeplaetze(b.id, n); assert.equal(b.lade.length, soll, String(n)); for (const p of b.lade) for (const q of b.lade) if (p !== q) assert.ok(Math.hypot(p.x - q.x, p.y - q.y) > 4, 'Plätze überlappen'); }
  s.setzeLadeplaetze(b.id, 6); const f = Object.values(s.F).find((q) => q.typ === 'RTW'); f.stelle = b.id; f.slot = { ...b.lade[5], n: 1000 + b.lade[5].i }; s.setzeLadeplaetze(b.id, 2); assert.equal(b.lade.length, 3, 'belegter Platz bleibt bis zur Abfahrt'); assert.equal(s.ladeFrei(b), 2); f.stelle = f.slot = null; for (let i = 0; i < 12; i++) s.schritt(0.5); assert.equal(b.lade.length, 2);
});
test('Drehen geht bis zum Aufbau, danach nicht mehr', () => {
  const [s, l] = neu(); for (const typ of ['bhp', 'pa', 'triage', 'dekon', 'rmhp']) { const b = s.errichte(typ, l.x + 70, l.y - 90, 0.3, { lage: l.id }); assert.ok(s.darfRichten(b), typ); const ein = s.tueren(b)[0]; assert.ok(s.richteAus(b.id, b.w + Math.PI)); const neu = s.tueren(b)[0]; assert.ok(Math.hypot(ein.x - neu.x, ein.y - neu.y) > 5 || typ === 'rmhp', typ); if (typ !== 'rmhp') { b.status = 'ok'; b.bau = 1; b.fertig = 1; assert.ok(!s.darfRichten(b)); assert.equal(s.richteAus(b.id, 0), false); } s.entferne(b.id); }
});
test('Ein- und Ausgang liegen am Rand, der Eingang dort, wo die Trupps ankommen', () => {
  const [s] = neu(); for (const typ in TUEREN) { const M = MASS[typ]; assert.ok(M, typ); const e = TUEREN[typ].ein; assert.ok(Math.abs(e[0] - M[0]) < 2 || Math.abs(e[1] - M[3]) < 2, typ); if (['triage', 'pa', 'bhp', 'uhs', 'dekon'].includes(typ)) assert.ok(Math.abs(s.eingang({ typ }).u - e[0]) < 3, typ); }
});
test('Drehung und Ladeplätze überstehen das Speichern', () => { const [s, l] = neu(), b = s.errichte('bhp', l.x + 60, l.y - 90, 1.1, { lage: l.id }); s.setzeLadeplaetze(b.id, 7); const k = Sim.laden(karte, s.speichern()); assert.equal(k.S[b.id].ladeSoll, 7); assert.equal(k.S[b.id].w, b.w); });
test('Keine Methode der Simulation überschreibt eine andere', async () => {
  const { readFileSync, readdirSync } = await import('node:fs'); const wo = {}, doppelt = []; const erbe = Object.getOwnPropertyNames(Sim.prototype); assert.ok(erbe.length > 300); for (const d of readdirSync(new URL('../src/sim/', import.meta.url))) { const m = await import('../src/sim/' + d), t = readFileSync(new URL('../src/sim/' + d, import.meta.url), 'utf8'); if (d === 'sim.js') continue; for (const [n, o] of Object.entries(m)) if (o && typeof o === 'object' && t.includes(`export const ${n} = {`) && Object.values(o).some((f) => typeof f === 'function')) for (const k in o) if (typeof o[k] === 'function' && Sim.prototype[k]) { if (wo[k] && wo[k] !== d) doppelt.push(`${k}: ${wo[k]} und ${d}`); wo[k] = d; } } assert.deepEqual(doppelt, []);
});
