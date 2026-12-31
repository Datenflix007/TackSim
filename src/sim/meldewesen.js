// Meldungen von der Einsatzstelle: Eintreffen, Lagemeldung nach dem Melden-Schema, Abschlussmeldung. Dazu die Frage, wen eine
// Einheit anspricht. Solange niemand die Einsatzleitung uebernommen hat, ist das die Leitstelle.
import { TYPEN } from '../data/fahrzeuge.js'; import { streu } from './streu.js';
const EIGENE = ['wachdienst', 'sanfall', 'kats'], FERTIG = ['klinik', 'entlassen'], DIENSTNAME = { fw: 'Feuerwehr', rd: 'Rettungsdienst', pol: 'Polizei' };
const GERAET = { th: 'Gerät zur technischen Hilfe', leiter: 'eine Drehleiter', pumpen: 'Pumpen', raeumen: 'Räumgerät', loeschen: 'ein Löschfahrzeug', messen: 'Messtechnik' };
const punkt = (t) => `${String(t || '').trim().replace(/[.!]+$/, '')}.`, klein = (t) => (/^(Die|Der|Das|Eine?|Kein|Keine|Es|Wir|Alle)\b/.test(t) ? t[0].toLowerCase() + t.slice(1) : t);
export const meldewesen = {
  /** Fuehrt an dieser Lage schon jemand? Grosse Lagen, Veranstaltungen und Fahrzeuge mit Fuehrungskraeften zaehlen */
  leitungDa(l) { return !l || EIGENE.includes(l.art) || !!l.manv || !!l.hatEL || !!this.veranst || !!this.kats || Object.values(this.F).some((f) => f.lage === l.id && f.status === 4 && !f.weg && TYPEN[f.typ].kann.includes('fuehrung')); },
  /** Wen spricht eine Einheit an? */
  ansprech(lid) { const l = this.L[lid]; return l && this.mensch?.lst && !this.leitungDa(l) ? 'Leitstelle' : this.el; },

  /* ---------- Eintreffen ---------- */
  /** Was man schon beim Heranfahren sieht: offenes Feuer und Rauch, Hochwasser, Sturmschaeden im Freien. Sonst nichts */
  vonAussen(l) {
    if (l.bma && !l.bma.brennt) return null; const g = this.gefahren(l.id).find((q) => q.typ === 'feuer'); if (g) { const n = (g.zellen || []).length, t = `${l.titel} ${l.lagetext || ''}`; return /pkw|lkw|bus|fahrzeug|traktor/i.test(t) && !(l.haus >= 0) ? 'Fahrzeug brennt.' : /fläche|wald|feld|acker|böschung/i.test(t) ? 'Bewuchs brennt, Rauch zieht ab.' : n > 3 || g.max > 12 ? 'Offene Flammen und starke Rauchentwicklung sichtbar.' : 'Rauch dringt aus dem Objekt.'; }
    return ['Hochwasser', 'Unwetter'].includes(l.gruppe) && !(l.haus >= 0) && !/keller/i.test(`${l.titel} ${l.lagetext || ''}`) ? punkt(l.lagetext || l.titel) : null;
  },
  /** Erste Einheit ist da. Im Rettungsdienst reicht der Status, die Besatzung geht mit dem Handfunkgeraet zum Patienten */
  meldeEintreffen(f, l) {
    const d = this.dienst(f); if (l.art === 'sanfall' || (l.art === 'rd' && d !== 'fw')) return; const s = d === 'rd' ? null : this.vonAussen(l);
    const t = d === 'pol' ? 'Einsatzstelle an. Wir sehen uns um.' : d === 'rd' ? 'Einsatzstelle an. Wir verschaffen uns einen ersten Überblick.' : s ? `Einsatzstelle an. ${s} Gruppenführer geht vor zur Erkundung.` : 'Einsatzstelle an. Gruppenführer geht vor zur Erkundung.';
    this.sprich(f.ruf, t, { prio: 2, x: l.x, y: l.y, lage: l.id });
  },

  /** Waren Polizei oder Rettungsdienst zuerst da, meldet sich die Feuerwehr trotzdem an und gibt nach eigener Erkundung ihre Lagemeldung */
  feuerwehrDa(f, l) { if (l.fwDa || l.art === 'rd' || EIGENE.includes(l.art) || TYPEN[f.typ].org !== 'fw' || l.status !== 'aktiv') return; l.fwDa = true; this.meldeEintreffen(f, l); if (l.gemeldet && !l.manv && this.t - l.eintreffen < 900) this.plane(50, { tu: 'nachErkundung', a: [l.id, f.id] }); },
  nachErkundung(lid, fid) { const l = this.L[lid], f = this.F[fid]; if (l?.status === 'aktiv' && f?.lage === lid && !this.abgearbeitet(l)) this.lagemeldung(l, null, f); },

  /* ---------- Lagemeldung ---------- */
  kraefteText(l) {
    const N = {}, F = Object.values(this.F).filter((f) => f.lage === l.id && f.status === 4 && !f.extern); for (const f of F) N[TYPEN[f.typ].kurz] = (N[TYPEN[f.typ].kurz] || 0) + 1; const L = Object.entries(N); if (L.length > 5) { const D = {}; for (const f of F) D[this.dienst(f)] = (D[this.dienst(f)] || 0) + 1; return Object.entries(D).map(([d, n]) => `${n} Fahrzeug${n > 1 ? 'e' : ''} ${DIENSTNAME[d] || 'Hilfsdienste'}`).join(', '); } return L.map(([k, n]) => (n > 1 ? `${n} mal ${k}` : k)).join(', ') || 'erste Einheit';
  },
  /** Was laeuft gerade? Folgt aus Gefahren, Patienten und Arbeit */
  massnahmen(l, P) {
    const G = new Set(this.gefahren(l.id).map((g) => g.typ)), M = []; if (G.has('taeter')) return 'eigene Kräfte in Deckung, Polizei führt'; if (G.has('feuer')) M.push(P.length ? 'Menschenrettung und Brandbekämpfung eingeleitet' : 'Brandbekämpfung eingeleitet'); if (G.has('gas')) M.push('Bereich wird abgesperrt, Messung läuft'); if (P.some((p) => p.klemm > 0)) M.push('technische Rettung läuft'); if (P.length && !G.has('feuer')) M.push(P.length > 1 ? 'Verletzte werden versorgt' : 'Patient wird versorgt'); if (l.arbeit && !l.arbeit.fertig && !G.size) M.push(`Auftrag „${l.arbeit.name}“ beginnt`); return M.join(', ') || 'Einsatzstelle gesichert, Kontrolle läuft';
  },
  /** Welches Geraet oder welcher Dienst fehlt noch? Die Nachforderung selbst folgt als Sprechwunsch */
  fehltNoch(l, P) { const F = Object.values(this.F).filter((f) => f.lage === l.id), L = []; if (P.length && !F.some((f) => this.dienst(f) === 'rd')) L.push('Rettungsdienst'); if (P.some((p) => p.klemm > 0) && !F.some((f) => this.kann(f, 'th'))) L.push(GERAET.th); const k = l.arbeit && !l.arbeit.fertig && l.arbeit.kann; if (k && GERAET[k] && !F.some((f) => this.kann(f, k)) && !L.includes(GERAET[k])) L.push(GERAET[k]); return L; },
  /** Meldender (steht am Spruch), Einsatzstelle, Lage, Massnahmen, eingesetzte Kraefte, Nachforderung */
  lagemeldung(l, t, f) {
    if (l.art === 'sanfall') return; const P = this.patienten(l.id, (p) => p.entdeckt && !p.kraft && !FERTIG.includes(p.ort)), n = P.length, geh = P.filter((p) => p.geh).length, kl = P.some((p) => p.klemm > 0); let lage = punkt(l.lagetext || l.titel), nach; if (n >= 5) l.manv = true;
    lage += n >= 5 ? ` Etwa ${n} Verletzte, davon ${geh} gehfähig.${kl ? ' Personen eingeklemmt.' : ''} Stufe MANV ${n > 25 ? 50 : n > 10 ? 25 : 10}.` : n ? ` ${n === 1 ? 'Eine Person betroffen' : `${n} Personen betroffen`}${kl ? ', eingeklemmt' : ''}.` : ' Keine Verletzten festgestellt.'; for (const g of this.gefahren(l.id)) { g.erkannt = true; if (g.typ === 'gas') lage += ` Austritt von ${g.stoff}. Gefahrenbereich 50 Meter, Absperrbereich 100 Meter.`; if (g.typ === 'taeter') lage += ' Lebensbedrohliche Einsatzlage, die Einsatzleitung liegt bei der Polizei.'; }
    const F = this.fehltNoch(l, P); nach = n >= 5 && !this.direktAmPatienten(l) ? 'Benötigen Patientenablage und Rettungsmittelhalteplatz.' : n >= 5 ? 'Versorgung läuft direkt an den Patienten, benötigen weitere Rettungsmittel.' : F.length ? `Benötigen ${F.join(' und ')}, Anforderung folgt.` : 'Keine Nachforderung.';
    /* Bei Braenden und Hilfeleistungen meldet die Feuerwehr, sobald sie da ist, am liebsten die Fuehrung */ const D = Object.values(this.F).filter((q) => q.lage === l.id && q.status === 4 && TYPEN[q.typ].org === 'fw'), chef = f || (l.gruppe !== 'Polizeilage' && !this.gefahren(l.id).some((g) => g.typ === 'taeter') && (D.find((q) => this.kann(q, 'fuehrung')) || D.find((q) => q.id === t?.fz) || D[0])); const wer = chef?.ruf || this.F[t?.fz]?.ruf || this.F[l.erste]?.ruf || t?.name; this.sprich(wer, `Lagemeldung ${l.ort}. Lage: ${lage} Maßnahmen: ${this.massnahmen(l, P)}. Eingesetzt: ${this.kraefteText(l)}. ${nach}`, { prio: 3, x: l.x, y: l.y, lage: l.id }); this.melde('lagemeldung', { id: l.id });
  },

  /* ---------- Abschlussmeldung ---------- */
  stelleUebergebenAn(l) { const pol = Object.values(this.F).some((f) => f.lage === l.id && this.dienst(f) === 'pol' && f.status === 4); if (pol) return 'die Polizei'; const z = (L) => L[Math.floor(streu(`${this.seed}|${l.id}|an`) * L.length)]; if (l.gleis) return 'den Notfallmanager der Bahn'; if (l.haus >= 0) return z(['den Eigentümer', 'die Hausverwaltung', 'die Bewohner']); return ['strasse', 'verkehr'].includes(l.ursache) || (this.graph.fang(l.x, l.y)?.d ?? 99) < 12 ? 'den Straßenbaulastträger' : 'den Grundstückseigentümer'; },
  /** Lage, Massnahmen, Uebergabe, Kraefteabzug, Besonderheiten. Je Dienst einmal, gerichtet an die Leitstelle */
  abschlussmeldung(l, d, chef, n = 1) {
    if (!l || !chef || (l.abgemeldet ||= {})[d] || EIGENE.includes(l.art) || l.doppelt) return; l.abgemeldet[d] = Math.round(this.t); const G = Object.values(this.G).filter((g) => g.lage === l.id), brand = G.some((g) => g.typ === 'feuer') || l.gruppe === 'Brand', P = this.patienten(l.id, (p) => !p.kraft), strasse = !(l.haus >= 0) && (this.graph.fang(l.x, l.y)?.d ?? 99) < 12;
    const lage = d === 'pol' ? 'Lage geklärt, keine Gefahr mehr' : l.bma && !l.bma.brennt ? 'Kein Feuer, Brandmeldeanlage zurückgestellt' : G.some((g) => g.typ === 'feuer') ? 'Feuer aus' : G.some((g) => g.typ === 'gas') ? 'Austritt gestoppt, keine Gefahr mehr messbar' : P.some((p) => p.befreit || p.klemmWar) ? 'Person gerettet' : 'Gefahr beseitigt';
    const M = []; if (d === 'pol') M.push('Unfall- und Einsatzstelle aufgenommen, Verkehr geregelt'); else { if (G.some((g) => g.typ === 'feuer')) M.push('Brand gelöscht, belüftet und mit der Wärmebildkamera kontrolliert'); if (l.arbeit?.fertig && l.arbeit.text && !(l.bma && l.bma.brennt)) M.push(klein(punkt(l.arbeit.text).slice(0, -1))); if (P.length) M.push(P.length > 1 ? `${P.length} Personen an den Rettungsdienst übergeben` : 'eine Person an den Rettungsdienst übergeben'); if (!M.length) M.push('Einsatzstelle kontrolliert und gesichert'); }
    const B = []; if (d !== 'pol') { if (brand && G.some((g) => g.typ === 'feuer' && (g.zellen || []).length > 2)) B.push('Nachkontrolle in zwei Stunden empfohlen'); if (l.gruppe === 'CBRN' || (strasse && l.ursache === 'verkehr')) B.push('Fahrbahn verschmutzt, Reinigung nötig'); } if (Object.values(this.B).some((b) => b.lage === l.id && b.typ === 'sperre')) B.push('Straße bleibt bis zur Freigabe gesperrt');
    const m = M.join(', '); this.sprich(chef.ruf, `Abschlussmeldung ${l.ort}. ${lage}. Maßnahmen: ${m}. ${d === 'pol' ? '' : `Einsatzstelle an ${this.stelleUebergebenAn(l)} übergeben. `}${n > 1 ? `Wir rücken mit ${n} Fahrzeugen ein` : 'Wir rücken ein'}, Status 1.${B.length ? ` Hinweis: ${B.join('. ')}.` : ' Keine Besonderheiten.'}`, { an: 'Leitstelle', prio: 2, x: l.x, y: l.y, lage: l.id });
  },
};
