// Aufzeichnung fuer den Zeitraffer: alle paar Sekunden ein schmales Bild der Lage aus ganzen Zahlen, dazu Ereignisse und
// Notizen, die Aufbauten (Stellen, Sperren, Abschnitte, Zeichnungen) mit Zeit von und bis, Fuehrungsbefehle und eigene
// Planungen zum Ueben. Ohne DOM, laeuft auch im Mehrspieler, weil nur gelesen wird. Wird sie zu lang, halbiert sich die Zahl der Bilder.
import { TYPEN } from '../data/fahrzeuge.js'; import { STELLEN } from '../data/tafeln.js'; import { BARRIERE } from '../sim/abschluss.js';
export const TAKT = 5, MAXBILD = 3000, FORMAT = 'tacksim-zeitraffer';
const r = Math.round, ORT = { feld: 0, wartet: 1, platz: 2, getragen: 3, fz: 4, klinik: 5, entlassen: 6 };
const MAXAUFBAU = 1200, pkt = (L) => (L || []).slice(0, 60).map((q) => [r(q[0]), r(q[1])]), mitte = (L) => [L.reduce((a, q) => a + q[0], 0) / (L.length || 1), L.reduce((a, q) => a + q[1], 0) / (L.length || 1)];
const eins = (v) => [].concat(v ?? []), ort = (q) => (q ? [q.x, q.y] : undefined), rufe = (s, ids) => { const L = eins(ids).map((i) => s.F[i]?.ruf).filter(Boolean); return L.length > 3 ? `${L.length} Fahrzeuge` : L.join(', '); }, pat = (s, id) => `Patient${s.P[id]?.nr ? ' ' + s.P[id].nr : ''}`;
/** Fuehrungsbefehle, die in die Aufzeichnung gehoeren: Text, Ausgangsort und Ziel */
const BEFEHLSTEXT = {
  alarmiere: (s, ids, lid) => { const l = s.L[lid], n = eins(ids).length; return n && { text: `${n === 1 ? rufe(s, ids) : `${n} Fahrzeuge`} alarmiert${l ? ': ' + l.titel : ''}`, nach: ort(l) }; },
  verlege: (s, id, x, y, sid) => s.F[id] && { text: `${s.F[id].ruf}: Standort ${s.S[sid] ? s.sname(s.S[sid]) : 'neu zugewiesen'}`, von: ort(s.F[id]), nach: [x, y] },
  verlegeGruppe: (s, ids, x, y, sid) => ({ text: `${rufe(s, ids)}: Standort ${s.S[sid] ? s.sname(s.S[sid]) : 'neu zugewiesen'}`, von: ort(s.F[eins(ids)[0]]), nach: [x, y] }),
  ordneZu: (s, id, sid) => s.F[id] && s.S[sid] && { text: `${s.F[id].ruf} unterstützt ${s.sname(s.S[sid])}`, von: ort(s.F[id]), nach: ort(s.S[sid]) },
  versetzeZu: (s, id, lid) => s.F[id] && s.L[lid] && { text: `${s.F[id].ruf} wechselt zu ${s.L[lid].titel}`, von: ort(s.F[id]), nach: ort(s.L[lid]) },
  weiseAbschnitt: (s, ids, nr) => ({ text: `${rufe(s, ids)} ${nr ? `in Abschnitt ${nr}` : 'aus dem Abschnitt gelöst'}`, nach: ort(s.F[eins(ids)[0]]) }),
  haltePosition: (s, id, x, y) => s.T[id] && { text: `${s.T[id].name} hält Position`, von: ort(s.T[id]), nach: [x, y] },
  geheZu: (s, id, x, y) => s.T[id] && { text: `${s.T[id].name} geht vor`, von: ort(s.T[id]), nach: [x, y] },
  besetze: (s, id, sid) => s.T[id] && s.S[sid] && { text: `${s.T[id].name} besetzt ${s.sname(s.S[sid])}`, von: ort(s.T[id]), nach: ort(s.S[sid]) },
  uebernimm: (s, id, pid) => s.T[id] && s.P[pid] && { text: `${s.T[id].name} übernimmt ${pat(s, pid)}`, von: ort(s.T[id]), nach: ort(s.P[pid]) },
  fzZu: (s, id, pid) => s.F[id] && s.P[pid] && { text: `${s.F[id].ruf} übernimmt ${pat(s, pid)}`, von: ort(s.F[id]), nach: ort(s.P[pid]) },
  bestelle: (s, id, pids) => { const p = eins(pids)[0]; return s.F[id] && s.P[p] && { text: `${s.F[id].ruf} transportiert ${pat(s, p)}`, von: ort(s.F[id]), nach: ort(s.P[p]) }; },
  setzeSchwerpunkt: (s, lid, k) => s.L[lid] && { text: `Schwerpunkt ${{ retten: 'Menschenrettung', brand: 'Brandbekämpfung' }[k] || 'ausgewogen'}: ${s.L[lid].titel}`, nach: ort(s.L[lid]) },
  setzeAblagestelle: (s, x, y) => ({ text: 'Patientenablagestelle der Feuerwehr festgelegt', nach: [x, y] }),
  ordneRueckbau: (s, lid) => s.L[lid] && { text: `Rückbau angeordnet: ${s.L[lid].titel}`, nach: ort(s.L[lid]) },
};
BEFEHLSTEXT.truppZu = BEFEHLSTEXT.uebernimm;
export class Aufzeichnung {
  constructor(sim) { this.titel = sim.titel; this.karte = sim.karte.id; this.karteName = sim.karte.name; this.uhr = sim.uhr; this.takt = TAKT; this.F = []; this.T = []; this.L = []; this.bilder = []; this.ev = []; this.notizen = []; this.aufbau = []; this.plaene = []; this._a = new Map(); this._f = new Map(); this._t = new Map(); this._l = new Map(); this._p = new Map(); this.naechst = sim.t; }
  _nr(M, id, L, neu) { let n = M.get(id); if (n === undefined) { n = M.size; M.set(id, n); L?.push(neu()); } return n; }
  schau(s) {
    if (s.t < this.naechst || s.planung) return false; this.naechst = s.t + this.takt; const f = [], t = [], p = [], l = [], g = [];
    for (const id in s.F) { const q = s.F[id]; if (q.status === 2 || (q.ab !== null && q.status !== 1)) continue; f.push(this._nr(this._f, id, this.F, () => [q.typ, q.ruf]), r(q.x), r(q.y), q.defekt ? 6 : q.status, q.pat?.length || 0); }
    for (const id in s.T) { const q = s.T[id]; if (!q.im) t.push(this._nr(this._t, id, this.T, () => [q.art, q.name]), r(q.x), r(q.y)); } for (const id in s.P) { const q = s.P[id]; if (!q.entdeckt || q.neutral || ['fz', 'klinik', 'entlassen'].includes(q.ort)) continue; p.push(this._nr(this._p, id), r(q.x), r(q.y), q.zustand <= 0 ? 5 : q.sk || 0, ORT[q.ort] ?? 0); }
    for (const id in s.L) { const q = s.L[id]; if (q.art === 'wachdienst' || q.verdeckt) continue; const n = this._nr(this._l, id, this.L, () => [q.titel, r(q.x), r(q.y), q.ort, r(q.beginn)]); if (q.status !== 'beendet') l.push(n, q.alarmZeit == null ? 0 : q.eintreffen ? 2 : 1); } for (const id in s.G) { const q = s.G[id]; if (q.typ === 'feuer' && !q.aus) for (const c of q.zellen) if (c.i > 8) g.push(r(c.x), r(c.y), r(c.i)); }
    this._aufbau(s); this.bilder.push({ t: r(s.t), f, t2: t, p, l, g }); if (this.bilder.length > MAXBILD) { this.bilder = this.bilder.filter((_, i) => i % 2 === 0); this.takt *= 2; } return true;
  }
  /** Was steht gerade wo? Gespeichert wird nur, was sich aendert: ein Eintrag je Aufbau und Ort mit Beginn, Fertigstellung und Ende */
  _aufbau(s) {
    const erst = !this.bilder.length, da = new Set(), t = r(s.t); const setze = (key, k, sig, neu, fertig, name) => {
      da.add(key); let q = this._a.get(key); if (!q || q.sig !== sig) { const zog = !!q; if (q) q.e.bis = t; if (this.aufbau.length >= MAXAUFBAU) return; const e = { k, von: t, name: String(name || '').slice(0, 60), ...neu() }; this.aufbau.push(e); this._a.set(key, q = { sig, e, name: e.name }); if (!erst && name) this.merke(t, 'taktik', `${zog ? 'Verlegt' : fertig ? 'Eingerichtet' : 'Festgelegt'}: ${name}`, e); if (fertig) e.ok = t; }
      else if (fertig && q.e.ok === undefined) { q.e.ok = t; if (name) this.merke(t, 'taktik', `Einsatzbereit: ${name}`, q.e); }
    };
    for (const id in s.S) { const q = s.S[id]; setze('s' + id, 's', `${q.typ}|${r(q.x)}|${r(q.y)}|${r((q.w || 0) * 20)}`, () => ({ typ: q.typ, x: r(q.x), y: r(q.y), w: r((q.w || 0) * 100) / 100 }), q.status === 'ok', s.sname ? s.sname(q) : STELLEN[q.typ]?.name); }
    for (const id in s.B) { const q = s.B[id]; setze('b' + id, 'b', `${q.typ}|${q.pkt.length}|${r(q.x)}|${r(q.y)}`, () => ({ typ: q.typ, x: r(q.x), y: r(q.y), w: r((q.w || 0) * 100) / 100, pkt: pkt(q.pkt) }), q.status === 'ok', BARRIERE[q.typ]); }
    for (const id in s.L) for (const e of s.L[id].ea || []) { const leiter = s.F[e.leiter]?.ruf || ''; setze('a' + e.id, 'a', `${e.name}|${e.farbe}|${JSON.stringify(e.pkt && pkt(e.pkt))}`, () => { const m = e.pkt?.length ? mitte(e.pkt) : [s.L[id].x, s.L[id].y]; return { farbe: e.farbe, x: r(m[0]), y: r(m[1]), pkt: e.pkt ? pkt(e.pkt) : [] }; }, !!leiter, `Abschnitt ${e.nr}, ${e.name}`); }
    (s.zeichnung?.linien || []).forEach((l, i) => { const m = mitte(l.pkt); setze('l' + i + l.art + r(m[0]) + r(m[1]), 'l', `${l.art}|${l.text || ''}`, () => ({ typ: l.art, farbe: l.farbe, x: r(m[0]), y: r(m[1]), pkt: pkt(l.pkt), text: String(l.text || '').slice(0, 60) }), true, l.text ? `Zeichnung „${l.text}“` : ''); });
    for (const [key, q] of this._a) if (!da.has(key)) { q.e.bis = t; if (q.name) this.merke(t, 'taktik', `Aufgelöst: ${q.name}`, q.e); this._a.delete(key); }
  }
  /** Fuehrungsbefehl aus der Bedienung. Muss vor der Ausfuehrung kommen, damit der Ausgangsort stimmt */
  befehl(s, name, a) { const f = Object.hasOwn(BEFEHLSTEXT, name) && BEFEHLSTEXT[name]; if (!f || s.planung) return; let e; try { e = f(s, ...a); } catch { return; } if (e) this.merke(s.t, 'taktik', e.text, { ...(e.nach ? { x: e.nach[0], y: e.nach[1] } : {}), von: e.von }); }
  merke(t, art, text, o = {}) { if (this.ev.length > (art === 'taktik' ? 2600 : 1500)) return; const l = this.ev.at(-1); if (l && l.text === text && t - l.t < 20) return; this.ev.push({ t: r(t), art, text: String(text).slice(0, 180), ...(o.x !== undefined ? { x: r(o.x), y: r(o.y) } : {}), ...(Array.isArray(o.von) && o.x !== undefined ? { v: [r(o.von[0]), r(o.von[1])] } : {}) }); }
  datei() { return JSON.stringify({ format: FORMAT, v: 2, titel: this.titel, karte: this.karte, karteName: this.karteName, uhr: this.uhr, takt: this.takt, F: this.F, T: this.T, L: this.L, bilder: this.bilder, ev: this.ev, notizen: this.notizen, aufbau: this.aufbau, plaene: this.plaene }); }
}
/** Datei lesen und streng pruefen: sie kann von anderen stammen */
export function liesAufzeichnung(text) {
  let o; try { o = JSON.parse(text); } catch { throw new Error('Die Datei ist beschädigt oder keine Aufzeichnung.'); } if (o?.format !== FORMAT || ![1, 2].includes(o.v) || !Array.isArray(o.bilder) || !o.bilder.length) throw new Error('Das ist keine Aufzeichnung aus TackSim.'); const zahlen = (L) => (Array.isArray(L) ? L : []).slice(0, 6000).map((v) => Number(v) || 0), text2 = (v, n = 180) => String(v ?? '').slice(0, n), paar = (L, f) => (Array.isArray(L) ? L : []).slice(0, 4000).map(f);
  const zahl = (v) => Number(v) || 0, farbe = (v) => (/^#[0-9a-f]{6}$/i.test(v) ? v : '#0a4a9b'), punkte = (L) => (Array.isArray(L) ? L : []).slice(0, 60).map((q) => [zahl(q?.[0]), zahl(q?.[1])]), teil = (e) => ({ k: ['s', 'b', 'a', 'l', 't'].includes(e?.k) ? e.k : 'l', typ: text2(e?.typ, 14), name: text2(e?.name, 60), text: text2(e?.text, 60), farbe: farbe(e?.farbe), x: zahl(e?.x), y: zahl(e?.y), w: zahl(e?.w), pkt: punkte(e?.pkt) }), echt = (e) => (e.k !== 's' || Object.hasOwn(STELLEN, e.typ)) && (e.k !== 'b' || Object.hasOwn(BARRIERE, e.typ));
  return { aufbau: paar(o.aufbau, (e) => ({ ...teil(e), von: zahl(e?.von), ...(Number.isFinite(e?.ok) ? { ok: e.ok } : {}), ...(Number.isFinite(e?.bis) ? { bis: e.bis } : {}) })).filter(echt), plaene: paar(o.plaene, (p) => ({ t: zahl(p?.t), name: text2(p?.name, 60), E: paar(p?.E, teil).filter(echt).slice(0, 200) })).slice(0, 40), titel: text2(o.titel), karte: text2(o.karte, 60), karteName: text2(o.karteName, 80), uhr: Number(o.uhr) || 0, takt: Math.max(1, Number(o.takt) || TAKT), F: paar(o.F, (q) => [TYPEN[q?.[0]] ? q[0] : 'MTW', text2(q?.[1], 60)]), T: paar(o.T, (q) => [text2(q?.[0], 12), text2(q?.[1], 60)]), L: paar(o.L, (q) => [text2(q?.[0]), Number(q?.[1]) || 0, Number(q?.[2]) || 0, text2(q?.[3], 80), Number(q?.[4]) || 0]), bilder: o.bilder.slice(0, MAXBILD + 1).map((b) => ({ t: Number(b?.t) || 0, f: zahlen(b?.f), t2: zahlen(b?.t2), p: zahlen(b?.p), l: zahlen(b?.l), g: zahlen(b?.g) })).sort((a, b) => a.t - b.t), ev: paar(o.ev, (e) => ({ t: Number(e?.t) || 0, art: ['alarm', 'funk', 'wahl', 'lage', 'gefahr', 'taktik'].includes(e?.art) ? e.art : 'funk', text: text2(e?.text), ...(Number.isFinite(e?.x) ? { x: e.x, y: Number(e.y) || 0, ...(Array.isArray(e.v) ? { v: [zahl(e.v[0]), zahl(e.v[1])] } : {}) } : {}) })), notizen: paar(o.notizen, (e) => ({ t: Number(e?.t) || 0, text: text2(e?.text, 300), ...(Number.isFinite(e?.x) ? { x: e.x, y: Number(e.y) || 0 } : {}) })) };
}
/** Bild zum Zeitpunkt t: Index und Anteil bis zum naechsten */
export function stelle(B, t) { let a = 0, b = B.length - 1; while (a < b) { const m = (a + b + 1) >> 1; if (B[m].t <= t) a = m; else b = m - 1; } const n = B[a + 1]; return [a, n ? Math.max(0, Math.min(1, (t - B[a].t) / Math.max(1, n.t - B[a].t))) : 0]; }
/** Lage zum Zeitpunkt t, Orte zwischen zwei Bildern geglaettet. Springt etwas weit, wird nicht geglaettet */
export function lageBei(B, t) {
  const [i, k] = stelle(B, t), a = B[i], n = B[i + 1]; const misch = (L, M, br) => { const Z = new Map(); if (M) for (let j = 0; j < M.length; j += br) Z.set(M[j], j); const aus = []; for (let j = 0; j < L.length; j += br) { const q = L.slice(j, j + br), z = Z.get(q[0]); if (z !== undefined && Math.hypot(M[z + 1] - q[1], M[z + 2] - q[2]) < 400) { q[1] += (M[z + 1] - q[1]) * k; q[2] += (M[z + 2] - q[2]) * k; } aus.push(q); } return aus; }; return { i, f: misch(a.f, n?.f, 5), t: misch(a.t2, n?.t2, 3), p: misch(a.p, n?.p, 5), l: a.l, g: a.g };
}
/** Weg eines Fahrzeugs in den letzten sek Sekunden */
export function spur(B, nr, t, sek = 240) { const [i] = stelle(B, t), aus = []; for (let j = i; j >= 0 && B[j].t > t - sek; j--) { const F = B[j].f; let da = false; for (let q = 0; q < F.length; q += 5) if (F[q] === nr) { aus.push([F[q + 1], F[q + 2]]); da = true; break; } if (!da) break; } return aus.reverse(); }
/** Aufbauten, die zum Zeitpunkt t standen oder geplant waren */
export const aufbauBei = (A, t) => (A.aufbau || []).filter((e) => e.von <= t && !(e.bis <= t));
/** Eigene Planung gegen den Einsatz halten: was stand wirklich, wo und wann? Dazu wenige Grundregeln zur Ordnung des Raumes */
export function vergleichePlan(A, plan) {
  const aus = [], abst = (a, b) => Math.round(Math.hypot(a.x - b.x, a.y - b.y)), min = (t) => Math.max(0, Math.round((t - plan.t) / 60)), nach = (t) => (t <= plan.t ? 'stand schon' : `kam nach ${min(t)} min`), frei = (A.aufbau || []).filter((e) => (e.k === 's' || e.k === 'b') && !(e.bis <= plan.t)), nm = (e) => (e.k === 'b' ? BARRIERE[e.typ] : STELLEN[e.typ]?.name) || e.name;
  for (const p of plan.E.filter((e) => e.k === 's' || e.k === 'b')) { const L = frei.filter((e) => e.k === p.k && e.typ === p.typ).sort((a, b) => abst(a, p) - abst(b, p)), e = L[0]; if (!e) { aus.push({ art: 'nur', text: `${nm(p)}: nur in deiner Planung.`, x: p.x, y: p.y }); continue; } frei.splice(frei.indexOf(e), 1); const d = abst(e, p); aus.push({ art: d <= 40 ? 'gleich' : 'anders', text: `${nm(p)}: ${d <= 40 ? 'fast am selben Ort' : `${d} m entfernt`}, im Einsatz ${nach(e.von)}.`, x: e.x, y: e.y }); }
  for (const e of frei) aus.push({ art: 'fehlt', text: `${nm(e)}: gab es im Einsatz (${nach(e.von)}), fehlt in deiner Planung.`, x: e.x, y: e.y });
  const S = (typ) => plan.E.filter((e) => e.k === 's' && e.typ === typ), pa = S('pa')[0] || S('bhp')[0], rm = S('rmhp')[0], n = Math.max(0, ...A.bilder.map((b) => b.p.length / 5)), lagen = A.L.map((l) => ({ x: l[1], y: l[2] })), nah = (e) => Math.min(...lagen.map((l) => abst(l, e)));
  if (S('pa').length && n < 10) aus.push({ art: 'regel', text: `Höchstens ${n} Patienten gleichzeitig: eine Patientenablage lohnt sich erst ab etwa zehn. Darunter wird direkt am Patienten versorgt.` }); if (!pa && n >= 10) aus.push({ art: 'regel', text: `Bis zu ${n} Patienten gleichzeitig: plane eine Patientenablage ein.` });
  if (pa && !rm) aus.push({ art: 'regel', text: 'Zur Patientenablage gehört ein Rettungsmittelhalteplatz mit getrennter An- und Abfahrt.' }); if (pa && rm && abst(pa, rm) > 150) aus.push({ art: 'regel', text: `Zwischen Ablage und Halteplatz liegen ${abst(pa, rm)} m. Kurze Tragewege sparen Trupps.` }); for (const e of [...S('pa'), ...S('el')]) if (lagen.length && nah(e) < 20) aus.push({ art: 'regel', text: `${nm(e)} liegt nur ${nah(e)} m von der Schadenstelle. Halte Abstand zur Gefahr.` }); if (S('bhp').length && !S('br').length) aus.push({ art: 'regel', text: 'Bei einem Behandlungsplatz kommen viele Kräfte: ein Bereitstellungsraum hält die Zufahrt frei.' });
  return aus;
}
