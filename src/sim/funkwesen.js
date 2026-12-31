// Funkwesen: getrennte Kreise fuer BOS (Feuerwehr, Rettungsdienst, THW) und Polizei, FMS-Statusmeldungen
// statt Klartext, Netzauslastung durch Funkverkehr, Menschenmengen und Wetter.
import { TYPEN, DIENST } from '../data/fahrzeuge.js';

/** Funkmeldesystem: Bedeutung der Statusziffern */
export const FMS = { 0: 'Priorisierter Sprechwunsch', 1: 'Einsatzbereit über Funk', 2: 'Einsatzbereit auf Wache', 3: 'Einsatz übernommen', 4: 'Ankunft Einsatzstelle', 5: 'Sprechwunsch', 6: 'Nicht einsatzbereit', 7: 'Patient an Bord', 8: 'Am Transportziel', 9: 'Bedingt verfügbar, Notarzt an Bord' };
const POLNAMEN = /^(Polizei|Absperrposten|Einsatzleitstelle Polizei|VB Pol)/;

export const funkwesen = {
  /** Sprechfunk. o.kreis: bos | pol | tel; ohne Angabe aus dem Absender abgeleitet */
  sprich(von, text, o = {}) {
    if (!o.klar) text = this.formuliere(text, o.dringend || o.prio >= 3);
    let kreis = o.kreis || (o.rolle === 'anrufer' ? 'tel' : null); const f = Object.values(this.F).find((q) => q.ruf === von);
    if (!kreis) { kreis = f ? (DIENST[TYPEN[f.typ].org] === 'pol' ? 'pol' : 'bos') : POLNAMEN.test(von) ? 'pol' : 'bos'; }
    if (kreis !== 'tel' && f && (o.rolle || 'einheit') === 'einheit' && !o.klar) text = this.tonfall(f, text, o.prio ?? 1);
    const m = { t: this.t, von, an: o.an || this.el, text, prio: o.prio ?? 1, rolle: o.rolle || 'einheit', x: o.x, y: o.y, dringend: !!o.dringend, kreis, lage: this.lageVonSpruch(von, o) }; if (!o.an && m.rolle === 'einheit' && kreis !== 'tel') m.an = this.ansprech(m.lage);
    m.kanal = kreis === 'tel' ? 'TEL' : kreis === 'pol' ? (f ? this.kanalVon(von, this.L[m.lage], f) : this.gruppeFuer(this.L[m.lage], 'P')) : this.kanalVon(m.rolle === 'el' ? m.an : von, this.L[m.lage], m.rolle === 'el' ? Object.values(this.F).find((q) => q.ruf === m.an) : f); if (o.kanal && kreis !== 'tel') m.kanal = o.kanal; m.still = this.gefiltert(m); if (o.frei) m.frei = true; this.verkehr = (this.verkehr || 0) + (/ILS|POL|TEL/.test(m.kanal) ? 0.035 : 0.014);
    if (kreis === 'pol' && !o.offen) {
      const weg = this.polVerbindung(o.lage) || (this.tbzGruppe(this.L[m.lage]) && this.polVerbindung(m.lage));
      if (weg) { m.ueber = weg; } else { m.fremd = true; if (m.prio >= 3) this.plane(this.D(this.real ? 90 : 150), { tu: 'polMeldung', a: [von, text, o.x, o.y] }); }
    }
    if (!m.fremd && kreis !== 'tel' && !o.klar && m.rolle === 'einheit') m.text = this.verrauscht(text, m.prio);
    if (kreis === 'tel' && !o.klar) m.text = this.verrauscht(text, 1, 0.12);
    if (this.veranst && m.rolle === 'einheit' && kreis !== 'tel' && !o.klar) { const mu = this.musikAm(von); if (mu) { m.musik = { stil: mu.stil, nr: mu.nr, k: Math.round(mu.k * 100) / 100 }; if (mu.k > 0.25 && text.length > 18 && this.rp() < 0.35 + mu.k * 0.5) { const W = text.split(' '), a = Math.floor(this.rp() * Math.max(1, W.length - 3)); m.text = `♪ (laute Musik) ♪ … ${W.slice(a, a + 2).join(' ')} … ♪`; if (m.prio > 0) this.plane(this.D(25) + 6, { tu: 'funkNochmal', a: [von, text, { an: m.an, prio: m.prio, x: o.x, y: o.y, lage: o.lage, dringend: o.dringend }] }); } } }
    if (m.text !== text) m.voll = text; if (o.besser) m.besser = o.besser; m.nr = (this.funk.at(-1)?.nr || 0) + 1;
    this.funk.push(m); this.notiere(m); if (this.funk.length > 600) this.funk.splice(0, 100); this.melde('funk', m); return m;
  },
  /** „Kam unverstaendlich, bitte wiederholen“: Der Absender wiederholt langsam, vollstaendig und von einem ruhigeren Platz */
  wiederhole(nr) {
    const m = this.funk.find((q) => q.nr === nr); if (!m || m.fremd || m.rolle === 'el' || m.gefragt || m.kreis === 'tel') return false; m.gefragt = true; const ils = m.rolle !== 'lst' && /ILS$|^POL$/.test(m.kanal || '') && this.mensch.lst;
    this.sprich(ils ? 'Leitstelle' : this.el, `${m.von}, das kam unverständlich an. Bitte wiederholen.`, { rolle: ils ? 'lst' : 'el', an: m.von, prio: 0, lage: m.lage, kanal: m.kanal, kreis: m.kreis, offen: true, klar: true }); this.plane(3 + this.D(6), { tu: 'funkKlar', a: [{ von: m.von, an: m.an, text: (m.voll || m.text).replace(/^Ich wiederhole: /, ''), rolle: m.rolle, prio: Math.max(1, m.prio), dringend: m.dringend, x: m.x, y: m.y, lage: m.lage, kanal: m.kanal, kreis: m.kreis, besser: (m.besser || 0) + 1 }] }); return true;
  },
  funkKlar({ von, text, ...o }) { this.sprich(von, `Ich wiederhole: ${text}`, { ...o, klar: true, offen: true }); },
  /** Meldung aus dem Polizeifunk erreicht die Einsatzleitung verspaetet ueber die Leitstelle */
  polMeldung(von, text, x, y) { this.sprich('Leitstelle', `Von der Polizei: ${text}`, { prio: 3, rolle: 'lst', x, y, kreis: 'bos' }); },
  /** Verbindung zur Polizei: Verbindungsbeamter vor Ort oder Uebergang an der Leitstelle */
  polVerbindung(lid) {
    if (!this.getrennt) return 'gemeinsamer Funk';
    for (const f of Object.values(this.F)) if (f.typ === 'VBEAMT' && f.status === 4 && (!lid || f.lage === lid)) return f.ruf;
    const z = lid && this.tbzGruppe(this.L[lid]); if (z) return this.gruppenName(z);
    return this.uebergang > this.t ? 'Leitstellenübergang' : null;
  },
  /** Leitstelle schaltet fuer begrenzte Zeit eine Gespraechsgruppe zusammen */
  schalteUebergang() { this.uebergang = this.t + 900; this.netzExtra ||= []; this.netzExtra.push({ k: 0.12, bis: this.t + 900 }); this.sprich('Leitstelle', 'Zusammenarbeitsgruppe mit der Polizei ist für fünfzehn Minuten geschaltet.', { rolle: 'lst', prio: 2 }); },
  /** Schlechtes Netz verschluckt Woerter */
  verrauscht(text, prio, plus = 0) {
    const q = Math.max(0, (this.netz || 0) - 0.62) * 0.55 + (this.netz > 0.7 ? plus : 0); if (q <= 0.01) return text;
    return text.split(' ').map((w, i) => i && w.length > 3 && this.r() < q * (prio >= 3 ? 0.6 : 1) ? '…' : w).join(' ').replace(/(… ?)+/g, '… ').trim();
  },
  netzname() { const n = this.netz || 0; return n > 0.85 ? 'überlastet' : n > 0.65 ? 'stark belastet' : n > 0.4 ? 'belastet' : 'frei'; },
  netzTick() {
    this.verkehr = (this.verkehr || 0) * 0.965; const V = this.veranst; let n = Math.min(0.55, this.verkehr);
    n += Math.min(0.28, Object.values(this.F).filter((f) => [3, 4, 7].includes(f.status)).length * 0.006);
    if (V && !V.zu) n += Math.min(0.42, V.dichte * V.dichte * (V.besucher || 900) / 3600);
    n += { sturm: 0.14, gewitter: 0.18, schnee: 0.05 }[this.wetter] || 0;
    if (this.netzExtra) { this.netzExtra = this.netzExtra.filter((e) => e.bis > this.t); for (const e of this.netzExtra) n += e.k; }
    if (this.dmo) n -= 0.24; if (Object.values(this.L).some((l) => l.stab?.S6 && l.status !== 'beendet')) n -= 0.16;
    this.netz += (Math.max(0, Math.min(1, n)) - this.netz) * 0.04; const stufe = this.netz > 0.85 ? 2 : this.netz > 0.65 ? 1 : 0;
    if (stufe > (this.netzStufe || 0)) this.sprich('Leitstelle', stufe === 2 ? 'Das Funknetz ist überlastet. Nur noch dringende Sprüche, sonst Status und Melder nutzen.' : 'Hohe Netzauslastung. Bitte kurz fassen und Statusmeldungen nutzen.', { rolle: 'lst', prio: 2, klar: true });
    this.netzStufe = stufe;
  },
  /** Einsatzstellenfunk auf Direktbetrieb umstellen: entlastet das Netz, Leitstelle hoert nicht mehr mit */
  setzeDmo(an) { this.dmo = !!an; this.sprich(this.el, an ? 'An alle: Einsatzstellenfunk auf Direktbetrieb, Gruppe 307 F.' : 'An alle: zurück in den Netzbetrieb.', { an: 'alle', rolle: 'el', prio: 1 }); this.melde('stand'); },
  /** Statuswechsel erkennen und als FMS-Meldung ausgeben */
  fmsTick() {
    for (const id in this.F) { const f = this.F[id]; let s = f.defekt ? 6 : f.status; if (f.sprech) s = f.sprech === 2 ? 0 : 5; if (f.fmsFehler) s = f.fmsFehler; if (f.fms === s) continue; const alt = f.fms; f.fms = s; if (alt === undefined && s === 2) continue; const m = { t: this.t, ruf: f.ruf, id, s, text: FMS[s] + (f.fmsFehler ? ' (unerlaubte Statusfolge)' : ''), kreis: DIENST[TYPEN[f.typ].org] === 'pol' ? 'pol' : 'bos' }; m.fremd = m.kreis === 'pol' && !this.polVerbindung(f.lage); this.status.push(m); if (this.status.length > 200) this.status.splice(0, 60); if (alt !== undefined || s === 3) this.melde('fms', m); }
  },
  /** Einmalige Zusatzmeldung ohne Statuswechsel, etwa 9 bei Notarztbegleitung */
  meldeStatus(f, s) { const m = { t: this.t, ruf: f.ruf, id: f.id, s, text: FMS[s], kreis: 'bos' }; this.status.push(m); this.melde('fms', m); },
  /** Anfragen einer Einheit setzen deren Status auf Sprechwunsch */
  sprechwunsch(a, an) { const f = Object.values(this.F).find((q) => q.ruf === a.von); if (f) f.sprech = an ? (a.dringend ? 2 : 1) : 0; },
};
