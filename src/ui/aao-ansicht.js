// Fahrzeuge suchen und anfordern, Alarm- und Ausrueckeordnung bearbeiten
import { h, taste, zeichen, leer, mmss, dialog } from './dom.js'; import { TYPEN } from '../data/fahrzeuge.js'; import { fzZeichen } from './szene.js';
import { aaoListe, passtSuche, NICHTAAO } from '../sim/aao.js'; import { lager } from './speicher.js';
const ORG = [['', 'alle'], ['fw', 'Feuerwehr'], ['hiorg', 'Rettungsdienst'], ['thw', 'THW'], ['pol', 'Polizei']]; const ALLE = Object.keys(TYPEN).filter((t) => !NICHTAAO(t));
const suchfeld = (hinweis, f) => h('input.suchfeld', { type: 'search', placeholder: hinweis, 'aria-label': hinweis, autocomplete: 'off', oninput: (e) => f(e.target.value) });
const haeufe = (T) => { const M = new Map(); for (const t of T) M.set(t, (M.get(t) || 0) + 1); return [...M]; };
export const aaoAnsicht = {
  /** Einzelne Typen suchen: erst der Landkreis, sonst die Nachbarkreise */
  fahrzeugSuche(l) {
    const s = this.sim, korb = new Map(); let q = '', org = ''; const liste = h('div.typliste'), unten = h('div.knopfe.voll'), filter = h('div.knopfe');
    const bau = () => {
      leer(filter, ORG.map(([k, n]) => taste(n, () => { org = k; bau(); }, { an: org === k, kl: 'taste.klein' })));
      const T = ALLE.filter((t) => (!org || TYPEN[t].org === org) && passtSuche(t, q)).map((t) => [t, s.typStand(t, l.id)]).sort((a, b) => !!b[1].frei - !!a[1].frei || TYPEN[a[0]].kurz.localeCompare(TYPEN[b[0]].kurz, 'de'));
      leer(liste, T.length ? T.map(([t, z]) => { const n = korb.get(t) || 0; return h('div.zeile.typ' + (n ? '.an' : ''), zeichen(fzZeichen(t), 42), h('span.t', h('b', TYPEN[t].kurz), h('small', TYPEN[t].name), h('small', z.frei ? `Landkreis: ${z.frei} von ${z.da} frei, etwa ${mmss(z.zeit || 0)}` : z.da ? `Landkreis: alle ${z.da} gebunden, Nachbarkreis etwa ${mmss(z.ueber)}` : `überregional, etwa ${mmss(z.ueber)}`, z.hier ? ` · ${z.hier} an der Einsatzstelle` : '')), h('span.anzahl', h('button.taste.klein', { type: 'button', disabled: !n, 'aria-label': `${TYPEN[t].kurz} weniger`, onclick: () => { n > 1 ? korb.set(t, n - 1) : korb.delete(t); bau(); } }, '−'), h('b', String(n)), h('button.taste.klein', { type: 'button', 'aria-label': `${TYPEN[t].kurz} mehr`, onclick: () => { korb.set(t, n + 1); bau(); } }, '+'))); }) : h('p.leertext', 'Kein Fahrzeugtyp passt zu dieser Suche.'));
      const K = [...korb].flatMap(([t, n]) => Array(n).fill(t)); leer(unten, taste(K.length ? `${haeufe(K).map(([t, n]) => (n > 1 ? n + ' × ' : '') + TYPEN[t].kurz).join(', ')} ${this.funktion === 'el' ? 'bei der Leitstelle anfordern' : 'alarmieren'}` : 'Noch nichts gewählt', () => { s.fordereTypen(l.id, K, this.funktion !== 'el'); d.close(); this.toast('Anforderung ist raus.'); }, { kl: 'taste.haupt', aus: !K.length }));
    };
    const feld = suchfeld('Typ suchen, zum Beispiel ELW San oder Drehleiter', (v) => { q = v; bau(); }); bau(); const d = dialog(`Fahrzeuge anfordern: ${l.titel}`, h('div.typsuche', feld, filter, liste, unten), { zu: () => this.zeigeInsp(true) }); feld.focus();
  },
  /** AAO: je Stichwort die erste Welle. Gilt fuer neue Einsaetze und wird im Browser gemerkt */
  aaoDialog() {
    const s = this.sim, L = aaoListe(); let q = '', offen = null; const liste = h('div.typliste'); const merke = () => { lager.setze('werte', 'aao', { ...(this.simRoh.aao || {}) }).catch(() => {}); };
    const setze = (k, T) => { s.setzeAao(k, T); setTimeout(() => { merke(); bau(); }, this.simRoh.spiegel ? 250 : 0); };
    const bau = () => { const w = q.toLowerCase().trim(), M = L.filter((e) => !w || `${e.stichwort} ${e.name} ${e.gruppe}`.toLowerCase().includes(w)); let g = null; leer(liste, M.length ? M.flatMap((e) => { const T = this.simRoh.aaoFuer(e.stichwort, e.aao), neu = !!this.simRoh.aao && Object.hasOwn(this.simRoh.aao, e.stichwort), auf = offen === e.stichwort; const kopf = e.gruppe !== g ? h('div.gruppe', e.gruppe) : null; g = e.gruppe;
      return [kopf, h('div.aaozeile' + (neu ? '.neu' : ''), h('button.zeile', { type: 'button', 'aria-expanded': String(auf), onclick: () => { offen = auf ? null : e.stichwort; bau(); } }, h('span.t', h('b', e.stichwort), h('small', e.name + (neu ? ', geändert' : '')), auf ? null : h('small', haeufe(T).map(([t, n]) => (n > 1 ? n + ' × ' : '') + TYPEN[t].kurz).join(', ') || 'keine Fahrzeuge'))), auf ? h('div.aaowahl', h('div.chips', T.map((t, i) => h('button.chip', { type: 'button', title: `${TYPEN[t].name} streichen`, onclick: () => setze(e.stichwort, T.filter((_, j) => j !== i)) }, zeichen(fzZeichen(t), 34), TYPEN[t].kurz, ' ×'))), h('select', { 'aria-label': 'Fahrzeug ergänzen', onchange: (v) => { if (v.target.value) setze(e.stichwort, [...T, v.target.value]); } }, h('option', { value: '' }, 'Fahrzeug ergänzen …'), [...ALLE].sort((a, b) => TYPEN[a].kurz.localeCompare(TYPEN[b].kurz, 'de')).map((t) => h('option', { value: t }, `${TYPEN[t].kurz}, ${TYPEN[t].name}`))), neu ? taste('Vorgabe wiederherstellen', () => setze(e.stichwort, null), { kl: 'taste.klein' }) : null) : null)]; }) : h('p.leertext', 'Kein Stichwort gefunden.')); };
    const feld = suchfeld('Stichwort suchen, zum Beispiel MANV oder B 3', (v) => { q = v; bau(); }); bau(); dialog('Alarm- und Ausrückeordnung', h('div.typsuche', h('p', 'Die Liste bestimmt den Alarmvorschlag. Änderungen gelten für neue Einsätze und bleiben in diesem Browser gespeichert.'), feld, liste), { zu: () => { if (this.wahl) this.zeigeInsp(true); } });
  },
  ladeAaoGemerkt() { lager.hole('werte', 'aao').then((o) => { if (o && !this.simRoh.aao && !this.simRoh.spiegel) this.simRoh.ladeAao(o); }).catch(() => {}); },
};
