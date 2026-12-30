// Umland einer eigenen Karte: echte Wachen und Kliniken rund um den Ausschnitt, Nachbarleitstellen und eine Mindestzahl
// an Kraeften, damit das Einsatzaufkommen zu bewaeltigen ist. Reichweiten, Staerken und Fahrzeiten sind Annahmen.
import { flaeche } from './geo.js';
import { Graph } from './graph.js';
import { KREISE } from '../data/orte-deutschland.js';
const entf = (a, b) => { const k = Math.cos((a.lat + b.lat) / 2 * Math.PI / 180); return Math.hypot((a.lat - b.lat) * 111.2, (a.lon - b.lon) * 111.32 * k); };
export const umlandAbfrage = ({ lat, lon }, km = 28) => { const u = `(around:${Math.round(km * 1000)},${lat.toFixed(5)},${lon.toFixed(5)})`; return `[out:json][timeout:60];(nwr["amenity"~"^(fire_station|hospital)$"]["name"]${u};nwr["emergency"="ambulance_station"]${u};);out tags center qt;`; };
/** Einwohner: aus der Ortsliste oder geschaetzt aus der Grundflaeche der Wohnhaeuser */
export const einwohner = (k) => { const n = Math.round(k.gebaeude.reduce((s, g) => s + (g.typ === 'wohn' ? Math.min(500, flaeche(g.pkt)) : 0), 0) / 38); return Math.max(n, Math.min(k.einwohner || 0, n * 2.5)); };
/** Bettenzahl, wenn OSM keine nennt. Annahme nach dem Namen */
export const betten = (t) => { const b = Math.max(80, Math.min(1500, +t.beds || (/universit/i.test(t.name || '') ? 1100 : /klinikum|kliniken/i.test(t.name || '') ? 450 : 220))); return { 1: Math.max(2, Math.round(b / 80)), 2: Math.max(4, Math.round(b / 40)), 3: Math.max(10, Math.round(b / 18)) }; };
/** Haeuser ohne Notaufnahme */
export const KEINAKUT = /reha|psychiatr|psychosomat|tagesklinik|kurklinik|fachklinik|fachkrankenhaus|\bmvz\b|d-arzt|moritz klinik|geriatr|ambulanz|hospiz|gesundheitszentrum|pflege/i;
const FUELL = /^(freiwillige|feuerwehr|ff|gerätehaus|feuerwache|feuerwehrhaus|rettungswache|zentrale|aussenstelle|außenstelle|drk|asb|johanniter|malteser|juh|mhd|ot|ortsteil|ortsfeuerwehr|wache|der|stadt|in|und|e\.?|v\.?)$/i;
const ortAus = (t, name) => t['addr:city'] && !/^(DRK|ASB)/.test(t['addr:city']) ? t['addr:city'] : name.split(/[ ,()]+/).filter((q) => q && !FUELL.test(q) && !/\d/.test(q)).at(-1) || 'Umland';
const stufe = (e, je, min, max) => Math.max(min, Math.min(max, Math.ceil(e / je)));
/** Mindestbestand fuer das Kartengebiet */
export const mindest = (e) => ({ fw: { ELW1: 1, HLF20: stufe(e, 22000, 2, 5), LF20: stufe(e, 25000, 2, 5), DLK: stufe(e, 60000, 1, 3), RW: 1, TLF: 1, WLF_MANV: 1 }, rd: { RTW: stufe(e, 7500, 4, 14), NEF: stufe(e, 25000, 2, 5), KTW: stufe(e, 18000, 2, 6) }, hiorg: { GWSAN: 1, KTWB: 2, MTWSAN: 1, GWBT: 1, ELWSAN: 1 }, thw: { MTWTHW: 1, GKW: 1, NEA: 1 }, pol: { FUSTW: stufe(e, 9000, 4, 12), GRUKW: 1 } });
/** Fehlende Fahrzeuge gleichmaessig auf die Wachen der Karte verteilen */
export function mindestKraefte(k, rufname) {
  const M = mindest(einwohner(k)); let neu = 0; for (const [typ, soll] of Object.entries(M)) { const W = k.wachen.filter((w) => w.typ === typ && !w.extern); if (!W.length) continue; for (const [t, n] of Object.entries(soll)) { let da = W.reduce((s, w) => s + w.fahrzeuge.filter((f) => f.typ === t).length, 0); while (da < n) { const [w, i] = W.map((q, j) => [q, j]).sort((a, b) => a[0].fahrzeuge.filter((f) => f.typ === t).length - b[0].fahrzeuge.filter((f) => f.typ === t).length || a[0].fahrzeuge.length - b[0].fahrzeuge.length || a[1] - b[1])[0], z = {}; for (const f of w.fahrzeuge) z[f.typ] = (z[f.typ] || 0) + 1; w.fahrzeuge.push({ typ: t, ruf: rufname(typ, k.name, i + 1, t, z) }); da++; neu++; } } } return neu;
}
/** Echte Wachen und Kliniken ausserhalb des Ausschnitts als auswaertige Kraefte am Kartenrand */
export function setzeUmland(k, osm, box, rufname) {
  const [x0, y0, x1, y1] = k.grenzen, mx = (x0 + x1) / 2, my = (y0 + y1) / 2, m = { lat: (box.s + box.n) / 2, lon: (box.w + box.e) / 2 }, g = new Graph(k.strassen), kx = Math.cos(m.lat * Math.PI / 180);
  const L = (osm?.elements || []).map((o) => ({ t: o.tags || {}, lat: o.lat ?? o.center?.lat, lon: o.lon ?? o.center?.lon })).filter((o) => Number.isFinite(o.lat) && Number.isFinite(o.lon) && !(o.lat > box.s && o.lat < box.n && o.lon > box.w && o.lon < box.e)).map((o) => ({ ...o, km: entf(o, m) })).sort((a, b) => a.km - b.km);
  const rand = (o) => { const dx = (o.lon - m.lon) * kx, dy = -(o.lat - m.lat), f = 0.49 / Math.max(Math.abs(dx) / (x1 - x0), Math.abs(dy) / (y1 - y0), 1e-9), q = g.fang(mx + dx * f, my + dy * f); return q ? [Math.round(q.x), Math.round(q.y)] : [Math.round(mx), Math.round(my)]; }; const zeit = (km, v) => Math.round(Math.max(0, km - (x1 - x0) / 2000) * 1300 / v);
  const eindeutig = (A, n) => { const da = []; for (const o of A) if (!da.some((q) => q.t.name === o.t.name || entf(q, o) < 0.3)) { da.push(o); if (da.length >= n) break; } return da; }; const setze = (id, typ, o, name, vor, T) => { const [x, y] = rand(o), z = {}, ort = ortAus(o.t, name), nr = k.wachen.filter((w) => w.typ === typ).length + 1; k.wachen.push({ id, typ, name, x, y, extern: true, verzug: vor + zeit(o.km, 22), km: Math.round(o.km), fahrzeuge: T.map((t) => ({ typ: t, ruf: rufname(t === 'LNA' || t === 'ORGL' ? 'rd' : typ, ort, nr, t, z) })) }); };
  const rd = eindeutig(L.filter((o) => o.t.emergency === 'ambulance_station'), 4), fw = eindeutig(L.filter((o) => o.t.amenity === 'fire_station' && !/werk(s)?feuerwehr/i.test(o.t.name)), 5), kl = eindeutig(L.filter((o) => o.t.amenity === 'hospital' && !KEINAKUT.test(o.t.name || '')), 5);
  rd.forEach((o, i) => setze(i ? 'umr' + i : 'nw', 'rd', o, o.t.name || `Rettungswache ${o.t['addr:city'] || 'Umland'}`, 90, i ? ['RTW', 'RTW', ...(i === 1 ? ['NEF'] : ['KTW'])] : ['RTW', 'RTW', 'NEF', 'KTW', 'LNA', 'ORGL']));
  fw.forEach((o, i) => setze(i ? 'umf' + i : 'fwx1', 'fw', o, o.t.name, 260, i ? [['HLF20', 'LF20'], ['LF20', 'TLF'], ['LF10', 'MTW'], ['LF10', 'TSFW']][i - 1] : ['HLF20', 'LF20', 'LF20', 'DLK', 'GWG', 'DEKONP', 'ERKKW', 'WLF_MANV', 'ELW2']));
  kl.forEach((o, i) => { const [x, y] = rand(o); k.kliniken.push({ id: 'kx' + (i + 1), name: o.t.name, x, y, extern: true, km: Math.round(o.km), fahrzeit: 60 + zeit(o.km, 20), betten: betten(o.t) }); }); return { rd: rd.length, fw: fw.length, kliniken: kl.length };
}
/** Leitstellen der angrenzenden Kreise. Als Entfernung zaehlt die Mitte des Kreises, wirkliche Leitstellenbereiche koennen abweichen */
export function setzeLeitstellen(k, m, ags) {
  const K = KREISE.map((q) => ({ ...q, km: entf(q, m) })).sort((a, b) => a.km - b.km), eigen = ags || K[0]?.ags; const kx = Math.cos(m.lat * Math.PI / 180); k.leitstellen = K.filter((q) => q.ags !== eigen).slice(0, 6).map((q) => ({ name: `Leitstelle ${q.name}`, rx: Math.round((q.lon - m.lon) * kx * 1000) / 1000, ry: Math.round(-(q.lat - m.lat) * 1000) / 1000, km: Math.max(8, Math.round(q.km)), groesse: q.stadt ? 1.15 : 1 })); return k.leitstellen;
}
