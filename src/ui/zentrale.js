// Leitstelle und Alltag der Fahrzeuge: Funktionswahl, Statusbuchstaben, Alarmstufen, externe Dienste, Besorgungen, Tore,
// Material und Behandlungsschritte. Als Mixin in der Spielansicht.
import { h, taste, zeichen, leer, mmss, dialog } from './dom.js';
import { TYPEN, VORRAT } from '../data/fahrzeuge.js';
import { BUCHSTABEN, FUNKTION } from '../sim/leitstelle.js';
import { SIGNAL } from '../sim/tore.js'; import { FAHRWEISE } from '../sim/verkehr.js';
import { EXTERN, BESORGUNG } from '../sim/logistik.js';
import { SCHUTZ } from '../sim/infektion.js';
import { ARTIKEL, BELADUNG, schritteVon } from '../sim/versorgung.js';
import { MATERIAL } from '../sim/fuehrung.js';
import { BEFEHLE } from '../sim/bedienung.js';
import { darf } from '../netz/abgleich.js'; import { protokoll } from './protokoll.js';
import { NACH_NR } from '../zeichen/katalog.js';
import { fzZeichen } from './szene.js';

/** Vor dem Start: Welche Funktion wird gespielt? Liefert beide | lst | el oder null */
export function funktionWahl(vorwahl = 'beide', titel = 'Welche Funktion übernimmst du?') {
  return new Promise((ok) => { let r = null; const SYM = { beide: '10.1.11', lst: '1.20', el: '10.6.1.4' }; const d = dialog(titel, h('div.funktionen', Object.entries(FUNKTION).map(([k, [n, t]]) => h('button.sz' + (k === vorwahl ? '.vorwahl' : ''), { type: 'button', autofocus: k === vorwahl, onclick: () => { r = k; d.close(); } }, zeichen(NACH_NR[SYM[k]].inhalt, 58), h('h3', n), h('p', t)))), { zu: () => ok(r) }); });
}
const KURZ = { verband: 'Verband', tourniquet: 'Tourniquet', brand: 'Brandtuch', infusion: 'Infusion', hws: 'HWS-Orthese', schiene: 'Schiene', becken: 'Schlinge', decke: 'Decke', o2: 'Sauerstoff', beatmung: 'Beatmung', monitor: 'Monitor', aed: 'Defibrillator', trage: 'Trage' };
const balken = (p, f) => h('i', h('u', { stil: `width:${Math.max(0, Math.min(100, p))}%;background:${f || (p < 25 ? 'var(--rot)' : p < 50 ? 'var(--warn)' : 'var(--gut)')}` }));

export const zentrale = {
  /* ---------- Funktion und Rechte ---------- */
  /** Die Oberflaeche ruft Befehle ueber eine Huelle auf, die je nach Funktion ablehnt */
  huelle(sim) {
    const merk = new Map(); return new Proxy(sim, { get: (z, k) => { const v = z[k]; if (typeof v !== 'function') return v; const m = merk.get(k); if (m && m.v === v) return m.f; const f = Object.hasOwn(BEFEHLE, k) ? (...a) => { const nein = sim.spiegel ? null : darf(sim, this.funktion || 'beide', k, a); if (nein) { this.toast(nein.startsWith('nur für die Einsatz') ? 'Das entscheidet die Einsatzleitung vor Ort.' : nein.startsWith('nur für die Leit') ? 'Das läuft über die Leitstelle.' : `Nicht möglich: ${nein}.`); return undefined; } if (k !== 'liestPost') protokoll.befehl(k, k === 'sendeStatus' ? a.slice(0, 2) : a, z.t); return v.apply(z, a); } : v.bind(z); merk.set(k, { v, f }); return f; }, set: (z, k, v) => { z[k] = v; return true; } });
  },
  setzeFunktion(r) { this.funktion = r || 'beide'; const lst = this.funktion === 'lst'; this.sz.blind = lst; this.leisteEl.hidden = lst || this.funktion === 'zu'; this.zaehlEl.hidden = lst; if (lst && this.reiter === 'patienten') this.reiter = 'zentrale'; if (this.funktion === 'el' && this.reiter === 'zentrale') this.reiter = 'lagen'; if (this.lauf) { this.anfSig = null; this.aktualisiere(true); } },
  async wechsleFunktion() { const r = await funktionWahl(this.funktion, 'Funktion wechseln'); if (!r || !this.lauf) return; if (this.netz) this.netz.weiseZu?.(this.netz.ich.id, r); else { this.simRoh.setzeRolle(r); this.setzeFunktion(r); } this.toast(`Du spielst jetzt: ${FUNKTION[r][0]}.`); },
  funktionsName() { return { beide: 'Leitstelle und EL', lst: 'Leitstelle', el: 'Einsatzleitung', fw: 'Feuerwehr', rd: 'Rettungsdienst', pol: 'Polizei', zu: 'Zuschauen' }[this.funktion]; },
  /** Einsatzleitung fordert an, Leitstelle alarmiert */
  alarmTaste(l, ids, danach) { const n = ids.length, el = this.funktion === 'el'; return taste(el ? `${n} Fahrzeug${n > 1 ? 'e' : ''} bei der Leitstelle anfordern` : `${n} Fahrzeug${n > 1 ? 'e' : ''} alarmieren`, () => { el ? this.sim.fordereNach(ids, l.id) : this.sim.alarmiere(ids, l.id); danach(); }, { kl: 'taste.haupt' }); },

  /* ---------- Einsatz aus einer Liste waehlen, die Karte zeigt ihn beim Ueberfahren ---------- */
  lageWahl(text, L, f) { return h('button.ein.lagewahl', { type: 'button', 'aria-haspopup': 'listbox', onclick: (e) => this.lageMenue(e, L, f) }, text); },
  lageMenue(e, L, f) {
    const r = e.currentTarget.getBoundingClientRect(); this.menuZu(); const zeig = (id) => { this.sz.hervor = id; }; this.mEl = h('div.menue.lagen', { role: 'listbox', onpointerleave: () => zeig(null) }, L.map((l) => h('button', { type: 'button', role: 'option', onpointerenter: () => zeig(l.id), onfocus: () => zeig(l.id), onclick: () => { this.menuZu(); f(l.id); } }, h('span', h('b', l.titel), h('small', `${l.ort}${l.alarmZeit == null ? ', nicht alarmiert' : `, ${l.nKraefte || 0} Fahrzeuge`}`)), h('small.re', mmss(this.sim.t - l.beginn))))); document.body.append(this.mEl); const q = this.mEl.getBoundingClientRect(); const unten = r.bottom + q.height + 6 < innerHeight; this.mEl.style.left = Math.max(6, Math.min(r.left, innerWidth - q.width - 8)) + 'px'; this.mEl.style.top = Math.max(6, unten ? r.bottom + 4 : r.top - q.height - 4) + 'px'; this.mEl.querySelector('button')?.focus();
  },
  hervorhebung() { this.links.addEventListener('pointerover', (e) => { const z = e.target.closest?.('[data-lage]'); this.sz.hervor = z?.dataset.lage || null; }); this.links.addEventListener('pointerleave', () => { this.sz.hervor = null; }); },

  /* ---------- Fahrzeug ---------- */
  signalWahl(n, f, titel = 'Alarmstufe') { return h('div.abschnitt', h('h3', titel), h('div.signale', SIGNAL.map((s, i) => h('button', { type: 'button', 'aria-pressed': String(n === i), title: s, onclick: () => { f(i); this.zeigeInsp(true); } }, h('i.sig' + i), ['ohne', 'Warnblinker', 'Blaulicht', 'mit Martinshorn'][i])))); },
  /** Schneller heisst frueher da, aber auch oefter in einen Unfall verwickelt */
  fahrweiseWahl(n, f) { return h('div.abschnitt', h('h3', 'Fahrweise', h('small', ['kaum Unfallrisiko', 'übliches Risiko', 'dreifaches Unfallrisiko'][n])), h('div.dreier', { stil: 'max-width:none' }, FAHRWEISE.map((q, i) => h('button', { type: 'button', 'aria-pressed': String(n === i), onclick: () => { f(i); this.zeigeInsp(true); } }, q.name)))); },
  fzRufe(f) {
    const s = this.sim, T = TYPEN[f.typ], aus = []; if (f.extern) return [h('p.leertext', { stil: 'padding:0' }, EXTERN[f.extern].text + '.')];
    if (!T.luft) aus.push(h('div.mat.tank', h('div', h('span', 'Kraftstoff'), balken((f.tank ?? 1) * 100), h('b', Math.round((f.tank ?? 1) * 100) + ' %'), taste('Tanken', () => { s.tanke(f.id); this.zeigeInsp(true); }, { kl: 'taste.klein', aus: !s.dienstFrei(f) }))));
    if (f.pause) aus.push(h('div.zeile', h('span.st.st' + f.status, String(f.status)), h('span.t', h('b', f.pause.txt || 'gebunden'), h('small', f.pause.art === 'desinfektion' ? 'Das Fahrzeug ist so lange außer Dienst.' : 'danach wieder verfügbar')), h('span.re', mmss(Math.max(0, f.pause.bis - s.t))))); if (f.dienst && !f.pause) aus.push(h('div.zeile', h('span.t', h('b', f.dienst.art === 'tanken' ? 'fährt tanken' : `holt ${BESORGUNG[f.dienst.was]?.name}`), h('small', f.dienst.ort || ''))));
    if (!T.luft && ([3, 7].includes(f.status) || f.ab !== null)) aus.push(this.signalWahl(f.signal ?? 3, (n) => s.setzeSignal([f.id], n)), (f.signal ?? 3) > 1 ? this.fahrweiseWahl(f.fahrweise ?? 1, (n) => s.setzeFahrweise([f.id], n)) : null);
    if (this.funktion !== 'el' && this.funktion !== 'zu') { const z = (b, arg) => { s.sendeStatus(f.id, b, arg); this.zeigeInsp(true); }; const passt = { d: f.pat.length && f.status === 7, h: f.pat.length && f.klinik && !f.vorangemeldet, P: [1, 2].includes(f.status) && !f.pause, L: f.status === 4, C: [1, 2].includes(f.status), E: [1, 3, 4].includes(f.status), H: [1, 3, 4].includes(f.status) }; aus.push(h('details.klappe', { open: !!this.klappeStatus, ontoggle: (e) => { this.klappeStatus = e.target.open; } }, h('summary', 'Status an das Fahrzeug senden', h('small', f.fmsFehler ? 'Status prüfen' : '')), h('div.buchst', ['E', 'C', 'F', 'H', 'J', 'L', 'P', 'U', 'c', 'd', 'h'].map((b) => h('button', { type: 'button', disabled: passt[b] !== undefined && !passt[b], title: BUCHSTABEN[b][1], onclick: (e) => { if (b !== 'd') return z(b); this.oeffneMenue([h('p', 'Transportziel'), ...s.kliniken.filter((k) => !k.zu).map((k) => h('button', { type: 'button', onclick: () => { this.menuZu(); z('d', k.id); } }, k.name))], e); } }, h('b', b), BUCHSTABEN[b][0]))))); }
    const l = this.aktLage(); if (l && this.funktion !== 'lst' && s.boten(l.id).some((q) => q.id === f.id)) aus.push(taste('Besorgungsfahrt …', (e) => this.besorgMenue(e, l, f)));
    const B = BELADUNG[f.typ], V = VORRAT[f.typ]; if (B || V) aus.push(h('details.klappe', { open: !!this.klappeLad, ontoggle: (e) => { this.klappeLad = e.target.open; } }, h('summary', 'Beladung', h('small', f.typ === 'GWSAN' ? 'nach Begleitheft GW-San Bund' : 'Annahme')), h('dl.werte', Object.entries(B || {}).flatMap(([k, n]) => [h('dt', ARTIKEL[k][0]), h('dd', String(n))]), Object.entries(V || {}).filter(([k]) => !['verband', 'o2', 'decken'].includes(k) || !B).flatMap(([k, n]) => [h('dt', MATERIAL[k] || k), h('dd', String(n))])))); return aus;
  },
  besorgMenue(e, l, f) { const s = this.sim; this.oeffneMenue([h('p', f ? `${f.ruf} besorgt` : 'Besorgungsfahrt'), ...Object.entries(BESORGUNG).map(([k, B]) => { const o = s.ortFuer(B.wo, l.x, l.y); return h('button', { type: 'button', onclick: () => { this.menuZu(); const b = f || s.boten(l.id)[0]; if (!b) return this.toast('Zurzeit ist kein Transportfahrzeug frei.'); s.besorge(b.id, k, l.id); this.zeigeInsp(true); this.zeigeListe(true); } }, h('span', B.name, h('small', `${B.text}, ${o?.name || ''}`))); })], e); },

  /* ---------- Lage ---------- */
  lageDienste(l) {
    const s = this.sim, aus = []; if (l.art !== 'rd' && l.alarmZeit != null) { const bestellt = (k) => l.extern?.[k] > s.t && k !== 'bus'; aus.push(h('details.klappe', { open: !!this.klappeExt, ontoggle: (e) => { this.klappeExt = e.target.open; } }, h('summary', 'Externe Dienste', h('small', 'über die Leitstelle')), h('div.knopfe', Object.entries(EXTERN).map(([k, E]) => taste(bestellt(k) ? `${E.name} kommt` : E.name, () => { s.fordereExtern(k, l.id); this.zeigeInsp(true); }, { kl: 'taste.klein', aus: bestellt(k), titel: `${E.text}. Vorlauf etwa ${mmss(s.D(E.vorlauf))}` }))))); if (this.funktion !== 'lst') aus.push(taste('Besorgungsfahrt schicken …', (e) => this.besorgMenue(e, l))); }
    return [this.signalWahl(s.signalFuer(l), (n) => s.setzeSignalLage(l.id, n), 'Anfahrt der Kräfte'), (() => { const F = Object.values(s.F).filter((f) => f.lage === l.id && [1, 3].includes(f.status) && !TYPEN[f.typ].luft); return F.length ? this.fahrweiseWahl(F[0].fahrweise ?? 1, (n) => s.setzeFahrweise(F.map((f) => f.id), n)) : null; })(), ...aus];
  },

  /* ---------- Tore am Festgelaende ---------- */
  i_tor(t) { const s = this.sim; return [this.ikopf(zeichen(NACH_NR['10.6.3.2'].inhalt, 50), t.name, t.strasse || 'Zufahrt zum Gelände'), h('p.leertext', { stil: 'padding:0' }, t.modus === 'frei' ? 'Ordner halten Tor und Gasse dauerhaft frei. Fahrzeuge kommen ohne Halt hinein.' : t.modus === 'bedarf' ? 'Ordner öffnen, sobald ein Einsatzfahrzeug kommt. Bei vollem Gelände dauert das länger.' : 'Dieses Tor ist geschlossen und wird nicht angefahren.'), h('div.knopfe', [['frei', 'Rettungszufahrt freihalten'], ['bedarf', 'Bei Bedarf öffnen'], ['zu', 'Geschlossen halten']].map(([k, n]) => taste(n, () => { s.stelleTor(t.id, k); this.zeigeInsp(true); }, { an: t.modus === k }))), h('div.abschnitt', h('h3', 'Alle Tore'), h('div', { stil: 'display:grid;gap:4px' }, s.veranst.tore.map((q) => h('button.zeile' + (q === t ? '.an' : ''), { type: 'button', onclick: () => { this.waehle('tor', q.id); this.springe(q.x, q.y, Math.max(1.4, this.sz.s.z)); } }, h('span.t', h('b', q.name), h('small', q.strasse || '')), h('span.re', { frei: 'frei gehalten', bedarf: q.auf >= 1 ? 'offen' : 'bei Bedarf', zu: 'zu' }[q.modus])))))]; },

  /* ---------- Patient und Material ---------- */
  patVersorgung(p) {
    const s = this.sim, S = schritteVon(p.fall), n = p.schritt || 0, aus = []; if (!p.befundet && !p.sk) return aus; const da = !['klinik', 'entlassen'].includes(p.ort); aus.push(h('div.abschnitt', h('h3', 'Behandlung', h('small', p.fehlt ? `es fehlt: ${ARTIKEL[p.fehlt][0]}` : `${Math.min(n, S.length)} von ${S.length} Schritten`)), h('ol.behandlung', S.map(([t, a], i) => h('li' + (i < n ? (p.ohne?.includes(a) ? '.ohne' : '.fertig') : i === n && da && p.behandelt > 0 ? '.laeuft' : ''), t, a ? h('small', KURZ[a]) : null)))));
    if (da && (p.infekt || p.schutz)) aus.push(h('div.abschnitt', h('h3', 'Infektionsschutz', h('small', p.infekt ? `Verdacht: ${p.infekt.name}` : '')), h('div.knopfe', SCHUTZ.map((q, i) => taste(q.name, () => { s.setzeSchutz(p.id, i); this.zeigeInsp(true); }, { kl: 'taste.klein', an: (p.schutz ?? -1) === i, titel: `${q.text}${q.desinf ? `, danach etwa ${mmss(s.D(q.desinf))} Desinfektion` : ''}` }))))); return aus;
  },
  medTafel(l) { const M = l?.med; if (!M || this.sim.mikro < 2) return null; return h('div.mat.med', Object.keys(ARTIKEL).filter((k) => M[k]?.soll).map((k) => h('div', h('span', ARTIKEL[k][0]), balken(M[k].ist / M[k].soll * 100), h('b', `${M[k].ist}`), h('small', ARTIKEL[k][1] ? `${M[k].weg || 0} verbraucht` : `${M[k].soll - M[k].ist} in Benutzung`)))); },

  /* ---------- Reiter Leitstelle ---------- */
  zentralTafel() {
    const s = this.sim, aus = []; const F = Object.values(s.F).filter((f) => !f.extern), draus = F.filter((f) => f.status !== 2 || f.ab !== null || f.pause || f.fmsFehler); const l = this.aktLage(); this.klappe ||= { stab: true, ea: true, mat: true }; const teil = (k, t, n, inh) => h('details.klappe', { open: this.klappe[k] !== false, ontoggle: (e) => { this.klappe[k] = e.target.open; } }, h('summary', t, h('small', n)), inh);
    const zahl = {}; for (const f of F) { const k = TYPEN[f.typ].kurz; if (this.sim.wachen.find((w) => w.id === f.wache)?.extern) continue; const z = zahl[k] ||= [0, 0]; z[1]++; if ([1, 2].includes(f.status) && f.ab === null && !f.pause && !f.dienst && !f.defekt && !f.fmsFehler) z[0]++; }
    aus.push(...this.notrufTafel(), h('div.knopfe', { stil: 'margin:2px 0 8px' }, taste('Bevölkerung warnen …', () => this.warnDialog(l && l.art !== 'rd' ? l.id : null), { kl: 'taste.klein' })));
    aus.push(teil('frei', 'Verfügbar', `${Object.values(zahl).reduce((a, z) => a + z[0], 0)} Fahrzeuge`, h('div.vorhalte', Object.entries(zahl).sort((a, b) => a[1][0] / a[1][1] - b[1][0] / b[1][1]).map(([k, [a, b]]) => h('span' + (a === 0 ? '.leer' : a < b / 2 ? '.halb' : ''), k, h('b', `${a}/${b}`))))));
    aus.push(teil('ruf', 'Sammelruf und Abfrageplätze', '', h('div.knopfe', l ? taste(`A an alle: ${l.titel}`, () => { const t = h('input.ein', { type: 'text', maxlength: 160, placeholder: 'Durchsage, zum Beispiel Eigenschutz beachten', 'aria-label': 'Durchsage' }); const d = dialog('Sammelruf mit Durchsage', h('div.form', t), { kl: 'schmal', fuss: [taste('Senden', () => { s.sendeStatus(Object.values(s.F).filter((f) => f.lage === l.id).map((f) => f.id), 'A', t.value.trim()); d.close(); }, { kl: 'taste.haupt' })] }); t.focus(); }, { kl: 'taste.klein' }) : null, taste(s.lstBelegt > s.t ? `Plätze gesperrt, noch ${mmss(s.lstBelegt - s.t)}` : 'o: Arbeitsplätze belegt', () => { s.sendeStatus([], 'o'); this.zeigeListe(true); }, { kl: 'taste.klein', titel: BUCHSTABEN.o[1], aus: s.lstBelegt > s.t }), taste('Statusübersicht', () => this.statusHilfe(), { kl: 'taste.klein' }))));
    const r = (f) => (f.fmsFehler ? 0 : 1) * 10 + [0, 5, 7, 8, 3, 4, 1, 6, 2].indexOf(f.status); aus.push(h('div.gruppe', 'Fahrzeuge im Dienst', h('span', String(draus.length))), ...draus.sort((a, b) => r(a) - r(b)).slice(0, 70).map((f) => this.fzZeile(f))); return aus;
  },
  statusHilfe() { const Z = (L) => h('dl.werte', { stil: 'text-align:left' }, L.flatMap(([a, b]) => [h('dt', h('b', a)), h('dd', b)])); dialog('Status im Funk', h('div.form.zwei', h('div', h('h3.zw', { stil: 'margin-top:0' }, 'Fahrzeug an Leitstelle'), Z([['1', 'Einsatzbereit über Funk'], ['2', 'Einsatzbereit auf Wache'], ['3', 'Einsatz übernommen'], ['4', 'Ankunft Einsatzstelle'], ['5', 'Sprechwunsch'], ['6', 'Nicht einsatzbereit'], ['7', 'Patient an Bord'], ['8', 'Am Transportziel'], ['9', 'Bedingt verfügbar, Notarzt an Bord'], ['0', 'Priorisierter Sprechwunsch']])), h('div', h('h3.zw', { stil: 'margin-top:0' }, 'Leitstelle an Fahrzeug'), Z(Object.entries(BUCHSTABEN).map(([k, [n]]) => [k, n])))), {}); },
};
void leer; void fzZeichen;
