// Zustaendigkeit: Wer ist fuer eine Anfrage gefragt, und was laesst sich an Ordnerdienst oder Polizei abgeben?
// Dazu die Werkfeuerwehr, die nur im Betrieb und bei Gefahrstoffen ausrueckt.
export const ZUSTAENDIG = { fw: 'Feuerwehr', rd: 'Rettungsdienst', pol: 'Polizei', sec: 'Ordnerdienst', el: 'Einsatzleitung', lst: 'Leitstelle' };
const SEC = /gaff|schaulust|zuschauer filmen|alkoholisiert|betrunken|einlass|bauzaun|gedräng|fundbüro|steckt fest|boot auf rädern|schläfer|ausgänge|besucherzahl|warten noch hunderte|falschpark|beschwerde/i;
const POL = /gaff|schaulust|aggressiv|angriff|angegriffen|schläger|diebst|gestohlen|gewalt|messer|randal|verkehrs|falschpark|vermisst|filmen|ohne ausweis|absperrband|reporter|steine|drohne über/i;
const RD = /patient|verletzt|sanit|notarzt|ablage|behandlung|klinik|transport|druckkammer|trage/i, FW = /brand|feuer|atemschutz|lösch|wasserversorgung|statik|leiter|gefahrstoff|messung|strom/i;
export const zustaendigkeit = {
  /** { wer, weiter: [an wen sich das abgeben laesst] } */
  zustaendig(a) {
    const t = `${a.titel} ${a.text}`, weiter = []; if (this.fuerLst(a)) return { wer: 'lst', weiter }; const sanft = a.optionen?.length > 1 && !a.pat && !['Anmeldung', 'Rückbau', 'Druckkammer'].includes(a.titel); if (sanft && this.veranst && !this.veranst.zu && (SEC.test(t) || /ordner/i.test(a.von))) weiter.push('sec'); if (sanft && POL.test(t) && !/^polizei/i.test(a.von)) weiter.push('pol');
    const wer = weiter[0] || (/polizei|streife|absperrposten/i.test(a.von) ? 'pol' : /ordner|veranstalter|security/i.test(a.von) ? 'sec' : a.pat || RD.test(`${a.von} ${t}`) ? 'rd' : FW.test(`${a.von} ${t}`) ? 'fw' : 'el'); return { wer, weiter };
  },
  /** Anfrage abgeben: Der andere Dienst loest sie selbst, meist gut. Eigene Punkte gibt es dafuer kaum */
  leiteWeiter(aid, an) {
    const a = this.anfragen.find((q) => q.id === aid); if (!a || !this.zustaendig(a).weiter.includes(an)) return; const l = this.L[a.lage], F = an === 'pol' ? Object.values(this.F).filter((f) => this.dienst(f) === 'pol' && (f.lage === a.lage || f.veranst) && f.status === 4 || (f.veranst && this.dienst(f) === 'pol' && f.status === 1)) : [], wer = an === 'sec' ? 'Ordnerdienst' : F[0]?.ruf || 'Leitstelle'; const R = a.optionen.map((o, i) => [o.lob ?? 0, i]).sort((p, q) => q[0] - p[0]), gut = this.rp() < (an === 'sec' ? 0.8 : F.length ? 0.92 : 0.7), i = R[gut ? 0 : Math.min(1, R.length - 1)][1]; if (an === 'pol' && !F.length && l) { const v = this.vorschlag(['FUSTW'], l.id); if (v.ids.length) this.alarmiere(v.ids, l.id); }
    this.sprich(this.el, `${a.titel}: Bitte übernehmen, das liegt bei ${an === 'sec' ? 'euch' : 'der Polizei'}.`, { an: wer, rolle: 'el', prio: 0, lage: a.lage }); this.antworteAls(aid, i, wer === 'Leitstelle' ? 'Polizei' : wer); this.wertung(1, `${a.titel}: an ${ZUSTAENDIG[an]} abgegeben`);
  },
  /** Werkfeuerwehr: nur im eigenen Betrieb und bei Gefahrstoffen */
  werkPasst(f, l) { const w = this.wachen.find((q) => q.id === (f.heimat || f.wache)); if (!w || !/werks?feuerwehr|betriebsfeuerwehr/i.test(w.name)) return true; return !!l && (Math.hypot(l.x - w.x, l.y - w.y) < 650 || l.gruppe === 'CBRN' || /\bABC\b|gefahrgut|gefahrstoff|chemi|ammoniak|tanklager|säure|lauge/i.test(`${l.stichwort} ${l.titel}`)); },
  /** Hilfeersuchen, dessen Patient schon in der Unfallhilfsstelle oder auf dem Weg in die Klinik ist */
  sanfallStand(l) { if (l.art !== 'sanfall' || !this.veranst) return null; const p = this.patienten(l.id)[0]; if (!p) return null; if (p.stelle === this.veranst.uhs && ['platz', 'wartet', 'getragen'].includes(p.ort)) return p.fz || p.soll === 'rtw' ? 'abtransport' : 'uhs'; if (p.ort === 'fz' && this.F[p.fz]?.status === 7 && !this.F[p.fz].uebergabe) return 'abtransport'; return null; },
};
