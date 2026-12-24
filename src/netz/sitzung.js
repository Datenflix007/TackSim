// Gemeinsame Sitzung: eine Person leitet und rechnet, alle anderen treten mit dem Sitzungscode bei.
import { SupabaseKanal, TabKanal, neuerCode, pruefeCode, packe, Auspacker } from './kanal.js';
import { Sender, baueSpiegel, fuehreBefehlAus } from './abgleich.js';
export const ROLLEN = { el: 'Einsatzleitung', fw: 'Abschnitt Feuerwehr', rd: 'Abschnitt Rettungsdienst', pol: 'Polizei', zu: 'Zuschauen' };
const FASSUNG = 1; const eigen = () => Math.random().toString(36).slice(2, 10);
const kanalFuer = (weg, zugang, code) => weg === 'tab' ? new TabKanal(code) : new SupabaseKanal(zugang, code);
class Raum {
  constructor(weg, zugang, code, ich) { this.weg = weg; this.code = code; this.ich = { id: eigen(), ...ich }; this.k = kanalFuer(weg, zugang, code); this.leute = new Map(); this.aus = new Auspacker(); this.beiAenderung = () => {}; this.beiMeldung = () => {}; this.reihe = Promise.resolve(); this.k.beiStand = (s) => { this.stand = s; this.beiAenderung(); if (s === 'getrennt') this.beiMeldung('Verbindung unterbrochen, wird wieder aufgebaut.'); }; this.k.beiNachricht = (a, d) => { this.reihe = this.reihe.then(() => this.empfange(a, d)).catch((e) => console.warn('Nachricht verworfen', e)); }; }
  anzahl() { return this.leute.size + 1; } alle() { return [{ ...this.ich, ich: true }, ...this.leute.values()]; }
  lebt(p) { if (!p?.id || p.id === this.ich.id) return; const neu = !this.leute.has(p.id); this.leute.set(p.id, { id: String(p.id), name: String(p.name || 'Gast').slice(0, 24), rolle: ROLLEN[p.rolle] ? p.rolle : 'zu', leitung: !!p.leitung, zuletzt: Date.now() }); if (neu) this.beiMeldung(`${this.leute.get(p.id).name} ist dabei (${ROLLEN[this.leute.get(p.id).rolle]}).`); this.beiAenderung(); }
  raeume() { for (const [id, p] of this.leute) if (Date.now() - p.zuletzt > 14000) { this.leute.delete(id); this.beiMeldung(`${p.name} hat den Raum verlassen.`); this.beiAenderung(); } }
  async gross(art, o, an) { for (const p of await packe(o)) { this.k.sende(art, { ...p, an }); if (p.n > 3) await new Promise((r) => setTimeout(r, 60)); } }
  puls() { this.k.sende('da', { ...this.ich, leitung: this.leitung }); this.raeume(); }
  ende() { this.k.sende('weg', { id: this.ich.id, leitung: this.leitung }); clearInterval(this.takt); clearInterval(this.herz); setTimeout(() => this.k.schliesse(), 120); }
}
export class Leitung extends Raum {
  constructor(o) { super(o.weg, o.zugang, neuerCode(), { name: o.name, rolle: 'el' }); this.leitung = true; }
  async starte() { await this.k.verbinde(); this.herz = setInterval(() => this.puls(), 4000); this.puls(); }
  haenge(ansicht, karte) { this.ansicht = ansicht; this.karte = karte; this.sender = new Sender(ansicht.sim); ansicht.sim.on((a, d) => { if (a === 'funk') this.sender.funk.push(d); else if (a === 'fms') this.sender.status.push(d); else if (['tipp', 'hinweis', 'alarm', 'einspielung', 'erfolg', 'explosion', 'ende', 'schicht'].includes(a)) this.k.sende('ereignis', { a, d }); }); this.bereit = false; clearInterval(this.takt); this.takt = setInterval(() => this.schicke(), 700); for (const id of this.leute.keys()) this.vollAn(id); this.beiAenderung(); }
  async schicke() { if (this.laeuft) return; if (!this.leute.size) { this.sender.funk.length = this.sender.status.length = 0; return; } if (!this.bereit) { this.sender.unterschied(1); this.bereit = true; return; } this.laeuft = true; try { const T = this.ansicht; const d = this.sender.unterschied(T.halt ? 0 : T.tempo); await this.gross('neu', d); } finally { this.laeuft = false; } }
  /** Erst Unterschiede abschliessen, dann vollen Stand schicken: so passt die Folge zusammen */
  async vollAn(id) { if (!this.ansicht) return this.k.sende('warte', { an: id }); await this.gross('voll', { fassung: FASSUNG, karte: this.karte.id === 'auenstadt' ? 'auenstadt' : this.karte, stand: this.sender.voll(), tempo: this.ansicht.tempo }, id); }
  async empfange(a, d) { if (a === 'da') this.lebt(d); else if (a === 'weg') { this.leute.delete(d?.id); this.beiAenderung(); } else if (a === 'beitritt') { this.lebt(d); this.puls(); await this.vollAn(d.id); } else if (a === 'befehl' && this.ansicht) { const p = this.leute.get(d?.von); if (!p) return; p.zuletzt = Date.now(); const r = fuehreBefehlAus(this.ansicht.sim, p.rolle, d.b, d.a); if (typeof r === 'string' && /nicht dein|nur |unbekannt|fehlg/.test(r)) this.k.sende('nein', { an: p.id, text: r === 'nicht dein Fachdienst' ? `Dieses Fahrzeug gehört nicht zu ${ROLLEN[p.rolle]}.` : `Befehl nicht möglich: ${r}.` }); } }
  zeige(x, y) { this.ansicht.sim.zeigeHin(x, y, this.ich.name); } schreibe(t) { this.ansicht.sim.meldeText(t, this.ich.name); }
}
export class Mitspieler extends Raum {
  constructor(o) { super(o.weg, o.zugang, pruefeCode(o.code), { name: o.name, rolle: o.rolle }); this.leitung = false; this.puffer = []; }
  /** Liefert den vollen Stand der Leitung */
  async tritt(status = () => {}) { if (this.code.length < 4) throw new Error('Der Sitzungscode hat sechs Zeichen.'); await this.k.verbinde(); status('Verbunden, warte auf die Leitung …'); this.herz = setInterval(() => this.puls(), 4000); return new Promise((ok, nein) => { this.beiVoll = ok; this.beiWarte = () => { status('Im Raum. Die Leitung startet gleich das Szenario.'); clearTimeout(uhr); }; const bitte = () => this.k.sende('beitritt', this.ich); bitte(); const wdh = setInterval(() => this.sim ? clearInterval(wdh) : bitte(), 5000); this.wdh = wdh; const uhr = setTimeout(() => { if (!this.sim) { clearInterval(wdh); this.ende(); nein(new Error('Unter diesem Code antwortet niemand. Code prüfen und ob die Leitung die Sitzung offen hat.')); } }, 25000); this.uhr = uhr; }); }
  spiegel(karte, stand, tempo) { const s = baueSpiegel(karte, stand, (b, a) => this.k.sende('befehl', { von: this.ich.id, b, a })); s.tempoFern = tempo; this.sim = s; for (const d of this.puffer || []) if (d.t >= stand.t - 2) s.uebernimm_(d); this.puffer = []; return s; }
  async empfange(a, d) {
    if (d?.an && d.an !== this.ich.id) return; if (a === 'da') this.lebt(d); else if (a === 'weg') { this.leute.delete(d?.id); this.beiAenderung(); if (d?.leitung) this.beiEnde?.(); } else if (a === 'warte') this.beiWarte?.(); else if (a === 'voll') { const o = await this.aus.nimm(d); if (!o) return; if (o.fassung !== FASSUNG) throw new Error('andere Programmfassung'); clearTimeout(this.uhr); clearInterval(this.wdh); if (this.sim) this.beiNeustart?.(o); else this.beiVoll(o); } else if (a === 'neu') { const o = await this.aus.nimm(d); if (!o) return; this.zuletzt = Date.now(); if (this.sim) this.sim.uebernimm_(o); else { this.puffer.push(o); if (this.puffer.length > 80) this.puffer.shift(); } } else if (a === 'ereignis') this.sim?.melde(d.a, d.d); else if (a === 'nein') this.beiMeldung(d.text);
  }
  zeige(x, y) { this.sim.zeigeHin(x, y, this.ich.name); } schreibe(t) { this.sim.meldeText(t, this.ich.name); }
}
