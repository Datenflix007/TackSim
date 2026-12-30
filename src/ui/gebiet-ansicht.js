/* Gebietsabsicherung: Fahrzeuge verlegen und Bereitstellungsraeume ohne Einsatz */
import { h, leer, taste, dialog, zeichen } from './dom.js';
import { fzZeichen } from './szene.js';
import { STELLEN, TYPEN } from '../sim/sim.js';
import { NACH_NR } from '../zeichen/katalog.js';
import { GASTPLATZ, GBRPLATZ, GBRMAX } from '../sim/gebiet.js';

export const gebietAnsicht = {
  gebietTeil(id, name, extern) {
    if (extern) return null; const s = this.sim, G = s.gaeste(id), raum = (s.gebiete || []).some((g) => g.id === id); return h('div.abschnitt', h('h3', 'Gebietsabsicherung', h('small', `${G.length} von ${raum ? GBRPLATZ : GASTPLATZ} Plätzen belegt`)), h('div.knopfe', taste('Fahrzeuge hierher verlegen …', () => this.gebietDialog(id, name), { kl: 'taste.klein', aus: s.gebietPlatz(id) <= 0 }), G.length ? taste('Alle zurückschicken', () => { s.loeseGebiet(G.map((f) => f.id)); this.zeigeInsp(true); }, { kl: 'taste.klein' }) : null));
  },
  i_gbr(g) { const s = this.sim, G = s.gaeste(g.id); return [this.ikopf(zeichen(NACH_NR[STELLEN.br.nr].inhalt, 50), g.name, g.ort || 'ohne Einsatz'), G.length ? h('div', { stil: 'display:grid;gap:4px' }, G.map((f) => this.fzZeile(f))) : h('p', 'Noch keine Fahrzeuge. Was hier steht, rückt bei Alarm ohne Ausrückezeit aus.'), this.gebietTeil(g.id, g.name), h('div.knopfe', taste('Bereitstellungsraum auflösen', () => { s.entferneGebietsraum(g.id); this.waehle(null); }, { kl: 'taste.klein' }))]; },
  gebietDialog(id, name) {
    const s = this.sim, g = new Set(), inh = h('div'); const platz = s.gebietPlatz(id); const kopf = () => `${g.size} gewählt, ${platz} ${platz === 1 ? 'Platz' : 'Plätze'} frei`;
    const bau = () => { const F = s.gebietFrei(id); leer(inh, h('p', kopf()), s.wachen.map((w) => { const L = F.filter((f) => (f.heimat || f.wache) === w.id); if (!L.length) return null; const alle = Object.values(s.F).filter((f) => (f.heimat || f.wache) === w.id).length; return [h('div.gruppe', { stil: 'font-size:15px' }, w.name, h('span', `${L.length} von ${alle} frei`)), h('div.chips', { stil: 'margin:4px 0 8px' }, L.map((f) => h('button.chip', { type: 'button', title: f.ruf, disabled: !g.has(f.id) && g.size >= platz, 'aria-pressed': String(g.has(f.id)), onclick: () => { g.has(f.id) ? g.delete(f.id) : g.add(f.id); bau(); } }, zeichen(fzZeichen(f.typ), 40), TYPEN[f.typ].kurz)))]; })); };
    bau(); const d = dialog(`Fahrzeuge verlegen: ${name}`, inh, { fuss: [taste('Abbrechen', () => d.close()), taste('Verlegen', () => { if (g.size) s.stationiere([...g], id); d.close(); this.zeigeInsp(true); }, { kl: 'taste.haupt' })] });
  },
  gebietWahl() {
    const s = this.sim, R = s.gebiete || []; const zeile = (o, art) => { const L = Object.values(s.F).filter((f) => (art === 'gbr' ? f.gbr : f.wache) === o.id), frei = L.filter((f) => [1, 2].includes(f.status) && f.ab === null).length; return h('button.zeile', { type: 'button', onclick: () => { d.close(); this.waehle(art, o.id); this.springe(o.x, o.y); } }, h('span.t', h('b', o.name), h('small', `${frei} von ${L.length} frei${s.gaeste(o.id).length ? `, davon ${s.gaeste(o.id).length} zur Absicherung` : ''}`))); };
    const d = dialog('Gebiet absichern', h('div', h('p', `Verlege freie Fahrzeuge auf eine leere Wache (höchstens ${GASTPLATZ}) oder halte sie in einem Bereitstellungsraum ohne Einsatz vor (höchstens ${GBRPLATZ}).`), R.length ? [h('div.gruppe', 'Bereitstellungsräume'), h('div', { stil: 'display:grid;gap:4px' }, R.map((g) => zeile(g, 'gbr')))] : null, h('div.gruppe', 'Wachen'), h('div', { stil: 'display:grid;gap:4px' }, s.wachen.filter((w) => !w.extern).map((w) => zeile(w, 'wache')))), { fuss: [taste('Schließen', () => d.close()), taste('Bereitstellungsraum setzen …', () => { d.close(); this.setzModus({ art: 'punkt', hinweis: 'Klick auf die Karte, wo der Bereitstellungsraum stehen soll. Esc bricht ab.', f: (x, y) => s.setzeGebietsraum(x, y) }); }, { kl: 'taste.haupt', aus: R.length >= GBRMAX })] });
  },
};
