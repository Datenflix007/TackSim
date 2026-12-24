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

// ---------- Funk ----------
const ROLLEN = {
  einheit: { stimme: 0, pitch: 0.95, rate: 1.18 },
  el: { stimme: 1, pitch: 0.8, rate: 1.12 },
  lst: { stimme: 2, pitch: 1.1, rate: 1.15 },
  anrufer: { stimme: 3, pitch: 1.25, rate: 1.15 },
};

const warten = (ms) => new Promise((fertig) => {
  const ende = () => { clearTimeout(id); abbrecher.delete(ende); fertig(); };
  const id = setTimeout(ende, ms);
  abbrecher.add(ende);
});

function sprechen(text, rolle) {
  const s = synth();
  const geschaetzt = 500 + text.length * 65;
  if (!s || !ton.einstellungen.sprache) return warten(Math.min(geschaetzt, 6000));
  return new Promise((fertig) => {
    let id;
    const ende = () => { clearTimeout(id); abbrecher.delete(ende); fertig(); };
    try {
      const r = ROLLEN[rolle] ?? ROLLEN.einheit;
      const u = new g.SpeechSynthesisUtterance(text);
      const stimmen = s.getVoices()
        .filter((v) => /^de([-_]|$)/i.test(v.lang))
        .sort((a, b) => a.name.localeCompare(b.name));
      if (stimmen.length) u.voice = stimmen[r.stimme % stimmen.length];
      u.lang = 'de-DE';
      u.pitch = r.pitch;
      u.rate = r.rate;
      u.volume = ton.einstellungen.lautstaerke;
      u.onend = ende;
      u.onerror = ende;
      // Manche Browser melden onend nicht zuverlässig.
      id = setTimeout(ende, geschaetzt * 2 + 3000);
      abbrecher.add(ende);
      s.speak(u);
    } catch {
      ende();
    }
  });
}

async function vorspann(rolle) {
  if (!bereit()) return;
  if (rolle === 'anrufer') {
    for (const ab of [0, 0.6]) {
      for (let i = 0; i < 8; i++) piep(i % 2 ? 480 : 440, ab + i * 0.045, 0.045, { laut: 0.14, aus: 0.008 });
    }
    await warten(1150);
  } else {
    rauschen(0.22, 0.09);
    await warten(130);
  }
}

async function nachspann(rolle) {
  if (!bereit()) return;
  if (rolle === 'anrufer') piep(425, 0.02, 0.12, { laut: 0.1 });
  else rauschen(0.22, 0.12);
  await warten(260);
}

async function abarbeiten() {
  if (laeuft) return;
  laeuft = true;
  const gen = generation;
  try {
    while (gen === generation && schlange.length) {
      const spruch = schlange.shift();
      await vorspann(spruch.rolle);
      if (gen !== generation) break;
      const grund = rauschen(spruch.rolle === 'anrufer' ? 0.012 : 0.03);
      await sprechen(sprechtext(spruch.text), spruch.rolle);
      try { grund?.stop(); } catch { /* schon beendet */ }
      if (gen !== generation) break;
      await nachspann(spruch.rolle);
    }
  } catch {
    // Ton darf die Simulation nie stören.
  } finally {
    // Nach stumm() gehört der Zustand bereits der nächsten Schleife.
    if (gen === generation) laeuft = false;
  }
}

// ---------- Schnittstelle ----------
export const ton = {
  einstellungen: { an: true, sprache: true, lautstaerke: 0.6 },

  starten: sicher(() => {
    const AC = g.AudioContext || g.webkitAudioContext;
    if (!ctx && AC) {
      ctx = new AC();
      haupt = ctx.createGain();
      haupt.gain.value = ton.einstellungen.lautstaerke;
      haupt.connect(ctx.destination);
    }
    if (ctx?.state === 'suspended') ctx.resume()?.catch?.(() => {});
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

  funk: sicher((text, { rolle = 'einheit', prio = 1, dringend = false } = {}) => {
    if (!ton.einstellungen.an || !String(text ?? '').trim()) return;
    if (!ctx && !(synth() && ton.einstellungen.sprache)) return;
    einreihen(schlange, { text: String(text), rolle, prio, dringend });
    abarbeiten();
  }),

  stumm: sicher(() => {
    generation++;
    laeuft = false;
    schlange.length = 0;
    for (const q of quellen) { try { q.stop(); } catch { /* egal */ } }
    quellen.clear();
    for (const ende of [...abbrecher]) ende();
    synth()?.cancel();
  }),
};
