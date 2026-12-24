// Sichtung: Kategorien und mSTaRT-Vorsichtungsalgorithmus. Kein DOM.

export const SK = {
  0: { kurz: '–', name: 'ungesichtet', farbe: '#ffffff', text: 'noch nicht gesichtet', konsequenz: 'Sichtung durchführen' },
  1: { kurz: 'SK I', name: 'rot', farbe: '#e30613', text: 'akute vitale Bedrohung', konsequenz: 'Sofortbehandlung' },
  2: { kurz: 'SK II', name: 'gelb', farbe: '#ffcc00', text: 'schwer verletzt/erkrankt', konsequenz: 'Dringliche Behandlung' },
  3: { kurz: 'SK III', name: 'grün', farbe: '#1a9e3e', text: 'leicht verletzt/erkrankt', konsequenz: 'Nicht dringliche Behandlung' },
  4: { kurz: 'SK IV', name: 'blau', farbe: '#1d62b7', text: 'ohne Überlebenschance unter MANV-Bedingungen', konsequenz: 'Betreuende Behandlung' },
  5: { kurz: 'EX', name: 'schwarz', farbe: '#1a1a1a', text: 'tot', konsequenz: 'Kennzeichnung' },
};

/**
 * Vorsichtung nach mSTaRT.
 * @returns {{sk:number, schritte:{frage:string, antwort:string, ergebnis?:string}[]}}
 */
export function mstart(befund) {
  const schritte = [];
  // Fragt einen Schritt ab; bei "trifft" wird das Ergebnis am Schritt vermerkt.
  const schritt = (frage, antwort, sk, hinweis) => {
    const s = { frage, antwort };
    schritte.push(s);
    if (sk) s.ergebnis = `${SK[sk].kurz} (${SK[sk].name})${hinweis ? ' – ' + hinweis : ''}`;
    return { sk, schritte };
  };
  const jn = (w) => (w ? 'ja' : 'nein');

  if (befund.gehfaehig) return schritt('Gehfähig?', 'ja', 3);
  schritt('Gehfähig?', 'nein');

  if (befund.toedlicheVerletzung) return schritt('Tödliche Verletzung?', 'ja', 4);
  schritt('Tödliche Verletzung?', 'nein');

  if (!befund.atmung) {
    schritt('Spontanatmung vorhanden?', 'nein – Atemwege freimachen');
    if (!befund.atmungNachFreimachen) return schritt('Atmung nach Freimachen der Atemwege?', 'nein', 5);
    return schritt('Atmung nach Freimachen der Atemwege?', 'ja', 1, 'Atemwege offen halten');
  }
  schritt('Spontanatmung vorhanden?', 'ja');

  const af = `${befund.af}/min`;
  if (befund.af > 30 || befund.af < 10) return schritt('Atemfrequenz über 30 oder unter 10/min?', af, 1);
  schritt('Atemfrequenz über 30 oder unter 10/min?', af);

  if (befund.spritzendeBlutung) return schritt('Spritzende Blutung?', 'ja', 1, 'sofort Blutstillung/Tourniquet');
  schritt('Spritzende Blutung?', 'nein');

  const kreislauf = `Radialispuls ${befund.radialis ? 'tastbar' : 'nicht tastbar'}, Rekap ${String(befund.rekap).replace('.', ',')} s`;
  if (!befund.radialis || befund.rekap > 2) return schritt('Radialispuls nicht tastbar oder Rekapillarisierung über 2 s?', kreislauf, 1);
  schritt('Radialispuls nicht tastbar oder Rekapillarisierung über 2 s?', kreislauf);

  if (!befund.befolgtAnweisungen) return schritt('Befolgt einfache Anweisungen?', 'nein', 1);
  schritt('Befolgt einfache Anweisungen?', 'ja');

  if (befund.stridor) return schritt('Inhalationstrauma mit Stridor?', jn(true), 1);
  return schritt('Inhalationstrauma mit Stridor?', jn(false), 2);
}
