// Ortsliste fuer den Kartenimport: alle Kreise, kreisfreien Staedte und Gemeinden Deutschlands mit Lage und Ausdehnung.
// Aufruf: node tools/orte.mjs <Ordner>. Der Ordner enthaelt je Land die Overpass-Antwort (TH.json, ST.json, …) auf:
//   area["ISO3166-2"="DE-TH"][admin_level=4]->.a; rel(area.a)[boundary=administrative][admin_level~"^(6|8)$"][name]; out tags bb;
// Quelle: © OpenStreetMap-Mitwirkende, ODbL.
import { readFileSync, readdirSync, writeFileSync } from 'node:fs'; import { join } from 'node:path';
const LAND = { '01': 'Schleswig-Holstein', '02': 'Hamburg', '03': 'Niedersachsen', '04': 'Bremen', '05': 'Nordrhein-Westfalen', '06': 'Hessen', '07': 'Rheinland-Pfalz', '08': 'Baden-Württemberg', '09': 'Bayern', 10: 'Saarland', 11: 'Berlin', 12: 'Brandenburg', 13: 'Mecklenburg-Vorpommern', 14: 'Sachsen', 15: 'Sachsen-Anhalt', 16: 'Thüringen' };
const dir = process.argv[2], K = new Map(), G = new Map(); const rd = (v) => Math.round(v * 1000) / 1000;
const eintrag = (e) => { const b = e.bounds; return { name: e.tags.name.replace(/\s+/g, ' ').replace(/[|;]/g, ' '), lat: rd((b.minlat + b.maxlat) / 2), lon: rd((b.minlon + b.maxlon) / 2), h: Math.round((b.maxlat - b.minlat) * 111.2), w: Math.round((b.maxlon - b.minlon) * 111.32 * Math.cos(b.minlat * Math.PI / 180)), ew: +(e.tags.population || '').replace(/\D/g, '') || 0 }; };
for (const f of readdirSync(dir).filter((q) => /^[A-Z]{2}\.json$/.test(q))) for (const e of JSON.parse(readFileSync(join(dir, f), 'utf8')).elements) { if (!e.bounds) continue; const s = String(e.tags['de:amtlicher_gemeindeschluessel'] || e.tags['de:regionalschluessel'] || '').replace(/\D/g, ''); if (s.length < 5 || !LAND[s.slice(0, 2)]) continue; const o = eintrag(e); if (e.tags.admin_level === '6') { const stadt = !/kreis|region|städteregion/i.test(o.name) || /^kreisfreie/i.test(e.tags['name:prefix'] || ''); K.set(s.slice(0, 5), { ...o, stadt }); } else if (s.length >= 8) { const a = e.tags['de:amtlicher_gemeindeschluessel'] ? s.slice(0, 8) : s.slice(0, 5) + s.slice(-3); G.set(a, o); } }
for (const [s, n, lat, lon, ew] of [['11000', 'Berlin', 52.517, 13.389, 3700000], ['02000', 'Hamburg', 53.55, 10, 1850000]]) if (!K.has(s)) K.set(s, { name: n, lat, lon, w: 40, h: 36, ew, stadt: true });
for (const [a, k] of K) if (k.stadt && ![...G.keys()].some((q) => q.startsWith(a))) G.set(a + '000', k);
const KL = [...K].sort((a, b) => a[0].localeCompare(b[0])), text = [...G].filter(([a]) => K.has(a.slice(0, 5))).sort((a, b) => a[0].localeCompare(b[0])).map(([a, o]) => [a, o.name, o.lat, o.lon, o.w, o.h, o.ew || ''].join('|')).join('\n');
writeFileSync(new URL('../src/data/orte-deutschland.js', import.meta.url), `// Kreise und Gemeinden Deutschlands, erzeugt mit tools/orte.mjs. Nicht von Hand bearbeiten. © OpenStreetMap-Mitwirkende, ODbL.
export const LAENDER = ${JSON.stringify(LAND)};
const K = ${JSON.stringify(KL.map(([a, o]) => [a, o.name, o.lat, o.lon, o.w, o.h, o.stadt ? 1 : 0]))};
/** { ags, name, lat, lon, w, h (km), stadt } */
export const KREISE = K.map(([ags, name, lat, lon, w, h, stadt]) => ({ ags, name, lat, lon, w, h, stadt: !!stadt }));
const G = ${JSON.stringify(text)};
let L = null;
/** Alle Gemeinden, erst beim ersten Zugriff zerlegt: { ags, kreis, name, lat, lon, w, h, ew } */
export const gemeinden = () => L ||= G.split('\\n').map((z) => { const [ags, name, lat, lon, w, h, ew] = z.split('|'); return { ags, kreis: ags.slice(0, 5), name, lat: +lat, lon: +lon, w: +w, h: +h, ew: +ew || 0 }; });
`);
const je = {}; for (const a of G.keys()) je[LAND[a.slice(0, 2)]] = (je[LAND[a.slice(0, 2)]] || 0) + 1; console.log(`${K.size} Kreise, ${G.size} Gemeinden, ${Math.round(text.length / 1024)} KB`, je);
