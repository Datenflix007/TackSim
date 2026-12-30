// Karte mit KI bauen: Angaben eintragen, Prompt kopieren, Ergebnis importieren.
import { h, taste } from './dom.js'; import { herunterladen } from './speicher.js'; import { kartenprompt } from '../data/kartenprompt.js';
const merk = { gebiet: '', quellen: '', wuensche: '' };
export function kartenpromptAnsicht() {
  const vor = h('textarea.promptfeld', { readonly: true, rows: 16, spellcheck: 'false', 'aria-label': 'Vollständiger Prompt' }), st = h('span.promptstand', { role: 'status' }), neu = () => { vor.value = kartenprompt(merk); st.textContent = ''; };
  const feld = (k, n, platz, zeilen) => h('label', n, h(zeilen ? 'textarea' : 'input', { ...(zeilen ? { rows: zeilen } : { type: 'text' }), placeholder: platz, wert: merk[k], oninput: (e) => { merk[k] = e.target.value; neu(); } }));
  const kopiere = async () => { try { await navigator.clipboard.writeText(vor.value); st.textContent = 'Prompt liegt in der Zwischenablage.'; } catch { ganz.open = true; vor.focus(); vor.select(); st.textContent = 'Der Browser erlaubt das Kopieren nicht. Der Text ist markiert, kopiere ihn mit Strg+C.'; } };
  const ganz = h('details', h('summary', 'Vollständigen Prompt ansehen'), vor); neu();
  return h('section.kartenprompt', h('h3.zw', 'Karte mit KI bauen'), h('p', 'Mit diesem Prompt baut dir ein Sprachmodell eine Karte mit echten Wachen und Fahrzeugen. Am besten klappt es mit einem Modell, das Code ausführen und ins Internet gehen kann. Die fertige Datei lädst du oben über „Karte importieren“.'),
    h('div.form', feld('gebiet', 'Gebiet', 'z. B. Jena, dazu der Saale-Holzland-Kreis'), feld('quellen', 'Quellen (freiwillig)', 'Links zu Wachen- und Fahrzeuglisten', 2), feld('wuensche', 'Eigene Angaben (freiwillig)', 'z. B. Rettungswache Nord: 2 RTW, 1 NEF', 4),
      h('div.knopfe', taste('Prompt kopieren', kopiere, { kl: 'taste.haupt' }), taste('Als Datei speichern', () => herunterladen('TackSim-Kartenprompt.md', vor.value, 'text/markdown')), st), ganz),
    h('p.promptwarnung', 'Prüfe das Ergebnis im Editor. Sprachmodelle können Wachen und Fahrzeuge erfinden.'));
}
