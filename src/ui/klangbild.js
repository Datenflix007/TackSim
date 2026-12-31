// Hintergrund der Spielansicht: Geraeusche aus dem Kartenausschnitt (Martinhorn, Presslufthorn, Feuer, Loeschwasser), das
// Tab-Symbol, das bei Handlungsbedarf blinkt, und das Hervorheben des Spruchs, der gerade gesprochen wird.
import { TYPEN } from '../data/fahrzeuge.js'; import { ton } from './ton.js'; import { zugang } from './zugang.js';
/** Druckluftfanfaren haben grosse Feuerwehr- und THW-Fahrzeuge, alle anderen ein elektronisches Martinhorn */
export const hornArt = (typ) => { const T = TYPEN[typ] || {}; return ['fw', 'thw'].includes(T.org) && (T.l || 6) > 7 ? 'presslufthorn' : 'martinhorn'; };
/** Lautstaerke nach Zoom: weit weg nur leise zu ahnen, ganz nah voll */
export const naehe = (z) => Math.min(1, 0.04 + (Math.max(0, z) / 10) ** 1.2);
const EL = "<path d='M14 12V112' stroke='%23222' stroke-width='9'/><path d='M14 14H114V76H14Z' fill='%23ffed00' stroke='%23000' stroke-width='7'/><path d='M36 28V62H54M36 45H50M36 28H54M72 28V62H92' fill='none' stroke='%23000' stroke-width='9'/>";
const ruf = (f) => `<g><circle cx='86' cy='84' r='41' fill='${f}'/><circle cx='86' cy='84' r='41' fill='none' stroke='%23fff' stroke-width='6'/><path d='M86 58V90' stroke='%23111' stroke-width='14' stroke-linecap='round'/><circle cx='86' cy='107' r='8' fill='%23111'/></g>`;
export const symbol = (stand = 0) => `data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 128 128'>${EL}${stand ? ruf(stand === 1 ? '%23ff1fd8' : '%2339ff14') : ''}</svg>`.replace(/#/g, '%23').replace(/</g, '%3C').replace(/>/g, '%3E').replace(/ /g, '%20');
export function setzeSymbol(stand) { let l = document.querySelector('link[rel=icon]'); if (!l) { l = document.createElement('link'); l.rel = 'icon'; document.head.append(l); } const u = symbol(stand); if (l.getAttribute('href') !== u) l.href = u; }
export const klangbild = {
  /** Wartet etwas auf eine Entscheidung? Zahl der offenen Punkte fuer die gespielte Funktion */
  offenePunkte() {
    const s = this.simRoh, f = this.funktion; if (f === 'zu' || s.fertig) return 0; let n = s.anfragen.filter((a) => s.sieht(a, f)).length; if (['beide', 'lst'].includes(f)) { n += (s.anrufe || []).filter((a) => a.stand === 'klingelt').length; n += Object.values(s.L).filter((l) => l.status === 'offen' && l.alarmZeit == null && !l.verdeckt && l.art !== 'sanfall' && l.art !== 'wachdienst' && l.art !== 'kats').length; } if (['beide', 'el'].includes(f) && s.konferenz?.wer === 'el' && s.konferenz.phase !== 'ende') n++; return n;
  },
  symbolTakt() { const n = this.offenePunkte(); this.symN = (this.symN || 0) + 1; setzeSymbol(n ? 1 + this.symN % 2 : 0); const t = n ? `(${n}) TackSim` : 'TackSim'; if (document.title !== t) document.title = t; },
  symbolEnde() { setzeSymbol(0); document.title = 'TackSim'; ton.umgebung([]); ton.beiSpruch = null; ton.klangFuer = null; },
  klangTakt() {
    const nurHin = !ton.einstellungen.umgebung || !ton.einstellungen.an; if ((nurHin && !zugang.stand.hinweise) || !this.tempo || this.tempo > 5 || this.halt || this.sz.blind || document.hidden) return ton.umgebung([]); const s = this.simRoh, z = this.sz, A = [], nah = naehe(z.s.z), mx = z.s.x, my = z.s.y, halb = z.s.w / 2 / z.s.z, reich = Math.max(130, halb * 1.25); const ort = (x, y) => { const d = Math.hypot(x - mx, y - my); return d > reich ? null : { laut: nah * (1 - d / reich) ** 1.4, pan: Math.max(-1, Math.min(1, (x - mx) / halb)) }; };
    for (const f of Object.values(s.F)) if ([3, 7].includes(f.status) && f.weg && (f.signal ?? 3) === 3 && !f.defekt && (f.vakt ?? 1) > 0.5) { const o = ort(f.x, f.y); if (!o) continue; const vr = ((mx - f.x) * Math.cos(f.w) + (my - f.y) * Math.sin(f.w)) / Math.max(20, Math.hypot(mx - f.x, my - f.y)) * (f.vakt || 0); A.push({ id: 'h' + f.id, art: hornArt(f.typ), ...o, tempo: 1 / (1 - Math.max(-0.12, Math.min(0.12, vr / 343))) * (0.985 + (String(f.id).charCodeAt(1) % 5) * 0.007) }); }
    A.sort((a, b) => b.laut - a.laut).splice(3); for (const [typ, L] of [['wasser', Object.values(s.T).filter((t) => t.auf?.art === 'loeschen' && t.auf.zelle && t.auf.s[t.auf.i]?.dauer)], ['feuer', Object.values(s.G).filter((g) => g.typ === 'feuer' && !g.aus)]]) { let b = null; for (const q of L) { const o = ort(q.x, q.y); if (o && (!b || o.laut > b.laut)) b = o; } if (b) A.push({ id: typ, art: typ, ...b, laut: b.laut * Math.min(1, z.s.z / 4) }); }
    if (ton.einstellungen.musik > 0) { const M = s.musikQuellen().map((q) => { const d = Math.hypot(q.x - mx, q.y - my), w = 1 - d / (q.weit + halb * 0.6); return w > 0 ? { id: q.id, art: `musik:${q.stil}:${q.nr}`, laut: Math.min(1, 0.12 + nah * 1.5) * w ** 1.5, nah: w * Math.min(1, 0.25 + nah * 1.4), pan: Math.max(-0.8, Math.min(0.8, (q.x - mx) / halb)) } : null; }).filter(Boolean).sort((p, q) => q.laut - p.laut); A.push(...M.slice(0, 2)); } this.kulissenTakt(A, nah, mx, my, halb); this.klangHinweis(A); ton.umgebung(nurHin ? [] : A);
  },
  /** Den Spruch markieren, der gerade zu hoeren ist */
  zeigeSpruch(m, an) { const e = m && this.spruchEl?.get(m); if (e) e.classList.toggle('spricht', an); },
};
