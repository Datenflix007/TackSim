// Notrufabfrage mit der eigenen Stimme: Der Browser wandelt Sprache in Text, fragenerkennung.js ordnet den Text einer Abfrage zu.
// Nur auf Knopfdruck und erst nach einem Hinweis, wohin die Aufnahme geht. Kann der Browser auf dem Geraet erkennen, wird das genutzt.
import { h, taste, frage } from './dom.js'; import { lager } from './speicher.js'; import { ton } from './ton.js'; import { erkenneFrage } from '../data/fragenerkennung.js';
const Erkennung = () => globalThis.SpeechRecognition || globalThis.webkitSpeechRecognition || null, WAHL = { langs: ['de-DE'], processLocally: true };
const FEHLER = { 'not-allowed': 'Das Mikrofon ist für diese Seite gesperrt. Erlaube es in den Einstellungen des Browsers.', 'service-not-allowed': 'Der Browser lässt hier keine Spracherkennung zu.', 'audio-capture': 'Es wurde kein Mikrofon gefunden.', network: 'Die Spracherkennung des Browsers ist nicht erreichbar.', 'no-speech': 'Es war nichts zu hören.', 'language-not-supported': 'Deutsch steht der Spracherkennung hier nicht zur Verfügung.' };
export const sprachabfrage = {
  /** Eingabezeile unter den Fragen: sprechen oder tippen */
  sprachZeile(a) {
    const da = !!Erkennung(), S = this.sprache ||= { an: false, text: '' }; if (S.id !== a.id) { S.id = a.id; S.feld = h('input.ein', { type: 'text', maxlength: 160, placeholder: da ? 'Frage tippen oder sprechen' : 'Frage in eigenen Worten tippen', 'aria-label': 'Eigene Frage an die anrufende Person' }); S.feld.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Enter' && S.feld.value.trim()) { this.stelleEigene(a.id, S.feld.value); S.feld.value = ''; } }); }
    return h('div.eigenfrage', S.feld, da ? taste(S.an ? 'Hört zu …' : 'Sprechen', () => (S.an ? this.sprachEnde() : this.sprachStart(a.id)), { kl: 'taste.klein', an: S.an, titel: 'Frage ins Mikrofon sprechen (Taste M)' }) : null, S.hinweis ? h('small', { role: 'status' }, S.hinweis) : null);
  },
  /** Text zuordnen und als eigene Worte ins Gespraech geben */
  stelleEigene(id, text) {
    const s = this.sim, a = this.simRoh.anrufVon(id), S = this.sprache; if (!a) return; const F = (a.zusatz ? this.simRoh.fragenZusatz() : this.simRoh.fragenFuer(a)).filter((q) => !a.gefragt.includes(q[0])), r = erkenneFrage(text, F, { hilfen: a.zusatz ? [] : Object.keys(this.simRoh.hilfenFuer()) }), n = a.log.length; S.hinweis = '';
    if (!r) { const alt = erkenneFrage(text, a.gefragt.map((k) => [k, '', ''])); S.hinweis = alt?.k ? 'Das wurde schon beantwortet.' : `Nicht zugeordnet: „${String(text).trim().slice(0, 70)}“`; } else if (r.art === 'frage') s.frage(id, r.k, text); else if (r.art === 'hilfe') s.telefonhilfe(id, r.k); else if (r.art === 'beruhige') s.beruhige(id); else s.wiederholeAnruf(id); if (r && !this.sim.spiegel && a.log.length === n && this.simRoh.anrufVon(id)) S.hinweis = this.simRoh.spricht(a) ? 'Kurz warten, die Person spricht noch.' : 'Das passt gerade nicht.'; this.zeigeNotruf(true);
  },
  async sprachStart(id) {
    const S = this.sprache, E = Erkennung(); if (!E || S.an) return; let lokal = false; try { const st = await E.available?.(WAHL); lokal = st === 'available'; if (st === 'downloadable') { E.install?.(WAHL)?.catch?.(() => {}); } } catch { /* aeltere Browser kennen das nicht */ }
    if (!lokal && !(await lager.hole('werte', 'sprachhinweis').catch(() => null))) { if (!(await frage('Mit der Stimme abfragen', 'Dein Browser erkennt die Sprache, nicht TackSim. Je nach Browser geht die Aufnahme dafür an dessen Hersteller, etwa Google oder Microsoft. TackSim speichert keine Aufnahme. Nenne keine echten persönlichen Daten.', 'Verstanden, Mikrofon nutzen'))) return; lager.setze('werte', 'sprachhinweis', true).catch(() => {}); }
    ton.stumm(); const R = this.erkenner = new E(); R.lang = 'de-DE'; R.interimResults = true; R.maxAlternatives = 1; if (lokal) try { R.processLocally = true; } catch { /* nicht unterstuetzt */ } S.an = true; S.hinweis = ''; let fertig = '';
    R.onresult = (e) => { let t = ''; for (const q of e.results) { t += q[0].transcript; if (q.isFinal) fertig = t; } if (S.feld) S.feld.value = t; }; R.onerror = (e) => { if (e.error !== 'aborted') S.hinweis = FEHLER[e.error] || 'Die Spracherkennung hat nicht geklappt.'; };
    R.onend = () => { S.an = false; if (this.erkenner === R) this.erkenner = null; if (!this.lauf) return; if (S.feld) S.feld.value = ''; if (fertig.trim()) this.stelleEigene(id, fertig); else this.zeigeNotruf(true); }; try { R.start(); } catch { S.an = false; S.hinweis = 'Das Mikrofon ist gerade belegt.'; } this.zeigeNotruf(true);
  },
  sprachEnde() { try { this.erkenner?.stop(); } catch { /* schon beendet */ } },
  /** Taste M: Mikrofon fuer das offene Gespraech */
  sprachTaste() { const A = this.simRoh.anrufe || [], a = A.find((q) => q.id === this.rufId && q.stand !== 'klingelt') || A.find((q) => this.simRoh.amTelefon(q)); if (!a || !Erkennung() || this.rufKlein || this.rufEl?.hidden) return false; if (this.sprache?.an) this.sprachEnde(); else { this.sprachZeile(a); this.sprachStart(a.id); } return true; },
};
