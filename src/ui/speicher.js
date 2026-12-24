// Eigene Karten und Spielstaende: IndexedDB mit Rueckfall auf Arbeitsspeicher, dazu Export/Import als Datei.
const speicher = {}; let db = null;
const oeffne = () => db ||= new Promise((ok) => { try { const r = indexedDB.open('lagebild', 1); r.onupgradeneeded = () => { for (const s of ['karten', 'staende', 'werte']) if (!r.result.objectStoreNames.contains(s)) r.result.createObjectStore(s); }; r.onsuccess = () => ok(r.result); r.onerror = () => ok(null); } catch { ok(null); } });
const tx = async (s, art, f) => { const d = await oeffne(); if (!d) return null; return new Promise((ok, no) => { const t = d.transaction(s, art); const q = f(t.objectStore(s)); t.oncomplete = () => ok(q?.result); t.onerror = () => no(t.error); }); };
export const lager = {
  async setze(s, k, v) { const d = await oeffne(); if (!d) { (speicher[s] ||= {})[k] = v; return; } await tx(s, 'readwrite', (o) => o.put(v, k)); },
  async hole(s, k) { const d = await oeffne(); return d ? tx(s, 'readonly', (o) => o.get(k)) : speicher[s]?.[k]; },
  async alle(s) { const d = await oeffne(); return d ? (await tx(s, 'readonly', (o) => o.getAll())) || [] : Object.values(speicher[s] || {}); },
  async loesche(s, k) { const d = await oeffne(); if (!d) { delete speicher[s]?.[k]; return; } await tx(s, 'readwrite', (o) => o.delete(k)); },
};
export function herunterladen(name, inhalt, typ = 'application/json') { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([inhalt], { type: typ })); a.download = name.replace(/[^\wäöüÄÖÜß .()-]+/g, '_'); document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); }
export function dateiWaehlen(endung = '.json') { return new Promise((ok) => { const i = document.createElement('input'); i.type = 'file'; i.accept = endung; i.onchange = async () => ok(i.files[0] ? await i.files[0].text() : null); i.oncancel = () => ok(null); i.click(); }); }
