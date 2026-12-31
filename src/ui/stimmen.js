// Zusatzstimmen: freiwillige Pakete, die der Browser selbst rechnet. Dieses Modul verteilt die Stimmen auf die Rollen, laedt die
// Pakete und liefert fertige Sprache. Ohne Paket, ohne Web Worker oder bei Fehlern sprechen weiter die Stimmen des Browsers.
import { motor } from './stimmen-motor.js';
const L = (t) => t.split(' ');
/** Auswahl nach der Hoerprobe vom 30.12.2026. st:A+B ist eine Mischung aus zwei Supertonic-Stimmen zu gleichen Teilen */
export const AUSWAHL = {
  st: L('st:F2 st:F4 st:M2 st:M3 st:F1+F5 st:F2+F4 st:F4+F5 st:M1+M2 st:M1+M3 st:M2+M3 st:M2+M5 st:M3+M5'),
  funk: L('mls:55 mls:124 mls:24 mls:41 mls:43 mls:119 mls:3 mls:53 mls:85 mls:4 mls:104 mls:129 mls:154 mls:19 mls:54'),
};
/** Aus zehn Supertonic-Stimmen werden mit leicht anderer Tonhoehe dreissig */
const VIELE = [1, 0.94, 1.06].flatMap((r) => AUSWAHL.st.filter((s) => !['st:F4+F5', 'st:M3+M5'].includes(s)).map((s) => `${s}@${r}`));
/** Pakete mit ungefaehrer Groesse in MB. piper: Funksprecher und Stimmungen, voll: dazu Supertonic */
export const PAKETE = { aus: { name: 'Stimmen des Browsers', mb: 0 }, piper: { name: '21 Zusatzstimmen', mb: 175 }, voll: { name: '33 Zusatzstimmen', mb: 575 } };
const streu = (t) => { let h = 7; for (const c of String(t ?? '')) h = (h * 31 + c.charCodeAt(0)) >>> 0; return (h ^ (h >>> 9)) >>> 0; };
/** Jeder Sprecher behaelt seine Stimme. Neue bekommen die am wenigsten vergebene, ab einer Stelle, die vom Namen abhaengt */
export class Rollen {
  /** flott: Supertonic rechnet schnell genug, dann sprechen auch Fahrzeuge und Trupps damit */
  constructor() { this.da = new Map(); this.zahl = new Map(); this.flott = false; }
  aus(liste, von) { const h = streu(von) % liste.length; let b = null, bz = 1e9; for (let i = 0; i < liste.length; i++) { const s = liste[(h + i) % liste.length], z = this.zahl.get(s) || 0; if (z < bz) { bz = z; b = s; } } this.zahl.set(b, bz + 1); return b; }
  fuer(von, rolle, art = '', paket = 'voll') {
    const voll = paket === 'voll', key = `${paket}|${['lst', 'el'].includes(rolle) ? rolle : rolle + '|' + von}`; const alt = this.da.get(key); if (alt) return alt; let id, tempo = 1.08, rate = 1;
    if (rolle === 'lst') id = voll ? 'st:F4+F5' : 'mls:104'; else if (rolle === 'el') id = voll ? 'st:M3+M5' : 'mls:43';
    else if (/Unbekannte Station/.test(von)) id = 'emotion:3'; else if (/^Moderation/.test(von)) id = 'emotion:0';
    else if (rolle === 'anrufer') { id = art === 'leise' ? 'emotion:7' : art === 'genervt' ? (streu(von) % 2 ? 'emotion:1' : 'emotion:2') : art === 'aufgeregt' && streu(von) % 4 === 0 ? 'emotion:6' : art === 'kind' ? (voll ? 'st:F2' : 'mls:104') : this.aus(voll ? AUSWAHL.st.filter((s) => s !== 'st:F4+F5') : AUSWAHL.funk, von); if (art === 'kind') rate = 1.2; tempo = { alt: 0.94, panik: 1.2, aufgeregt: 1.15, leise: 1, kind: 0.92 }[art] || 1.06; }
    else if (voll && this.flott) { [id, rate] = this.aus(VIELE, von).split('@'); rate = +rate; }
    else id = this.aus(voll && /presse|klinik|notfallmanager|veranstalter|stab|amt|abschnitt|zugf/i.test(von) ? AUSWAHL.st.filter((s) => !['st:F4+F5', 'st:M3+M5'].includes(s)) : AUSWAHL.funk, von);
    if (id.startsWith('mls:')) tempo = Math.min(tempo, 1.02); const w = { id, tempo, rate, leise: art === 'leise' }; this.da.set(key, w); return w;
  }
}
/** Text fuer den Motor: Notenzeichen, Klammern und Auslassungen werden nicht gesprochen */
export const glatt = (t) => String(t).replace(/♪|\([^)]*\)/g, ' ').replace(/\s*…\s*/g, ', ').replace(/^[\s,.]+/, '').replace(/\s+([,.!?])/g, '$1').replace(/,\s*,/g, ',').replace(/\s+/g, ' ').trim();

const g = globalThis, W = {}, offen = new Map(), vorrat = new Map(), rollen = new Rollen(); let nr = 0, lauf = 0;
const teile = (p) => (p === 'voll' ? ['piper', 'st'] : p === 'piper' ? ['piper'] : []);
export const stimmen = {
  /** zustand: aus | laedt | bereit | fehlt | fehler */
  paket: 'aus', zustand: 'aus', text: '', anteil: null, bereit: new Set(), beiStand: null, fehler: 0,
  melde(zustand, text = '', anteil = null) { Object.assign(this, { zustand, text, anteil }); this.beiStand?.(this); },
  beende() { lauf++; for (const k in W) { W[k].terminate(); delete W[k]; } for (const o of offen.values()) o(null); offen.clear(); this.bereit.clear(); },
  /** Paket waehlen. laden: fehlende Modelle duerfen aus dem Netz kommen, sonst wird nur Gespeichertes benutzt */
  async waehle(paket, laden = false) {
    if (!PAKETE[paket] || typeof g.Worker !== 'function' || !g.URL?.createObjectURL) paket = 'aus'; if (paket === this.paket && ['laedt', 'bereit'].includes(this.zustand)) return; this.beende(); this.paket = paket; vorrat.clear(); if (paket === 'aus') return this.melde('aus'); const n = lauf; this.melde('laedt', 'Stimmen werden vorbereitet …'); if (laden) try { await g.navigator?.storage?.persist?.(); } catch { /* geht auch ohne */ } if (n !== lauf) return;
    for (const k of teile(paket)) { const ok = await this.starte(k, !laden, n); if (n !== lauf) return; if (ok !== true) { if (k === 'st' && this.bereit.size) { this.melde(ok === 'FEHLT' ? 'fehlt' : 'fehler', ok === 'FEHLT' ? 'Der große Teil ist nicht mehr gespeichert. Es sprechen die Funkstimmen.' : `Der große Teil lässt sich nicht laden (${ok}). Es sprechen die Funkstimmen.`); return; } this.beende(); this.melde(ok === 'FEHLT' ? 'fehlt' : 'fehler', ok === 'FEHLT' ? 'Die Stimmen sind nicht mehr gespeichert. Bitte neu laden.' : `Laden nicht möglich: ${ok}. Es sprechen die Stimmen des Browsers.`); return; } }
    this.melde('bereit', `Bereit: ${PAKETE[paket].name}.`);
  },
  starte(k, nurDa, n) {
    return new Promise((ok) => {
      let w; try { const u = g.URL.createObjectURL(new Blob([`(${motor})()`], { type: 'text/javascript' })); w = W[k] = new g.Worker(u); } catch (e) { ok(e.message); return; } w.onerror = (e) => { e.preventDefault?.(); ok(e.message || 'Der Sprachmotor startet nicht'); };
      w.onmessage = ({ data: a }) => { if (n !== lauf) return; if (a.art === 'laden') this.melde('laedt', a.name + (a.ges ? `: ${Math.round(a.n / 1e6)} von ${Math.round(a.ges / 1e6)} MB` : ' …'), a.ges ? a.n / a.ges : null); else if (a.art === 'bereit') { if (k === 'st') rollen.flott = a.last < 0.45; this.bereit.add(k); ok(true); } else if (a.art === 'fertig') { offen.get(a.nr)?.({ w: a.w, sr: a.sr }); offen.delete(a.nr); } else if (a.art === 'fehler') { if (a.nr === undefined) ok(a.text); else { offen.get(a.nr)?.(null); offen.delete(a.nr); } } };
      w.postMessage({ art: 'lade', motor: k, nurDa });
    });
  },
  /** Kann ein Zusatzpaket gerade sprechen? */
  da() { return this.bereit.size > 0; },
  last: () => offen.size,
  /** Rechnet einen Satz oder nimmt ihn aus dem Vorrat. Ergebnis: { w, sr } oder null */
  rechne(id, text, tempo) {
    const [m, s] = id.split(':'), k = m === 'st' ? 'st' : 'piper', key = `${id}|${tempo}|${text}`; if (!this.bereit.has(k)) return Promise.resolve(null); const alt = vorrat.get(key); if (alt) { vorrat.delete(key); vorrat.set(key, alt); return alt; }
    const p = new Promise((ok) => { const i = ++nr; offen.set(i, ok); W[k].postMessage(k === 'st' ? { art: 'sprich', nr: i, motor: 'st', stimme: s, text, tempo, schritte: 5, weg: 'auto' } : { art: 'sprich', nr: i, motor: 'piper', modell: m, stimme: +s, text, tempo }); }).then((r) => { if (!r) vorrat.delete(key); return r; }); vorrat.set(key, p); while (vorrat.size > 80) vorrat.delete(vorrat.keys().next().value); return p;
  },
  /** Sprache fuer einen Spruch. Wird Supertonic nicht rechtzeitig fertig, springt eine Funkstimme ein */
  async hole({ text, von, rufname = (n) => n, rolle, art = '', eile = 0, m = null }, geduld = 2600) {
    if (rolle === 'anrufer' && m?.lage) von = m.lage; // derselbe Anruf klingt immer gleich
    if (!this.da()) return null; const paket = this.bereit.has('st') ? 'voll' : 'piper', besser = m?.besser || 0; let r = rollen.fuer(von, rolle, art, paket), t = glatt(text); if (besser > 1 && !r.id.startsWith('st:')) r = { ...r, id: paket === 'voll' ? 'st:M2' : 'emotion:4' };
    /* Einzelne Woerter versteht man bei den Funkstimmen schlecht, mit dem Rufnamen davor deutlich besser */ if (r.id.startsWith('mls:') && t.length < 34 && rolle === 'einheit' && von) t = `${glatt(rufname(von))}, ${t}`; if (besser) { geduld = Math.max(geduld, 9000); eile = -0.12; }
    const z = Math.round((r.tempo + eile) / r.rate * 100) / 100; if (!/[\p{L}\p{N}]/u.test(t)) return null;
    const warte = (p, ms) => Promise.race([p, new Promise((ok) => setTimeout(ok, ms, null))]); let e = await warte(this.rechne(r.id, t, z), r.id.startsWith('st:') ? geduld : Math.max(geduld, 6000)); if (!e && r.id.startsWith('st:') && geduld < 1e5) { const q = rollen.fuer(von, rolle, art, 'piper'); e = await warte(this.rechne(q.id, t, z), 5000); } return e && { ...e, rate: r.rate, leise: r.leise };
  },
  async loesche() { this.beende(); vorrat.clear(); this.paket = 'aus'; await new Promise((ok) => { try { const r = g.indexedDB.deleteDatabase('tacksim-stimmen'); r.onsuccess = r.onerror = r.onblocked = () => ok(); } catch { ok(); } }); this.melde('aus', 'Zusatzstimmen gelöscht.'); },
};
