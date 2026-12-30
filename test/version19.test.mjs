import { test } from 'node:test'; import assert from 'node:assert/strict';
import { Rollen, AUSWAHL, PAKETE, glatt, stimmen } from '../src/ui/stimmen.js'; import { motor } from '../src/ui/stimmen-motor.js'; import { aussetzer } from '../src/ui/klangweg.js'; import { sprechort } from '../src/ui/sprechort.js'; import { sprechtext } from '../src/ui/ton.js'; import hinter from '../src/data/hintergruende.js';
test('Jeder Sprecher behält seine Zusatzstimme, neue bekommen möglichst eine freie', () => {
  const R = new Rollen(), n = AUSWAHL.funk.length, a = Array.from({ length: n }, (_, i) => R.fuer(`Florian ${i}`, 'einheit').id); assert.equal(new Set(a).size, n); assert.equal(R.fuer('Florian 3', 'einheit').id, a[3]);
  assert.equal(R.fuer('Leitstelle', 'lst').id, 'st:F4+F5'); assert.notEqual(R.fuer('x', 'el').id, 'st:F4+F5'); assert.ok(R.fuer('n1', 'anrufer', 'leise').leise);
  for (const r of ['lst', 'el', 'einheit', 'anrufer']) for (const art of ['', 'kind', 'panik', 'genervt', 'leise']) assert.ok(!new Rollen().fuer('n7', r, art, 'piper').id.startsWith('st:'), r + art);
});
test('Sprechtext für den Motor ohne Zeichen, die niemand spricht', () => {
  assert.equal(glatt('♪ (laute Musik) ♪ … zwei Verletzte … ♪'), 'zwei Verletzte,'); assert.equal(glatt('(flüstert) Hallo?'), 'Hallo?'); assert.ok(glatt(sprechtext('HLF 20 an EL')).startsWith('H L F zwanzig'));
});
test('Netzaussetzer nehmen mit schlechterem Empfang zu, voller Empfang bleibt unverändert', () => {
  const lauf = (e) => { let s = 11; const r = () => ((s = (s * 48271) % 2147483647) / 2147483647), d = Float32Array.from({ length: 480000 }, (_, i) => Math.sin(i / 9)); const v = aussetzer(d, 8000, e, r); return [v, d]; };
  const [v, d] = lauf(100); assert.equal(v, 0); assert.equal(d[50], Math.fround(Math.sin(50 / 9))); const V = [90, 60, 30].map((e) => lauf(e)[0]); assert.ok(V[0] < V[1] && V[1] < V[2], String(V)); assert.ok(V[0] < 0.05);
});
test('Hintergrund nur mit Grund am Ort', () => {
  const s = { netz: 0.1, L: { l1: { id: 'l1', status: 'aktiv', eintreffen: 5 } }, T: { t1: { name: 'Trupp 1', art: 'fw', im: false, x: 0, y: 0, lage: 'l1', fz: 'f1' } }, G: {}, F: { f1: { ruf: 'Florian 1', typ: 'HLF20', status: 3, weg: {}, signal: 3, x: 0, y: 0, lage: 'l1' }, f2: { ruf: 'Rettung 1', typ: 'RTW', status: 3, weg: {}, signal: 3, x: 0, y: 0 }, f3: { ruf: 'Wache 1', typ: 'HLF20', status: 2, x: 0, y: 0 } } }; const o = (von, m, rolle) => sprechort(s, { von, m, rolle });
  assert.equal(o('Florian 1').horn, 'presslufthorn'); assert.equal(o('Rettung 1').horn, 'martinhorn'); assert.equal(o('Wache 1').hinter, ''); assert.equal(o('Trupp 1').weg, 'funk'); s.F.f1.signal = 0; assert.equal(o('Florian 1').horn, ''); assert.equal(o('Florian 1').hinter, 'fahrt');
  s.G.g = { typ: 'feuer', lage: 'l1', zellen: [{ x: 3, y: 3 }] }; assert.equal(o('Trupp 1').weg, 'maske'); assert.equal(o('Florian 1', { musik: { stil: 'blas', nr: 2, k: 0.5 } }).hinter, 'musik:blas:2'); assert.equal(o('n1', null, 'anrufer').weg, 'telefon'); assert.equal(o('Leitstelle', null, 'lst').hinter, 'leitstelle');
  const gut = o('Wache 1').empfang; s.netz = 1; assert.ok(o('Wache 1').empfang < gut);
});
test('Ohne Web Worker bleibt es bei den Browserstimmen, der Motor kommt ohne Umgebung aus', async () => {
  await stimmen.waehle('voll'); assert.equal(stimmen.zustand, 'aus'); assert.equal(await stimmen.hole({ text: 'Hallo', von: 'x' }), null); assert.ok(PAKETE.voll.mb > PAKETE.piper.mb);
  assert.doesNotThrow(() => new Function(`return ${motor}`)); assert.ok(!/fetch\([^u]/.test(String(motor))); for (const k of ['stelle', 'menge', 'leitstelle', 'fahrt', 'mikro']) assert.ok(hinter[k].length > 1000, k);
});
