import { test } from 'node:test';
import assert from 'node:assert/strict';
import { TRAUMA, SANDIENST, RETTUNGSDIENST } from '../src/data/faelle.js';
import { RETTUNGSDIENST2, SANDIENST2 } from '../src/data/faelle2.js';

const NEU = [...RETTUNGSDIENST2, ...SANDIENST2];
const ALT = [...TRAUMA, ...SANDIENST, ...RETTUNGSDIENST];

test('Mindestmengen', () => {
  assert.ok(RETTUNGSDIENST2.length >= 110, `RD: ${RETTUNGSDIENST2.length}`);
  assert.ok(SANDIENST2.length >= 34, `SanD: ${SANDIENST2.length}`);
});

test('Pflichtfelder, Versorgung und Anruf', () => {
  const felder = Object.keys(RETTUNGSDIENST[0]).sort();
  for (const f of NEU) {
    assert.deepEqual(Object.keys(f).sort(), felder, f.id);
    for (const k of ['id', 'titel', 'beschreibung', 'tipp']) assert.ok(f[k], `${f.id} ${k}`);
    assert.ok([1, 2, 3].includes(f.sk), f.id);
    assert.ok(f.massnahmen.length && f.ort.length && f.dauer > 0 && f.verfall >= 0, f.id);
    assert.ok(['vorort', 'uhs', 'rtw', 'rtw+nef'].includes(f.versorgung), f.id);
    if (f.sk === 1) assert.equal(f.versorgung, 'rtw+nef', f.id);
    for (const v of Object.values(f.vital)) assert.ok(Number.isFinite(v), f.id);
    assert.equal(typeof f.anruf, 'function', f.id);
    const text = f.anruf('Stand Süd');
    assert.equal(typeof text, 'string', f.id);
    assert.ok(text.length > 10, f.id);
  }
  for (const f of SANDIENST2) assert.ok(f.anruf('Stand Süd').includes('Stand Süd'), f.id);
});

test('ids, Titel und Anrufe eindeutig', () => {
  assert.ok(RETTUNGSDIENST2.every((f) => /^r\d{3}$/.test(f.id)));
  assert.ok(SANDIENST2.every((f) => /^s\d{3}$/.test(f.id)));
  const alle = [...ALT, ...NEU];
  assert.equal(new Set(alle.map((f) => f.id)).size, alle.length);
  const titel = new Set(ALT.map((f) => f.titel));
  for (const f of NEU) { assert.ok(!titel.has(f.titel), `${f.id} ${f.titel}`); titel.add(f.titel); }
  const anrufe = [...SANDIENST, ...RETTUNGSDIENST, ...NEU].map((f) => f.anruf('X'));
  assert.equal(new Set(anrufe).size, anrufe.length);
});
