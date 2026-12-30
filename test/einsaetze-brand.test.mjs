import test from 'node:test';
import assert from 'node:assert/strict';
import { BRAND } from '../src/data/einsaetze-brand.js';
import { TYPEN } from '../src/data/fahrzeuge.js';

const liste = (s) => s.split('|');
const GRUPPE = liste('Brand|CBRN');
const ORT = liste('gebaeude|gross|industrie|schule|platz|bad|strasse|hauptstrasse|autobahn|gleis|wald|wasser|acker|sport|bahnhof|klinik');
const OBJEKTE = liste('pkw1|pkw2|bus|lkw|baum|truemmer|traktor|krad|boot|keins|stall|scheune|strohmiete|maehdrescher');
const URSACHE = liste('verkehr|zug|explosion|brand|einsturz|cbrn|gewalt|panik');
const KANN = liste('th|leiter|pumpen|raeumen|loeschen|messen');
const zw = (x, a, b, m) => assert.ok(x >= a && x <= b, `${m}: ${x} nicht in ${a}..${b}`);

test('Mindestmenge und Eindeutigkeit', () => {
  assert.ok(BRAND.length >= 95);
  assert.ok(BRAND.filter((e) => e.gruppe === 'Brand').length >= 75);
  assert.ok(BRAND.filter((e) => e.gruppe === 'CBRN').length >= 20);
  assert.equal(new Set(BRAND.map((e) => e.id)).size, BRAND.length);
  assert.equal(new Set(BRAND.map((e) => e.name)).size, BRAND.length);
});

test('Felder und erlaubte Werte', () => {
  for (const e of BRAND) {
    const m = `${e.id} ${e.name}`;
    assert.match(e.id, /^b\d{3}$/, m);
    for (const f of ['name', 'stichwort', 'text']) assert.ok(typeof e[f] === 'string' && e[f], `${m}: ${f}`);
    assert.ok(GRUPPE.includes(e.gruppe), m);
    assert.ok(ORT.includes(e.ort), `${m}: ort`);
    assert.ok(e.aao.length && e.aao.every((t) => TYPEN[t]), `${m}: aao`);
    assert.ok(e.anruf.length >= 2 && e.anruf.length <= 3 && e.anruf.every(Boolean), `${m}: anruf`);
    assert.ok(e.gewicht > 0, m);
    if (e.objekte) assert.ok(OBJEKTE.includes(e.objekte), `${m}: objekte`);
    if (e.ursache) assert.ok(URSACHE.includes(e.ursache), `${m}: ursache`);
    if (e.zeit) assert.ok(['tag', 'nacht'].includes(e.zeit), m);
    if (e.wetter) assert.ok(liste('regen|sturm|schnee|heiter').includes(e.wetter), m);
    if (e.pat) {
      assert.ok(e.ursache, `${m}: pat ohne ursache`);
      assert.deepEqual(Object.keys(e.pat), ['1', '2', '3', '4', '5'], m);
    }
    assert.ok(e.feuer || e.gas || e.pat || e.arbeit, `${m}: nichts zu tun`);
    if (e.arbeit) {
      assert.ok(e.arbeit.name && e.arbeit.text, m);
      zw(e.arbeit.sek, 120, 2400, m);
      if (e.arbeit.kann) assert.ok(KANN.includes(e.arbeit.kann), `${m}: kann`);
    }
    if (e.feuer) {
      zw(e.feuer.n, 1, 9, m); zw(e.feuer.i, 20, 70, m); zw(e.feuer.max, 3, 30, m);
      if (e.feuer.wachs) zw(e.feuer.wachs, 0.06, 0.14, m);
    }
    if (e.gas) {
      zw(e.gas.staerke, 15, 60, m);
      assert.ok(e.gas.stoff && e.gas.un && e.gas.kemler && e.kontam && e.abstand === 90, `${m}: gas`);
    }
  }
});
