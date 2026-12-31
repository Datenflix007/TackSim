// Wo steht, wer gerade spricht? Daraus folgen Klangweg, Empfang und Hintergrund. Ein Hintergrund kommt nur, wenn es am Ort einen
// Grund dafuer gibt. Rein rechnend, die Schwellen sind Annahmen.
import { aufStrecke } from '../karte/geo.js'; import { hornArt } from './klangbild.js';
const nah = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const imTunnel = (k, o) => (k?.strassen || []).some((s) => s.tunnel && s.pkt.some((p, i) => i && aufStrecke(o.x, o.y, s.pkt[i - 1], p)[3] < 9));
/** Ergebnis: { weg: funk|telefon|maske, empfang 0-100, hinter: Name oder '', horn: '' | presslufthorn | martinhorn, laut 0-1 } */
export function sprechort(sim, q) {
  const e = ort_(sim, q), b = q?.m?.besser || 0; if (!b) return e; // auf Nachfrage: ruhiger Platz, guter Empfang, beim zweiten Mal fast ohne Filter
  return { ...e, weg: e.weg === 'maske' ? 'funk' : e.weg, empfang: 100, hinter: b > 1 ? '' : e.hinter, horn: '', laut: Math.min(0.3, e.laut * 0.5), filter: b > 1 ? 0.4 : 0.75 };
}
function ort_(sim, { von = '', rolle = 'einheit', m = null } = {}) {
  const l = m?.lage && sim.L?.[m.lage], voll = Math.min(1, Math.max(0, sim.netz || 0)), empfang = Math.round(voll < 0.4 ? 98 : 98 - (voll - 0.4) * 55);
  if (rolle === 'anrufer') { const a = (sim.anrufe || []).find((q) => q.id === von), q = l || sim.L?.[a?.lage], viele = q && (q.manv || (q.betroffene || 0) > 8 || /markt|platz|bahnhof|stadion|schule|festival|fest\b/i.test(`${q.ort} ${q.titel}`)); return { weg: 'telefon', empfang: 99, hinter: viele ? 'menge' : '', horn: '', laut: 0.5 }; }
  if (rolle === 'lst' || von === 'Leitstelle') return { weg: 'funk', empfang: 100, hinter: 'leitstelle', horn: '', laut: 0.35 };
  const f = Object.values(sim.F || {}).find((q) => q.ruf === von), t = !f && Object.values(sim.T || {}).find((q) => q.name === von), fz = f || (t?.im && sim.F[t.fz]) || null, o = fz || t, e = { weg: 'funk', empfang, hinter: '', horn: '', laut: 0.5 };
  if (o && sim.karte && imTunnel(sim.karte, o)) e.empfang = Math.max(52, e.empfang - 35);
  if (m?.musik) return { ...e, hinter: `musik:${m.musik.stil}:${m.musik.nr}`, laut: 0.4 + 0.5 * m.musik.k };
  if (fz && [3, 7].includes(fz.status) && fz.weg) { const an = (fz.signal ?? 3) === 3 && !fz.defekt; return { ...e, hinter: 'fahrt', horn: an ? hornArt(fz.typ) : '', laut: an ? 0.7 : 0.45 }; }
  if (t && !t.im && t.art === 'fw' && Object.values(sim.G || {}).some((q) => q.typ === 'feuer' && !q.aus && q.lage === t.lage && (q.zellen || [q]).some((z) => nah(z, t) < 12))) return { ...e, weg: 'maske', empfang: Math.max(60, e.empfang - 14), hinter: 'mikro', laut: 0.5 };
  const ort = o ? sim.L?.[o.lage] : l; if (ort && ort.eintreffen && ort.status !== 'beendet' && (rolle === 'el' || !fz || fz.status === 4)) { const n = Object.values(sim.F || {}).filter((q) => q.lage === ort.id && q.status === 4).length; if (n > 2) return { ...e, hinter: 'stelle', laut: Math.min(0.65, 0.4 + n * 0.02) }; if (t && !t.im) return { ...e, hinter: 'mikro', laut: 0.4 }; }
  return e;
}
