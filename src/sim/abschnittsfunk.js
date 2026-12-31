// Sprechfunk innerhalb der Abschnitte: Auftraege, Quittungen und Rueckmeldungen der Trupps. Er entsteht aus dem, was die Trupps
// wirklich tun, laeuft in einem eigenen Speicher (this.innen) und verlangt nie eine Antwort. Wer eine Gruppe mithoert, hoert ihn.
import { zufall } from '../karte/geo.js'; import { TYPEN } from '../data/fahrzeuge.js';
export const FUNKDICHTE = ['aus', 'wenig', 'normal', 'viel']; const PAUSE = [1e9, 26, 12, 6];
const Q = ['{a}, verstanden.', 'Verstanden, {a}.', '{a}, wir fangen an.', 'Ja, verstanden: {a}.', '{a}, wird gemacht.'];
/** art des Auftrags: a kurze Wiederholung, auf Auftrag, ende Rueckmeldung (Text oder Funktion s, t, a, l). {z} Ziel */
const TEXT = {
  loeschen: { a: 'Brandbekämpfung', auf: ['Vor zur Brandbekämpfung, ein C-Rohr.', 'Ein Rohr vor, Feuer von eurer Seite angreifen.', 'Zur Brandbekämpfung vor, Rückzugsweg sichern.'], mitte: ['Wasser marsch!', 'Rohr ist vorne, wir haben Wasser.', 'Hitze lässt langsam nach, wir bleiben dran.'], ende: (s, t, a) => !s.G[a.gef] || s.G[a.gef].aus ? ['Bei uns ist das Feuer aus.', 'Feuer hier gelöscht, wir kontrollieren nach.'] : ['Wir setzen ab und wechseln.', 'Trupp kommt zurück, Rohr liegt vorne bereit.'] },
  schlauch: { a: 'Wasserversorgung', auf: ['Wasserversorgung vom Hydranten aufbauen.', 'B-Leitung zum Verteiler legen.'], ende: ['Leitung liegt, Hydrant ist offen.', 'B-Leitung steht, Wasser kommt.', 'Wasserversorgung steht.'] },
  retten: { a: 'Person retten', auf: ['Geht zu {z} und bringt die Person heraus.', 'Menschenrettung, {z}, mit Trage vor.'], ende: (s, t, a) => { const p = s.P[a.p]; return p && (p.stelle || p.ablage || p.gerettet) ? ['Person ist draußen und übergeben.', '{z} ist an der Ablage übergeben.', 'Übergabe erledigt, wir sind wieder frei.'] : null; } },
  befreien: { a: 'eingeklemmte Person befreien', auf: ['Eingeklemmte Person befreien, mit dem Rettungsdienst absprechen.', 'Hydraulischer Rettungssatz vor, {z} ist eingeklemmt.'], mitte: ['Fahrzeug ist unterbaut, wir beginnen.', 'Erster Schnitt ist gesetzt, Patient ist ansprechbar abgeschirmt.', 'Wir brauchen noch ein paar Minuten.'], ende: (s, t, a) => (s.P[a.pat]?.klemm || 0) <= 0 ? ['Person ist frei, Rettungsdienst kann übernehmen.', 'Befreit, wir helfen beim Umlagern.'] : null },
  versorgen: { a: 'Patient versorgen', auf: ['Übernehmt {z}, danach Rückmeldung.', '{z} versorgen, bitte.'], ende: ['{z} ist versorgt.', 'Versorgung läuft stabil, wir sind mit {z} so weit.'] },
  sichten: { a: 'sichten', auf: ['Sichtung bei den Verletzten beginnen.', 'Weiter sichten, von links nach rechts.'], ende: (s, t, a) => { const p = s.P[a.p]; return p?.sk ? [`Patient Nummer ${p.nr ?? ''} gesichtet, ${FARBE[p.sk]}.`, `Sichtung: ${FARBE[p.sk]}, Karte hängt.`] : null; } },
  verladen: { a: 'zum Fahrzeug bringen', auf: ['{z} zum Rettungsmittel bringen.', 'Tragetrupp bitte, {z} geht auf Transport.'], ende: ['{z} ist im Fahrzeug.', 'Verladen, Trage ist wieder frei.'] },
  umlagern: { a: 'umlagern', auf: ['{z} auf einen freien Platz umlagern.'], ende: ['{z} liegt auf dem neuen Platz.', 'Umlagern erledigt.'] },
  betreiben: { a: 'wir bleiben hier', auf: ['Ihr verstärkt die Behandlung hier.', 'Bleibt an der Stelle und versorgt weiter.'], mitte: (s, t, a) => { const n = s.patienten(null, (p) => p.stelle === a.stelle && p.zustand > 0).length; return n ? [`${n === 1 ? 'Ein Patient' : n + ' Patienten'} bei uns, alle in Versorgung.`, `Zwischenstand: ${n} belegt, Material reicht noch.`, `${n} Plätze sind belegt.`] : null; } },
  aufbau: { a: 'aufbauen', auf: ['Beim Aufbau unterstützen, Material am Fahrzeug holen.', 'Ihr baut mit auf.'], mitte: ['Zelt steht halb, wir brauchen noch Hände.', 'Nächste Kiste bitte.', 'Aufbau geht voran.'], ende: ['Unser Teil steht.', 'Aufbau bei uns fertig.'] },
  abbau: { a: 'zurückbauen', auf: ['Material zurücknehmen und verlasten.'], ende: ['Alles verlastet.', 'Rückbau bei uns erledigt.'] },
  erkunden: { a: 'erkunden', auf: ['Einmal rundherum erkunden, dann Rückmeldung.', 'Erkundet die Rückseite.'], ende: ['Erkundung beendet, Rückseite ist frei zugänglich.', 'Einmal herum, keine weiteren Auffälligkeiten.'] },
  absperren: { a: 'absperren', auf: ['Absperrung übernehmen, niemand kommt durch.', 'Bereich weiträumig absperren.'], mitte: ['Absperrung steht, hier ist es ruhig.', 'Wir weisen Anlieger ab, alles friedlich.', 'Ein paar Schaulustige, wir haben sie im Blick.'] },
  sperren: { a: 'Straße sperren', auf: ['Straße an eurer Stelle sperren.'], ende: ['Sperrung ist aufgehoben.'], mitte: ['Straße ist dicht, Verkehr wird abgeleitet.', 'Rettungsweg bleibt frei.'] },
  arbeit: { a: 'Auftrag', auf: ['Beginnt mit der Arbeit, Gerät nach Bedarf.', 'Ihr übernehmt die Arbeiten vorn.'], mitte: ['Wir kommen voran.', 'Etwa die Hälfte ist geschafft.'], ende: ['Arbeiten sind abgeschlossen.', 'Fertig, wir räumen auf.'] },
  dekon: { a: 'Dekon-Platz betreiben', auf: ['Dekon-Platz besetzen.'], mitte: ['Durchlauf läuft, nächster bitte.', 'Einer ist durch, der nächste kann kommen.'] },
  abdichten: { a: 'Leck abdichten', auf: ['Leck abdichten, volle Schutzkleidung.'], ende: ['Leck ist dicht.', 'Es tritt nichts mehr aus.'] }, sichern: { a: 'sichern', auf: ['Gefahrenstelle sichern.'], ende: ['Stelle ist gesichert.'] },
  strom: { a: 'Stromerzeuger', auf: ['Stromerzeuger aufstellen und anschließen.'], ende: ['Strom steht, Licht brennt.'] }, bergen: { a: 'bergen', auf: ['Mit der Bergung beginnen, langsam und gesichert.'], ende: ['Bergung an dieser Stelle beendet.'] },
  betreuen: { a: 'Betreuung', auf: ['Kümmert euch um die Unverletzten.'], mitte: ['Alle haben Decken und etwas zu trinken.', 'Zwei möchten telefonieren, wir helfen.', 'Es ist ruhig bei uns.'] }, suchen: { a: 'suchen', auf: ['Euren Streifen absuchen.'], ende: ['Streifen abgesucht, ohne Fund.'] },
};
const FARBE = { 1: 'Kategorie eins, rot', 2: 'Kategorie zwo, gelb', 3: 'Kategorie drei, grün', 4: 'Kategorie vier, blau', 5: 'verstorben' }, OHNE = ['sanfall', 'wachdienst', 'rd', 'kats'];
export const abschnittsfunk = {
  _ri() { return this._innenZufall ||= zufall(this.seed + 6007 + Math.floor(this.t)); },
  /** Etwas anderes als beim letzten Mal waehlen */
  _wechsel(k, L) { const M = this._innenWort ||= {}, r = this._ri(); let i = Math.floor(r() * L.length); if (L.length > 1 && i === M[k]) i = (i + 1) % L.length; M[k] = i; return L[i]; },
  setzeFunkdichte(n) { this.funkDichte = Math.max(0, Math.min(3, Math.round(+n || 0))); this.melde('stand'); },
  /** Spruch im Abschnitt. Belastet das Netz kaum und kommt nicht ins Funkprotokoll der Einsatzleitung */
  sprichInnen(von, an, text, f, l, kanal) {
    const m = { t: this.t, von, an, text: `${an} von ${von}: ${text}`, prio: 0, rolle: 'einheit', kreis: kanal[0] === 'P' ? 'pol' : 'bos', lage: l.id, kanal, intern: true, fz: f.id, x: Math.round(f.x), y: Math.round(f.y) }; if (kanal[0] === 'P' && !this.polVerbindung(l.id)) m.fremd = true; (this.innen ||= []).push(m); if (this.innen.length > 240) this.innen.splice(0, 60); this.verkehr = (this.verkehr || 0) + 0.002; this.melde('funk', m); return m;
  },
  _fuehrer(f, l, a) { const s = a.stelle && this.S[a.stelle]; if (s && s.typ !== 'el') return this.sname(s); if (f.ea) return `Einsatzabschnitt ${f.ea}`; const o = TYPEN[f.typ].org; return o === 'pol' ? 'Polizeiführer' : o === 'hiorg' ? 'Leiter Rettungsdienst' : f.trupps.length < 2 ? 'Zugführer' : `Gruppenführer ${TYPEN[f.typ].kurz}`; },
  _ziel(a) { const p = this.P[a.p || a.pat]; return p ? (p.nr ? `Patient ${p.nr}` : 'der Patient') : 'die Stelle'; },
  innenTick() {
    const d = this.funkDichte ?? 2; const W = this.innenWarte ||= []; while (W.length && W[0].t <= this.t) { const q = W.shift(), f = this.F[q.f], l = this.L[q.l]; if (f && l && l.status === 'aktiv') this.sprichInnen(q.von, q.an, q.text, f, l, q.k); } if (!d || this.planung || this.spiegel) return;
    const frei = this.innenFrei ||= {}, r = this._ri(); for (const id in this.T) {
      const t = this.T[id], l = t.lage && this.L[t.lage], f = t.fz && this.F[t.fz]; if (!l || !f || t.im || l.status !== 'aktiv' || OHNE.includes(l.art)) { t.fk = undefined; continue; } const a = t.auf, k = a && TEXT[a.art] ? a.art + ((a.art === 'betreiben' && a.stelle) || a.gef || a.p || a.pat || a.stelle || a.barriere || '') : '', war = t.fk; if (war?.k === k) { if (k && t.fk.m > 0 && this.t > t.fk.m) { t.fk.m = this.t + this.D(r.zw(1200, 2800)); this._innenSatz(t, a, f, l, 'mitte', frei, d); } continue; }
      t.fk = k ? { k, a: { art: a.art, gef: a.gef, p: a.p, pat: a.pat, stelle: a.stelle }, m: TEXT[a.art].mitte ? this.t + this.D(r.zw(200, 900)) : 0 } : { k: '' }; if (war === undefined) continue; if (war.k && this._innenSatz(t, war.a, f, l, 'ende', frei, d)) continue; /* Denselben Dauerauftrag nicht alle paar Minuten neu erteilen */ if (k && !((t.fkAlt ||= {})[k] > this.t) && this._innenSatz(t, a, f, l, 'auf', frei, d)) t.fkAlt = { [k]: this.t + this.D(2400) };
    }
  },
  _innenSatz(t, a, f, l, was, frei, d) {
    const X = TEXT[a.art], L0 = X?.[was], L = typeof L0 === 'function' ? L0(this, t, a, l) : L0; if (!L?.length) return false; const K = this.gruppeFuer(l, this.netzVon(f), { stelle: f.zuteilung || f.stelle || a.stelle, ea: f.ea }); if (frei[K] > this.t) return false;
    const nr = f.trupps.indexOf(t.id) + 1, ich = `${TYPEN[f.typ].kurz}${f.trupps.length > 1 ? `, Trupp ${nr}` : ''}`, chef = this._fuehrer(f, l, a), z = this._ziel(a), satz = this._wechsel(a.art + was, L).replace('{z}', z), S = this.real ? 1.6 : 1; if (chef === ich) return false; const W = this.innenWarte, an = (von, zu, text, nach) => W.push({ t: this.t + nach, von, an: zu, text: text[0].toUpperCase() + text.slice(1), f: f.id, l: l.id, k: K });
    let dauer = 6; if (was === 'auf') { an(chef, ich, satz, 0); an(ich, chef, this._wechsel('quitt', Q).replace('{a}', X.a), 4 * S); dauer = 10; } else { an(ich, chef, satz, 0); if (was === 'ende') { an(chef, ich, this._wechsel('gut', ['Verstanden, danke.', 'Verstanden, bleibt in Bereitschaft.', 'Gut gemacht, kurz durchatmen.', 'Verstanden, nächster Auftrag kommt.']), 4 * S); dauer = 10; } }
    W.sort((p, q) => p.t - q.t); frei[K] = this.t + dauer + PAUSE[d] * (this.real ? 1.6 : 1) * this._ri().zw(0.7, 1.4); return true;
  },
};
