// Fester Zufall aus einem Schluessel: gleicher Text, gleiche Zahl. So bleiben Namen, Wesen und Wellen beim Speichern und im
// Mehrspieler gleich, ohne dass sie uebertragen werden muessen.
export const streu = (s) => { let h = 2166136261; for (const c of String(s)) h = Math.imul(h ^ c.charCodeAt(0), 16777619); h ^= h >>> 13; h = Math.imul(h, 1540483477); return ((h ^ (h >>> 15)) >>> 0) / 4294967296; };
export const waehle = (s, L) => L[Math.floor(streu(s) * L.length)];
