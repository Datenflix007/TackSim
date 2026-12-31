// Freie Fragen am Notruf: Findet die Abfrage keine passende Frage, darf ein Sprachmodell auf dem eigenen Geraet antworten. Zwei Wege:
// das eingebaute Modell des Browsers (Prompt API) oder ein freiwilliger Download. Tatsachen kommen immer aus dem Fall, jede Antwort wird
// geprueft. Faellt etwas aus, antwortet das Gespraech wie ohne Modell.
import { hirnMotor } from './sprachhirn-motor.js';
export const HIRNE = { aus: { name: 'aus, feste Antworten', mb: 0 }, browser: { name: 'eingebautes Modell des Browsers', mb: 0 }, modell: { name: 'Qwen3.5-2B laden', mb: 1400 } };
const g = globalThis, SPRACHE = { expectedInputs: [{ type: 'text', languages: ['de'] }], expectedOutputs: [{ type: 'text', languages: ['de'] }] };
const STIMMUNG = { ruhig: 'Du bist gefasst.', aufgeregt: 'Du bist sehr aufgeregt.', panik: 'Du bist in Panik.', alt: 'Du bist ein älterer Mensch und redest gemütlich.', kind: 'Du bist ein Kind, etwa acht Jahre alt.', passant: 'Du bist zufällig vorbeigekommen und kennst niemanden hier.', genervt: 'Du bist ungeduldig.', fachlich: 'Du redest knapp und sachlich.', leise: 'Du flüsterst.' };
const BEISPIEL = [['Welche Farbe hat die Haustür?', 'Weiß, glaube ich.'], ['Ist der Hausmeister erreichbar?', 'Keine Ahnung, ich habe keine Nummer von ihm.'], ['Können Sie das Licht anmachen?', 'Ja, mache ich sofort.'], ['Hat er so etwas schon einmal gehabt?', 'Nein, das ist das erste Mal.']];
/** Auftrag an das Modell: Rolle, Stimmung, Wissen, vier Beispiele, Frage */
export const auftrag = ({ wissen, wer, frage }) => [{ role: 'system', content: `Rollenspiel für die Ausbildung in einer Leitstelle. Du spielst den Menschen, der die 112 angerufen hat. Die Leitstelle fragt, du antwortest so, wie Leute am Telefon reden: ein kurzer Satz, einfache Wörter, Deutsch.\n${STIMMUNG[wer] || STIMMUNG.ruhig}\nWas du weißt: ${wissen}\nAntworte passend zur Frage. Erfinde keine Verletzungen, Namen, Adressen oder Zahlen. Weißt du etwas nicht, sag das.` }, ...BEISPIEL.flatMap(([a, b]) => [{ role: 'user', content: a }, { role: 'assistant', content: b }]), { role: 'user', content: String(frage).slice(0, 160) }];
/** Antwort pruefen und kuerzen. null, wenn sie Zahlen erfindet, aus der Rolle faellt oder kein brauchbares Deutsch ist */
export function pruefeAntwort(text, wissen = '') {
  let t = String(text || '').replace(/<think>[\s\S]*?<\/think>/g, '').replace(/[*_#`„“"]/g, '').replace(/^\s*(anrufer(in)?|antwort|person)\s*:\s*/i, '').replace(/\s+/g, ' ').trim(); if (!t || /[^\p{Script=Latin}\p{N}\p{P}\p{Zs}°€]/u.test(t)) return null; const S = t.match(/[^.!?…]+[.!?…]*/g) || [t]; t = S.slice(0, 2).join('').trim(); if (t.length > 170) t = S[0].trim(); if (t.length < 2 || t.length > 170) return null;
  if (/sprachmodell|künstliche|\bki\b|assistent|rollenspiel|leitstelle|als anrufer|\bsystem\b|notruf(nummer)?\b|\b(the|and|you|is|not)\b/i.test(t)) return null; const Z = new Set(String(wissen).match(/\d+/g) || []); for (const z of t.match(/\d+/g) || []) if (!Z.has(z)) return null; const W = String(wissen).toLowerCase(); if (/\b(tot|gestorben|stirbt)\b/i.test(t) && !/\b(tot|gestorben|stirbt)\b/.test(W)) return null; if (/\p{L}(straße|weg|gasse|platz|allee)\b/iu.test(t)) for (const s of t.match(/\p{L}+(straße|weg|gasse|platz|allee)\b/giu)) if (!W.includes(s.toLowerCase())) return null; return /[.!?…]$/.test(t) ? t : `${t}.`;
}
let W = null, nr = 0, lauf = 0; const offen = new Map();
export const hirn = {
  /** zustand: aus | laedt | bereit | fehlt | fehler */
  art: 'aus', zustand: 'aus', text: '', anteil: null, beiStand: null, sitzung: null,
  melde(zustand, text = '', anteil = null) { Object.assign(this, { zustand, text, anteil }); this.beiStand?.(this); },
  da() { return this.zustand === 'bereit'; },
  /** Was kann dieses Geraet? */
  async moeglich() { let browser = 'unavailable'; try { browser = (await g.LanguageModel?.availability?.(SPRACHE)) || 'unavailable'; } catch { /* gibt es hier nicht */ } let gpu = false; try { gpu = !!(await g.navigator?.gpu?.requestAdapter()); } catch { /* keine Grafikkarte */ } return { browser, gpu: gpu && typeof g.Worker === 'function' }; },
  beende() { lauf++; W?.terminate(); W = null; try { this.sitzung?.destroy(); } catch { /* schon zu */ } this.sitzung = null; for (const o of offen.values()) o(null); offen.clear(); },
  /** laden: darf aus dem Netz holen. Beim Spielstart nur, was schon gespeichert ist */
  async waehle(art, laden = false, o = {}) {
    if (!HIRNE[art]) art = 'aus'; if (art === this.art && ['laedt', 'bereit'].includes(this.zustand)) return; this.beende(); this.art = art; if (art === 'aus') return this.melde('aus'); const n = lauf; this.melde('laedt', 'Sprachmodell wird vorbereitet …'); if (laden) try { await g.navigator?.storage?.persist?.(); } catch { /* geht auch ohne */ }
    if (art === 'browser') {
      const v = (await this.moeglich()).browser; if (n !== lauf) return; if (v === 'unavailable') return this.melde('fehler', 'Dieser Browser bietet kein eingebautes Sprachmodell für Deutsch an. Es bleibt bei festen Antworten.'); if (v !== 'available' && !laden) return this.melde('fehlt', 'Der Browser hat sein Modell noch nicht geladen.');
      try { const s = await g.LanguageModel.create({ ...SPRACHE, monitor: (m) => m.addEventListener('downloadprogress', (e) => { if (n === lauf) this.melde('laedt', `Der Browser lädt sein Modell: ${Math.round(e.loaded * 100)} %`, e.loaded); }) }); if (n !== lauf) return s.destroy(); this.sitzung = s; this.melde('bereit', 'Bereit: eingebautes Modell des Browsers.'); } catch (e) { if (n === lauf) this.melde('fehler', `Der Browser stellt sein Modell nicht bereit (${e?.message || e}).`); } return;
    }
    const ok = await new Promise((fertig) => {
      try { const u = g.URL.createObjectURL(new Blob([`(${hirnMotor})()`], { type: 'text/javascript' })); W = new g.Worker(u); } catch (e) { fertig(e.message); return; } W.onerror = (e) => { e.preventDefault?.(); fertig(e.message || 'startet nicht'); };
      W.onmessage = ({ data: a }) => { if (n !== lauf) return; if (a.art === 'laden') this.melde('laedt', a.ges ? `Sprachmodell: ${Math.round(a.n / 1e6)} von ${Math.round(a.ges / 1e6)} MB` : 'Sprachmodell wird geladen …', a.ges ? a.n / a.ges : null); else if (a.art === 'bereit') fertig(true); else if (a.art === 'fertig') { offen.get(a.nr)?.(a.text); offen.delete(a.nr); } else if (a.art === 'fehler') { if (a.nr === undefined) fertig(a.text); else { offen.get(a.nr)?.(null); offen.delete(a.nr); } } }; W.postMessage({ art: 'lade', id: 'onnx-community/Qwen3.5-2B-ONNX-OPT', nurDa: !laden, ...o });
    }); if (n !== lauf) return; if (ok === true) return this.melde('bereit', 'Bereit: Sprachmodell auf deinem Gerät.'); this.beende(); this.melde(ok === 'FEHLT' ? 'fehlt' : 'fehler', ok === 'FEHLT' ? 'Das Sprachmodell ist nicht mehr gespeichert. Bitte neu laden.' : ok === 'KEINEGPU' ? 'Das Modell braucht eine Grafikkarte mit WebGPU. Die gibt dieser Browser nicht frei.' : `Laden nicht möglich: ${ok}. Es bleibt bei festen Antworten.`);
  },
  /** Antwort auf eine freie Frage oder null, wenn kein Modell da ist, es zu lange braucht oder die Pruefung scheitert */
  async antworte(q, geduld = 12000) {
    if (!this.da()) return null; const M = auftrag(q), warte = (p) => Promise.race([p, new Promise((ok) => setTimeout(ok, geduld, null))]); let t = null;
    try { if (this.art === 'browser') { const s = await g.LanguageModel.create({ ...SPRACHE, initialPrompts: M.slice(0, -1) }); try { t = await warte(s.prompt(M.at(-1).content)); } finally { s.destroy(); } } else { const i = ++nr; t = await warte(new Promise((ok) => { offen.set(i, ok); W.postMessage({ art: 'frage', nr: i, verlauf: M }); })); offen.delete(i); } } catch { return null; } return pruefeAntwort(t, q.wissen);
  },
  async loesche() { this.beende(); this.art = 'aus'; try { await g.caches?.delete('transformers-cache'); } catch { /* war nicht da */ } this.melde('aus', 'Sprachmodell gelöscht.'); },
};
