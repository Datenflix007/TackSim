// Baut dist/lagebild.html: eine eigenständige Datei, die auch per Doppelklick (file://) läuft.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import * as esbuild from 'esbuild';

const wurzel = join(import.meta.dirname, '..');
const index = join(wurzel, 'index.html');
if (!existsSync(index)) {
  console.error(`Fehler: ${index} fehlt – ohne index.html kann nicht gebaut werden.`);
  process.exit(1);
}

async function buendeln(einstieg, optionen) {
  const ergebnis = await esbuild.build({
    absWorkingDir: wurzel,
    entryPoints: [einstieg],
    bundle: true,
    write: false,
    minify: true,
    charset: 'utf8',
    legalComments: 'inline',
    logLevel: 'warning',
    ...optionen,
  });
  return ergebnis.outputFiles[0].text;
}

const js = await buendeln('src/main.js', { format: 'iife', target: 'es2022' });
const css = await buendeln('src/stil/lagebild.css', {
  loader: { '.woff2': 'dataurl', '.woff': 'dataurl', '.ttf': 'dataurl', '.svg': 'dataurl', '.png': 'dataurl' },
});

let html = readFileSync(index, 'utf8');

function ersetzen(muster, ersatz, name) {
  if (!muster.test(html)) {
    console.error(`Fehler: ${name} in index.html nicht gefunden.`);
    process.exit(1);
  }
  // Funktion als Ersatz, damit "$&" usw. im Bündel nicht ausgewertet werden.
  html = html.replace(muster, ersatz);
}

ersetzen(/<link\b[^>]*href=["'](?:\.\/)?src\/stil\/lagebild\.css["'][^>]*>/i,
  () => `<style>${css.replace(/<\/style/gi, '<\\/style')}</style>`, 'Stylesheet-Tag');
ersetzen(/<script\b[^>]*src=["'](?:\.\/)?src\/main\.js["'][^>]*>\s*<\/script>/i, () => '', 'Skript-Tag');
// Das Modul lief verzögert; das Inline-Skript gehört deshalb ans Ende des body.
const skript = `<script>${js.replace(/<\/script/gi, '<\\/script').replace(/<!--/g, '\\x3C!--')}</script>\n`;
const ende = html.toLowerCase().lastIndexOf('</body>');
html = ende < 0 ? html + skript : html.slice(0, ende) + skript + html.slice(ende);

const ziel = join(wurzel, 'dist', 'lagebild.html');
mkdirSync(join(wurzel, 'dist'), { recursive: true });
writeFileSync(ziel, html);
console.log(`${relative(wurzel, ziel)} gebaut (${(Buffer.byteLength(html) / 1024).toFixed(0)} KB)`);
