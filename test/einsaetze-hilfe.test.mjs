import test from 'node:test';
import assert from 'node:assert/strict';
import { HILFE } from '../src/data/einsaetze-hilfe.js';
import { TYPEN } from '../src/data/fahrzeuge.js';

const erlaubt = (s) => new Set(s.split(' '));
const GRUPPE = new Set(['Brand', 'Technische Hilfe', 'CBRN', 'Polizeilage', 'Wasser', 'Unwetter', 'Betreuung', 'MANV']);
const ORT = erlaubt('gebaeude gross industrie schule platz bad strasse hauptstrasse autobahn gleis wald wasser acker sport bahnhof klinik bue baustelle tunnel');
const OBJEKTE = erlaubt('pkw1 pkw2 bus lkw baum truemmer traktor krad boot keins bueunfall zughalt bagger tierlaster');
const URSACHE = erlaubt('verkehr zug explosion brand einsturz cbrn gewalt panik');
const KANN = erlaubt('th leiter pumpen raeumen loeschen messen');

test('Pflichtfelder und erlaubte Werte', () => {
  for (const e of HILFE) {
    const wo = `${e.id} ${e.name}`;
    for (const k of ['id', 'name', 'gruppe', 'stichwort', 'ort', 'text']) assert.ok(typeof e[k] === 'string' && e[k], `${wo}: ${k}`);
    assert.match(e.id, /^h\d{3}$/, wo);
    assert.ok(GRUPPE.has(e.gruppe), `${wo}: gruppe`);
    assert.ok(ORT.has(e.ort), `${wo}: ort ${e.ort}`);
    assert.ok(e.gewicht > 0, `${wo}: gewicht`);
    assert.ok(e.anruf.length >= 2 && e.anruf.length <= 3 && e.anruf.every(Boolean), `${wo}: anruf`);
    assert.ok(e.aao.length && e.aao.every((t) => Object.hasOwn(TYPEN, t)), `${wo}: aao`);
    if (e.objekte) assert.ok(OBJEKTE.has(e.objekte), `${wo}: objekte`);
    if (e.ursache) assert.ok(URSACHE.has(e.ursache), `${wo}: ursache`);
    if (e.zeit) assert.ok(['tag', 'nacht'].includes(e.zeit), `${wo}: zeit`);
    if (e.wetter) assert.ok(['regen', 'sturm', 'schnee', 'heiter'].includes(e.wetter), `${wo}: wetter`);
    if (e.pat) assert.ok(e.ursache && Object.values(e.pat).some((n) => n > 0), `${wo}: pat/ursache`);
    else assert.ok(e.arbeit, `${wo}: ohne pat fehlt arbeit`);
    if (e.arbeit) {
      assert.ok(e.arbeit.name && e.arbeit.text && e.arbeit.sek >= 120 && e.arbeit.sek <= 2400, `${wo}: arbeit`);
      if (e.arbeit.kann) assert.ok(KANN.has(e.arbeit.kann) && e.aao.some((t) => TYPEN[t].kann.includes(e.arbeit.kann)), `${wo}: kein Fahrzeug kann ${e.arbeit.kann}`);
    }
    if (e.gruppe === 'Betreuung') assert.ok(e.betroffene > 0, `${wo}: betroffene`);
    if (e.gruppe === 'Betreuung') assert.ok(e.aao.includes('GWBT'), `${wo}: GWBT`);
  }
});

test('eindeutige ids und Namen, Mindestmenge', () => {
  assert.ok(HILFE.length >= 110);
  assert.equal(new Set(HILFE.map((e) => e.id)).size, HILFE.length);
  assert.equal(new Set(HILFE.map((e) => e.name)).size, HILFE.length);
});
