// Pressesprecher und Pressekonferenz. Der Sprecher (S5 oder besetzter Pressesammelpunkt) gibt selbst Mitteilungen heraus,
// beantwortet Anfragen der Medien und fuehrt Konferenzen. Der Mensch legt nur noch die Linie fest, kann die schnellen
// Fragen aber auch selbst beantworten oder waehrend der Konferenz abgeben.
import { LINIEN, FRAGEN } from '../data/pressefragen.js';
const TITEL = new Set(['Presse', 'Presse am Band', 'Handyvideos der Zuschauer', 'Gerüchte im Netz', 'Interview anfragen', 'Fotos der Kräfte', 'Bürgertelefon einrichten?', 'Anwohner verunsichert', 'Bürgermeister vor Ort', 'Bekannte Person verletzt']);
export const ANTWORTZEIT = 16, RUNDEN = 5;
export const presse = {
  sprecherDa(l) { return !!l && (!this.mensch.el || !!l.stab?.S5 || this.stellenVon(l.id, 'presse').some((s) => s.status === 'ok')); },
  sprecherFrei(l) { return this.sprecherDa(l) && l.sprecherAus !== true; },
  setzeSprecher(lid, an) { const l = this.L[lid]; if (!l) return; l.sprecherAus = !an; this.sprich(this.el, an ? 'Pressesprecher: Du entscheidest selbst und meldest nur Wichtiges.' : 'Pressesprecher: Bitte alles vorher mit mir abstimmen.', { an: 'Pressesprecher', rolle: 'el', prio: 0, lage: lid }); this.melde('stand'); },
  presseLog(l, text) { (l.presseLog ||= []).push({ t: Math.round(this.t), text }); if (l.presseLog.length > 20) l.presseLog.shift(); },
  presseTick() {
    if (this.konferenz) this.konferenzTick(); if (this.t % 5 >= 1 || this.planung) return; for (const l of Object.values(this.L)) {
      if (l.status !== 'aktiv' || !l.eintreffen || ['sanfall', 'wachdienst', 'rd'].includes(l.art)) continue; const frei = this.sprecherFrei(l);
      if (frei && this.mensch.el) for (const a of [...this.anfragen]) if (a.lage === l.id && TITEL.has(a.titel) && !a.dringend && this.t - a.t > this.D(30)) { const i = this.besteAntwort(a, 0.93); this.presseLog(l, `${a.titel}: ${a.optionen[i].text}`); this.antworteAls(a.id, i, 'Pressesprecher'); }
      if (frei && !l.stab?.S5 && this.mensch.el && l.medien > 40 && !(l.mitteilung > this.t - 900)) { this.pressemitteilung(l.id, (l.presseN = (l.presseN || 0) + 1) % 3 === 2 ? 'tel' : 'sach', 'Pressesprecher'); this.presseLog(l, 'Mitteilung mit bestätigtem Sachstand veröffentlicht'); }
      const gross = l.manv || ['CBRN', 'Polizeilage'].includes(l.gruppe) || (l.gruppe === 'Brand' && l.nKraefte > 5); if (!gross || this.mikro < 2 || this.konferenz || this.stopp || (this.szenario?.anleitung && !this.szenario.presse) || (l.konferenzN || 0) >= 2 || this.t < (l.konferenzAb ??= l.eintreffen + this.D(2600)) || this.anfragen.some((a) => a.titel === 'Pressekonferenz')) continue; if (!frei && (l.medien || 0) < 35) continue; if (this.abgearbeitet(l) && l.konferenzN) continue; this.konferenzFrage(l);
    }
  },
  konferenzFrage(l) {
    l.konferenzAb = this.t + this.D(5400); const da = this.sprecherDa(l), O = [...(da ? [{ text: 'Pressesprecher übernimmt, ich gebe nur die Linie vor', funk: 'Du übernimmst, die Linie gebe ich dir gleich', tu: 'starteKonferenz', a: [l.id, 'sprecher'], lob: 2 }] : []), { text: 'Ich stelle mich den Fragen selbst', funk: 'Ich komme zum Sammelpunkt und antworte selbst', tu: 'starteKonferenz', a: [l.id, 'el'], lob: 1 }, { text: 'Keine Konferenz, nur eine schriftliche Mitteilung', funk: 'Keine Konferenz, wir geben eine Mitteilung heraus', tu: 'pressemitteilung', a: [l.id, 'sach', da ? 'Pressesprecher' : null], lob: 0 }];
    this.anfrage({ von: da ? 'Pressesprecher' : 'Leitstelle', titel: 'Pressekonferenz', lage: l.id, chef: true, text: da ? 'Acht Redaktionen warten am Sammelpunkt. Ich würde jetzt eine kurze Pressekonferenz geben. Wie willst du es machen?' : 'Acht Redaktionen verlangen eine Pressekonferenz. Einen Pressesprecher habt ihr noch nicht. Wer spricht?', optionen: O, frist: 200, standard: da ? 0 : 1 + (O.length > 2 ? 1 : 0) });
  },
  rufeKonferenz(lid) { const l = this.L[lid]; if (l && l.status !== 'beendet' && !this.konferenz && !this.anfragen.some((a) => a.titel === 'Pressekonferenz')) this.konferenzFrage(l); },
  starteKonferenz(lid, wer) { const l = this.L[lid]; if (!l || this.konferenz || l.status === 'beendet') return; const F = FRAGEN.map((q, i) => [this.rp(), i]).sort((a, b) => a[0] - b[0]).slice(0, RUNDEN).map((q) => q[1]); l.konferenzN = (l.konferenzN || 0) + 1; this.konferenz = { lage: lid, wer: this.mensch.el ? wer : 'sprecher', phase: 'linie', linie: null, fragen: F, misch: F.map(() => { const M = [0, 1, 2]; for (let i = 2; i > 0; i--) { const j = Math.floor(this.rp() * (i + 1)); [M[i], M[j]] = [M[j], M[i]]; } return M; }), nr: 0, punkte: 0, log: [], bis: this.t + 45 }; this.melde('konferenz', { wer: this.konferenz.wer }); this.melde('stand'); },
  waehleLinie(i) { const K = this.konferenz; if (!K || K.phase !== 'linie' || !LINIEN[i]) return; K.linie = LINIEN[i].id; K.phase = 'fragen'; K.bis = this.t + (K.wer === 'el' ? ANTWORTZEIT : 6); this.melde('stand'); },
  /** Antwort auf die laufende Frage. i: Nummer der Antwort in den Daten */
  antworteKonferenz(i) { const K = this.konferenz; if (!K || K.phase !== 'fragen' || K.wer !== 'el' || ![0, 1, 2].includes(i)) return; this.konferenzAntwort(i); },
  uebergibKonferenz() { const K = this.konferenz, l = K && this.L[K.lage]; if (!K || K.wer !== 'el') return; if (!this.sprecherDa(l)) { this.melde('tipp', { text: 'Dafür brauchst du einen Pressesprecher: S5 besetzen oder einen Pressesammelpunkt einrichten.' }); return; } K.wer = 'sprecher'; if (K.phase === 'fragen') K.bis = this.t + 5; this.melde('stand'); },
  /** Feld schliessen. Laufende Fragen uebernimmt der Sprecher, ohne ihn wird schriftlich geantwortet. art digital: an die EDV geben */
  schliesseKonferenz(art) {
    const K = this.konferenz, l = K && this.L[K.lage]; if (!K) return; const digital = art === 'digital';
    if (digital && l) { this.presseLog(l, 'Pressekonferenz zur Digitalisierung an die EDV gegeben'); (l.digital ||= []).push({ t: Math.round(this.t), log: K.log.slice() }); this.sprich('Pressesprecher', 'Mitschnitt und Protokoll der Pressekonferenz gehen zur Digitalisierung an die EDV.', { prio: 0, lage: l.id }); }
    if (K.phase !== 'ende' && l && l.status !== 'beendet') { if (this.sprecherDa(l)) { K.wer = 'sprecher'; K.zu = true; if (K.phase === 'linie') this.waehleLinie(0); K.bis = Math.min(K.bis, this.t + 5); this.melde('stand'); return; } this.pressemitteilung(l.id, 'sach', null); }
    this.konferenz = null; this.melde('stand');
  },
  konferenzAntwort(i) {
    const K = this.konferenz, F = FRAGEN[K.fragen[K.nr]], w = i === null ? -2 : F.antworten[i][1], plus = w > 0 && F.linie === K.linie ? 1 : 0; K.punkte += w + plus; K.log.push({ f: F.text, von: F.von, a: i === null ? 'Keine Antwort, betretenes Schweigen.' : F.antworten[i][0], w: w + plus, wer: K.wer }); K.nr++; if (K.nr >= K.fragen.length) return this.konferenzEnde(); K.bis = this.t + (K.wer === 'el' ? ANTWORTZEIT : 6); this.melde('stand');
  },
  konferenzTick() {
    const K = this.konferenz, l = this.L[K.lage]; if (!l || l.status === 'beendet') { this.konferenz = null; this.melde('stand'); return; } if (this.t < K.bis) return; if (K.phase === 'ende') { this.konferenz = null; this.melde('stand'); return; } if (K.phase === 'linie') return this.waehleLinie(this.gefahren(l.id).length ? 2 : 0);
    if (K.wer === 'el') return this.konferenzAntwort(null); const F = FRAGEN[K.fragen[K.nr]], g = (l.stab?.S5 ? 0.92 : 0.82) + (F.linie === K.linie ? 0.06 : 0); const L = F.antworten.map((a, i) => [a[1], i]).sort((a, b) => b[0] - a[0]); this.konferenzAntwort(this.rp() < g ? L[0][1] : L[1][1]);
  },
  konferenzEnde() {
    const K = this.konferenz, l = this.L[K.lage], q = K.punkte / (K.fragen.length * 2.4); K.phase = 'ende'; K.bis = this.t + 25; K.guete = Math.max(0, Math.min(100, Math.round(q * 100))); const gut = q > 0.75, schlecht = q < 0.35; this.vertrauen = Math.max(0, Math.min(100, this.vertrauen + (gut ? 8 : schlecht ? -8 : 2))); l.medien = Math.max(0, Math.min(100, (l.medien || 0) + (gut ? -50 : schlecht ? 15 : -25))); l.mitteilung = this.t; this.wertung(gut ? (K.wer === 'el' ? 3 : 2) : schlecht ? -2 : 1, 'S5 Pressekonferenz'); this.presseLog(l, `Pressekonferenz, ${gut ? 'sachliches Echo' : schlecht ? 'kritisches Echo' : 'gemischtes Echo'}`);
    this.sprich('Pressesprecher', gut ? 'Pressekonferenz ist beendet, das Echo ist sachlich.' : schlecht ? 'Pressekonferenz ist beendet. Einige Aussagen werden kritisch aufgegriffen, ich stelle richtig.' : 'Pressekonferenz ist beendet, das Echo ist gemischt.', { prio: 2, lage: l.id }); this.melde('stand');
  },
};
