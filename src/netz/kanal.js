// Uebertragungswege fuer Mehrspieler. Jeder Kanal bietet: verbinde(), sende(art, daten), schliesse(), beiNachricht(art, daten).
// Supabase Realtime wird direkt ueber sein WebSocket-Protokoll (Phoenix, vsn 1.0.0) angesprochen, ohne Zusatzbibliothek
// und ohne Datenbanktabellen: Es genuegen Projekt-URL und oeffentlicher Schluessel.
const PRAEFIX = 'lagebild-';
export const neuerCode = () => { const Z = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789', a = crypto.getRandomValues(new Uint32Array(6)); return Array.from(a, (n) => Z[n % Z.length]).join(''); };
export const pruefeCode = (c) => String(c || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8);
export function pruefeZugang(z) { const url = String(z?.url || '').trim().replace(/\/+$/, ''), key = String(z?.key || '').trim(); if (!/^https:\/\/[\w.-]+$/.test(url) && !/^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(url)) throw new Error('Die Projekt-URL sieht so aus: https://abcdefgh.supabase.co'); if (key.length < 20) throw new Error('Der öffentliche Schlüssel (anon oder publishable) fehlt.'); let rolle = ''; try { rolle = JSON.parse(atob(key.split('.')[1])).role; } catch { /* neuere Schluessel sind kein JWT */ } if (key.startsWith('sb_secret_') || rolle === 'service_role') throw new Error('Das ist der geheime Schlüssel. Bitte den öffentlichen (anon oder publishable) verwenden.'); return { url, key }; }

export class SupabaseKanal {
  constructor(zugang, code) { Object.assign(this, pruefeZugang(zugang)); this.topic = 'realtime:' + PRAEFIX + code; this.ref = 0; this.offen = false; this.zu = false; this.versuch = 0; this.beiNachricht = () => {}; this.beiStand = () => {}; }
  verbinde() {
    return new Promise((ok, nein) => {
      const WS = globalThis.WebSocket; let fertig = false; const s = this.ws = new WS(this.url.replace(/^http/, 'ws') + '/realtime/v1/websocket?apikey=' + encodeURIComponent(this.key) + '&vsn=1.0.0'); const scheitert = (t) => { if (!fertig) { fertig = true; clearTimeout(uhr); nein(new Error(t)); } }; const uhr = setTimeout(() => { scheitert('Supabase antwortet nicht. Projekt-URL prüfen; pausierte Projekte müssen im Dashboard geweckt werden.'); s.close(); }, 12000);
      s.onopen = () => { this.join = String(++this.ref); this.roh('phx_join', { config: { broadcast: { ack: false, self: false }, presence: { key: '' }, postgres_changes: [], private: false } }, this.join); };
      s.onmessage = (e) => { let m; try { m = JSON.parse(e.data); } catch { return; } if (m.topic !== this.topic) return; if (m.event === 'phx_reply' && m.ref === this.join) { if (m.payload?.status === 'ok') { this.offen = true; this.versuch = 0; clearTimeout(uhr); clearInterval(this.puls); this.puls = setInterval(() => this.roh('heartbeat', {}, null, 'phoenix'), 25000); this.beiStand('verbunden'); if (!fertig) { fertig = true; ok(); } } else scheitert('Supabase lehnt den Raum ab: ' + (m.payload?.response?.reason || 'öffentliche Kanäle in den Realtime-Einstellungen erlauben.')); } else if (m.event === 'broadcast') this.beiNachricht(m.payload?.event, m.payload?.payload); else if (['phx_error', 'phx_close'].includes(m.event) && this.offen) s.close(); };
      s.onerror = () => scheitert('Keine Verbindung zu Supabase. URL, Schlüssel und Internetverbindung prüfen.'); s.onclose = () => { clearInterval(this.puls); const war = this.offen; this.offen = false; scheitert('Supabase hat die Verbindung beendet. Schlüssel prüfen.'); if (!this.zu && (war || this.versuch)) { this.beiStand('getrennt'); setTimeout(() => { if (!this.zu) this.verbinde().catch(() => {}); }, Math.min(15000, 800 * 2 ** this.versuch++)); } };
    });
  }
  roh(event, payload, ref, topic) { if (this.ws?.readyState !== 1) return false; this.ws.send(JSON.stringify({ topic: topic || this.topic, event, payload, ref: ref || String(++this.ref), ...(topic ? {} : { join_ref: this.join }) })); return true; }
  sende(art, daten) { return this.offen && this.roh('broadcast', { type: 'broadcast', event: art, payload: daten }); }
  schliesse() { this.zu = true; clearInterval(this.puls); this.roh('phx_leave', {}); this.ws?.close(); }
}
/** Weitere Tabs oder Fenster desselben Browsers, zum Ausprobieren ohne Supabase */
export class TabKanal {
  constructor(code) { this.name = PRAEFIX + code; this.beiNachricht = () => {}; this.beiStand = () => {}; }
  async verbinde() { this.b = new BroadcastChannel(this.name); this.b.onmessage = (e) => { const [art, daten] = JSON.parse(e.data); this.beiNachricht(art, daten); }; this.beiStand('verbunden'); }
  sende(art, daten) { this.b?.postMessage(JSON.stringify([art, daten])); return !!this.b; } schliesse() { this.b?.close(); this.b = null; }
}
/* ---------- Verpacken: gzip und Stueckelung fuer grosse Nachrichten ---------- */
const STUECK = 90000;
const b64 = (u) => { let s = ''; for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode(...u.subarray(i, i + 32768)); return btoa(s); };
const strom = async (daten, S) => new Uint8Array(await new Response(new Blob([daten]).stream().pipeThrough(S)).arrayBuffer());
export async function packe(o) { const t = JSON.stringify(o); if (t.length < 1500 || typeof CompressionStream === 'undefined') return t.length > STUECK ? teile('t', t) : [{ t }]; return teile('z', b64(await strom(t, new CompressionStream('gzip')))); }
const teile = (k, t) => { const id = Math.random().toString(36).slice(2, 9), n = Math.ceil(t.length / STUECK); return Array.from({ length: n }, (_, i) => ({ id, i, n, [k]: t.slice(i * STUECK, (i + 1) * STUECK) })); };
export class Auspacker {
  constructor() { this.offen = new Map(); }
  async nimm(p) { if (!p || typeof p !== 'object') return undefined; let t = p.t, z = p.z; if (p.n > 1) { if (p.n > 400) return undefined; let q = this.offen.get(p.id); if (!q) { this.offen.set(p.id, q = { L: [], da: 0 }); if (this.offen.size > 6) this.offen.delete(this.offen.keys().next().value); } if (q.L[p.i] === undefined) { q.L[p.i] = t ?? z; q.da++; } if (q.da < p.n) return undefined; this.offen.delete(p.id); if (z !== undefined) z = q.L.join(''); else t = q.L.join(''); } if (z !== undefined) t = new TextDecoder().decode(await strom(Uint8Array.from(atob(z), (c) => c.charCodeAt(0)), new DecompressionStream('gzip'))); return JSON.parse(t); }
}
