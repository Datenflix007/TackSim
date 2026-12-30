import { test } from 'node:test'; import assert from 'node:assert/strict';
import { kartenprompt } from '../src/data/kartenprompt.js'; import { TYPEN } from '../src/data/fahrzeuge.js'; import { REPO } from '../src/projekt.js'; import { projektion } from '../src/karte/geo.js';
import * as osm from '../src/karte/osm.js'; import * as editor from '../src/ui/editor.js'; import * as spiel from '../src/sim/spiel.js';
test('Kartenprompt nennt alle Fahrzeugtypen der vier Dienste und das eigene Repository', () => {
  const p = kartenprompt(); for (const [k, T] of Object.entries(TYPEN)) assert.equal(p.includes(`${k} (${T.name})`), T.org !== 'ext', k); assert.ok(p.includes(`https://github.com/${REPO}`)); assert.ok(!/undefined|\[object/.test(p));
});
test('Kartenprompt übernimmt Angaben und kennzeichnet leere Felder', () => {
  const p = kartenprompt({ gebiet: ' Jena ', wuensche: 'Kahla: 1 RTW' }); assert.match(p, /^Gebiet: Jena$/m); assert.match(p, /Wünsche: Kahla: 1 RTW$/m); assert.match(kartenprompt({ gebiet: '  ' }), /Gebiet: \(nicht angegeben/);
});
test('Im Kartenprompt genannte Funktionen und die Umrechnung stimmen mit dem Code überein', () => {
  const p = kartenprompt(); for (const [M, n] of [[osm, 'abfrage'], [osm, 'wandle'], [editor, 'pruefeKarte'], [spiel, 'starteFrei']]) { assert.ok(p.includes(n + '(')); assert.equal(typeof M[n], 'function'); }
  const u = { lat: 50.9125, lon: 11.5975 }, b = (g) => g * Math.PI / 180, R = 6378137, k = Math.cos(b(u.lat)), M = (g) => R * Math.log(Math.tan(Math.PI / 4 + b(g) / 2)), [x, y] = projektion(u).zu(50.95, 11.61); assert.ok(Math.abs(x - b(11.61 - u.lon) * R * k) < 0.01 && Math.abs(y + (M(50.95) - M(u.lat)) * k) < 0.01); assert.ok(y < 0);
});
