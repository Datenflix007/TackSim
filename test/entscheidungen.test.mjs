import test from 'node:test';
import assert from 'node:assert/strict';
import { ENTSCHEIDUNGEN as E } from '../src/data/entscheidungen.js';
import { TYPEN } from '../src/data/fahrzeuge.js';

const LAGER = ['pak', 'o2', 'verband', 'decken', 'wasser', 'sprit', 'essen', 'akku'];
const zahl = (x) => typeof x === 'number' && Number.isFinite(x);
const ganz = (x) => Number.isInteger(x) && x > 0;
const WIRKUNG = {
  lager: (a) => a.length === 2 && LAGER.includes(a[0]) && zahl(a[1]) && a[1] !== 0,
  alarm: (a) => a.length === 1 && Array.isArray(a[0]) && a[0].length > 0 && a[0].every((t) => Object.hasOwn(TYPEN, t)),
  tempo: (a) => a.length === 2 && a[0] >= 0.7 && a[0] <= 1.3 && ganz(a[1]),
  netz: (a) => a.length === 2 && Math.abs(a[0]) >= 0.05 && Math.abs(a[0]) <= 0.3 && ganz(a[1]),
  patienten: (a) => a.length === 1 && Object.keys(a[0]).length > 0 && Object.entries(a[0]).every(([k, n]) => ['1', '2', '3'].includes(k) && ganz(n)),
  verschlechtern: (a) => a.length === 1 && ganz(a[0]),
  stabilisieren: (a) => a.length === 1 && ganz(a[0]),
  belastung: (a) => a.length === 1 && zahl(a[0]) && Math.abs(a[0]) <= 100,
  vertrauen: (a) => a.length === 1 && zahl(a[0]),
  betroffene: (a) => a.length === 1 && Number.isInteger(a[0]),
};
const attrappe = (extra = {}) => ({ hat: () => false, gefahr: () => false, vorOrt: () => 0, offenePatienten: () => 0, medienlage: () => true, ...extra });

test('Schema', () => {
  assert.ok(E.length >= 90, `nur ${E.length}`);
  for (const e of E) {
    const m = e.id;
    assert.match(e.id, /^e\d{3}$/, m);
    assert.ok([1, 2, 3].includes(e.stufe), m);
    assert.match(e.stab, /^S[1-6]$/, m);
    assert.ok(e.phase.length === 2 && e.phase[0] >= 0 && e.phase[0] < e.phase[1], m);
    assert.ok(e.gewicht >= 0.2 && e.gewicht <= 3, m);
    assert.equal(typeof e.wenn, 'function', m);
    assert.ok(e.von && e.titel && e.text, m);
    assert.ok(e.titel.length <= 28, `${m} Titel zu lang: ${e.titel}`);
    assert.ok(e.frist >= 90 && e.frist <= 240, m);
    assert.ok(e.optionen.length >= 3 && e.optionen.length <= 4, m);
    for (const o of e.optionen) {
      assert.ok(o.text && o.text.length <= 80, `${m} Optionstext: ${o.text}`);
      assert.ok(o.funk, m);
      assert.ok(Number.isInteger(o.lob) && o.lob >= -3 && o.lob <= 3, m);
      assert.ok(Array.isArray(o.wirkung) && o.wirkung.length <= 3, m);
      if (o.folge !== undefined) assert.ok(o.folge && o.folge.length <= 140, `${m} folge: ${o.folge}`);
    }
    for (const t of [e.titel, e.text, ...e.optionen.flatMap((o) => [o.text, o.funk, o.folge || ''])]) assert.doesNotMatch(t, /[–—]| - /, `${m}: ${t}`);
  }
});
test('ids und Titel eindeutig', () => {
  assert.equal(new Set(E.map((e) => e.id)).size, E.length);
  assert.equal(new Set(E.map((e) => e.titel)).size, E.length);
});
test('Wirkungen gültig', () => {
  for (const e of E) for (const o of e.optionen) for (const [name, ...a] of o.wirkung) {
    assert.ok(Object.hasOwn(WIRKUNG, name), `${e.id}: ${name}`);
    assert.ok(WIRKUNG[name](a), `${e.id}: ${name} ${JSON.stringify(a)}`);
  }
});
test('standard und lob', () => {
  for (const e of E) {
    assert.ok(Number.isInteger(e.standard) && e.optionen[e.standard], e.id);
    const lob = e.optionen.map((o) => o.lob);
    assert.ok(lob[e.standard] < Math.max(...lob), `${e.id}: standard ist die beste Option`);
    assert.ok(lob.some((x) => x > 0) && lob.some((x) => x <= 0), e.id);
  }
});
test('wenn() verträgt Minimalobjekte', () => {
  const faelle = [
    [attrappe(), {}],
    [attrappe({ lager: {} }), { gruppe: 'Brand' }],
    [attrappe({ veranst: null, wetter: 'hitze', dunkel: 1 }), { manv: true, nPat: 20, nKraefte: 20, betroffene: 50 }],
    [attrappe({ veranst: {}, hat: () => true, gefahr: () => true, vorOrt: () => 3, offenePatienten: () => 5 }), { gruppe: 'CBRN' }],
  ];
  for (const e of E) for (const [s, l] of faelle) assert.equal(typeof e.wenn(s, l), 'boolean', e.id);
});
test('Verteilung', () => {
  for (let i = 1; i <= 6; i++) assert.ok(E.filter((e) => e.stab === 'S' + i).length >= 12, 'S' + i);
  const v = E.filter((e) => e.wenn(attrappe({ veranst: {}, wetter: 'hitze', dunkel: 1 }), {}) && !e.wenn(attrappe({ veranst: null, wetter: 'hitze', dunkel: 1 }), {}));
  assert.ok(v.length >= 10, `Veranstaltung: ${v.length}`);
});
