import test from 'node:test';
import assert from 'node:assert/strict';
import { ton, sprechtext, einreihen } from '../src/ui/ton.js';

test('Rufnamen und Zahlen', () => {
  assert.equal(sprechtext('1/44/1'), 'eins, vierundvierzig, eins');
  assert.equal(sprechtext('2/83-2'), 'zwo, dreiundachtzig, zwo');
  assert.equal(sprechtext('2 Verletzte'), 'zwo Verletzte');
  assert.equal(sprechtext('101 Personen, 25 Betten'), 'einhunderteins Personen, fünfundzwanzig Betten');
  assert.equal(sprechtext('um 14:05 Uhr'), 'um vierzehn Uhr fünf');
});

test('Abkürzungen', () => {
  assert.equal(sprechtext('RTW und NEF zum BHP'), 'R T W und N E F zum B H P');
  assert.equal(sprechtext('GW-San an EL: MANV'), 'G W San an Einsatzleitung: Mannf');
  assert.equal(sprechtext('SK I, SK II, SK III, SK 2'), 'S K eins, S K zwo, S K drei, S K zwo');
  assert.equal(sprechtext('ELW, HLF, LF, DLK, THW, KTW, LNA, OrgL'), 'E L W, H L F, L F, D L K, T H W, K T W, L N A, Org L');
  assert.equal(sprechtext('Elektro HELFER'), 'Elektro HELFER');
});

test('Warteschlange', () => {
  const q = [];
  for (const [n, prio] of [['a', 2], ['b', 1], ['c', 3], ['d', 2], ['e', 2]]) einreihen(q, { n, prio });
  assert.deepEqual(q.map((s) => s.n), ['a', 'c', 'd', 'e']);
  einreihen(q, { n: 'x', prio: 1, dringend: true });
  assert.deepEqual(q.map((s) => s.n), ['x', 'c', 'd', 'e']);
});

test('alle Methoden laufen in Node ohne Fehler', () => {
  for (const [name, f] of Object.entries(ton)) {
    if (typeof f === 'function') assert.doesNotThrow(() => f(), name);
  }
  assert.doesNotThrow(() => {
    ton.funk('RTW 1/83/1 kommen', { rolle: 'anrufer', dringend: true });
    ton.setzen({ an: false, lautstaerke: 7 });
    ton.stumm();
  });
  assert.equal(ton.einstellungen.lautstaerke, 1);
});
