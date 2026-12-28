// Verstorbene: Kripo, Notarzt und Bestatter arbeiten nacheinander, und kein Einsatz bleibt dabei haengen.
import test from 'node:test'; import assert from 'node:assert';
import karte from '../src/data/auenstadt.js';
import { starteFrei, baueLage } from '../src/sim/spiel.js';
const neu = (o = {}) => { const s = starteFrei(karte, { seed: 4, dichte: 1e9, einspielAuto: false, ...o }); s.ohneVerkehr = true; return s; };
/** Spielt eine Lage bis zum Ende durch. wahl bestimmt die Antwort auf die Frage nach den Verstorbenen */
const spiele = (s, l, wahl = 0, f) => { const v = {}; while (s.t < 9000 && l.status !== 'beendet') { s.schritt(0.5); for (const a of [...s.anfragen]) if (s.t - a.t > 8) { if (a.titel === 'Verstorbene') v.frage ??= s.t; s.antworte(a.id, a.titel === 'Verstorbene' && a.optionen[wahl] ? wahl : a.standard || 0); } for (const t of Object.values(s.T)) if (t.auf?.art === 'leichenschau' && t.auf.i === 1) { if (t.art === 'arzt') v.arzt ??= s.t; else v.kripo ??= s.t; } for (const q of Object.values(s.F)) if (q.extern === 'bestatter' && q.pause) v.bestatter ??= s.t; f?.(v); } return v; };
const start = (s, typ, d) => { const l = baueLage(s, typ, d); s.alarmiere(s.vorschlag(l.aao, l.id).ids, l.id); return l; };
const TOTE = { pat: { 2: 1, 5: 2 }, klemm: 0 };

test('Erst Kripo, dann Leichenschau durch den Notarzt, dann Bestatter', () => {
  for (const seed of [1, 2, 3]) for (const wahl of [0, 1, 2]) { const s = neu({ seed }), l = start(s, 'vu', TOTE), v = spiele(s, l, wahl); assert.equal(l.status, 'beendet', `${seed}/${wahl}`); assert.ok(v.frage && v.kripo && v.arzt && v.bestatter, JSON.stringify(v)); assert.ok(v.frage < v.kripo && v.kripo < v.arzt && v.arzt < v.bestatter, JSON.stringify(v)); assert.ok(s.patienten(l.id).every((p) => ['klinik', 'entlassen'].includes(p.ort))); }
});
test('Der Notarzt bleibt bis zur Leichenschau und rückt danach ein', () => {
  const s = neu(), l = start(s, 'vu', TOTE); let weg = 0; spiele(s, l, 0, (v) => { if (v.kripo && !v.arzt && !s.aerzte(l).length) weg++; }); assert.equal(weg, 0); s.t; for (let i = 0; i < 3000; i++) s.schritt(0.5); assert.ok(Object.values(s.F).filter((f) => f.typ === 'NEF').every((f) => f.lage !== l.id));
});
test('Ohne freien Notarzt übernimmt der ärztliche Bereitschaftsdienst', () => {
  const s = neu(), l = start(s, 'vu', TOTE); spiele(s, l, 0, (v) => { if (v.frage && !v.leer) { v.leer = 1; for (const f of Object.values(s.F)) if (s.kann(f, 'arzt')) f.defekt = true, f.reserve = true; } }); assert.equal(l.status, 'beendet'); assert.ok(l.kvdRuf || Object.values(s.F).some((f) => f.typ === 'KVD') || s.funk.some((m) => /Bereitschaftsdienst/.test(m.text)));
});
test('Weitere Verstorbene nach der Freigabe laufen im Verfahren mit', () => {
  const s = neu(), l = start(s, 'vu', TOTE); let nr = 0; spiele(s, l, 0, () => { if (!nr && l.kripo === 'fertig') { const p = s.streue(l, { 5: 1 }, 'verkehr')[0]; p.entdeckt = true; nr = p.id; } }); assert.ok(nr); assert.equal(l.status, 'beendet'); assert.equal(s.P[nr].ort, 'entlassen');
});
test('Zu früh bestellter Bestatter wartet und nimmt niemanden ohne Freigabe mit', () => {
  const s = neu(), l = start(s, 'vu', TOTE); s.fordereExtern('bestatter', l.id); spiele(s, l, 0, () => { for (const p of s.patienten(l.id)) if (p.zustand <= 0 && p.ort === 'entlassen') assert.ok(p.freigabe); }); assert.equal(l.status, 'beendet');
});
test('Zugeteilter Notarzt und besetzte Ablage blockieren die Leichenschau nicht', () => {
  const s = neu({ seed: 2 }), l = start(s, 'bus', { pat: { 1: 1, 2: 2, 3: 4, 5: 2 } }); const id = s.errichte('pa', l.x + 60, l.y, 0, { lage: l.id })?.id; let zu = false; const v = spiele(s, l, 0, () => { if (!zu) for (const f of Object.values(s.F)) if (f.typ === 'NEF' && f.lage === l.id && f.status === 4 && s.S[id]) { s.ordneZu(f.id, id); zu = true; } }); assert.equal(l.status, 'beendet'); assert.ok(v.arzt || l.kvdRuf);
});
test('Todesfall im Rettungsdiensteinsatz endet mit Totenschein und Bestatter', () => {
  const s = neu(), l = start(s, 'rd', {}); let tot = false; const v = spiele(s, l, 1, () => { const p = s.patienten(l.id)[0]; if (!tot && p?.ort === 'feld' && l.eintreffen) { tot = true; s.sterbe(p); } }); assert.ok(tot && v.frage); assert.equal(l.status, 'beendet'); assert.ok(v.bestatter);
});
test('Ist alles abgearbeitet, kommen keine neuen Verletzten dazu', () => {
  for (const seed of [1, 2, 3, 4]) { const s = neu({ seed, einspielAuto: true }), l = start(s, 'bus', {}); s.errichte('pa', l.x + 60, l.y); let n = null; spiele(s, l, 0, () => { if (l.kripo && n === null && s.abgearbeitet(l)) n = s.patienten(l.id).length; }); assert.equal(l.status, 'beendet', 'seed ' + seed); if (n !== null) assert.equal(s.patienten(l.id).length, n); }
});
