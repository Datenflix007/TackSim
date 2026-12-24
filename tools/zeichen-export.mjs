// Schreibt den Zeichenkatalog als einzelne SVG-Dateien samt Uebersicht nach zeichen/.
import { writeFileSync, mkdirSync, rmSync } from 'node:fs';
import { KATALOG, KAPITEL } from '../src/zeichen/katalog.js';
import { svg } from '../src/zeichen/baukasten.js';
const ziel = new URL('../zeichen/', import.meta.url);
rmSync(new URL('svg/', ziel), { recursive: true, force: true }); mkdirSync(new URL('svg/', ziel), { recursive: true });
const slug = (s) => s.toLowerCase().replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60);
let md = '# Taktische Zeichen\n\nNachgezeichnet nach den „Empfehlungen für Taktische Zeichen im Bevölkerungsschutz“ der Ständigen Konferenz für Katastrophenvorsorge und Bevölkerungsschutz (SKK). Nummern und Seitenzahlen verweisen auf dieses Dokument. Zeichen mit „E.“ sind Ergänzungen für die Simulation und **nicht** Teil der Empfehlung.\n';
let kap = '';
for (const k of KATALOG) {
  const datei = `${k.nr.replace(/\./g, '_')}-${slug(k.name)}.svg`; writeFileSync(new URL('svg/' + datei, ziel), svg(k.inhalt));
  if (k.kap !== kap) { kap = k.kap; md += `\n## ${kap === 'E' ? '' : kap + ' '}${KAPITEL[kap]}\n\n| Nr. | Zeichen | Bedeutung | Seite |\n|---|---|---|---|\n`; }
  md += `| ${k.nr} | <img src="svg/${datei}" width="72" alt=""> | ${k.name} | ${k.seite ?? '–'} |\n`;
}
writeFileSync(new URL('README.md', ziel), md); console.log(KATALOG.length, 'Zeichen');
