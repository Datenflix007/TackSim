// Winziger statischer Server für den lokalen Betrieb (nur 127.0.0.1).
import { createServer } from 'node:http';
import { createReadStream, realpathSync, statSync } from 'node:fs';
import { extname, join, sep } from 'node:path';
import { spawn } from 'node:child_process';

const WURZEL = realpathSync(import.meta.dirname);
const TYPEN = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png',
  '.jpg': 'image/jpeg', '.ico': 'image/x-icon', '.woff2': 'font/woff2', '.woff': 'font/woff',
  '.txt': 'text/plain; charset=utf-8', '.md': 'text/plain; charset=utf-8', '.pdf': 'application/pdf',
};

function datei(url) {
  const pfad = decodeURIComponent(url.split(/[?#]/)[0]);
  // Keine versteckten Dateien (.git usw.), kein "..".
  if (pfad.includes('\0') || pfad.split(/[/\\]/).some((t) => t.startsWith('.'))) return null;
  let ziel = realpathSync(join(WURZEL, pfad));
  if (statSync(ziel).isDirectory()) ziel = realpathSync(join(ziel, 'index.html'));
  return ziel.startsWith(WURZEL + sep) ? ziel : null;
}

const server = createServer((anfrage, antwort) => {
  const ende = (code, text) => {
    antwort.writeHead(code, { 'Content-Type': 'text/plain; charset=utf-8' });
    antwort.end(text);
  };
  if (anfrage.method !== 'GET' && anfrage.method !== 'HEAD') return ende(405, 'Nur GET');
  let ziel;
  try {
    ziel = datei(anfrage.url);
  } catch {
    ziel = null;
  }
  if (!ziel) return ende(404, 'Nicht gefunden');
  antwort.writeHead(200, {
    'Content-Type': TYPEN[extname(ziel).toLowerCase()] ?? 'application/octet-stream',
    'Cache-Control': 'no-cache',
  });
  if (anfrage.method === 'HEAD') return antwort.end();
  createReadStream(ziel).on('error', () => antwort.destroy()).pipe(antwort);
});

function browserOeffnen(url) {
  const [befehl, args] = process.platform === 'win32' ? ['cmd', ['/c', 'start', url]]
    : process.platform === 'darwin' ? ['open', [url]] : ['xdg-open', [url]];
  const kind = spawn(befehl, args, { stdio: 'ignore', detached: true });
  kind.on('error', () => console.log('Browser bitte selbst öffnen.'));
  kind.unref();
}

let port = 8137;
server.on('error', (fehler) => {
  if (fehler.code === 'EADDRINUSE' && port < 8237) server.listen(++port, '127.0.0.1');
  else throw fehler;
});
server.on('listening', () => {
  const url = `http://127.0.0.1:${port}/`;
  console.log(`LAGEBILD läuft auf ${url} (Beenden mit Strg+C)`);
  if (!process.argv.includes('--kein-browser')) browserOeffnen(url);
});
server.listen(port, '127.0.0.1');
