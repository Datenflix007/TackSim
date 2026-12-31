// Darstellung und Bedienung nach Bedarf: Schriftgroesse, Farben und Formen der Sichtung, Untertitel, Hinweise auf Geraeusche,
// ruhiges Bild ohne Blitze, Sprechtempo, Tastatur und eine Ansicht fuer den Beamer. Gilt im ganzen Programm und bleibt gespeichert.
import { h } from './dom.js'; import { lager } from './speicher.js'; import { ton } from './ton.js'; import { SK } from '../sim/sichtung.js'; import { faerbeSichtung } from '../zeichen/katalog.js'; import { SKF, vergissSprites } from './grafik.js'; import { vergissBilder } from './szene.js';
export const PALETTE = { norm: ['Standard nach Sichtungskarte', ['#e30613', '#ffcc00', '#1a9e3e', '#1d62b7', '#1a1a1a']], rg: ['Gut unterscheidbar bei Rot-Grün-Schwäche', ['#d55e00', '#f0e442', '#009e73', '#0072b2', '#1a1a1a']], kontrast: ['Starker Kontrast', ['#b00000', '#ffe100', '#006b2d', '#003a9b', '#000000']] };
export const RUHIG_SYSTEM = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
export const VORGABE = { schrift: 1, farben: 'norm', formen: false, untertitel: false, hinweise: false, ruhig: null, blitz: true, tempo: 1, beamer: false };
export const STUFEN = [[0.9, 'klein'], [1, 'normal'], [1.15, 'groß'], [1.3, 'größer'], [1.5, 'sehr groß']];
export const zugang = {
  stand: { ...VORGABE }, sz: null,
  ruhig() { return this.stand.ruhig ?? RUHIG_SYSTEM(); },
  async lade() { try { Object.assign(this.stand, (await lager.hole('werte', 'zugang')) || {}); } catch { /* ohne Speicher */ } this.wende(); },
  setze(k, v) { this.stand[k] = v; this.wende(); lager.setze('werte', 'zugang', { ...this.stand }).catch(() => {}); },
  wende() {
    const s = this.stand, P = (PALETTE[s.farben] || PALETTE.norm)[1], alt = SK[1].farbe; P.forEach((f, i) => { SK[i + 1].farbe = f; SKF[i + 1] = f; }); if (alt !== P[0]) { faerbeSichtung(P); vergissSprites(); vergissBilder(); } ton.setzen({ sprechtempo: s.tempo });
    if (typeof document !== 'undefined') { const e = document.documentElement; e.style.setProperty('--zf', String(Math.min(1.8, s.schrift * (s.beamer ? 1.25 : 1)))); P.forEach((f, i) => e.style.setProperty(`--sk${i + 1}`, f)); e.dataset.formen = s.formen ? 'an' : ''; e.dataset.ruhig = this.ruhig() ? 'an' : ''; e.dataset.beamer = s.beamer ? 'an' : ''; } if (this.sz) { this.sz.ruhig = this.ruhig(); this.sz.optionen.blitz = s.blitz; this.sz.formen = s.formen; this.sz.beamer = s.beamer; }
  },
  verbinde(sz) { this.sz = sz; this.wende(); },
};
const wahl = (n, L, w, f) => h('label', n, h('select', { onchange: (e) => f(e.target.value) }, L.map(([k, t]) => h('option', { value: k, selected: String(k) === String(w) }, t)))), haken = (n, an, f, hin) => h('label.quer', h('input', { type: 'checkbox', checked: an, onchange: (e) => f(e.target.checked) }), h('span', n, hin ? h('small', { stil: 'display:block;color:var(--tinte2)' }, hin) : null));
/** Einstellungsblock, im Spiel und im Hauptmenue gleich */
export function zugangTafel() {
  const s = zugang.stand, z = (k) => (v) => zugang.setze(k, v); return h('div.form', h('h3.zw', 'Lesbarkeit und Bedienung'), wahl('Schriftgröße', STUFEN, s.schrift, (v) => zugang.setze('schrift', +v)), wahl('Farben der Sichtung', Object.entries(PALETTE).map(([k, [n]]) => [k, n]), s.farben, z('farben')), haken('Sichtung zusätzlich mit Ziffern I bis V und EX', s.formen, z('formen')), haken('Untertitel für Funk und Telefon', s.untertitel, z('untertitel')), haken('Hinweise auf Geräusche', s.hinweise, z('hinweise'), 'Zeigt zum Beispiel „Martinshorn von links“'), haken('Ruhiges Bild', zugang.ruhig(), z('ruhig'), RUHIG_SYSTEM() ? 'Dein Gerät bittet um weniger Bewegung' : 'Weniger Bewegung, Blaulicht ohne Blinken'), haken('Lichtblitze zeigen', s.blitz, z('blitz'), 'Aus: kein Blitzen von Blaulicht und Gewitter'), wahl('Sprechtempo', [[0.75, 'langsam'], [0.9, 'etwas langsamer'], [1, 'normal'], [1.15, 'schneller']], s.tempo, (v) => zugang.setze('tempo', +v)), haken('Ansicht für Beamer', s.beamer, z('beamer'), 'Größere Schrift und Zeichen, kräftige Beschriftung'));
}
const SEITE = (p) => p < -0.3 ? ' von links' : p > 0.3 ? ' von rechts' : '';
export const KLANGNAME = { martinhorn: 'Martinshorn', presslufthorn: 'Presslufthorn', feuer: 'Feuer knistert', wasser: 'Löschwasser rauscht', 'k:donner': 'Donner', 'k:glocke': 'Kirchenglocken', 'k:gong': 'Alarmgong auf der Wache', 'k:tor': 'Tor der Wache öffnet', 'k:generator': 'Stromerzeuger läuft', 'k:stimmen': 'Rufe an der Einsatzstelle', 'k:bahnhof': 'Durchsage am Bahnhof', 'k:schulhof': 'Schulhof' };
export const zugangAnsicht = {
  /** Untertitel: Wer spricht auf welcher Gruppe? an = false blendet kurz danach aus */
  untertitel(m, an = true, dauer) {
    if (!zugang.stand.untertitel) { if (this.utEl) this.utEl.hidden = true; return; } this.utEl ||= (() => { const e = h('div.untertitel', { role: 'status', 'aria-live': 'polite' }); this.wurzel.append(e); return e; })(); clearTimeout(this.utUhr); if (!an) { this.utUhr = setTimeout(() => { this.utEl.hidden = true; }, 900); return; }
    const K = m.kanal ? (m.kanal === 'TEL' ? 'Telefon' : this.sim.kanalName(m.kanal)) : m.rolle === 'anrufer' ? 'Telefon' : ''; this.utEl.replaceChildren(h('b', `${m.von && !/^n\d+$/.test(m.von) ? m.von : 'Anrufende Person'}${K ? ` (${K})` : ''}: `), m.text); this.utEl.hidden = false; if (dauer) this.utUhr = setTimeout(() => { this.utEl.hidden = true; }, dauer);
  },
  /** Ohne Sprachausgabe laeuft der Untertitel nach Lesezeit */
  untertitelStumm(m) { if (zugang.stand.untertitel && !(ton.einstellungen.an && ton.einstellungen.sprache && ton.einstellungen.funkstart === 'auto') && m.prio > 0) this.untertitel(m, true, 2200 + m.text.length * 62); },
  /** Hinweise auf Geraeusche, hoechstens zwei zugleich und nur bei neuen Quellen */
  klangHinweis(A) {
    if (!zugang.stand.hinweise) { if (this.khEl) this.khEl.hidden = true; return; } const L = A.filter((a) => KLANGNAME[a.art] && a.laut > 0.05).sort((a, b) => b.laut - a.laut), jetzt = new Set(L.map((a) => a.art)), alt = this.khAlt || new Set(); for (const a of L) if (!alt.has(a.art)) this.hinweisZeile(KLANGNAME[a.art] + SEITE(a.pan || 0)); this.khAlt = jetzt;
  },
  hinweisZeile(t) { if (!zugang.stand.hinweise) return; this.khEl ||= (() => { const e = h('div.klanghinweis', { 'aria-hidden': 'true' }); this.wurzel.append(e); return e; })(); this.khEl.hidden = false; const z = h('span', t); this.khEl.append(z); while (this.khEl.children.length > 2) this.khEl.firstChild.remove(); setTimeout(() => z.remove(), 3500); },
  /** Tasten fuer die Bedienung ohne Maus. true, wenn die Taste verarbeitet wurde */
  tasteZusatz(k, e) {
    if ((k === 'm' || k === 'M') && !e.ctrlKey && !e.metaKey && !e.altKey && this.sprachTaste(e)) return true;
    const s = this.sim, naechste = (L, f) => { if (!L.length) return; const i = L.findIndex((q) => this.auswahl.has(q.id)); f(L[(i + (e.shiftKey ? L.length - 1 : 1)) % L.length]); }; if (e.ctrlKey || e.metaKey || e.altKey) return false; const K = k.toLowerCase();
    if (K === 'v') { naechste(Object.values(s.F).filter((f) => f.status !== 2 || f.ab !== null), (f) => { this.waehle('fz', f.id); this.springe(f.x, f.y, Math.max(1.4, this.sz.s.z)); }); return true; } if (K === 't') { naechste(Object.values(s.T).filter((t) => !t.im), (t) => { this.waehle('trupp', t.id); this.springe(t.x, t.y, Math.max(3, this.sz.s.z)); }); return true; } if (K === 'p' && this.funktion !== 'lst') { naechste(s.patienten(null, (p) => p.entdeckt && !['klinik', 'entlassen'].includes(p.ort)), (p) => this.zeigePatient(p)); return true; }
    if (K === 'n') { const a = s.anfragen.find((q) => s.sieht(q, this.funktion)); if (a) { this.offeneAnfrage = a.id; this.zeigeAnfragen(true); this.anfEl.querySelector('button')?.focus(); } return true; } if (K === 'b') { const w = this.sz.s, r = this.feld.getBoundingClientRect(); this.kontext(w.w / 2, w.h / 2, r.left + w.w / 2, r.top + w.h / 2); this.mEl?.querySelector('button')?.focus(); this.fadenkreuz(); return true; } if (k === '?') { this.menue(); return true; } return false;
  },
  /** Pfeiltasten im Menue */
  menueTaste(e) { if (!this.mEl?.contains(document.activeElement) || !['ArrowDown', 'ArrowUp'].includes(e.key)) return false; const B = [...this.mEl.querySelectorAll('button:not(:disabled)')], i = B.indexOf(document.activeElement); B[(i + (e.key === 'ArrowDown' ? 1 : B.length - 1)) % B.length]?.focus(); e.preventDefault(); return true; },
  fadenkreuz() { this.sz.effekt(...this.sz.zuWelt(this.sz.s.w / 2, this.sz.s.h / 2), '#0a4a9b'); },
};
