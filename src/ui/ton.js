import { rechne, RATE as RATE_MUSIK } from './musik.js'; import { stimmen } from './stimmen.js'; import { klangweg } from './klangweg.js'; import { kulisse } from './klangkulisse.js';
// Ton und Sprechfunk. Ohne AudioContext bzw. speechSynthesis (z. B. in Node) passiert einfach nichts.

// ---------- Sprechtext (rein) ----------
const EINER = ['null', 'eins', 'zwo', 'drei', 'vier', 'fünf', 'sechs', 'sieben', 'acht', 'neun',
  'zehn', 'elf', 'zwölf', 'dreizehn', 'vierzehn', 'fünfzehn', 'sechzehn', 'siebzehn', 'achtzehn', 'neunzehn'];
const ZEHNER = ['', '', 'zwanzig', 'dreißig', 'vierzig', 'fünfzig', 'sechzig', 'siebzig', 'achtzig', 'neunzig'];

function zahlwort(n, ende = true) {
  if (n === 1 && !ende) return 'ein';
  if (n < 20) return EINER[n];
  if (n < 100) {
    const e = n % 10;
    const z = ZEHNER[Math.floor(n / 10)];
    if (!e) return z;
    return (e === 1 ? 'ein' : e === 2 ? 'zwei' : EINER[e]) + 'und' + z;
  }
  const basis = n < 1000 ? 100 : 1000;
  const kopf = Math.floor(n / basis);
  const rest = n % basis;
  const vorn = kopf === 2 ? 'zwei' : zahlwort(kopf, false);
  return vorn + (basis === 100 ? 'hundert' : 'tausend') + (rest ? zahlwort(rest, ende) : '');
}

function zahl(ziffern) {
  // Führende Nullen und sehr lange Ziffernfolgen Ziffer für Ziffer sprechen.
  if (ziffern.length > 4 || (ziffern.length > 1 && ziffern[0] === '0')) {
    return [...ziffern].map((z) => EINER[+z]).join(' ');
  }
  return zahlwort(Number(ziffern));
}

const ROEM = { I: 'eins', II: 'zwo', III: 'drei', IV: 'vier', V: 'fünf' };

// Längere bzw. speziellere Abkürzungen zuerst.
const ABKUERZUNGEN = [
  ['GW-San', 'G W San'], ['GW-SAN', 'G W San'], ['GW-SAn', 'G W San'],
  ['MANV', 'Mannf'], ['OrgL', 'Org L'], ['LNA', 'L N A'],
  ['RTW', 'R T W'], ['KTW', 'K T W'], ['NEF', 'N E F'], ['NAW', 'N A W'], ['RTH', 'R T H'],
  ['ELW', 'E L W'], ['KdoW', 'Kommandowagen'], ['MTW', 'M T W'], ['MTF', 'M T F'],
  ['HLF', 'H L F'], ['TLF', 'T L F'], ['DLK', 'D L K'], ['LF', 'L F'], ['RW', 'R W'], ['WLF', 'W L F'],
  ['BHP', 'B H P'], ['RMHP', 'Rettungsmittelhalteplatz'], ['PA', 'Patientenablage'],
  ['THW', 'T H W'], ['CBRN', 'C B R N'], ['EA', 'Einsatzabschnitt'], ['EL', 'Einsatzleitung'],
];

const allein = (muster) => new RegExp(`(?<![\\p{L}\\p{N}])${muster}(?![\\p{L}\\p{N}])`, 'gu');
const ERSETZUNGEN = ABKUERZUNGEN.map(([kurz, lang]) => [allein(kurz), lang]);

export function sprechtext(text) {
  let t = String(text ?? '');
  t = t.replace(allein('SK\\s*(III|II|IV|V|I)'), (_, r) => `S K ${ROEM[r]}`);
  t = t.replace(allein('SK(?=\\s*\\d)'), 'S K ').replace(allein('SK'), 'S K');
  for (const [re, lang] of ERSETZUNGEN) t = t.replace(re, lang);
  // Rufnamen wie 1/44/1 oder 1/83-1
  t = t.replace(/\d+(?:\/\d+)+(?:-\d+)*/g, (ruf) => ruf.split(/[/-]/).map(zahl).join(', '));
  t = t.replace(/(\d{1,2}):(\d{2})(?:\s*Uhr)?/g, (_, h, m) => `${zahl(String(+h))} Uhr${+m ? ' ' + zahl(String(+m)) : ''}`);
  t = t.replace(/(\d+),(\d+)/g, (_, a, b) => `${zahl(a)} Komma ${[...b].map((z) => EINER[+z]).join(' ')}`);
  t = t.replace(/\d+/g, (z, i, s) => {
    const davor = /\p{L}$/u.test(s.slice(0, i)) ? ' ' : '';
    const danach = /^\p{L}/u.test(s.slice(i + z.length)) ? ' ' : '';
    return davor + zahl(z) + danach;
  });
  return t.replace(/\s+/g, ' ').trim();
}

// ---------- Warteschlange (rein) ----------
export const MAX_SCHLANGE = 4;

// Höhere prio = wichtiger. Dringende Sprüche stehen vorn und werden zuletzt verworfen.
export function einreihen(schlange, spruch, max = MAX_SCHLANGE) {
  if (spruch.dringend) {
    const i = schlange.findIndex((s) => !s.dringend);
    schlange.splice(i < 0 ? schlange.length : i, 0, spruch);
  } else {
    schlange.push(spruch);
  }
  const rang = (s) => (s.dringend ? 1e9 : 0) + s.prio;
  while (schlange.length > max) {
    let weg = 0;
    for (let i = 1; i < schlange.length; i++) if (rang(schlange[i]) < rang(schlange[weg])) weg = i;
    schlange.splice(weg, 1);
  }
  return schlange;
}

// ---------- Audio ----------
let ctx = null;
let haupt = null;
let rauschPuffer = null;
const schlange = [];
let laeuft = false;
let generation = 0;
const abbrecher = new Set();
const quellen = new Set();

const g = globalThis;
const synth = () => g.speechSynthesis && g.SpeechSynthesisUtterance ? g.speechSynthesis : null;
const sicher = (fn) => (...args) => { try { return fn(...args); } catch { return undefined; } };
const bereit = () => ctx !== null && ton.einstellungen.an;

function merken(quelle) {
  quellen.add(quelle);
  quelle.onended = () => quellen.delete(quelle);
  return quelle;
}

// Ein Ton mit weicher Hüllkurve; ab und dauer in Sekunden.
function piep(freq, ab, dauer, { typ = 'sine', laut = 0.3, an = 0.008, aus = 0.04, ziel = haupt } = {}) {
  const t = ctx.currentTime + ab;
  const osz = merken(ctx.createOscillator());
  const huelle = ctx.createGain();
  osz.type = typ;
  osz.frequency.value = freq;
  huelle.gain.setValueAtTime(0, t);
  huelle.gain.linearRampToValueAtTime(laut, t + an);
  huelle.gain.setValueAtTime(laut, t + Math.max(an, dauer - aus));
  huelle.gain.linearRampToValueAtTime(0, t + dauer);
  osz.connect(huelle).connect(ziel);
  osz.start(t);
  osz.stop(t + dauer + 0.02);
}

// Bandbegrenztes Rauschen (400–2800 Hz); ohne dauer läuft es bis stop().
function rauschen(laut, dauer) {
  if (!bereit()) return null;
  if (!rauschPuffer) {
    rauschPuffer = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const d = rauschPuffer.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  const q = merken(ctx.createBufferSource());
  q.buffer = rauschPuffer;
  q.loop = true;
  const hoch = ctx.createBiquadFilter();
  hoch.type = 'highpass';
  hoch.frequency.value = 400;
  const tief = ctx.createBiquadFilter();
  tief.type = 'lowpass';
  tief.frequency.value = 2800;
  const pegel = ctx.createGain();
  pegel.gain.value = laut;
  q.connect(hoch).connect(tief).connect(pegel).connect(haupt);
  q.start();
  if (dauer) q.stop(ctx.currentTime + dauer);
  return q;
}

// ---------- Stimmen (rein) ----------
const FRAUEN = /katja|amala|elke|gisela|klarissa|louisa|maja|tanja|seraphina|hedda|ingrid|leni|anna|petra|helena|female|weiblich/i;
/** Guete einer Stimme: neuronale Onlinestimmen vor Google und Premium, danach die alten Systemstimmen */
export function stimmenRang(v) {
  const n = `${v.name} ${v.voiceURI ?? ''}`;
  return (/natural|neural|multilingual/i.test(n) ? 40 : /online|premium|enhanced|erweitert/i.test(n) ? 30 : /google|siri/i.test(n) ? 20 : /compact|eloquence|espeak|desktop/i.test(n) ? 0 : 10) + (/^de[-_]DE/i.test(v.lang) ? 5 : 0);
}
const streu = (t) => { let h = 7; for (const c of String(t ?? '')) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h; };
/** Jeder Sprecher behaelt seine Stimme. nurLokal schliesst Stimmen aus, die den Text an einen Dienst senden */
export function stimmeFuer(stimmen, von, rolle, nurLokal = false) {
  let L = stimmen.filter((v) => /^de([-_]|$)/i.test(v.lang) && (!nurLokal || v.localService !== false));
  if (!L.length) return { stimme: null, pitch: 1 };
  const best = Math.max(...L.map(stimmenRang)); L = L.filter((v) => stimmenRang(v) >= best - 9).sort((a, b) => a.name.localeCompare(b.name));
  const h = streu(`${rolle}|${von}`), frau = L.filter((v) => FRAUEN.test(v.name)), mann = L.filter((v) => !FRAUEN.test(v.name));
  const wahl = rolle === 'lst' && frau.length ? frau : rolle === 'el' && mann.length ? mann : L;
  return { stimme: wahl[h % wahl.length], pitch: 0.92 + ((h >>> 8) % 17) / 100 };
}

// Wer im Dienst schon gesprochen hat, behaelt seine Stimme. Neue Sprecher bekommen die Mischung aus Stimme und Tonhoehe,
// die sich am staerksten von den zuletzt gehoerten unterscheidet. Leitstelle und Einsatzleitung haben feste Stimmen.
const HOEHEN = [1, 0.84, 1.16, 0.74, 1.28, 0.92, 1.08];
export class Besetzung {
  constructor() { this.da = new Map(); this.zuletzt = []; }
  /** art: Personentyp am Telefon (kind, alt, leise, panik …) */
  fuer(stimmen, von, rolle, nurLokal = false, art = '') {
    const gruppe = rolle === 'anrufer' ? 'tel' : ['lst', 'el'].includes(rolle) ? rolle : 'funk', key = `${gruppe}|${gruppe === 'funk' || gruppe === 'tel' ? von : ''}|${nurLokal}`; const alt = this.da.get(key); if (alt && stimmen.some((v) => v.name === alt.stimme?.name)) return alt;
    const fest = stimmeFuer(stimmen, '', 'lst', nurLokal).stimme; if (!fest) return { stimme: null, pitch: art === 'kind' ? 1.5 : 1, tempo: 1 }; if (gruppe === 'lst') return this.merke(key, { stimme: fest, pitch: 1, tempo: 1 }); const el = stimmeFuer(stimmen, 'el', 'el', nurLokal).stimme; if (gruppe === 'el') return this.merke(key, { stimme: el, pitch: el === fest ? 0.86 : 1, tempo: 1 });
    let L = stimmen.filter((v) => /^de([-_]|$)/i.test(v.lang) && (!nurLokal || v.localService !== false)); const best = Math.max(...L.map(stimmenRang)); L = L.filter((v) => stimmenRang(v) >= best - 9); const frei = L.filter((v) => v !== fest && v !== el); if (frei.length > 1) L = frei;
    if (art === 'kind') { const F = L.filter((v) => FRAUEN.test(v.name)); return this.merke(key, { stimme: (F.length ? F : L)[streu(von) % (F.length || L.length)], pitch: 1.55, tempo: 1.02 }); }
    const h = streu(key); let wahl = null, punkte = -1; L.forEach((v, i) => HOEHEN.forEach((p, j) => { let n = ((h >>> (i * 3 + j)) % 7) / 40 - Math.abs(p - 1) * 0.5; this.zuletzt.forEach((q, k) => { const nah = (k + 1) / this.zuletzt.length; n -= nah * ((q.stimme === v ? 1.6 : 0) + (q.stimme === v ? Math.max(0, 0.4 - Math.abs(q.pitch - p)) * 6 : 0)); }); if (n > punkte || !wahl) { punkte = n; wahl = { stimme: v, pitch: p }; } }));
    return this.merke(key, { ...wahl, pitch: art === 'panik' ? wahl.pitch + 0.1 : art === 'alt' ? Math.max(0.7, wahl.pitch - 0.1) : wahl.pitch, tempo: { alt: 0.88, leise: 0.92, panik: 1.14, aufgeregt: 1.07 }[art] || 0.96 + (h % 9) / 100, leise: art === 'leise' });
  }
  merke(k, w) { this.da.set(k, w); this.zuletzt.push(w); if (this.zuletzt.length > 7) this.zuletzt.shift(); return w; }
}
const besetzung = new Besetzung();

// ---------- Funk ----------
// Der Text im Tableau ist immer aktuell. Damit der Ton nicht hinterherlaeuft, verfaellt ein Spruch nach dieser Zeit (ms).
export const VERFALL = { dringend: 20000, wichtig: 9000, normal: 5000 };
export const verfallen = (q, jetzt) => jetzt - q.t > (q.dringend ? VERFALL.dringend : q.prio >= 2 || q.rolle === 'anrufer' ? VERFALL.wichtig : VERFALL.normal);
const RATE = { einheit: 1.12, el: 1.08, lst: 1.12, anrufer: 1.14 };
const jetzt = () => g.performance?.now?.() ?? Date.now();
let aktuell = null;

const warten = (ms) => new Promise((fertig) => {
  const ende = () => { clearTimeout(id); abbrecher.delete(ende); fertig(); };
  const id = setTimeout(ende, ms);
  abbrecher.add(ende);
});

function sprechen(spruch) {
  const s = synth(), text = sprechtext(spruch.text), geschaetzt = 500 + text.length * 62;
  if (!s || !ton.einstellungen.sprache) return warten(Math.min(geschaetzt, 6000));
  return new Promise((fertig) => {
    let id;
    const ende = () => { clearTimeout(id); abbrecher.delete(ende); fertig(); };
    spruch.stopp = () => { s.cancel(); ende(); };
    try {
      const u = new g.SpeechSynthesisUtterance(text), w = besetzung.fuer(s.getVoices(), spruch.von, spruch.rolle, ton.einstellungen.stimmen === 'lokal', spruch.art);
      if (w.stimme) u.voice = w.stimme;
      u.lang = w.stimme?.lang || 'de-DE';
      u.pitch = w.pitch;
      // Warten andere, wird zuegiger gesprochen
      u.rate = Math.max(0.5, Math.min(1.7, ((RATE[spruch.rolle] ?? 1.12) * w.tempo + schlange.length * 0.14 + (spruch.eile || 0)) * (ton.einstellungen.sprechtempo || 1)));
      u.volume = regler('stimmLaut') * (w.leise ? 0.55 : 1) * (spruch.m?.musik ? 1 - 0.7 * spruch.m.musik.k : 1);
      u.onend = ende;
      u.onerror = ende;
      // Manche Browser melden onend nicht zuverlässig.
      id = setTimeout(ende, geschaetzt * 1.6 + 2500);
      abbrecher.add(ende);
      s.speak(u);
    } catch {
      ende();
    }
  });
}

// Mitgehoerter Nachbarkanal: Der Browser kann nur eine Stimme zugleich sprechen. Gespraeche auf anderen Gruppen klingen
// deshalb als unverstaendliches Funkgemurmel im Hintergrund mit, je Kanal an fester Stelle im Stereobild.
const murmelt = new Map();
async function murmeln(kanal, von, text) {
  if (!bereit() || murmelt.has(kanal) || murmelt.size > 2) return;
  /* Mit Zusatzstimmen sind echte Worte zu hoeren, leise und zur Seite versetzt */
  if (stimmen.da() && stimmen.last() < 2 && !murmelt.size) { murmelt.set(kanal, 1); const gen = generation, b = await gerechnet({ text, von, rolle: 'einheit' }, 9000); if (gen !== generation) return; if (b) { const q = spiele(b, 0.15 * regler('stimmLaut') / 0.8, (streu(kanal) % 5 - 2) * 0.35 || 0.5); q.onended = () => { quellen.delete(q); murmelt.delete(kanal); }; return; } murmelt.delete(kanal); }
  const h = streu(kanal + von), dauer = Math.min(7, 0.8 + text.length * 0.055), t0 = ctx.currentTime + 0.05, f0 = 95 + (h % 95);
  const osz = merken(ctx.createOscillator()), huelle = ctx.createGain(), f1 = ctx.createBiquadFilter(), f2 = ctx.createBiquadFilter(), band = ctx.createBiquadFilter(), aus = ctx.createGain();
  osz.type = 'sawtooth'; f1.type = f2.type = 'bandpass'; f1.Q.value = 5; f2.Q.value = 8; band.type = 'highpass'; band.frequency.value = 420; aus.gain.value = 0.5; huelle.gain.value = 0;
  const FO = [[730, 1100], [530, 1840], [390, 2000], [570, 840], [440, 1020], [300, 870], [640, 1190]]; let z = h;
  for (let t = t0; t < t0 + dauer;) {
    z = (z * 1103515245 + 12345) >>> 0; const v = FO[z % FO.length], d = 0.09 + (z >>> 9) % 90 / 1000, pause = (z >>> 5) % 9 === 0 ? 0.22 : 0.025;
    f1.frequency.setTargetAtTime(v[0], t, 0.02); f2.frequency.setTargetAtTime(v[1], t, 0.02); osz.frequency.setTargetAtTime(f0 * (0.88 + (z >>> 7) % 30 / 100), t, 0.04);
    huelle.gain.setTargetAtTime(1, t, 0.015); huelle.gain.setTargetAtTime(0.04, t + d, 0.02); t += d + pause;
  }
  osz.connect(huelle); huelle.connect(f1).connect(band); huelle.connect(f2).connect(band);
  let ziel = haupt; if (ctx.createStereoPanner) { const p = ctx.createStereoPanner(); p.pan.value = (streu(kanal) % 5 - 2) * 0.4; p.connect(haupt); ziel = p; }
  band.connect(aus).connect(ziel); osz.start(t0); osz.stop(t0 + dauer); murmelt.set(kanal, 1); rauschen(0.05, 0.07);
  setTimeout(() => { murmelt.delete(kanal); rauschen(0.05, 0.08); }, dauer * 1000 + 100);
}

// ---------- Zusatzstimmen: selbst gerechnet, deshalb filterbar und mehrere zugleich ----------
let hinterDaten = null; const hinterPuffer = new Map(), HORNLAGE = 0.35;
async function mp3(name) { hinterDaten ||= import('../data/hintergruende.js').then((m) => m.default); const t = (await hinterDaten)[name]; if (!t) return null; const b = atob(t), a = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) a[i] = b.charCodeAt(i); return ctx.decodeAudioData(a.buffer); }
const pegel = (d) => { let q = 0; for (let i = 0; i < d.length; i += 3) q += d[i] * d[i]; return 0.12 / Math.max(1e-4, Math.sqrt(q / (d.length / 3))); };
/** Hintergrund als Schleife mit gleicher Lautheit. Faehrt das Fahrzeug mit Horn, liegt das Horn ueber dem Fahrgeraeusch */
export async function hintergrund(o) {
  const key = `${o.hinter}|${o.horn || ''}`; if (!o.hinter) return null; if (hinterPuffer.has(key)) return hinterPuffer.get(key);
  if (o.hinter.startsWith('musik:')) { const [, stil, n] = o.hinter.split(':'), b = stueck(stil, +n); if (!b) return null; const d = b.getChannelData(0), k = pegel(d), z = ctx.createBuffer(1, d.length, b.sampleRate), y = z.getChannelData(0); for (let i = 0; i < d.length; i++) y[i] = d[i] * k; if (hinterPuffer.size > 12) hinterPuffer.delete(hinterPuffer.keys().next().value); hinterPuffer.set(key, z); return z; }
  const b = await mp3(o.hinter); if (!b) return null; const d = b.getChannelData(0), k = pegel(d); if (o.horn) { const h = schleife(o.horn, b.sampleRate), kh = pegel(h); for (let i = 0; i < d.length; i++) d[i] = d[i] * k * HORNLAGE + h[i % h.length] * kh; } else for (let i = 0; i < d.length; i++) d[i] *= k; hinterPuffer.set(key, b); return b;
}
/** Fertig gefilterter Spruch als AudioBuffer oder null, dann spricht der Browser */
async function gerechnet(spruch, geduld) {
  if (!stimmen.da() || !bereit() || !ton.einstellungen.sprache) return null;
  try {
    const r = await stimmen.hole({ ...spruch, eile: (spruch.eile || 0) + (ton.einstellungen.sprechtempo || 1) - 1, text: sprechtext(spruch.text), rufname: sprechtext }, geduld); if (!r) return null; const e = ton.einstellungen, o = ton.klangFuer?.(spruch) || { weg: spruch.rolle === 'anrufer' ? 'telefon' : 'funk', empfang: 98, hinter: '' };
    const k = await klangweg(r.w, Math.round(r.sr * r.rate), { weg: regler('funkfilter') > 0 ? o.weg : 'klar', staerke: regler('funkfilter') * (o.filter ?? 1), empfang: e.aussetzer ? o.empfang : 100, hinter: regler('hintergrund') > 0 ? await hintergrund(o) : null, umfeldLaut: o.laut * regler('hintergrund') / 0.7, saat: (Math.random() * 1e9) | 0 });
    const b = ctx.createBuffer(1, k.d.length, k.sr); b.copyToChannel(k.d, 0); b.leise = r.leise; return b;
  } catch { return null; }
}
function spiele(b, laut, pan = 0) { const q = merken(ctx.createBufferSource()), v = ctx.createGain(); q.buffer = b; v.gain.value = laut; let n = q.connect(v); if (pan && ctx.createStereoPanner) { const p = ctx.createStereoPanner(); p.pan.value = pan; n = n.connect(p); } n.connect(haupt); q.start(); return q; }
const spieleSpruch = (b, spruch) => new Promise((fertig) => { const q = spiele(b, regler('stimmLaut') * 1.15 * (b.leise ? 0.7 : 1)); let id; const ende = () => { clearTimeout(id); abbrecher.delete(ende); quellen.delete(q); fertig(); }; spruch.stopp = () => { try { q.stop(); } catch { /* schon beendet */ } ende(); }; q.onended = ende; id = setTimeout(ende, b.duration * 1000 + 800); abbrecher.add(ende); });

async function vorspann(rolle) {
  if (!bereit()) return;
  if (rolle === 'anrufer') {
    for (const ab of [0]) {
      for (let i = 0; i < 8; i++) piep(i % 2 ? 480 : 440, ab + i * 0.045, 0.045, { laut: 0.14, aus: 0.008 });
    }
    await warten(700);
  } else {
    rauschen(0.22, 0.09);
    await warten(130);
  }
}

async function nachspann(rolle) {
  if (!bereit()) return;
  if (rolle === 'anrufer') piep(425, 0.02, 0.12, { laut: 0.1 });
  else rauschen(0.22, 0.12);
  await warten(170);
}

async function abarbeiten() {
  if (laeuft) return;
  laeuft = true;
  const gen = generation;
  try {
    while (gen === generation && schlange.length) {
      const spruch = schlange.shift();
      if (verfallen(spruch, jetzt())) continue;
      aktuell = spruch;
      if (stimmen.da() && ton.einstellungen.sprache) {
        let aus = false; spruch.stopp = () => { aus = true; }; const b = await gerechnet(spruch); if (gen !== generation) break; if (aus) { aktuell = null; continue; }
        if (b) { ton.beiSpruch?.(spruch.m, true); await spieleSpruch(b, spruch); ton.beiSpruch?.(spruch.m, false); aktuell = null; if (gen !== generation) break; await warten(220); continue; }
      }
      await vorspann(spruch.rolle);
      if (gen !== generation) break;
      const grund = rauschen(spruch.rolle === 'anrufer' ? 0.012 : 0.03);
      ton.beiSpruch?.(spruch.m, true);
      const mu = spruch.m?.musik && funkmusik(spruch.m.musik, 14);
      await sprechen(spruch);
      try { mu?.stop(); } catch { /* schon beendet */ }
      ton.beiSpruch?.(spruch.m, false);
      aktuell = null;
      try { grund?.stop(); } catch { /* schon beendet */ }
      if (gen !== generation) break;
      await nachspann(spruch.rolle);
    }
  } catch {
    // Ton darf die Simulation nie stören.
  } finally {
    // Nach stumm() gehört der Zustand bereits der nächsten Schleife.
    if (gen === generation) { laeuft = false; aktuell = null; }
  }
}

// ---------- Buehnenmusik ----------
const stuecke = new Map();
/** Fertiges Stueck oder null, solange es noch gerechnet wird. Es bleiben hoechstens acht im Speicher */
function stueck(stil, nr) {
  const key = `${stil}:${nr}`, da = stuecke.get(key); if (da !== undefined) return da; if ([...stuecke.values()].includes(null)) return null; stuecke.set(key, null); while (stuecke.size > 8) stuecke.delete(stuecke.keys().next().value); const G = rechne(stil, nr);
  const weiter = () => { try { const bis = jetzt() + 7; while (jetzt() < bis) { const q = G.next(); if (q.value) { const b = ctx.createBuffer(1, q.value.length, RATE_MUSIK); b.getChannelData(0).set(q.value); stuecke.set(key, b); return; } if (q.done) return; } setTimeout(weiter, 12); } catch { stuecke.delete(key); } }; setTimeout(weiter, 0); return null;
}
/** Musik im Hintergrund eines Funkspruchs: schmales Band, uebersteuert, lauter als die Stimme */
function funkmusik(m, dauer) {
  const b = bereit() && m && stueck(m.stil, m.nr); if (!b) return null; const q = merken(ctx.createBufferSource()), hoch = ctx.createBiquadFilter(), tief = ctx.createBiquadFilter(), zu = ctx.createWaveShaper(), g0 = ctx.createGain(); q.buffer = b; q.loop = true; hoch.type = 'highpass'; hoch.frequency.value = 480; tief.type = 'lowpass'; tief.frequency.value = 2600; const K = new Float32Array(257); for (let i = 0; i < 257; i++) K[i] = Math.tanh((i / 128 - 1) * 5); zu.curve = K; g0.gain.value = 0.1 + 0.32 * m.k; q.connect(hoch).connect(zu).connect(tief).connect(g0).connect(haupt); q.start(0, Math.random() * b.duration); if (dauer) q.stop(ctx.currentTime + dauer); return q;
}

// ---------- Umgebung: vorgerechnete Schleifen ----------
/** Einzelner Regler aus den Einstellungen, 0 bis 1 */
export const regler = (k) => { const v = Number(ton.einstellungen[k]); return Number.isFinite(v) ? Math.min(1, Math.max(0, v)) : 0.7; };
const umfeld = new Map(), schleifen = {}, PEGEL = { presslufthorn: 0.3, martinhorn: 0.2, wasser: 0.22, feuer: 0.3 };
/** presslufthorn: Druckluftfanfaren, je Ton zwei leicht verstimmte Trompeten. martinhorn: elektronischer Folgeton */
export function schleife(art, rate) {
  const horn = art === 'presslufthorn' || art === 'martinhorn', n = Math.round(rate * (horn ? 1.5 : 3)), d = new Float32Array(n);
  if (horn) {
    const luft = art === 'presslufthorn', T = luft ? [[435, 438.5, 870], [580, 584, 1160]] : [[440], [585]], halb = n / 2;
    for (let i = 0; i < n; i++) {
      const s = i < halb ? 0 : 1, u = (i - s * halb) / rate, D = halb / rate, h = Math.min(1, u / (luft ? 0.045 : 0.012)) * Math.min(1, (D - u) / 0.03); let v = 0;
      T[s].forEach((f, j) => { const a = j === 2 ? 0.35 : 1; for (let k = 1; k * f < Math.min(rate / 2, 6500); k += luft ? 1 : 2) { const F = k * f; v += a * Math.sin(6.28318 * F * u * (luft ? 1 - 0.02 * Math.exp(-u * 30) : 1)) / k ** (luft ? 0.55 : 1) * (luft ? 0.35 + Math.exp(-(((F - 1500) / 900) ** 2)) : 1); } });
      d[i] = h * (v * (luft ? 0.16 : 0.62) + (luft ? (Math.random() - 0.5) * 0.12 : 0));
    }
  } else {
    let a = 0, b = 0; for (let i = 0; i < n; i++) { const w = Math.random() * 2 - 1; a += (w - a) * (art === 'feuer' ? 0.03 : 0.35); b += (a - b) * 0.004; d[i] = (a - b) * (art === 'feuer' ? 1.6 : 0.8) * (1 + 0.25 * Math.sin(i / n * 6.28318 * 3)); }
    if (art === 'feuer') for (let q = 0; q < 46; q++) { const p = Math.floor(Math.random() * (n - 900)), l = 0.15 + Math.random() * 0.6; for (let i = 0; i < 800; i++) d[p + i] += (Math.random() * 2 - 1) * l * Math.exp(-i / (40 + l * 120)); }
    const r = Math.round(rate * 0.1); for (let i = 0; i < r; i++) { const k = i / r; d[i] = d[i] * k + d[n - r + i] * (1 - k); }
  }
  return horn ? d : d.subarray(0, n - Math.round(rate * 0.1));
}
function geraeusch(art) { if (art.startsWith('k:')) { if (!schleifen[art]) { const d = kulisse(art.slice(2), 22050), b = ctx.createBuffer(1, d.length, 22050); b.getChannelData(0).set(d); schleifen[art] = b; } return schleifen[art]; } if (art.startsWith('musik:')) { const [, stil, nr] = art.split(':'); return stueck(stil, +nr); } if (!schleifen[art]) { const d = schleife(art, ctx.sampleRate), b = ctx.createBuffer(1, d.length, ctx.sampleRate); b.getChannelData(0).set(d); schleifen[art] = b; } return schleifen[art]; }

// ---------- Schnittstelle ----------
export const ton = {
  einstellungen: { an: true, sprache: true, lautstaerke: 0.6, stimmen: 'natur', stimmLaut: 0.8, martinhorn: 0.7, presslufthorn: 0.7, umfeldLaut: 0.7, umgebung: true, mithoeren: true, funkstart: 'klick', musik: 0.6, kulisse: 0.6, paket: 'aus', funkfilter: 0.8, aussetzer: true, hintergrund: 0.7 },
  /** Rueckruf: Klangweg und Hintergrund fuer einen Spruch, siehe sprechort.js */
  klangFuer: null,
  /** Rueckruf fuer die Anzeige: (Spruch, laeuft gerade) */
  beiSpruch: null,

  starten: sicher(() => {
    const AC = g.AudioContext || g.webkitAudioContext;
    if (!ctx && AC) {
      ctx = new AC();
      haupt = ctx.createGain();
      haupt.gain.value = ton.einstellungen.lautstaerke;
      haupt.connect(ctx.destination);
    }
    if (ctx?.state === 'suspended') ctx.resume()?.catch?.(() => {});
    if (stimmen.zustand === 'aus' && ton.einstellungen.paket !== 'aus') stimmen.waehle(ton.einstellungen.paket);
    synth()?.getVoices();
  }),

  setzen: sicher((teil = {}) => {
    const e = ton.einstellungen;
    Object.assign(e, teil);
    const l = Number(e.lautstaerke);
    e.lautstaerke = Number.isFinite(l) ? Math.min(1, Math.max(0, l)) : 0.6;
    if (haupt) haupt.gain.value = e.lautstaerke;
    if (!e.an) ton.stumm();
    else if (teil.sprache === false) synth()?.cancel();
  }),

  melder: sicher(() => {
    if (!bereit()) return;
    for (let block = 0; block < 3; block++) {
      for (let i = 0; i < 6; i++) {
        piep(i % 2 ? 2000 : 2600, block * 0.52 + i * 0.065, 0.06, { typ: 'square', laut: 0.09, aus: 0.006 });
      }
    }
  }),

  gong: sicher(() => {
    if (!bereit()) return;
    [659.25, 523.25, 392].forEach((f, i) => piep(f, i * 0.45, 1.1, { laut: 0.25, an: 0.03, aus: 0.9 }));
  }),

  klick: sicher(() => {
    if (bereit()) piep(1400, 0, 0.022, { typ: 'triangle', laut: 0.05, an: 0.002, aus: 0.015 });
  }),

  sprechwunsch: sicher(() => {
    if (!bereit()) return;
    piep(1240, 0, 0.09, { laut: 0.18 });
    piep(1240, 0.14, 0.09, { laut: 0.18 });
  }),

  warnung: sicher(() => {
    if (!bereit()) return;
    for (let i = 0; i < 3; i++) piep(988, i * 0.22, 0.16, { typ: 'square', laut: 0.14 });
  }),

  erfolg: sicher(() => {
    if (!bereit()) return;
    [523.25, 659.25, 783.99].forEach((f, i) => piep(f, i * 0.09, 0.2, { laut: 0.16, aus: 0.12 }));
  }),

  fehler: sicher(() => {
    if (!bereit()) return;
    piep(220, 0, 0.14, { typ: 'sawtooth', laut: 0.12 });
    piep(165, 0.16, 0.24, { typ: 'sawtooth', laut: 0.12 });
  }),

  martinhorn: sicher((dauer = 2.5) => {
    if (!bereit()) return;
    const daempfer = ctx.createBiquadFilter();
    daempfer.type = 'lowpass';
    daempfer.frequency.value = 1100;
    daempfer.connect(haupt);
    const schritt = 0.65;
    for (let i = 0; i * schritt < dauer; i++) {
      // a' und d'' im Wechsel
      piep(i % 2 ? 587.33 : 440, i * schritt, Math.min(schritt, dauer - i * schritt),
        { typ: 'sawtooth', laut: 0.07, an: 0.03, aus: 0.03, ziel: daempfer });
    }
  }),

  /** Laeuft gerade ein Spruch oder wartet einer? */
  spricht: () => !!aktuell || schlange.length > 0,

  /** Kurzes Knacken: Es gibt etwas zu hoeren, abgespielt wird auf Klick */
  knacken: sicher(() => { if (bereit()) rauschen(0.09, 0.07); }),

  /** Wahrscheinlich gleich gebraucht: im Hintergrund schon rechnen, damit der Klick sofort spricht */
  bereite: sicher((text, { rolle = 'einheit', von = '', art = '', eile = 0, m = null } = {}) => { if (stimmen.da() && ton.einstellungen.an && ton.einstellungen.sprache && stimmen.last() < 4 && String(text ?? '').trim()) stimmen.hole({ text: sprechtext(text), rufname: sprechtext, von, rolle, art, eile: eile + (ton.einstellungen.sprechtempo || 1) - 1, m }, 1e6).catch(() => {}); }),

  /** Auf Klick anhoeren: bricht Laufendes ab und spielt sofort. Nochmals klicken haelt an */
  hoere: sicher((text, o = {}) => { const gleich = aktuell && o.m && aktuell.m === o.m; for (let i = schlange.length - 1; i >= 0; i--) schlange.splice(i, 1); if (aktuell) aktuell.stopp?.(); if (!gleich) ton.funk(text, { ...o, prio: 3, gewollt: true }); }),

  funk: sicher((text, { rolle = 'einheit', prio = 1, dringend = false, von = '', kanal = '', eile = 0, m = null, art = '', gewollt = false } = {}) => {
    if (!ton.einstellungen.an || !String(text ?? '').trim()) return;
    if (!ctx && !(synth() && ton.einstellungen.sprache)) return;
    const spruch = { text: String(text), rolle, prio, dringend, von, kanal, eile, m, art, t: jetzt() };
    if (laeuft && aktuell) {
      if (!gewollt && ton.einstellungen.mithoeren && kanal && kanal !== aktuell.kanal) murmeln(kanal, von, spruch.text);
      if (prio < 2 && !dringend && rolle !== 'anrufer') return; // bleibt im Hintergrund, steht aber im Tableau
      if (dringend && !aktuell.dringend) aktuell.stopp?.();
    }
    einreihen(schlange, spruch, dringend ? MAX_SCHLANGE : 3);
    abarbeiten();
  }),

  /** Beantwortete oder erledigte Sprueche nicht mehr vorlesen */
  verwerfe: sicher((passt = () => false) => {
    for (let i = schlange.length - 1; i >= 0; i--) if (passt(schlange[i].m || {})) schlange.splice(i, 1);
    if (aktuell && passt(aktuell.m || {})) aktuell.stopp?.();
  }),

  /** Geraeusche der Umgebung, etwa viermal je Sekunde: [{ id, art, laut 0..1, pan -1..1, tempo }] */
  umgebung: sicher((L = []) => {
    if (!bereit() || !ton.einstellungen.umgebung) L = [];
    if (!ctx) return;
    const da = new Set(L.map((q) => q.id));
    for (const [id, q] of umfeld) if (!da.has(id)) { q.g.gain.setTargetAtTime(0, ctx.currentTime, 0.12); try { q.q.stop(ctx.currentTime + 0.6); } catch { /* egal */ } umfeld.delete(id); }
    for (const o of L) {
      let q = umfeld.get(o.id); const musik = o.art.startsWith('musik:'), stadt = o.art.startsWith('k:'); if (q && q.art !== o.art) { q.g.gain.setTargetAtTime(0, ctx.currentTime, 0.4); try { q.q.stop(ctx.currentTime + 1.6); } catch { /* egal */ } umfeld.delete(o.id); q = null; }
      if (!q) {
        const puffer = geraeusch(o.art); if (!puffer) continue;
        q = { art: o.art, q: merken(ctx.createBufferSource()), g: ctx.createGain(), f: ctx.createBiquadFilter(), p: ctx.createStereoPanner?.() };
        q.q.buffer = puffer; q.q.loop = true; q.f.type = 'lowpass'; q.g.gain.value = 0;
        q.q.connect(q.f).connect(q.g); if (q.p) q.g.connect(q.p).connect(haupt); else q.g.connect(haupt);
        q.q.start(0, o.start ?? Math.random() * q.q.buffer.duration); umfeld.set(o.id, q);
      }
      const t = ctx.currentTime; q.g.gain.setTargetAtTime(o.laut * (musik ? 0.55 : stadt ? 0.34 : PEGEL[o.art]) * 1.4 * regler(musik ? 'musik' : stadt ? 'kulisse' : o.art in ton.einstellungen ? o.art : 'umfeldLaut'), t, 0.12); q.p?.pan.setTargetAtTime(o.pan || 0, t, 0.12);
      q.f.frequency.setTargetAtTime(musik || stadt ? 260 + 9000 * (o.nah ?? o.laut) ** 1.6 : 700 + 5200 * o.laut, t, 0.15); q.q.playbackRate.setTargetAtTime(o.tempo || 1, t, 0.15);
    }
  }),

  stumm: sicher(() => {
    generation++; aktuell = null; murmelt.clear(); umfeld.clear();
    laeuft = false;
    schlange.length = 0;
    for (const q of quellen) { try { q.stop(); } catch { /* egal */ } }
    quellen.clear();
    for (const ende of [...abbrecher]) ende();
    synth()?.cancel();
  }),
};
