// Klangwege: macht aus einer sauberen Stimme Funk, Telefon oder Sprechen unter Maske. Ohne Bibliothek, nur Web Audio.
// Alle Werte sind Annaeherungen fuer das Spiel und bilden kein echtes Funkgeraet nach.
const STILL = 0.3; // so viel vom Hintergrund bleibt, waehrend jemand spricht
const RAHMEN = 0.06; // Laenge eines Sprachpakets in Sekunden, Annahme angelehnt an den Digitalfunk
const zufallsreihe = (s) => () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
/** Netzaussetzer: Pakete fallen in Gruppen aus. Das erste fehlende Paket wird wiederholt, danach ist Stille. */
export function aussetzer(d, sr, empfang, r) {
  const n = Math.round(sr * RAHMEN), s = 1 - empfang / 100, rein = 0.004 + s * s * 0.42, raus = 0.75 - s * 0.5, blende = Math.round(sr * 0.004); if (empfang >= 100) return 0;
  const aus = d.slice(); let schlecht = 0, weg = 0, ges = 0, gut = null;
  for (let o = 0; o < d.length; o += n) {
    const e = Math.min(d.length, o + n); ges++; schlecht = schlecht ? (r() < raus ? 0 : schlecht + 1) : r() < rein ? 1 : 0;
    if (!schlecht) { gut = o; continue; }
    weg++; const k = schlecht === 1 ? 0.5 : 0; for (let i = o; i < e; i++) aus[i] = gut === null ? 0 : (d[gut + ((i - o) % n)] || 0) * k * (1 - (i - o) / n * 0.4);
  }
  for (let o = n; o < d.length; o += n) for (let i = 0; i < blende && o + i < d.length; i++) aus[o + i] = aus[o + i] * (i / blende) + aus[o - 1] * (1 - i / blende);
  d.set(aus); return weg / ges;
}
/** o: { weg: klar|funk|analog|telefon|maske, staerke 0-1, empfang 0-100, hinter: AudioBuffer, umfeldLaut 0-1, saat } */
export async function klangweg(w, sr, o) {
  const R = 44100, vor = o.weg === 'maske' ? 0.9 : o.hinter ? 0.45 : 0.05, nach = o.weg === 'analog' ? 0.3 : 0.12, L = Math.ceil((w.length / sr + vor + nach) * R), c = new OfflineAudioContext(1, L, R), r = zufallsreihe(o.saat || 1), k = o.staerke ?? 0.8;
  // Stimme auf gleiche Lautheit bringen. huelle: 1 in Pausen, STILL beim Sprechen, so weicht der Hintergrund der Stimme aus
  const S = Math.round(sr * 0.02), H = []; let sum = 0, n0 = 0, max = 0; for (let i = 0; i < w.length; i += S) { let q = 0; const e = Math.min(w.length, i + S); for (let j = i; j < e; j++) q += w[j] * w[j]; H.push(Math.sqrt(q / (e - i))); max = Math.max(max, H.at(-1)); } for (const h of H) if (h > max * 0.12) { sum += h * h; n0++; } const auf = 0.15 / Math.max(1e-4, Math.sqrt(sum / Math.max(1, n0))); w = w.map((x) => x * auf);
  const b = c.createBuffer(1, w.length, sr); b.copyToChannel(w, 0); const q = c.createBufferSource(); q.buffer = b; const mikro = c.createGain(); q.connect(mikro); q.start(vor);
  const rausch = (() => { const x = c.createBuffer(1, L, R), d = x.getChannelData(0); for (let i = 0; i < L; i++) d[i] = r() * 2 - 1; return x; })(), quelle = (laut, ziel, F) => { const s = c.createBufferSource(); s.buffer = rausch; let n = s; for (const [typ, f, Q] of F) { const x = c.createBiquadFilter(); x.type = typ; x.frequency.value = f; x.Q.value = Q || 0.7; n = n.connect(x); } const g = c.createGain(); g.gain.value = laut; n.connect(g).connect(ziel); s.start(); return g; };
  // Umfeld: fertige Schleife, laeuft durch dasselbe Mikrofon wie die Stimme. Einsatz an zufaelliger Stelle.
  if (o.hinter && o.umfeldLaut) { const u = o.hinter, z = c.createBufferSource(), g = c.createGain(), laut = o.umfeldLaut ** 2 * 2.2; z.buffer = u; z.loop = true; g.gain.setValueAtTime(0, 0); g.gain.linearRampToValueAtTime(laut, 0.04); let z0 = 0; for (let i = 0; i < H.length; i++) { const da = H[i] > max * 0.1; if (da) z0 = i + 14; g.gain.setTargetAtTime(i < z0 || H[i + 4] > max * 0.1 ? laut * STILL : laut, Math.max(0.05, vor + i * 0.02 - 0.03), i < z0 ? 0.03 : 0.12); } g.gain.cancelScheduledValues(L / R - nach - 0.03); g.gain.setTargetAtTime(0, L / R - nach - 0.03, 0.02); if (o.weg === 'maske') { const t = c.createBiquadFilter(); t.type = 'lowpass'; t.frequency.value = 1400; z.connect(t).connect(g); } else z.connect(g); g.connect(mikro); z.start(0, r() * u.duration); }
  const filter = (n, F) => { for (const [typ, f, Q, g] of F) { const x = c.createBiquadFilter(); x.type = typ; x.frequency.value = f; x.Q.value = Q ?? 0.7; if (g) x.gain.value = g; n = n.connect(x); } return n; }, kurve = (a) => { const x = c.createWaveShaper(), y = new Float32Array(1025); for (let i = 0; i < 1025; i++) { const v = i / 512 - 1; y[i] = Math.tanh(v * a) / Math.tanh(a); } x.curve = y; return x; }, press = () => { const x = c.createDynamicsCompressor(); x.threshold.value = -26; x.ratio.value = 8; x.attack.value = 0.003; x.release.value = 0.12; return x; };
  let n = mikro; const mix = (a, z) => a + (z - a) * k;
  if (o.weg === 'maske') { n = filter(n, [['peaking', 480, 1.3, 11 * k], ['lowpass', mix(8000, 1500), 0.8]]); for (const [t, d] of [[0.02, 0.55]]) { const g = quelle(0, mikro, [['bandpass', 1100, 0.9]]); g.gain.setTargetAtTime(0.55, t, 0.12); g.gain.setTargetAtTime(0, t + d, 0.09); } }
  if (o.weg !== 'klar') { const [u, h] = o.weg === 'telefon' ? [300, 3400] : [340, 3100]; n = filter(n, [['highpass', mix(60, u)], ['highpass', mix(60, u)], ['peaking', 1700, 0.8, 5 * k], ['lowpass', mix(12000, h)], ['lowpass', mix(12000, h)]]); n = n.connect(press()).connect(kurve(o.weg === 'telefon' ? 1.2 : 1 + 2.6 * k)); }
  n.connect(c.destination); const aus = await c.startRendering(), d = aus.getChannelData(0); let verlust = 0, e = o.empfang ?? 100;
  if (o.weg === 'analog') { const s = 1 - e / 100; let tief = 0, a = 0; for (let i = 0; i < L; i++) { if (i % 2205 === 0) a = r() < s * 0.5 ? s * (0.6 + r() * 0.4) : s * 0.35; tief += (a - tief) * 0.002; const z = (r() * 2 - 1); d[i] = d[i] * (1 - tief) + z * (0.012 * k + tief * tief * 1.1); if (r() < s * 0.0006) d[i] += z * 0.5; } const an = Math.round(L - 0.2 * R); for (let i = an; i < L - 0.05 * R; i++) d[i] += (r() * 2 - 1) * 0.16 * k; verlust = s * 0.4; }
  else if (o.weg !== 'klar') verlust = aussetzer(d, R, e, r);
  let sp = 0; for (const v of d) { const x = Math.abs(v); if (x > sp) sp = x; } if (sp > 0) { const g = 0.82 / sp; for (let i = 0; i < L; i++) d[i] *= g; } return { d, sr: R, verlust };
}
