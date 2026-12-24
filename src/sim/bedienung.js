// Eingriffe der Oberflaeche, die keinen eigenen Fachbefehl haben. Alle Aenderungen laufen ueber Methoden mit einfachen
// Werten, damit Mitspielende dieselben Befehle ueber das Netz schicken koennen.
import { baueLage } from '../data/szenarien.js';
export const bedienung = {
  setzeZeichen(nr, x, y, text) { this.zeichnung.zeichen.push({ nr, x, y, text: text || '' }); this.melde('stand'); },
  textZeichen(i, text) { const z = this.zeichnung.zeichen[i]; if (z) z.text = String(text).slice(0, 80); },
  loescheZeichen(i) { this.zeichnung.zeichen.splice(i, 1); this.melde('stand'); },
  zeichneLinie(l) { if (l?.pkt?.length > 1) this.zeichnung.linien.push({ art: l.art, farbe: l.farbe, text: l.text, pkt: l.pkt }); this.melde('stand'); },
  letztesWeg() { if (this.zeichnung.linien.length) this.zeichnung.linien.pop(); else this.zeichnung.zeichen.pop(); this.melde('stand'); },
  stelleEin(k, v) { if (k === 'uhr') this.uhr += v; else if (k === 'windrichtung') this.wind.w = +v; else if (k === 'windstaerke') this.wind.v = +v; else if (k.startsWith('auto.')) this.auto[k.slice(5)] = !!v; else if (['mikro', 'haerte'].includes(k)) this[k] = +v; else if (['einspielAuto', 'getrennt', 'wetterAuto'].includes(k)) this[k] = !!v; this.melde('stand'); },
  lageHier(typ, x, y) { const f = this.graph.fang(x, y); return baueLage(this, typ, { x, y, ort: this.graph.ka[f.e]?.name || 'Einsatzstelle' }).id; },
  /** Rettungsmittel ohne Umweg ueber die Streife zu einem Hilfeersuchen schicken */
  direktTransport(lid, typen) { const l = this.L[lid]; if (!l) return; const p = this.patienten(lid)[0]; this.alarmiere(this.vorschlag(typen, lid).ids, lid); if (p) { p.soll = 'rtw'; if (!p.sk) { p.befundet = true; this.setzeSK(p, this.wahr(p) || 2, 'Leitstelle'); p.versorgt ||= this.t; } } l.status = 'aktiv'; },
  stehenBleiben(fids, x, y) { [].concat(fids).forEach((id, i) => this.verlege(id, x + (i % 4) * 5, y + Math.floor(i / 4) * 11, null, { stehen: true })); },
  verlegeGruppe(fids, x, y, sid) { [].concat(fids).forEach((id, i) => this.verlege(id, sid ? x : x + (i % 4) * 5, sid ? y : y + Math.floor(i / 4) * 11, sid)); },
  rueckeEin(fids) { for (const id of [].concat(fids)) this.einruecken(id); }, rufeAb(fids) { for (const id of [].concat(fids)) this.abrufen(id); },
};
/** Was Mitspielende aufrufen duerfen. Der Wert nennt, worauf sich der erste Parameter bezieht: Fahrzeug, Trupp oder nichts */
export const BEFEHLE = { alarmiere: 'f', verlege: 'f', verlegeGruppe: 'f', stehenBleiben: 'f', abrufen: 'f', rufeAb: 'f', einruecken: 'f', rueckeEin: 'f', ordneZu: 'f', warte: 'f', sitzAb: 'f', versetzeZu: 'f', bestelle: 'f', weiseAbschnitt: 'f', haltePosition: 't', geheZu: 't', gibTruppFrei: 't', sitzAuf: 't', teile: 't', besetze: 't', uebernimm: 't', schicke: 't', setzeAnfahrt: '', errichte: '', entferne: '', versetze: '', legeFlaeche: '', setzeFuer: '', nutzeGebaeude: '', baueKette: '', setzeLaufweg: '', setzeStab: '', bildeAbschnitt: '', aendereAbschnitt: '', loeseAbschnitt: '', fordereMaterial: '', fordereUeberregional: '', schalteUebergang: '', setzeDmo: '', pressemitteilung: '', setzeBarriere: '', entferneBarriere: '', setzeSchwerpunkt: '', entlasseFreie: '', setzeSK: '', antworte: '', direktTransport: '', setzeZeichen: '', textZeichen: '', loescheZeichen: '', zeichneLinie: '', letztesWeg: '', einspielung: '', zufallslage: '', lageHier: '', setzeWetter: '', stelleEin: '', einlass: '', zeigeHin: '', meldeText: '', sendeStatus: 'f', setzeSignal: 'f', setzeSignalLage: '', stelleTor: '', besorge: 'f', tanke: 'f', fordereExtern: '', fordereNach: '', setzeSchutz: '' };
