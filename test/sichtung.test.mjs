import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SK, mstart } from '../src/sim/sichtung.js';
import { TRAUMA, SANDIENST, RETTUNGSDIENST, VORNAMEN_M, VORNAMEN_W, NACHNAMEN, faelleFuer } from '../src/data/faelle.js';

const basis = {
  gehfaehig: false, atmung: true, atmungNachFreimachen: true, af: 18, radialis: true, rekap: 1.5,
  spritzendeBlutung: false, befolgtAnweisungen: true, stridor: false, toedlicheVerletzung: false,
};
const sk = (o) => mstart({ ...basis, ...o }).sk;
const URSACHEN = ['verkehr', 'zug', 'explosion', 'brand', 'einsturz', 'cbrn', 'gewalt', 'panik'];

test('mSTaRT-Pfade', () => {
  assert.equal(sk({}), 2);
  assert.equal(sk({ gehfaehig: true, spritzendeBlutung: true }), 3);
  assert.equal(sk({ toedlicheVerletzung: true, atmung: false }), 4);
  assert.equal(sk({ atmung: false, atmungNachFreimachen: false }), 5);
  assert.equal(sk({ atmung: false, atmungNachFreimachen: true }), 1);
  assert.equal(sk({ af: 31 }), 1);
  assert.equal(sk({ af: 9 }), 1);
  assert.equal(sk({ af: 30 }), 2);
  assert.equal(sk({ af: 10 }), 2);
  assert.equal(sk({ spritzendeBlutung: true }), 1);
  assert.equal(sk({ radialis: false }), 1);
  assert.equal(sk({ rekap: 2.1 }), 1);
  assert.equal(sk({ rekap: 2 }), 2);
  assert.equal(sk({ befolgtAnweisungen: false }), 1);
  assert.equal(sk({ stridor: true }), 1);
});

test('mSTaRT-Schritte', () => {
  const r = mstart({ ...basis, spritzendeBlutung: true });
  for (const s of r.schritte) assert.ok(s.frage && s.antwort);
  assert.match(r.schritte.at(-1).ergebnis, /Tourniquet/);
  assert.ok(r.schritte.slice(0, -1).every((s) => !s.ergebnis));
});

test('SK-Tabelle vollständig', () => {
  for (const k of [0, 1, 2, 3, 4, 5]) for (const f of ['kurz', 'name', 'farbe', 'text', 'konsequenz']) assert.ok(SK[k][f], `${k}.${f}`);
});

function pruefeFall(f) {
  assert.ok(f.id && f.titel && f.beschreibung, f.id);
  assert.ok([1, 2, 3, 4, 5].includes(f.sk), f.id);
  assert.deepEqual(Object.keys(f.befund).sort(), Object.keys(basis).sort(), f.id);
  for (const k of Object.keys(basis)) assert.equal(typeof f.befund[k], typeof basis[k], `${f.id}.${k}`);
  for (const k of ['puls', 'rrsys', 'spo2', 'gcs']) assert.ok(Number.isFinite(f.vital[k]), `${f.id}.${k}`);
  assert.ok(f.vital.gcs >= 3 && f.vital.gcs <= 15, f.id);
  assert.ok(f.vital.spo2 >= 0 && f.vital.spo2 <= 100, f.id);
  assert.ok(f.ursachen.every((u) => URSACHEN.includes(u)), f.id);
  assert.ok(f.massnahmen.length >= 2 && f.massnahmen.length <= 4 && f.massnahmen.every(Boolean), f.id);
  assert.ok(f.verfall >= 0 && f.verfall <= 4, f.id);
}

test('TRAUMA: Felder, mSTaRT-Konsistenz, Verfall', () => {
  const bereich = { 1: [1.2, 3], 2: [0.2, 0.5], 3: [0, 0.05], 4: [2, 4], 5: [0, 0] };
  for (const f of TRAUMA) {
    pruefeFall(f);
    assert.equal(mstart(f.befund).sk, f.sk, `${f.id} ${f.titel}`);
    assert.ok(f.ursachen.length, f.id);
    assert.ok(f.verfall >= bereich[f.sk][0] && f.verfall <= bereich[f.sk][1], `${f.id} verfall`);
    // Vitalwerte passend zum Befund
    if (f.sk !== 5) {
      if (!f.befund.befolgtAnweisungen) assert.ok(f.vital.gcs <= 13, `${f.id} gcs`);
      else assert.ok(f.vital.gcs >= 14, `${f.id} gcs`);
      if (!f.befund.radialis) assert.ok(f.vital.rrsys <= 85, `${f.id} rr`);
      else assert.ok(f.vital.rrsys >= 80, `${f.id} rr`);
    }
  }
});

test('TRAUMA: Mindestmengen', () => {
  assert.ok(TRAUMA.length >= 60, `${TRAUMA.length}`);
  for (const [k, n] of [[1, 18], [2, 18], [3, 18], [4, 3], [5, 3]]) assert.ok(TRAUMA.filter((f) => f.sk === k).length >= n, `SK${k}`);
  for (const u of URSACHEN) for (const k of [1, 2, 3]) assert.ok(faelleFuer(u, k).length >= 4, `${u} SK${k}: ${faelleFuer(u, k).length}`);
});

test('SANDIENST und RETTUNGSDIENST', () => {
  assert.ok(SANDIENST.length >= 45);
  assert.ok(RETTUNGSDIENST.length >= 25);
  const orteS = ['stand', 'buehne', 'festzelt', 'fahrgeschaeft', 'wiese', 'eingang', 'backstage'];
  const orteR = ['wohnung', 'strasse', 'schule', 'betrieb', 'sport'];
  for (const [liste, orte] of [[SANDIENST, orteS], [RETTUNGSDIENST, orteR]]) {
    for (const f of liste) {
      pruefeFall(f);
      assert.ok(f.ort.length && f.ort.every((o) => orte.includes(o)), `${f.id} ort`);
      const text = f.anruf('Stand Testbude');
      assert.ok(typeof text === 'string' && text.length > 10, f.id);
      assert.ok(['vorort', 'uhs', 'rtw', 'rtw+nef'].includes(f.versorgung), f.id);
      assert.ok(f.dauer >= 120 && f.dauer <= 1500, f.id);
      assert.ok(f.tipp, f.id);
    }
  }
});

test('ids eindeutig, Namen', () => {
  const ids = [...TRAUMA, ...SANDIENST, ...RETTUNGSDIENST].map((f) => f.id);
  assert.equal(new Set(ids).size, ids.length);
  for (const l of [VORNAMEN_M, VORNAMEN_W, NACHNAMEN]) {
    assert.equal(l.length, 60);
    assert.equal(new Set(l).size, 60);
  }
});
