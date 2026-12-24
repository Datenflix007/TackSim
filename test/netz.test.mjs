import test from 'node:test'; import assert from 'node:assert';
import karte from '../src/data/auenstadt.js';
import { starteSzenario } from '../src/sim/spiel.js';
import { Sender, baueSpiegel, fuehreBefehlAus } from '../src/netz/abgleich.js';
import { packe, Auspacker, pruefeZugang, neuerCode, pruefeCode } from '../src/netz/kanal.js';
import { BEFEHLE } from '../src/sim/bedienung.js';
const ueber = async (o) => { const a = new Auspacker(); let r; for (const p of await packe(o)) r = await a.nimm(JSON.parse(JSON.stringify(p))) ?? r; return r; };
test('Spiegel folgt der Leitung und bleibt gleich', async () => {
  const s = starteSzenario(karte, 'zug', { seed: 5 }); const l = Object.values(s.L)[0]; s.alarmiere(s.vorschlag(l.aao, l.id).ids, l.id); for (let i = 0; i < 700; i++) s.schritt(0.5);
  const sd = new Sender(s); sd.unterschied(1); const befehle = []; const sp = baueSpiegel(karte, await ueber(sd.voll()), (b, a) => befehle.push([b, a])); let gross = 0;
  for (let r = 0; r < 60; r++) { for (let i = 0; i < 20; i++) s.schritt(0.5); if (r === 5) s.errichte('pa', l.x + 70, l.y + 60); if (r === 20) s.errichte('rmhp', l.x - 150, l.y + 90); const d = sd.unterschied(5); gross = Math.max(gross, JSON.stringify(d).length); sp.uebernimm_(await ueber(d)); for (let k = 0; k < 40; k++) sp.schritt(0.1); }
  assert.deepEqual(Object.keys(sp.F).sort(), Object.keys(s.F).sort()); assert.deepEqual(Object.keys(sp.S), Object.keys(s.S)); for (const id in s.F) { assert.equal(sp.F[id].status, s.F[id].status); assert.ok(Math.hypot(sp.F[id].x - s.F[id].x, sp.F[id].y - s.F[id].y) < 3, 'Position ' + s.F[id].ruf); } for (const id in s.P) assert.equal(sp.P[id].sk, s.P[id].sk); assert.deepEqual(sp.zaehle(), s.zaehle()); assert.equal(sp.anfragen.length, s.anfragen.length); assert.ok(gross < 90000, 'Paket ' + gross);
  sp.einruecken('f1'); sp.errichte('br', 1, 2); assert.deepEqual(befehle, [['einruecken', ['f1']], ['errichte', ['br', 1, 2]]]);
});
test('Befehle werden nach Rolle geprüft', () => {
  const s = starteSzenario(karte, 'zug', { seed: 5 }); const l = Object.values(s.L)[0]; for (const b in BEFEHLE) assert.equal(typeof s[b], 'function', b); const fw = s.verfuegbar('HLF20')[0], rd = s.verfuegbar('RTW')[0];
  assert.equal(fuehreBefehlAus(s, 'rd', 'alarmiere', [[fw.id], l.id]), 'nicht dein Fachdienst'); assert.equal(fw.lage, null); fuehreBefehlAus(s, 'rd', 'alarmiere', [[rd.id], l.id]); assert.equal(rd.lage, l.id); assert.equal(fuehreBefehlAus(s, 'el', 'fuehreAus', [{}]), 'unbekannt'); assert.equal(fuehreBefehlAus(s, 'el', 'constructor', []), 'unbekannt'); assert.equal(fuehreBefehlAus(s, 'zu', 'errichte', ['pa', 0, 0]), 'nur Zuschauen'); assert.equal(fuehreBefehlAus(s, 'fw', 'zufallslage', []), 'nur für die Einsatzleitung');
});
test('Große Nachrichten werden gestückelt', async () => { const o = { a: Array.from({ length: 30000 }, (_, i) => Math.sin(i) + 'x' + i) }; const p = await packe(o); assert.ok(p.length > 1); assert.ok(p.every((q) => JSON.stringify(q).length < 100000)); assert.deepEqual(await ueber(o), o); });
test('Zugang und Code', () => { assert.throws(() => pruefeZugang({ url: 'http://boese.example', key: 'x'.repeat(30) })); assert.throws(() => pruefeZugang({ url: 'https://a.supabase.co', key: 'sb_secret_' + 'x'.repeat(30) }), /geheime/); const jwt = 'a.' + btoa(JSON.stringify({ role: 'service_role' })) + '.b'; assert.throws(() => pruefeZugang({ url: 'https://a.supabase.co', key: jwt }), /geheime/); assert.equal(pruefeZugang({ url: 'https://a.supabase.co/', key: 'sb_publishable_abcdefgh' }).url, 'https://a.supabase.co'); assert.match(neuerCode(), /^[A-Z2-9]{6}$/); assert.equal(pruefeCode(' ab-c 123 '), 'ABC123'); });
