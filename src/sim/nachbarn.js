// Nachbarleitstellen: Fahrzeuge aus angrenzenden Kreisen anfragen. Jede Leitstelle hat einen eigenen Bestand, behaelt eine
// Reserve fuer ihr Gebiet und sagt ab, was sie nicht entbehren kann. Bestand, Reserve und Antwortzeit sind Annahmen.
import { TYPEN } from '../data/fahrzeuge.js';
const BESTAND = { RTW: 7, NEF: 3, KTW: 4, ELW1: 2, HLF20: 4, LF20: 5, DLK: 2, TLF: 2, RW: 1, GWG: 1, SW: 1, GWSAN: 1, KTWB: 2, FUSTW: 4, WLF_MANV: 1 };
export const NACHBARTYPEN = Object.keys(BESTAND);
const FIKTIV = [['Saaletal', -1, 0.2, 21], ['Nordharz', 0.1, -1, 28], ['Elsteraue', 1, 0.1, 24], ['Thüringer Becken', -0.3, 1, 33]];
const h = (s) => { let q = 7; for (const c of String(s)) q = Math.imul(q ^ c.charCodeAt(0), 16777619); return (q >>> 0) % 1000 / 1000; };
const liste = (T) => Object.entries(T.reduce((a, t) => (a[t] = (a[t] || 0) + 1, a), {})).map(([t, n]) => `${n} ${TYPEN[t].kurz}`).join(', ');

export const nachbarn = {
  /** [{ id, name, x, y (Einfahrt am Kartenrand), km }] */
  leitstellen() {
    if (this._leitstellen) return this._leitstellen; const [x0, y0, x1, y1] = this.karte.grenzen, mx = (x0 + x1) / 2, my = (y0 + y1) / 2, K = this.karte.leitstellen?.length ? this.karte.leitstellen : FIKTIV.map(([n, rx, ry, km]) => ({ name: `Leitstelle ${n}`, rx, ry, km }));
    const L = K.slice(0, 8).map((k, i) => { const l = Math.hypot(k.rx, k.ry) || 1, f = this.graph.fang(mx + k.rx / l * (x1 - x0) * 0.49, my + k.ry / l * (y1 - y0) * 0.49); return { id: 'nb' + i, name: k.name, km: k.km || 25, groesse: k.groesse || 1, x: f?.x ?? mx, y: f?.y ?? my }; }); Object.defineProperty(this, '_leitstellen', { value: L, enumerable: false, configurable: true }); return L;
  },
  /** Was diese Leitstelle zurzeit noch hat: Bestand, davon abgegeben und im eigenen Gebiet gebunden */
  nachbarStand(id) {
    const n = this.leitstellen().find((q) => q.id === id); if (!n) return {}; const weg = (this.nachbarWeg || []).filter((w) => w.n === id && w.bis > this.t), aus = {}; for (const [t, m] of Object.entries(BESTAND)) { const alle = Math.max(1, Math.round(m * n.groesse * (0.75 + h(id + t + this.seed) * 0.5))), dort = Math.floor(alle * 0.45 * h(id + t + Math.floor(this.t / 900) + this.seed)), da = Math.max(0, alle - dort - weg.filter((w) => w.typ === t).length); aus[t] = { alle, da, gibt: alle < 3 ? Math.min(1, da) : Math.max(0, da - Math.ceil(alle * 0.35)) }; } return aus;
  },
  /** Fahrzeit bis zur Kartengrenze in Sekunden, mit Ausruecken */
  nachbarZeit(n, typ) { return this.D(TYPEN[typ]?.luft ? 420 : 200 + n.km * 1000 / (['rd', 'pol'].includes(TYPEN[typ]?.org) ? 24 : 19) * 0.45); },
  /** Anfrage stellen. Die Antwort kommt nach kurzer Ruecksprache, zugesagte Fahrzeuge fahren an der Kreisgrenze ein */
  frageNachbar(id, lid, typen) {
    const n = this.leitstellen().find((q) => q.id === id), l = this.L[lid]; if (!n || !l || l.status === 'beendet' || !Array.isArray(typen)) return; const T = typen.filter((t) => t in BESTAND).slice(0, 20); if (!T.length) return; if ((this.nachbarFragt ||= []).some((q) => q.n === id && q.l === lid)) { this.melde('tipp', { text: `${n.name} prüft deine letzte Anfrage noch.` }); return; }
    this.nachbarFragt.push({ n: id, l: lid }); this.sprich('Leitstelle', `Anfrage an ${n.name} für ${l.titel}: ${liste(T)}.`, { an: n.name, rolle: 'lst', prio: 1, lage: lid }); this.plane(this.D(35 + this.rp() * 45), { tu: 'nachbarAntwort', a: [id, lid, T] }); this.melde('stand');
  },
  nachbarAntwort(id, lid, T) {
    this.nachbarFragt = (this.nachbarFragt || []).filter((q) => q.n !== id || q.l !== lid); const n = this.leitstellen().find((q) => q.id === id), l = this.L[lid]; if (!n || !l || l.status === 'beendet') return; const S = this.nachbarStand(id), ja = [], nein = []; for (const t of T) { if (S[t].gibt > 0) { S[t].gibt--; ja.push(t); } else nein.push(t); }
    if (!ja.length) { this.sprich(n.name, `Bei uns ist zurzeit nichts davon frei: ${liste(nein)}. Bitte eine andere Leitstelle fragen.`, { an: 'Leitstelle', rolle: 'lst', prio: 2, lage: lid }); this.melde('stand'); return; }
    let max = 0; for (const t of ja) { const v = this.nachbarZeit(n, t) * (0.9 + this.rp() * 0.25), e = 'n' + this.id('e'); max = Math.max(max, v); (this.nachbarWeg ||= []).push({ n: id, typ: t, bis: this.t + this.D(5400) }); this.plane(v, { tu: 'nachbarDa', a: [t, lid, e, id] }); (l.erwartet ||= []).push({ id: e, name: `${TYPEN[t].kurz}, ${n.name}`, an: this.t + v }); }
    this.sprich(n.name, `Wir schicken ${liste(ja)}, an der Kreisgrenze in etwa ${Math.max(1, Math.round(max / 60))} Minuten.${nein.length ? ` Nicht abgeben können wir ${liste(nein)}.` : ''}`, { an: 'Leitstelle', rolle: 'lst', prio: 2, lage: lid }); this.nachbarWeg = this.nachbarWeg.filter((w) => w.bis > this.t); this.melde('stand');
  },
  /** Beste Leitstelle fuer fehlende Fahrzeuge: gibt am meisten davon ab, bei Gleichstand die naechste */
  nachbarFuer(typen) { let b = null, p = -1; for (const n of this.leitstellen()) { const S = this.nachbarStand(n.id); let q = 0; const z = {}; for (const t of typen) if (t in S && (z[t] = (z[t] || 0) + 1) <= S[t].gibt) q++; const w = q - n.km / 1000; if (q && w > p) { p = w; b = n; } } return b; },
};
