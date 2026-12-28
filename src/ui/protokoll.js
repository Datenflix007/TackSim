// Sitzungsprotokoll fuer Fehlermeldungen: letzte Befehle, Ereignisse und technische Fehler im Speicher des Browsers.
// Freitexte und Namen werden nicht aufgezeichnet. Verschickt wird nichts, bis ein Mensch das Protokoll in ein Issue uebernimmt.
import { mmss } from './dom.js'; import { VERSION } from '../projekt.js';
const L = [], MAX = 400, FREITEXT = new Set(['meldeText', 'schreibeTagebuch', 'textZeichen', 'setzeZeichen', 'zeichneLinie', 'zeigeHin', 'liestPost']); const start = Date.now(); let fehler = 0;
const kurz = (v) => typeof v === 'string' ? v.slice(0, 24) : typeof v === 'number' ? String(Math.round(v * 10) / 10) : Array.isArray(v) ? `[${v.length > 6 ? v.length + ' Werte' : v.map(kurz).join(' ')}]` : v && typeof v === 'object' ? '{…}' : String(v);
export const protokoll = {
  merke(art, text, t) { L.push({ z: Date.now() - start, t, art, text: String(text).slice(0, 260) }); if (L.length > MAX) L.shift(); if (art === 'FEHLER') fehler++; },
  befehl(name, args, t) { this.merke('Befehl', FREITEXT.has(name) ? name : `${name}(${args.map(kurz).join(', ')})`, t); },
  get fehler() { return fehler; },
  zeilen(n = MAX) { return L.slice(-n).map((e) => `${mmss(e.z / 1000)}${e.t !== undefined ? ` | ${mmss(e.t)}` : ''} ${e.art}: ${e.text}`); },
  kopf(sim, ansicht) { const n = navigator, z = [`TackSim ${VERSION}`, `Browser: ${n.userAgent}`, `Fenster: ${innerWidth} x ${innerHeight}, Faktor ${devicePixelRatio}, ${matchMedia('(pointer:coarse)').matches ? 'Touch' : 'Maus'}, Sprache ${n.language}`, `Sitzung seit ${mmss((Date.now() - start) / 1000)} min, technische Fehler: ${fehler}`]; if (ansicht) z.push(`Tempo ${ansicht.tempo}, Bilder pro Sekunde ${Math.round(ansicht.fps || 0)}, Funktion ${ansicht.funktion}${ansicht.netz ? ', Mehrspieler' : ''}`); if (!sim) z.push('Kein Spiel geöffnet'); return z.join('\n'); },
  /** Vollstaendiger Text: Kopf, Stand der Simulation, letzte Ereignisse */
  bericht(sim, ansicht, lid) { return [this.kopf(sim, ansicht), sim ? '\n== Stand der Simulation ==\n' + sim.fehlerbericht(lid) : '', '\n== Letzte Ereignisse (Sitzung | Übungszeit) ==\n' + (this.zeilen().join('\n') || 'keine')].filter(Boolean).join('\n'); },
};
if (typeof addEventListener === 'function') { addEventListener('error', (e) => protokoll.merke('FEHLER', `${e.message} (${String(e.filename || '').split('/').pop()}:${e.lineno})${e.error?.stack ? ' ' + e.error.stack.split('\n').slice(1, 3).map((q) => q.trim().replace(/https?:\/\/\S+\//g, '')).join(' < ') : ''}`)); addEventListener('unhandledrejection', (e) => protokoll.merke('FEHLER', 'Promise: ' + (e.reason?.message || e.reason))); const alt = console.error; console.error = (...a) => { protokoll.merke('FEHLER', a.map((q) => q?.message || (typeof q === 'object' ? kurz(q) : q)).join(' ')); alt.apply(console, a); }; }
