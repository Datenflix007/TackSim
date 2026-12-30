// Buehnenmusik: eigene, berechnete Stuecke ohne fremde Vorlage, also frei von Rechten Dritter. Aus einer Startzahl entstehen
// Akkordfolge, Begleitung und eine Melodie in der Form A A B A. Gerechnet wird in kleinen Haeppchen, damit das Bild nicht ruckt.
export const RATE = 22050;
export const STILE = {
  metal: { bpm: 152, schlaege: 4, grund: 40, moll: true, folgen: [[0, 0, -4, -2], [0, 3, -4, -2], [0, -2, -4, -5]] },
  rock: { bpm: 126, schlaege: 4, grund: 43, moll: false, folgen: [[0, 7, 9, 5], [0, 5, 7, 5], [9, 5, 0, 7]] },
  blas: { bpm: 116, schlaege: 4, grund: 46, moll: false, folgen: [[0, 0, 7, 0], [0, 5, 7, 0], [0, 7, 7, 0]] },
  advent: { bpm: 96, schlaege: 3, grund: 48, moll: false, folgen: [[0, 5, 7, 0], [0, 9, 5, 7], [0, 5, 0, 7]] },
};
const wurf = (s) => { let a = (s * 2654435761) >>> 0; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
const hz = (n) => 440 * 2 ** ((n - 69) / 12);
const DUR = [0, 2, 4, 5, 7, 9, 11], MOLL = [0, 2, 3, 5, 7, 8, 10];
/** Noten als [Beginn, Dauer (Schlaege), Instrument, Tonhoehe, Staerke] */
export function komponiere(stil, nr = 1) {
  const S = STILE[stil], r = wurf(nr * 97 + stil.length * 13), L = [], B = S.schlaege, T = 16, leiter = S.moll ? MOLL : DUR, g = S.grund + Math.floor(r() * 5) - 2, folgeA = S.folgen[Math.floor(r() * S.folgen.length)], folgeB = S.folgen[Math.floor(r() * S.folgen.length)].slice().reverse(); folgeB[3] = 7; const teil = (t) => Math.floor(t / 4) === 2 ? 'b' : 'a', akk = (t) => (teil(t) === 'b' ? folgeB : folgeA)[t % 4], n = (b, d, i, h, v) => L.push([b, d, i, h, v]);
  const dreiklang = (w) => { const kl = [2, 4, 9, 11].includes((w + 12) % 12) || (S.moll && [0, 5, 7].includes((w + 12) % 12)); return [0, kl ? 3 : 4, 7]; };
  /* Melodie: ein zweitaktiges Motiv je Teil, das sich an den Akkord anpasst. Auf betonten Zeiten stehen Akkordtoene */
  const rhythmus = { a: [], b: [] }; for (const k of ['a', 'b']) { let p = 0; while (p < B * 2 - 0.01) { const W = stil === 'advent' ? [1, 1, 2, 0.5, 0.5] : stil === 'blas' ? [0.5, 0.5, 1, 0.5, 0.75] : [0.5, 1, 1.5, 0.5, 0.5], d = Math.min(W[Math.floor(r() * W.length)], B * 2 - p); rhythmus[k].push([p, d, Math.floor(r() * 5) - 2, r() < 0.14]); p += d; } }
  const stufe = (h) => { let b = leiter[0] + 12 * 5, best = 99; for (let o = 3; o < 8; o++) for (const q of leiter) { const w = g % 12 + q + 12 * o; if (Math.abs(w - h) < best) { best = Math.abs(w - h); b = w; } } return b; }; let h = g + 26 + (stil === 'metal' ? 5 : 0);
  for (let t = 0; t < T; t += 2) for (const [p, d, schritt, pause] of rhythmus[teil(t)]) { const takt = t + Math.floor(p / B), a = akk(takt), ziel = dreiklang(a).map((q) => g % 12 + a + q); h = stufe(h + schritt * 1.8); if (p % 1 === 0) { let b = h, best = 99; for (const q of ziel) for (let o = 2; o < 8; o++) { const w = q + 12 * o; if (Math.abs(w - h) < best) { best = Math.abs(w - h); b = w; } } h = b; } h = Math.max(g + 19, Math.min(g + 38, h)); if (takt === T - 1 && p % B >= B - 2) h = g + 24; if (!pause && !(stil === 'metal' && t < 4)) { const i = { metal: 'solo', rock: 'solo', blas: 'trompete', advent: 'glocke' }[stil]; n(t * B + p, d * 0.94, i, h, 0.9); if (stil === 'blas') n(t * B + p, d * 0.9, 'trompete', stufe(h - 3.6), 0.55); if (stil === 'advent' && p % B === 0) n(t * B + p, 1.5, 'glocke', h - 12, 0.35); } }
  for (let t = 0; t < T; t++) {
    const b = t * B, a = akk(t), D = dreiklang(a), w = g + a;
    if (stil === 'metal') { const m = teil(t) === 'b' ? [0, 1, 2, 3] : r() < 0.5 ? [0, 0.5, 0.75, 1, 1.5, 2, 2.5, 2.75, 3, 3.5] : [0, 0.25, 0.5, 1, 1.25, 1.5, 2, 2.5, 3, 3.25, 3.5]; for (const p of m) n(b + p, teil(t) === 'b' ? 0.96 : p % 1 ? 0.2 : 0.42, 'zerre', w, p % 1 ? 0.75 : 1); for (let p = 0; p < 4; p += 0.5) n(b + p, 0.45, 'bass', w - 12, 0.8); for (let p = 0; p < 4; p += t % 4 === 3 ? 0.25 : 0.5) n(b + p, 0.1, 'kick', 0, 0.95); }
    if (stil === 'rock') { for (const p of [0, 1.5, 2, 3.5]) n(b + p, p % 2 ? 0.45 : 1.35, 'zerre', w, 0.7); for (let p = 0; p < 4; p += 0.5) n(b + p, 0.46, 'bass', w - 12 + (p === 3.5 ? 7 : 0), 0.9); for (const p of [0, 0.5, 2, 2.5]) if (p !== 0.5 || r() < 0.5) n(b + p, 0.1, 'kick', 0, 1); }
    if (stil === 'metal' || stil === 'rock') { n(b + 1, 0.2, 'snare', 0, 1); n(b + 3, 0.2, 'snare', 0, 1); for (let p = 0; p < 4; p += 0.5) n(b + p, 0.06, 'hihat', 0, p % 1 ? 0.5 : 0.8); if (t % 4 === 0) n(b, 1.6, 'becken', 0, 0.9); if (t % 8 === 7) for (let p = 3; p < 4; p += 0.25) n(b + p, 0.2, 'tom', 45 - (p - 3) * 16, 1); }
    if (stil === 'blas') { n(b, 0.75, 'tuba', w - 12, 1); n(b + 2, 0.75, 'tuba', w - 12 - 5, 0.9); for (const p of [1, 3]) { for (const q of D) n(b + p, 0.4, 'horn', w + 12 + q, 0.6); n(b + p, 0.12, 'snare', 0, 0.32); } n(b, 0.1, 'kick', 0, 0.7); n(b + 2, 0.1, 'kick', 0, 0.6); if (t % 4 === 3) for (const p of [2, 2.5, 3, 3.5]) n(b + p, 0.1, 'snare', 0, 0.3); if (t % 8 === 0) n(b, 1.2, 'becken', 0, 0.4); }
    if (stil === 'advent') { n(b, 2.8, 'streich', w, 0.8); for (const q of D) n(b, 2.8, 'streich', w + 12 + q, 0.5); n(b, 0.9, 'zupf', w - 12, 0.8); for (const p of [1, 2]) for (const q of D.slice(1)) n(b + p, 0.8, 'zupf', w + 12 + q, 0.5); if (t % 2 === 0) for (let p = 0; p < 3; p += 0.5) n(b + p, 0.08, 'schelle', 0, 0.35); }
  } return { noten: L.sort((p, q) => p[0] - q[0]), schlaege: T * B, sek: T * B * 60 / S.bpm, bpm: S.bpm };
}
/** Klang einer Note in den Puffer schreiben. Laeuft ueber das Ende hinaus vorn weiter, so schleift das Stueck nahtlos */
function spiele(d, i0, dauer, art, ton, v, rng) {
  const n = d.length, f = hz(ton), zus = (len, fn) => { const N = Math.round(len * RATE); for (let i = 0; i < N; i++) d[(i0 + i) % n] += fn(i / RATE, i); }; const huelle = (t, an, D, aus) => Math.min(1, t / an) * (t > D ? Math.max(0, 1 - (t - D) / aus) : 1); let a = 0, b = 0, p1 = 0, p2 = 0, p3 = 0; const saege = (p) => 2 * (p - Math.floor(p)) - 1;
  if (art === 'zerre') zus(dauer + 0.05, (t) => { p1 += f / RATE; p2 += f * 1.4983 * 1.002 / RATE; p3 += f * 2.003 / RATE; const x = Math.tanh((saege(p1) + saege(p2) * 0.8 + saege(p3) * 0.5) * 3.2 * (dauer < 0.3 ? Math.exp(-t * 9) + 0.25 : 1)); a += (x - a) * 0.42; b += (a - b) * 0.42; return b * 0.17 * v * huelle(t, 0.004, dauer, 0.05); });
  else if (art === 'solo') zus(dauer + 0.12, (t) => { p1 += f * (1 + 0.006 * Math.sin(t * 34) * Math.min(1, t * 3)) / RATE; const x = Math.tanh((saege(p1) + 0.5 * Math.sin(p1 * 12.566)) * 2.4); a += (x - a) * 0.3; b += (a - b) * 0.35; return b * 0.12 * v * huelle(t, 0.012, dauer, 0.12); });
  else if (art === 'bass') zus(dauer + 0.04, (t) => { p1 += f / RATE; a += (saege(p1) - a) * 0.09; return a * 0.42 * v * huelle(t, 0.005, dauer, 0.04); });
  else if (art === 'trompete' || art === 'horn' || art === 'tuba') { const hell = { trompete: 0.34, horn: 0.16, tuba: 0.075 }[art], laut = { trompete: 0.13, horn: 0.075, tuba: 0.34 }[art]; zus(dauer + 0.06, (t) => { p1 += f * (1 + (art === 'trompete' ? 0.004 * Math.sin(t * 32) * Math.min(1, t * 4) : 0)) / RATE; p2 += f * 1.004 / RATE; a += ((saege(p1) + saege(p2)) * 0.6 - a) * hell * (0.45 + 0.55 * Math.min(1, t / 0.06)); b += (a - b) * hell * 1.6; return b * laut * v * huelle(t, 0.025, dauer, 0.06); }); }
  else if (art === 'glocke') zus(2.2, (t) => (Math.sin(6.28318 * f * t) * Math.exp(-t * 2.4) + 0.5 * Math.sin(6.28318 * f * 2.756 * t) * Math.exp(-t * 5) + 0.22 * Math.sin(6.28318 * f * 5.404 * t) * Math.exp(-t * 9)) * 0.13 * v);
  else if (art === 'zupf') zus(0.7, (t) => { p1 += f / RATE; a += (saege(p1) - a) * (0.25 * Math.exp(-t * 6) + 0.03); return a * 0.16 * v * Math.exp(-t * 5) * Math.min(1, t / 0.003); });
  else if (art === 'streich') zus(dauer + 0.4, (t) => { p1 += f * (1 + 0.003 * Math.sin(t * 31)) / RATE; p2 += f * 1.006 / RATE; a += ((saege(p1) + saege(p2)) * 0.5 - a) * 0.12; return a * 0.075 * v * huelle(t, 0.22, dauer, 0.4); });
  else if (art === 'kick') zus(0.22, (t) => { p1 += (46 + 110 * Math.exp(-t * 38)) / RATE; return Math.sin(6.28318 * p1) * Math.exp(-t * 15) * 0.55 * v + (t < 0.004 ? (rng() - 0.5) * 0.3 * v : 0); });
  else if (art === 'tom') zus(0.3, (t) => { p1 += (f * 0.9 + 60 * Math.exp(-t * 20)) / RATE; return Math.sin(6.28318 * p1) * Math.exp(-t * 11) * 0.42 * v; });
  else if (art === 'snare') zus(0.2, (t) => { const w = rng() * 2 - 1; a += (w - a) * 0.6; return (a * 0.34 * Math.exp(-t * 20) + Math.sin(6.28318 * 190 * t) * 0.24 * Math.exp(-t * 28)) * v; });
  else { const lang = { hihat: 60, schelle: 26, becken: 3.4 }[art] || 40, laut = { hihat: 0.09, schelle: 0.07, becken: 0.14 }[art] || 0.08; zus(art === 'becken' ? 1.3 : 0.16, (t) => { const w = rng() * 2 - 1; const x = w - a; a = w; return x * laut * v * Math.exp(-t * lang); }); }
}
/** Rechnet ein Stueck und gibt nach je zwoelf Noten die Kontrolle ab. Letzter Wert ist der fertige Puffer */
export function* rechne(stil, nr) {
  const K = komponiere(stil, nr), d = new Float32Array(Math.round(K.sek * RATE)), rng = wurf(nr + 5), s = 60 / K.bpm; let i = 0; for (const [b, l, art, ton, v] of K.noten) { spiele(d, Math.round((b * s + (rng() - 0.5) * 0.008 + 0.01) * RATE), l * s, art, ton, v * (0.92 + rng() * 0.16), rng); if (++i % 12 === 0) yield null; }
  /* Ferner Nachhall wie auf einem Platz, danach sanft begrenzen */
  const echo = [[0.083, 0.2], [0.137, 0.15], [0.211, 0.1]].map(([t, v]) => [Math.round(t * RATE), v]), n = d.length, o = new Float32Array(n); for (let k = 0; k < n; k++) { let x = d[k]; for (const [z, v] of echo) x += d[(k - z + n) % n] * v; o[k] = Math.tanh(x * 1.25); if (k % 150000 === 0) yield null; } yield o;
}
