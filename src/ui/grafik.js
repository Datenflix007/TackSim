// Detailgrafik in Draufsicht: Fahrzeuge, Trupps, Patienten, Objekte, Geräte.
// Einheit Meter, Ursprung = Mitte, Bug bzw. Blickrichtung = +x. Alles Statische wird als Sprite
// zwischengespeichert, nur Licht, Rotor und Bewegung entstehen je Bild (reine Funktionen von zeit).

const TAU = Math.PI * 2;
const SCHRIFT = '"Barlow Semi Condensed","Arial Narrow",sans-serif';
const PPM_FZ = 48, PPM_FIGUR = 140;
const RAND = 0.8;
const SKF = [null, '#e30613', '#ffcc00', '#1a9e3e', '#1d62b7', '#1a1a1a'];
const HAUT = ['#e8c3a0', '#dcae88', '#c58f68', '#a8734f'];
const HAAR = ['#2a1d14', '#5a3a22', '#8a5a2c', '#c99a52', '#1c1c1e', '#7a2f1c'];

/* ---------- Werkzeuge ---------- */
const CACHE = new Map();
if (typeof document !== 'undefined') document.fonts?.ready.then(() => CACHE.clear());
export const vergissSprites = () => CACHE.clear();
function merke(key, bau) {
  let s = CACHE.get(key);
  if (!s) { if (CACHE.size > 1000) CACHE.clear(); CACHE.set(key, (s = bau())); }
  return s;
}
/** Offscreen-Canvas über dem Weltausschnitt (x,y,b,h) mit ppm Pixeln je Meter */
function blatt(x, y, b, h, ppm, male) {
  const cv = document.createElement('canvas');
  cv.width = Math.max(1, Math.ceil(b * ppm)); cv.height = Math.max(1, Math.ceil(h * ppm));
  const c = cv.getContext('2d');
  c.setTransform(ppm, 0, 0, ppm, -x * ppm, -y * ppm);
  c.lineJoin = 'round';
  male(c);
  return { cv, x, y, b: cv.width / ppm, h: cv.height / ppm };
}
const lege = (c, s) => c.drawImage(s.cv, s.x, s.y, s.b, s.h);
/** verkleinerte Fassung für kleine Zoomstufen (weniger Flimmern, schneller) */
function klein(key, s, faktor) {
  return merke(key, () => {
    const cv = document.createElement('canvas');
    cv.width = Math.max(1, Math.round(s.cv.width * faktor)); cv.height = Math.max(1, Math.round(s.cv.height * faktor));
    const c = cv.getContext('2d'); c.imageSmoothingQuality = 'high'; c.drawImage(s.cv, 0, 0, cv.width, cv.height);
    return { cv, x: s.x, y: s.y, b: s.b, h: s.h };
  });
}
function hash(n) { let h = Math.imul((n | 0) ^ 0x9e3779b9, 0x85ebca6b); h ^= h >>> 13; h = Math.imul(h, 0xc2b2ae35); return (h ^ (h >>> 16)) >>> 0; }
const streu = (saat) => { let s = hash(saat); return () => (s = hash(s + 0x6d2b79f5)) / 4294967296; };
const texthash = (t) => { let h = 7; for (let i = 0; i < t.length; i++) h = (h * 31 + t.charCodeAt(i)) | 0; return h >>> 0; };
/** Farbe aufhellen (>0) oder abdunkeln (<0) */
function ton(hex, k) {
  const n = parseInt(hex.slice(1), 16), m = (v) => Math.round(k >= 0 ? v + (255 - v) * k : v * (1 + k));
  return `rgb(${m(n >> 16)},${m((n >> 8) & 255)},${m(n & 255)})`;
}
function rr(c, x, y, b, h, r, fuell, rand, dicke = 0.04) {
  c.beginPath(); c.roundRect(x, y, b, h, r);
  if (fuell) { c.fillStyle = fuell; c.fill(); }
  if (rand) { c.strokeStyle = rand; c.lineWidth = dicke; c.stroke(); }
}
const re = (c, x, y, b, h, f) => { c.fillStyle = f; c.fillRect(x, y, b, h); };
function kreis(c, x, y, r, f, rand, dicke = 0.03) {
  c.beginPath(); c.arc(x, y, r, 0, TAU); if (f) { c.fillStyle = f; c.fill(); }
  if (rand) { c.strokeStyle = rand; c.lineWidth = dicke; c.stroke(); }
}
function oval(c, x, y, a, b, f, w = 0) { c.fillStyle = f; c.beginPath(); c.ellipse(x, y, a, b, w, 0, TAU); c.fill(); }
function linie(c, pkt, f, dicke, kappe = 'round') {
  c.strokeStyle = f; c.lineWidth = dicke; c.lineCap = kappe; c.beginPath();
  pkt.forEach((p, i) => (i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1]))); c.stroke(); c.lineCap = 'butt';
}
function vieleck(c, pkt, f, rand, dicke = 0.04) {
  c.beginPath(); pkt.forEach((p, i) => (i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1]))); c.closePath();
  if (f) { c.fillStyle = f; c.fill(); }
  if (rand) { c.strokeStyle = rand; c.lineWidth = dicke; c.stroke(); }
}
/** gewölbte Blechfläche: hell oben links, dunkel unten rechts */
function blech(c, x, y, b, h, r, farbe) {
  const g = c.createLinearGradient(x, y, x, y + h);
  g.addColorStop(0, ton(farbe, -0.22)); g.addColorStop(0.13, ton(farbe, 0.2)); g.addColorStop(0.45, ton(farbe, 0.02));
  g.addColorStop(0.85, ton(farbe, -0.08)); g.addColorStop(1, ton(farbe, -0.4));
  rr(c, x, y, b, h, r, g, 'rgba(10,12,16,.75)', 0.045);
  linie(c, [[x + 0.05, y + h * 0.6], [x + 0.05, y + 0.07], [x + b - 0.12, y + 0.07]], 'rgba(255,255,255,.38)', 0.035);
  linie(c, [[x + b - 0.05, y + 0.14], [x + b - 0.05, y + h - 0.07], [x + 0.14, y + h - 0.07]], 'rgba(0,0,0,.28)', 0.045);
}
/** Glasfläche mit Spiegelung; pkt = Vieleck */
function glas(c, pkt) {
  vieleck(c, pkt, '#1d2a35', 'rgba(0,0,0,.8)', 0.04);
  c.save(); c.clip();
  const xs = pkt.map((p) => p[0]), ys = pkt.map((p) => p[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
  vieleck(c, [[x0, y0], [x1, y0], [x0, y0 + (y1 - y0) * 0.45]], 'rgba(150,200,235,.45)');
  linie(c, [[x0, y0 + (y1 - y0) * 0.72], [x1, y0 + (y1 - y0) * 0.45]], 'rgba(200,230,255,.3)', 0.09);
  c.restore();
}
function schraffur(c, x, y, b, h, a = '#d8141c', z = '#ffd500', s = 0.16) {
  c.save(); c.beginPath(); c.rect(x, y, b, h); c.clip(); re(c, x, y, b, h, z);
  for (let v = -h - b; v < h + b; v += s * 2) vieleck(c, [[x, y + v], [x + b, y + v + b], [x + b, y + v + b + s], [x, y + v + s]], a);
  c.restore();
}
function leiter(c, x, y, b, h, f = '#c9ced3') {
  linie(c, [[x, y + 0.03], [x + b, y + 0.03]], 'rgba(0,0,0,.35)', 0.09);
  linie(c, [[x, y], [x + b, y]], f, 0.06); linie(c, [[x, y + h], [x + b, y + h]], f, 0.06);
  for (let u = x + 0.14; u < x + b - 0.05; u += 0.28) linie(c, [[u, y], [u, y + h]], f, 0.04);
}
function kiste(c, x, y, b, h, f) {
  rr(c, x + 0.05, y + 0.07, b, h, 0.05, 'rgba(0,0,0,.28)');
  rr(c, x, y, b, h, 0.05, f, 'rgba(0,0,0,.55)', 0.03);
  linie(c, [[x + 0.04, y + 0.045], [x + b - 0.04, y + 0.045]], 'rgba(255,255,255,.4)', 0.025);
}
function riffel(c, x, y, b, h, grund = '#b9bfc4') {
  rr(c, x, y, b, h, 0.05, grund, 'rgba(0,0,0,.45)', 0.03);
  c.strokeStyle = 'rgba(0,0,0,.16)'; c.lineWidth = 0.025; c.beginPath();
  for (let u = x + 0.12; u < x + b - 0.04; u += 0.12) { c.moveTo(u, y + 0.04); c.lineTo(u, y + h - 0.04); }
  c.stroke();
}
const saugschlauch = (c, x, y, b) => { linie(c, [[x, y], [x + b, y]], '#23262a', 0.16); for (let u = x + 0.15; u < x + b; u += 0.17) linie(c, [[u, y - 0.08], [u, y + 0.08]], '#50555b', 0.03); kreis(c, x, y, 0.09, '#b9bfc4'); kreis(c, x + b, y, 0.09, '#b9bfc4'); };
const kreuz = (c, x, y, r, f) => { re(c, x - r, y - r * 0.34, r * 2, r * 0.68, f); re(c, x - r * 0.34, y - r, r * 0.68, r * 2, f); };
/** Schrift in Metern (intern in Pixeln, damit Chrome sauber rendert) */
function schrift(c, text, x, y, gr, farbe, maxB) {
  const m = c.getTransform(), s = Math.hypot(m.a, m.b);
  c.save(); c.translate(x, y); c.scale(1 / s, 1 / s); c.font = `700 ${gr * s}px ${SCHRIFT}`;
  c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = farbe; c.fillText(text, 0, gr * s * 0.04, maxB ? maxB * s : undefined); c.restore();
}
function glimmen(name, r, g, b) {
  return merke('glimm' + name, () => blatt(-1, -1, 2, 2, 48, (c) => {
    const gr = c.createRadialGradient(0, 0, 0, 0, 0, 1);
    gr.addColorStop(0, `rgba(${r},${g},${b},.95)`); gr.addColorStop(0.18, `rgba(${r},${g},${b},.6)`); gr.addColorStop(1, `rgba(${r},${g},${b},0)`);
    re(c, -1, -1, 2, 2, gr);
  }));
}
const licht = (c, s, x, y, r) => c.drawImage(s.cv, x - r, y - r, r * 2, r * 2);

/* ---------- Fahrzeuge ---------- */
const FORM = {
  KDOW: 'pkw', NEF: 'pkw', LNA: 'pkw', ORGL: 'pkw', FUSTW: 'pkw', VBEAMT: 'pkw',
  ELW1: 'bus', MTW: 'bus', KTW: 'bus', KTWB: 'bus', KTW4: 'bus', MTWSAN: 'bus', ELWSAN: 'bus', GWBT: 'bus', ERKKW: 'bus', HUND: 'bus', MANTRAIL: 'bus', MTWWR: 'bus', GWTAUCH: 'lkw', GRUKW: 'bus', SEK: 'bus', MTWTHW: 'bus', KIT: 'bus',
  POLBUS: 'bus', RTW: 'koffer',
  HLF20: 'lkw', LF20: 'lkw', LF10: 'lkw', TSFW: 'lkw', TLF: 'lkw', RW: 'lkw', SW: 'lkw', GWG: 'lkw', DEKONP: 'lkw', ELW2: 'lkw', GKW: 'lkw', MZGW: 'lkw', NEA: 'lkw', LMK: 'lkw', BTLKW: 'lkw', GWLOG: 'lkw',
  GWSAN: 'lkw', ABSCHLEPP: 'lkw', BAUHOF: 'lkw', BUS: 'reisebus', BESTATTER: 'pkw', KVD: 'pkw', KDD: 'pkw', STADTWERKE: 'bus', ITW: 'koffer', SRTW: 'koffer', VUD: 'bus', DHF: 'bus', ARZTKW: 'bus',
  DLK: 'dlk', FWK: 'fwk', WLF_MANV: 'wlf', WLF_LEER: 'wlf', WLF_LOG: 'wlf', FKH: 'fkh', UTV: 'utv', ATV: 'atv', RTH: 'heli', ITH: 'heli',
};
const formVon = (typ, T) => FORM[typ] || (T.luft ? 'heli' : T.l < 5.2 ? 'pkw' : T.l < 6.4 ? 'bus' : 'lkw');

function lackierung(typ, T) {
  if (typ === 'SEK') return { art: 'sek', grund: '#2c333c' };
  if (T.org === 'ext') return { art: 'ext', grund: T.farbe };
  if (typ === 'KDD') return { art: 'zivil', grund: '#59636e' };
  if (T.org === 'pol') return { art: 'pol', grund: '#d3d8dd' };
  if (T.org === 'fw') return { art: 'fw', grund: '#c8102e' };
  if (T.org === 'thw') return { art: 'thw', grund: '#17468f' };
  return { art: 'rd', grund: '#f1f1ec' };
}

function raeder(c, achsen, B, gr = 1) {
  for (const x of achsen) for (const s of [-1, 1]) {
    const b = 0.82 * gr, t = 0.3 * gr, y = s * (B / 2 - 0.02);
    rr(c, x - b / 2, y - t / 2 + s * 0.04, b, t, 0.11, '#141518');
    for (let u = x - b / 2 + 0.12; u < x + b / 2 - 0.05; u += 0.13) linie(c, [[u, y + s * 0.09], [u + 0.04, y + s * 0.18]], '#3a3d42', 0.035);
  }
}
function spiegel(c, x, B, gross) {
  for (const s of [-1, 1]) {
    linie(c, [[x - 0.08, s * (B / 2 - 0.1)], [x + 0.02, s * (B / 2 + 0.2)]], '#17191c', 0.07);
    rr(c, x - 0.07, s * (B / 2 + (gross ? 0.26 : 0.18)) - (gross ? 0.15 : 0.09), gross ? 0.16 : 0.13, gross ? 0.3 : 0.18, 0.05, '#22252a', 'rgba(255,255,255,.25)', 0.02);
  }
}
function scheinwerfer(c, x, B) {
  for (const s of [-1, 1]) rr(c, x - 0.12, s * (B / 2 - 0.34) - 0.16, 0.11, 0.32, 0.05, '#fdf6d2', 'rgba(0,0,0,.5)', 0.02);
}
function ruecklicht(c, x, B) {
  for (const s of [-1, 1]) { re(c, x, s * (B / 2 - 0.2) - 0.11, 0.09, 0.22, '#8e0f14'); re(c, x, s * (B / 2 - 0.38) - 0.05, 0.09, 0.1, '#f29b1f'); }
}
/** Blaulichtbalken quer bei x; liefert die Lampenpositionen */
function balken(c, x, B, L) {
  const h = B * 0.82;
  rr(c, x - 0.13 + 0.06, -h / 2 + 0.08, 0.28, h, 0.1, 'rgba(0,0,0,.3)');
  rr(c, x - 0.14, -h / 2, 0.28, h, 0.11, '#c4cad0', 'rgba(0,0,0,.6)', 0.03);
  for (const s of [-1, 1]) {
    rr(c, x - 0.11, s > 0 ? h / 2 - h * 0.34 - 0.03 : -h / 2 + 0.03, 0.22, h * 0.34, 0.08, '#1b5fc4');
    re(c, x - 0.07, s > 0 ? h / 2 - h * 0.3 : -h / 2 + 0.07, 0.05, h * 0.22, 'rgba(170,215,255,.75)');
    L.push({ x, y: s * h * 0.32, s });
  }
}
function blitzer(c, x, y, L, s) { rr(c, x - 0.09, y - 0.09, 0.18, 0.18, 0.06, '#1b5fc4', 'rgba(0,0,0,.6)', 0.025); kreis(c, x - 0.02, y - 0.02, 0.035, '#bfe0ff'); L.push({ x, y, s }); }

/** Seitenstreifen je Organisation entlang des Aufbaus (von oben als schmale Kante sichtbar) */
function streifen(c, art, x0, x1, B) {
  const b = x1 - x0; if (b <= 0.3) return;
  for (const s of [-1, 1]) {
    const y = (d, h) => (s < 0 ? -B / 2 + d : B / 2 - d - h);
    if (art === 'fw') { re(c, x0, y(0.05, 0.1), b, 0.1, '#f4f0e2'); re(c, x0, y(0.17, 0.045), b, 0.045, '#e9e23a'); }
    else if (art === 'rd') { re(c, x0, y(0.04, 0.17), b, 0.17, '#ff2d1a'); re(c, x0, y(0.24, 0.05), b, 0.05, '#f7e417'); }
    else if (art === 'pol') { re(c, x0, y(0.04, 0.22), b, 0.22, '#1d55a6'); re(c, x0, y(0.27, 0.09), b, 0.09, '#d8f21e'); }
    else if (art === 'thw') { re(c, x0, y(0.05, 0.09), b, 0.09, '#eef2f8'); }
    else re(c, x0, y(0.06, 0.05), b, 0.05, '#59626e');
  }
}

/* Vorbilder sind deutsche Einsatzfahrzeuge: Frontlenker mit fast senkrechter Scheibe (MAN TGM, Atego), Transporter mit
   kurzer schraeger Haube (Sprinter, Crafter, T6), Kombi als Streifenwagen, RTW mit Koffer und Dachnase. */
/** Fahrerhaus eines Frontlenkers von x0 bis x1; mannschaft = Laenge der angebauten Mannschaftskabine */
function fahrerhaus(c, x0, x1, B, F, L, ohneBalken, mannschaft = 0) {
  const y = B / 2 - 0.05, xk = x0 + mannschaft;
  rr(c, x1 - 0.1, -y + 0.05, 0.17, 2 * y - 0.1, [0.02, 0.07, 0.07, 0.02], F.art === 'fw' || F.art === 'rd' ? '#eceae2' : '#3b4148', 'rgba(0,0,0,.7)', 0.03); // Stossfaenger
  blech(c, x0, -y, x1 - x0, 2 * y, [0.05, 0.2, 0.2, 0.05], F.grund);
  // Frontscheibe: steil, daher von oben nur ein schmales Band direkt an der Vorderkante
  glas(c, [[x1 - 0.36, -y + 0.13], [x1 - 0.1, -y + 0.09], [x1 - 0.045, -y * 0.5], [x1 - 0.045, y * 0.5], [x1 - 0.1, y - 0.09], [x1 - 0.36, y - 0.13]]);
  linie(c, [[x1 - 0.08, -0.55], [x1 - 0.3, -0.12]], '#07080a', 0.028); linie(c, [[x1 - 0.08, 0.2], [x1 - 0.3, 0.62]], '#07080a', 0.028);
  re(c, x1 - 0.46, -y + 0.16, 0.1, 2 * y - 0.32, '#15181c'); // Sonnenblende
  for (const s of [-1, 1]) { const f = (a, e) => { re(c, a, s > 0 ? y - 0.075 : -y, e - a, 0.075, '#1b2731'); re(c, a + 0.05, s > 0 ? y - 0.05 : -y + 0.02, (e - a) * 0.5, 0.02, 'rgba(180,215,240,.55)'); }; f(xk + 0.42, x1 - 0.42); if (mannschaft > 0.5) f(x0 + 0.28, xk - 0.18); }
  rr(c, x0 + 0.12, -y + 0.16, x1 - x0 - 0.64, 2 * y - 0.32, 0.1, ton(F.grund, 0.09), 'rgba(0,0,0,.22)', 0.03);
  if (mannschaft > 0.5) { linie(c, [[xk, -y + 0.04], [xk, y - 0.04]], 'rgba(0,0,0,.55)', 0.045); linie(c, [[xk + 0.04, -y + 0.1], [xk + 0.04, y - 0.1]], 'rgba(255,255,255,.25)', 0.025); }
  rr(c, xk + 0.3, -0.32, 0.5, 0.64, 0.07, ton(F.grund, -0.12), 'rgba(0,0,0,.4)', 0.03); // Dachluke
  for (const s of [-0.2, 0.2]) { linie(c, [[x1 - 0.98, s], [x1 - 0.66, s]], '#c9ced3', 0.055); kreis(c, x1 - 0.64, s, 0.06, '#e8ecef', '#555', 0.015); } // Druckkammerhoerner
  if (!ohneBalken) balken(c, x1 - 0.64, B, L);
}

/** Vorderbau eines Transporters: kurze abfallende Haube, grosse gewoelbte Scheibe. Liefert den Beginn des Dachs */
function transporterFront(c, v, B, F, haube = 0.78) {
  const w = B / 2, xs = v - haube, xd = xs - 0.6;
  c.beginPath(); c.moveTo(xd - 0.5, -w); c.lineTo(xs - 0.1, -w + 0.01); c.bezierCurveTo(v - 0.35, -w + 0.05, v - 0.06, -w + 0.2, v - 0.02, -w * 0.45); c.quadraticCurveTo(v + 0.03, 0, v - 0.02, w * 0.45); c.bezierCurveTo(v - 0.06, w - 0.2, v - 0.35, w - 0.05, xs - 0.1, w - 0.01); c.lineTo(xd - 0.5, w); c.closePath();
  const g = c.createLinearGradient(0, -w, 0, w); g.addColorStop(0, ton(F.grund, -0.24)); g.addColorStop(0.15, ton(F.grund, 0.22)); g.addColorStop(0.7, ton(F.grund, -0.02)); g.addColorStop(1, ton(F.grund, -0.4)); c.fillStyle = g; c.fill(); c.strokeStyle = 'rgba(10,12,16,.8)'; c.lineWidth = 0.045; c.stroke();
  for (const s of [-1, 1]) { linie(c, [[xs + 0.02, s * w * 0.7], [v - 0.16, s * w * 0.42]], 'rgba(0,0,0,.28)', 0.03); vieleck(c, [[v - 0.36, s * (w - 0.1)], [v - 0.1, s * (w - 0.3)], [v - 0.12, s * (w - 0.46)], [v - 0.4, s * (w - 0.24)]], '#fbf5d6', 'rgba(0,0,0,.6)', 0.025); }
  re(c, v - 0.075, -w * 0.4, 0.05, w * 0.8, '#17191c'); // Kuehlergrill
  if (F.art === 'pol') { vieleck(c, [[xs + 0.06, -w * 0.62], [v - 0.18, -w * 0.4], [v - 0.18, w * 0.4], [xs + 0.06, w * 0.62]], '#1d55a6'); re(c, v - 0.24, -w * 0.4, 0.06, w * 0.8, '#d8f21e'); }
  if (F.art === 'rd') { vieleck(c, [[xs + 0.16, -w * 0.6], [v - 0.3, -w * 0.45], [v - 0.3, w * 0.45], [xs + 0.16, w * 0.6]], '#ff3a1c'); }
  if (F.art === 'fw') re(c, v - 0.36, -w * 0.48, 0.1, w * 0.96, '#f4f0e2'); if (F.art === 'thw') re(c, v - 0.36, -w * 0.48, 0.08, w * 0.96, '#eef2f8');
  glas(c, [[xs, -w + 0.12], [xs + 0.1, -w * 0.5], [xs + 0.13, 0], [xs + 0.1, w * 0.5], [xs, w - 0.12], [xd, w - 0.24], [xd - 0.03, 0], [xd, -w + 0.24]]);
  linie(c, [[xs + 0.08, -w * 0.55], [xs - 0.24, -w * 0.05]], '#07080a', 0.026); linie(c, [[xs + 0.1, 0.02], [xs - 0.22, w * 0.55]], '#07080a', 0.026);
  return xd;
}
/** Schmale Seitenscheiben: von oben nur als dunkle Kante sichtbar */
function seitenscheiben(c, B, felder) { for (const s of [-1, 1]) for (const [a, e] of felder) { if (e - a < 0.2) continue; const y = B / 2 - 0.03; vieleck(c, [[a, s * y], [e, s * y], [e - 0.05, s * (y - 0.11)], [a + 0.05, s * (y - 0.11)]], '#1b2731', 'rgba(0,0,0,.6)', 0.02); linie(c, [[a + 0.1, s * (y - 0.04)], [a + (e - a) * 0.55, s * (y - 0.04)]], 'rgba(180,215,240,.5)', 0.025); } }

/** Geräteaufbau: Rollläden an den Flanken als schmale silberne Kante, begehbares Dach */
function aufbau(c, x0, x1, B, F, dach = true) {
  blech(c, x0, -B / 2, x1 - x0, B, 0.07, F.grund);
  const n = Math.max(2, Math.round((x1 - x0) / 1.4)), w = (x1 - x0 - 0.2) / n;
  for (let i = 0; i < n; i++) for (const s of [-1, 1]) { const x = x0 + 0.1 + i * w + 0.04, y = s < 0 ? -B / 2 + 0.02 : B / 2 - 0.1; re(c, x, y, w - 0.08, 0.08, '#b9c0c6'); for (let u = x + 0.1; u < x + w - 0.1; u += 0.11) re(c, u, y, 0.022, 0.08, '#7d868e'); }
  for (const s of [-1, 1]) re(c, x0 + 0.08, s < 0 ? -B / 2 + 0.13 : B / 2 - 0.19, x1 - x0 - 0.16, 0.06, F.art === 'fw' ? '#eaf02a' : '#eef2f8');
  if (dach) { riffel(c, x0 + 0.14, -B / 2 + 0.34, x1 - x0 - 0.28, B - 0.68); for (const s of [-1, 1]) linie(c, [[x0 + 0.14, s * (B / 2 - 0.29)], [x1 - 0.14, s * (B / 2 - 0.29)]], '#dfe3e6', 0.05); }
}

function heckwarn(c, x, B) { schraffur(c, x, -B / 2 + 0.06, 0.13, B - 0.12); }

/** Personenwagen. Kombi mit langem Dach (Streifenwagen, KdoW) oder SUV (NEF, LNA), Bestatter mit Laderaum */
function malePkw(c, typ, F, L_, B, L) {
  const h = -L_ / 2, v = L_ / 2, w = B / 2, suv = ['NEF', 'LNA', 'ORGL', 'KVD'].includes(typ), lang = typ === 'BESTATTER';
  raeder(c, [h + 0.9, v - 0.88], B, suv ? 1 : 0.88); spiegel(c, v - 1.72, B, false);
  const hf = suv ? 1.25 : 1.35, ws = v - hf, wd = ws - 0.62; // Haube, Scheibenwurzel, Dachbeginn
  c.beginPath(); c.moveTo(h + 0.16, -w + 0.09); c.lineTo(h + 1, -w + 0.02); c.lineTo(v - 0.9, -w + 0.03); c.bezierCurveTo(v - 0.3, -w + 0.05, v - 0.03, -w + 0.3, v, -w * 0.4); c.quadraticCurveTo(v + 0.03, 0, v, w * 0.4); c.bezierCurveTo(v - 0.03, w - 0.3, v - 0.3, w - 0.05, v - 0.9, w - 0.03); c.lineTo(h + 1, w - 0.02); c.lineTo(h + 0.16, w - 0.09); c.quadraticCurveTo(h, w - 0.14, h, w - 0.4); c.lineTo(h, -w + 0.4); c.quadraticCurveTo(h, -w + 0.14, h + 0.16, -w + 0.09); c.closePath();
  const g = c.createLinearGradient(0, -w, 0, w); g.addColorStop(0, ton(F.grund, -0.25)); g.addColorStop(0.18, ton(F.grund, 0.28)); g.addColorStop(0.7, ton(F.grund, -0.04)); g.addColorStop(1, ton(F.grund, -0.42)); c.fillStyle = g; c.fill(); c.strokeStyle = 'rgba(10,12,16,.8)'; c.lineWidth = 0.045; c.stroke();
  for (const s of [-1, 1]) { linie(c, [[ws + 0.08, s * w * 0.72], [v - 0.55, s * w * 0.62], [v - 0.1, s * w * 0.36]], 'rgba(0,0,0,.28)', 0.028); vieleck(c, [[v - 0.44, s * (w - 0.1)], [v - 0.1, s * (w - 0.34)], [v - 0.13, s * (w - 0.5)], [v - 0.42, s * (w - 0.24)]], '#fbf5d6', 'rgba(0,0,0,.6)', 0.022); }
  linie(c, [[ws + 0.12, 0], [v - 0.2, 0]], 'rgba(0,0,0,.1)', 0.04); re(c, v - 0.05, -w * 0.36, 0.045, w * 0.72, '#17191c');
  if (F.art === 'pol') { // blauer Keil mit gelber Kontur, Schriftzug auf der Haube
    vieleck(c, [[ws + 0.12, -w * 0.66], [v - 0.5, -w * 0.52], [v - 0.5, w * 0.52], [ws + 0.12, w * 0.66]], '#1d55a6', '#d8f21e', 0.045); c.save(); c.translate(ws + 0.45, 0); c.rotate(Math.PI / 2); schrift(c, 'POLIZEI', 0, 0, 0.3, '#ffffff', B * 0.6); c.restore(); }
  if (F.art === 'fw') { c.save(); c.translate(ws + 0.55, 0); c.rotate(Math.PI / 2); schrift(c, 'FEUERWEHR', 0, 0, 0.2, '#fff', B * 0.6); c.restore(); }
  if (F.art === 'rd') { vieleck(c, [[ws + 0.14, -w * 0.66], [ws + 0.62, -w * 0.6], [ws + 0.62, w * 0.6], [ws + 0.14, w * 0.66]], '#ff3a1c'); c.save(); c.translate(ws + 0.39, 0); c.rotate(Math.PI / 2); schrift(c, suv && typ !== 'ORGL' ? 'NOTARZT' : 'ORGL', 0, 0, 0.24, '#fff', B * 0.6); c.restore(); }
  // Flanken
  for (const s of [-1, 1]) { const y = (d, k) => s < 0 ? -w + d : w - d - k; if (F.art === 'pol') { re(c, h + 0.3, y(0.05, 0.13), v - h - 1.3, 0.13, '#1d55a6'); re(c, h + 0.3, y(0.18, 0.04), v - h - 1.5, 0.04, '#d8f21e'); } else if (F.art === 'rd') { re(c, h + 0.3, y(0.05, 0.13), v - h - 1.3, 0.13, '#ff3a1c'); re(c, h + 0.3, y(0.18, 0.035), v - h - 1.5, 0.035, '#f0f02a'); } else if (F.art === 'fw') re(c, h + 0.3, y(0.06, 0.07), v - h - 1.3, 0.07, '#f4f0e2'); }
  glas(c, [[ws + 0.02, -w + 0.17], [ws + 0.14, -w * 0.4], [ws + 0.16, 0], [ws + 0.14, w * 0.4], [ws + 0.02, w - 0.17], [wd, w - 0.31], [wd, -w + 0.31]]);
  const hs = h + (suv || lang ? 0.2 : 0.16); glas(c, [[hs, -w + 0.24], [hs + 0.24, -w + 0.3], [hs + 0.24, w - 0.3], [hs, w - 0.24]]);
  const d0 = hs + 0.26, db = wd - d0; for (const s of [-1, 1]) { const N = lang ? [[wd - 0.95, wd - 0.05]] : [[d0 + 0.05, d0 + 0.7], [d0 + 0.78, d0 + 1.55], [d0 + 1.63, wd - 0.02]]; for (const [a, e] of N) if (e - a > 0.2) glas(c, [[a, s * (w - 0.17)], [e + 0.1, s * (w - 0.17)], [e, s * (w - 0.3)], [a + 0.04, s * (w - 0.3)]]); }
  blech(c, d0, -w + 0.31, db, B - 0.62, [0.1, 0.16, 0.16, 0.1], F.grund); if (!lang) for (const s of [-1, 1]) linie(c, [[d0 + 0.12, s * (w - 0.37)], [wd - 0.2, s * (w - 0.37)]], '#50565d', 0.045); // Dachreling
  if (lang) { rr(c, d0 + 0.2, -w + 0.42, db - 1.5, B - 0.84, 0.1, '#2b2c31', 'rgba(255,255,255,.2)', 0.025); linie(c, [[d0 + 0.4, 0], [wd - 1.5, 0]], '#8f8f97', 0.03); }
  ruecklicht(c, h, B); if (F.art !== 'ext' && typ !== 'KDD') { balken(c, wd - 0.34, B * 0.86, L); blitzer(c, v - 0.08, -0.3, L, -1); blitzer(c, v - 0.08, 0.3, L, 1); } else if (typ === 'KVD' || typ === 'KDD') blitzer(c, wd - 0.4, 0.35, L, 1);
  if (['NEF', 'LNA'].includes(typ)) schraffur(c, h + 0.02, -w + 0.26, 0.11, B - 0.52);
  linie(c, [[d0 + 0.3, -0.35], [d0 - 0.05, -0.45]], '#1a1c1f', 0.03); kreis(c, d0 + 0.3, -0.35, 0.05, '#222');
  return { dachX: d0 + (db - 0.45) * 0.5, dachB: lang ? 0.01 : Math.max(0.7, db - 0.75), labelY: lang ? 0.45 : 0, grund: F.grund };
}

/** Transporter mit durchgehender Karosserie: KTW, MTW, ELW, Gruppenkraftwagen */
function maleBus(c, typ, F, L_, B, L) {
  const h = -L_ / 2, v = L_ / 2, w = B / 2, hoch = ['ELW1', 'ELWSAN', 'KTWB', 'KTW4', 'GRUKW', 'ERKKW', 'GWBT', 'SEK'].includes(typ), t6 = ['MTW', 'KTW', 'KIT', 'MTWTHW', 'MTWSAN', 'HUND', 'DHF', 'VUD'].includes(typ);
  raeder(c, [h + 1.0, v - 0.9], B, 0.95); spiegel(c, v - 1.05, B, true); const xd = transporterFront(c, v, B, F, t6 ? 0.9 : 0.78);
  blech(c, h, -w, xd - h, B, [0.14, 0.04, 0.04, 0.14], F.grund); const x0 = h + 0.12, d = xd - x0;
  // Dach etwas schmaler als der Wagenkasten, die Flanken fallen ab
  rr(c, x0, -w + 0.2, d - 0.03, B - 0.4, [0.14, 0.2, 0.2, 0.14], ton(F.grund, hoch ? 0.12 : 0.06), 'rgba(0,0,0,.3)', 0.03);
  const kasten = ['KTW', 'KTWB', 'KTW4', 'ELWSAN', 'STADTWERKE', 'ERKKW'].includes(typ); seitenscheiben(c, B, kasten ? [[xd - 0.8, xd + 0.32], [xd - 1.9, xd - 1.0]] : [[xd - 0.8, xd + 0.32], ...Array.from({ length: Math.max(1, Math.floor((d - 1) / 1.05)) }, (_, i) => [h + 0.35 + i * 1.05, Math.min(h + 1.3 + i * 1.05, xd - 0.9)])]);
  for (const s of [-1, 1]) { const y = (q, k) => s < 0 ? -w + q : w - q - k; const [f1, f2] = { fw: ['#f4f0e2', '#eaf02a'], rd: [typ === 'KIT' ? '#7b3fa8' : '#ff3a1c', '#f0f02a'], pol: ['#1d55a6', '#d8f21e'], thw: ['#eef2f8', null], sek: ['#434a54', null] }[F.art] || [ton(F.grund, -0.25), null]; re(c, h + 0.16, y(0.135, 0.09), d + 0.2, 0.09, f1); if (f2) re(c, h + 0.16, y(0.225, 0.035), d + 0.1, 0.035, f2); }
  for (let i = -2; i <= 2; i++) linie(c, [[x0 + 0.3, i * 0.2], [xd - 0.55, i * 0.2]], 'rgba(0,0,0,.075)', 0.04); // Dachsicken
  const klima = (x, b = 0.85) => { kiste(c, x, -0.4, b, 0.8, '#e2e5e7'); kreis(c, x + b / 2, 0, 0.26, '#aeb5bb', '#6b737a', 0.03); for (let i = 0; i < 6; i++) linie(c, [[x + b / 2, 0], [x + b / 2 + Math.cos(i * 1.047) * 0.22, Math.sin(i * 1.047) * 0.22]], '#7d858c', 0.03); };
  const luke = (x) => { rr(c, x, -0.3, 0.6, 0.6, 0.08, '#e9ecee', '#555', 0.035); rr(c, x + 0.08, -0.22, 0.44, 0.44, 0.06, '#7f94a4'); };
  const antenne = (x, y) => { linie(c, [[x, y], [x - 0.5, y - 0.1]], '#15171a', 0.03); kreis(c, x, y, 0.07, '#2b2e33'); };
  if (typ === 'ELW1' || typ === 'ELWSAN') { klima(h + 1.35, 0.8); antenne(h + 0.7, -0.45); antenne(h + 1.0, 0.45); antenne(h + 2.5, -0.35); antenne(h + 2.9, 0.4); rr(c, h + 0.2, -w + 0.26, 2.6, 0.13, 0.05, '#e7e2d2', '#777', 0.02); }
  else if (typ === 'ERKKW') { kiste(c, h + 0.3, -0.5, 0.75, 1.0, '#d5d8da'); kreis(c, h + 1.6, 0, 0.28, '#cfd4d8', '#333'); vieleck(c, [[h + 2.5, -0.3], [h + 2.8, 0], [h + 2.5, 0.3], [h + 2.2, 0]], '#ffd200', '#111', 0.05); antenne(h + 0.5, 0.65); }
  else if (typ === 'HUND' || typ === 'DHF') { luke(h + 0.4); luke(h + 1.25); oval(c, h + 2.36, 0.05, 0.15, 0.13, '#333'); for (const [dx, dy] of [[0.18, -0.16], [0.24, -0.02], [0.18, 0.14], [0.02, -0.22]]) kreis(c, h + 2.36 + dx, dy, 0.06, '#333'); }
  else if (typ === 'SEK') { luke(h + 1.3); kiste(c, h + 0.3, -0.55, 0.75, 1.1, '#1b1f25'); }
  else if (typ === 'GRUKW' || typ === 'POLBUS') { luke(h + 1.0); klima(h + 1.9, 0.8); balken(c, h + 0.42, B * 0.86, L); }
  else if (typ === 'STADTWERKE') { leiter(c, h + 0.4, -0.55, 2.4, 0.36, '#c9ced3'); linie(c, [[h + 0.4, 0.4], [h + 2.9, 0.4]], '#e0731d', 0.16); }
  else if (typ === 'VUD') { leiter(c, h + 0.4, 0.2, 1.9, 0.34, '#8d949a'); for (let i = 0; i < 4; i++) kreis(c, h + 0.5 + i * 0.42, -0.38, 0.14, '#ff5a0e', '#7a2a00', 0.02); }
  else if (typ === 'GWBT' || typ === 'KIT') klima(h + 1.0);
  else if (['KTW', 'KTWB', 'KTW4', 'ARZTKW'].includes(typ)) { luke(h + 0.45); klima(h + 1.25, 0.75); } else luke(h + 1.2);
  heckwarn(c, h + 0.01, B); ruecklicht(c, h - 0.02, B); if (F.art !== 'ext') { balken(c, xd - 0.32, B * 0.84, L); blitzer(c, v - 0.07, -0.3, L, -1); blitzer(c, v - 0.07, 0.3, L, 1); if (F.art === 'rd' || F.art === 'pol') for (const s of [-1, 1]) blitzer(c, h + 0.3, s * (w - 0.3), L, s); } else rr(c, xd - 0.45, -0.35, 0.22, 0.7, 0.08, '#ffae12', '#7a4a00', 0.03), L.push({ x: xd - 0.34, y: -0.2, s: -1 }, { x: xd - 0.34, y: 0.2, s: 1 });
  return { dachX: xd - 1.18, dachB: 1.15, grund: F.grund };
}

function maleReisebus(c, typ, F, L_, B, L) {
  const h = -L_ / 2, v = L_ / 2, w = B / 2;
  raeder(c, [h + 3.1, v - 2.6], B, 1.15); spiegel(c, v + 0.05, B, true); blech(c, h, -w, L_, B, [0.2, 0.3, 0.3, 0.2], F.grund); glas(c, [[v - 0.28, -w + 0.12], [v - 0.08, -w + 0.25], [v - 0.03, 0], [v - 0.08, w - 0.25], [v - 0.28, w - 0.12]]); seitenscheiben(c, B, Array.from({ length: 7 }, (_, i) => [h + 0.6 + i * 1.5, h + 1.95 + i * 1.5]));
  rr(c, h + 0.3, -w + 0.22, L_ - 0.8, B - 0.44, 0.16, '#eef0ef', 'rgba(0,0,0,.3)'); re(c, v - 0.45, -0.9, 0.12, 1.8, '#15181c'); re(c, v - 0.42, -0.6, 0.06, 1.2, '#ffb52e');
  for (const x of [h + 1.4, v - 4]) { kiste(c, x, -0.75, 1.9, 1.5, '#d5d9dc'); for (let u = x + 0.2; u < x + 1.8; u += 0.18) linie(c, [[u, -0.58], [u, 0.58]], '#9aa1a8', 0.04); } for (const x of [h + 4.6, h + 6.6]) rr(c, x, -0.4, 0.8, 0.8, 0.08, '#cdd3d8', '#666', 0.03); ruecklicht(c, h - 0.02, B);
  return { dachX: h + 5.9, dachB: 1.2, labelY: 0.75, grund: '#eef0ef' };
}

/** Rettungswagen: Transporterfahrerhaus, breiterer Koffer mit Dachnase und eingebauten Blaulichtern */
function maleKoffer(c, typ, F, L_, B, L) {
  const h = -L_ / 2, v = L_ / 2, w = B / 2, bk = B - 0.24; raeder(c, [h + 1.45, v - 0.92], B - 0.1, 1); spiegel(c, v - 1.05, B - 0.12, true); const xd = transporterFront(c, v, bk, F, 0.8); seitenscheiben(c, bk, [[xd - 0.5, xd + 0.32]]);
  const e = xd - 0.55, d = e - h; blech(c, h, -w, d, B, [0.06, 0.04, 0.04, 0.06], F.grund);
  for (const s of [-1, 1]) { const y = (q, k) => s < 0 ? -w + q : w - q - k; re(c, h + 0.1, y(0.03, 0.17), d - 0.14, 0.17, '#ff3a1c'); re(c, h + 0.1, y(0.2, 0.05), d - 0.14, 0.05, '#f0f02a'); for (let u = h + 0.55; u < e - 0.6; u += 1.1) re(c, u, y(0.06, 0.1), 0.42, 0.1, '#ffffff'); }
  rr(c, h + 0.1, -w + 0.29, d - 0.12, B - 0.58, 0.08, ton(F.grund, 0.16), 'rgba(0,0,0,.24)', 0.03);
  // Dachnase ueber dem Fahrerhaus
  c.beginPath(); c.moveTo(e - 0.04, -w + 0.16); c.lineTo(xd - 0.14, -w + 0.34); c.quadraticCurveTo(xd + 0.02, 0, xd - 0.14, w - 0.34); c.lineTo(e - 0.04, w - 0.16); c.closePath(); c.fillStyle = ton(F.grund, 0.1); c.fill(); c.strokeStyle = 'rgba(0,0,0,.55)'; c.lineWidth = 0.035; c.stroke();
  for (const s of [-1, 1]) { vieleck(c, [[e + 0.02, s * (w - 0.2)], [xd - 0.18, s * (w - 0.38)], [xd - 0.12, s * (w - 0.72)], [xd - 0.26, s * (w - 0.72)], [xd - 0.32, s * (w - 0.5)], [e + 0.02, s * (w - 0.36)]], '#1b5fc4', 'rgba(0,0,0,.6)', 0.025); linie(c, [[e + 0.1, s * (w - 0.27)], [xd - 0.22, s * (w - 0.45)]], 'rgba(190,225,255,.7)', 0.04); L.push({ x: xd - 0.3, y: s * (w - 0.48), s }); }
  kiste(c, h + 0.35, -0.5, 1.05, 1.0, '#e4e7e9'); for (const y of [-0.24, 0.24]) { kreis(c, h + 0.88, y, 0.19, '#b3bac0', '#6b737a', 0.03); kreis(c, h + 0.88, y, 0.05, '#555'); } rr(c, h + 1.65, -0.3, 0.6, 0.6, 0.08, '#e9ecee', '#555', 0.035); rr(c, h + 1.73, -0.22, 0.44, 0.44, 0.06, '#7f94a4');
  if (typ !== 'SRTW') { kreis(c, h + 2.75, 0.5, 0.2, '#fff', '#b9bfc4', 0.02); kreuz(c, h + 2.75, 0.5, 0.12, '#e3131b'); } else riffel(c, h - 0.35, -0.7, 0.4, 1.4); if (typ === 'ITW') { linie(c, [[h + 2.5, -0.7], [e - 0.4, -0.7]], '#c7ccd0', 0.09); kiste(c, e - 1.0, 0.3, 0.6, 0.4, '#d5d9dc'); }
  for (const s of [-1, 1]) { rr(c, h + 0.06, s * (w - 0.33) - 0.13, 0.2, 0.26, 0.05, '#1b5fc4', 'rgba(0,0,0,.6)', 0.025); L.push({ x: h + 0.16, y: s * (w - 0.33), s }); blitzer(c, v - 0.07, s * 0.3, L, s); }
  heckwarn(c, h + 0.01, B); ruecklicht(c, h - 0.02, B); return { dachX: h + 3.05, dachB: 1.1, labelY: -0.12, grund: F.grund };
}

function maleLkw(c, typ, F, L_, B, L) {
  const h = -L_ / 2, v = L_ / 2, gruppe = ['HLF20', 'LF20', 'LF10', 'TSFW', 'GKW', 'MZGW'].includes(typ), mann = gruppe ? (L_ > 7 ? 1.45 : 1.15) : 0, kab = 1.75 + mann, x1 = v - kab;
  raeder(c, L_ > 8.3 && typ !== 'DEKONP' ? [h + 1.25, h + 2.45, v - 1.2] : [h + 1.45, v - 1.2], B, 1.18);
  re(c, x1 - 0.3, -B / 2 + 0.3, 0.5, B - 0.6, '#1c1e21');
  spiegel(c, v + 0.02, B, true);
  fahrerhaus(c, x1, v, B, F, L, F.art === 'ext', mann);
  const x0 = h, e = x1 - (gruppe ? 0.05 : 0.14), d = e - x0;
  const R = { dachX: mann ? x1 + mann * 0.5 : x1 + 0.45, dachB: mann ? mann - 0.15 : 0.95, labelY: mann ? 0 : 0.62, grund: F.grund };
  const geraeteraum = () => aufbau(c, x0, e, B, F);
  const haspel = (y) => { rr(c, x0 - 0.3, y - 0.36, 0.42, 0.72, 0.08, '#2a2d31'); kreis(c, x0 - 0.09, y, 0.27, '#c22a22', '#1a1a1a'); kreis(c, x0 - 0.09, y, 0.15, null, '#e9e4d4', 0.06); kreis(c, x0 - 0.09, y, 0.06, '#c9ced3'); };
  const lichtmast = (x) => { linie(c, [[x, -0.05], [x - 1.5, -0.05]], '#3a3f45', 0.17); rr(c, x - 0.14, -0.55, 0.3, 1, 0.07, '#4a5057', '#111', 0.03); for (let i = 0; i < 3; i++) rr(c, x - 0.08, -0.47 + i * 0.31, 0.19, 0.24, 0.05, '#fdf3c4'); };
  if (typ === 'HLF20' || typ === 'LF20' || typ === 'LF10' || typ === 'TSFW') {
    geraeteraum();
    const y = -B / 2 + 0.5, l = Math.min(d - 0.7, typ === 'TSFW' ? 2.6 : 3.4);
    leiter(c, x0 + 0.3, y, l, 0.42); leiter(c, x0 + 0.42, y + 0.09, l - 0.3, 0.24, '#9aa1a8');
    saugschlauch(c, x0 + 0.4, B / 2 - 0.57, l - 0.1); saugschlauch(c, x0 + 0.4, B / 2 - 0.78, l - 0.1);
    if (typ === 'HLF20') { lichtmast(e - 0.35); kiste(c, x0 + 0.4, -0.12, 1.0, 0.5, '#c3c9ce'); kiste(c, x0 + l + 0.45, 0.2, Math.max(0.4, d - l - 1.1), 0.65, '#aab1b7'); haspel(-0.56); haspel(0.56); }
    else if (typ === 'LF20') { kiste(c, x0 + l + 0.5, -0.75, Math.max(0.5, d - l - 0.75), 1.5, '#d0d4d8'); kiste(c, x0 + 0.6, -0.1, 1.4, 0.45, '#8d949a'); haspel(0); }
    else if (typ === 'LF10') { kiste(c, x0 + l + 0.45, -0.2, Math.max(0.3, d - l - 0.7), 0.8, '#d0d4d8'); kreis(c, x0 + 1.2, 0.08, 0.26, '#d9c9a0', '#6b5a33', 0.07); haspel(0); }
    else { kiste(c, x0 + d - 0.85, -0.55, 0.6, 1.1, '#aab1b7'); }
  } else if (typ === 'TLF') {
    geraeteraum();
    rr(c, x0 + 0.3, -0.72, d - 1.3, 1.44, 0.55, ton(F.grund, -0.08), 'rgba(0,0,0,.45)', 0.04);
    linie(c, [[x0 + 0.6, -0.45], [x0 + d - 1.5, -0.45]], 'rgba(255,255,255,.35)', 0.1);
    for (const u of [x0 + 1.0, x0 + 2.4]) { kreis(c, u, 0, 0.3, '#c3c9ce', '#333', 0.04); linie(c, [[u - 0.18, 0], [u + 0.18, 0]], '#555', 0.05); }
    saugschlauch(c, x0 + 0.4, B / 2 - 0.58, d - 1.6); leiter(c, x0 + 0.35, -B / 2 + 0.48, 2.2, 0.3);
    // Dachmonitor
    const mx = e - 0.55; kreis(c, mx, 0, 0.42, '#3a3f45', '#111'); linie(c, [[mx, 0], [mx + 0.9, 0]], '#c9ced3', 0.22); linie(c, [[mx + 0.85, 0], [mx + 1.15, 0]], '#e8b51c', 0.26); kreis(c, mx, 0, 0.19, '#c9ced3', '#333');
  } else if (typ === 'RW') {
    geraeteraum();
    lichtmast(e - 0.4);
    for (let i = 0; i < 3; i++) kiste(c, x0 + 0.35 + i * 0.95, -0.72, 0.8, 0.55, i === 1 ? '#e6a11c' : '#c3c9ce');
    for (let i = 0; i < 4; i++) linie(c, [[x0 + 0.35, 0.3 + i * 0.13], [x0 + d * 0.62, 0.3 + i * 0.13]], '#e8c51c', 0.08);
    kiste(c, x0 + d * 0.66, 0.15, 1.0, 0.65, '#8d949a'); heckwarn(c, x0, B);
    rr(c, v - 0.06, -0.45, 0.18, 0.9, 0.05, '#2a2d31'); kreis(c, v + 0.1, 0, 0.11, '#c9ced3', '#222');
  } else if (typ === 'SW') {
    aufbau(c, x0, e, B, F, false);
    rr(c, x0 + 0.25, -B / 2 + 0.44, d - 0.5, B - 0.88, 0.06, '#2b2e33');
    for (let i = 0; i < 5; i++) { const y = -B / 2 + 0.52 + i * 0.33; linie(c, [[x0 + 0.4, y + 0.06], [e - 0.45, y + 0.06]], '#e9e2cc', 0.14); linie(c, [[e - 0.45, y + 0.06], [e - 0.45, y + 0.2], [x0 + 0.4, y + 0.2]], '#c7bd9e', 0.1); kreis(c, x0 + 0.42, y + 0.06, 0.08, '#c9ced3', '#333'); }
  } else if (typ === 'GWG') {
    geraeteraum();
    linie(c, [[x0 + 0.3, B / 2 - 0.5], [e - 0.3, B / 2 - 0.5]], '#e7e2d2', 0.2);
    kiste(c, x0 + 0.4, -0.7, 1.2, 1.0, '#d0d4d8'); kiste(c, e - 1.3, -0.7, 0.9, 0.6, '#e8c51c');
    const m = x0 + d * 0.55; vieleck(c, [[m - 0.55, 0], [m, -0.55], [m + 0.55, 0], [m, 0.55]], '#ffd200', '#111', 0.08); schrift(c, '☣', m, 0, 0.6, '#111');
  } else if (typ === 'DEKONP') {
    blech(c, x0, -B / 2, d, B, 0.3, '#d8cf3a');
    for (let u = x0 + 0.5; u < e - 0.3; u += 0.8) linie(c, [[u, -B / 2 + 0.12], [u, B / 2 - 0.12]], 'rgba(90,80,0,.35)', 0.08);
    streifen(c, 'fw', x0 + 0.2, e - 0.2, B); rr(c, x0 + 0.6, -0.4, 1.2, 0.8, 0.25, '#f3f0dc', '#555'); schrift(c, 'DEKON', x0 + d * 0.6, 0, 0.5, '#3b3500', d * 0.5);
  } else if (typ === 'ELW2') {
    aufbau(c, x0, e, B, F, false);
    rr(c, x0 + 0.18, -B / 2 + 0.42, d - 0.36, B - 0.84, 0.2, '#e6e8ea', 'rgba(0,0,0,.3)');
    linie(c, [[x0 + 0.3, B / 2 - 0.18], [e - 0.3, B / 2 - 0.18]], '#e7e2d2', 0.22);
    kiste(c, x0 + 0.45, -0.55, 1.0, 1.1, '#d0d4d8'); kreis(c, x0 + 2.4, 0, 0.62, '#cfd4d8', '#555', 0.05); kreis(c, x0 + 2.34, -0.05, 0.42, '#eef0f2'); linie(c, [[x0 + 2.4, 0], [x0 + 2.85, 0.25]], '#333', 0.05); kreis(c, x0 + 2.85, 0.25, 0.08, '#333');
    kiste(c, x0 + 3.5, -0.55, 0.9, 1.1, '#d0d4d8');
    for (const [u, y] of [[e - 0.5, -0.55], [e - 0.9, 0.5], [e - 1.6, -0.2], [x0 + 3.2, 0.55]]) { linie(c, [[u, y], [u - 0.7, y - 0.12]], '#15171a', 0.035); kreis(c, u, y, 0.08, '#222'); }
    R.dachX = x0 + d * 0.83; R.dachB = 1.2; R.grund = '#e6e8ea';
  } else if (typ === 'GKW' || typ === 'MZGW' || typ === 'BTLKW' || typ === 'GWLOG') {
    const thw = F.art === 'thw', planeF = thw ? '#1d55a8' : F.art === 'rd' ? '#e8eae4' : '#a80d26';
    if (typ === 'GKW') {
      geraeteraum(); leiter(c, x0 + 0.3, -B / 2 + 0.47, d * 0.55, 0.4);
      for (let i = 0; i < 3; i++) linie(c, [[x0 + 0.3, 0.45 + i * 0.13], [x0 + d * 0.5, 0.45 + i * 0.13]], i % 2 ? '#8a6a44' : '#a5815a', 0.11);
      blech(c, x0 + d * 0.6, -B / 2 + 0.36, d * 0.38, B - 0.72, 0.15, planeF);
      rr(c, x0 + 0.5, -0.4, 1.3, 0.75, 0.08, '#5b636c', '#111'); kreis(c, x0 + 1.15, -0.02, 0.2, '#c9ced3', '#222');
      R.grund = F.grund;
    } else {
      const lk = typ === 'MZGW' || typ === 'GWLOG' ? 0.75 : 0;
      blech(c, x0 + lk, -B / 2, d - lk, B, 0.22, planeF);
      for (let u = x0 + lk + 0.5; u < e - 0.2; u += 0.75) { linie(c, [[u, -B / 2 + 0.07], [u, B / 2 - 0.07]], 'rgba(0,0,0,.22)', 0.09); linie(c, [[u - 0.09, -B / 2 + 0.09], [u - 0.09, B / 2 - 0.09]], 'rgba(255,255,255,.22)', 0.07); }
      linie(c, [[x0 + lk + 0.15, 0], [e - 0.15, 0]], 'rgba(255,255,255,.18)', 0.12);
      for (const s of [-1, 1]) for (let u = x0 + lk + 0.3; u < e - 0.1; u += 0.55) kreis(c, u, s * (B / 2 - 0.09), 0.03, '#d9dde0');
      if (lk) { riffel(c, x0, -B / 2 + 0.08, lk - 0.06, B - 0.16, '#9aa1a8'); schraffur(c, x0, -B / 2 + 0.08, 0.14, B - 0.16); }
      if (F.art === 'rd') { streifen(c, 'rd', x0 + lk + 0.2, e - 0.2, B); kreuz(c, x0 + lk + (d - lk) / 2, 0, 0.55, '#e3131b'); R.dachX = x0 + lk + 1.0; R.dachB = 1.2; R.grund = planeF; }
      else { R.dachX = x0 + lk + (d - lk) / 2; R.dachB = d * 0.6; R.grund = planeF; }
    }
  } else if (typ === 'GWSAN') {
    blech(c, x0 + 0.7, -B / 2, d - 0.7, B, 0.07, F.grund); streifen(c, 'rd', x0 + 0.8, e - 0.1, B); rr(c, x0 + 0.85, -B / 2 + 0.34, d - 1.0, B - 0.68, 0.08, ton(F.grund, 0.14), 'rgba(0,0,0,.22)', 0.03); riffel(c, x0, -B / 2 + 0.08, 0.66, B - 0.16, '#9aa1a8'); schraffur(c, x0, -B / 2 + 0.08, 0.1, B - 0.16);
    lichtmast(e - 0.3); leiter(c, x0 + 1.1, -0.72, d - 2.6, 0.32, '#8d949a'); kreis(c, x0 + d * 0.45, 0.32, 0.36, '#fff', '#b9bfc4', 0.03); kreuz(c, x0 + d * 0.45, 0.32, 0.23, '#e3131b');
  } else if (typ === 'ABSCHLEPP') {
    riffel(c, x0, -B / 2 + 0.04, d, B - 0.08, '#8f969d'); for (const s of [-1, 1]) { re(c, x0, s * (B / 2 - 0.1) - 0.08, d, 0.16, F.grund); linie(c, [[x0 + 0.3, s * 0.62], [e - 0.6, s * 0.62]], '#5a6168', 0.3); } kreis(c, e - 0.35, 0, 0.26, '#4a5057', '#111'); linie(c, [[e - 0.4, 0], [x0 + 1.2, 0]], '#2b2e33', 0.05); schraffur(c, x0, -B / 2 + 0.05, 0.12, B - 0.1, '#d8141c', '#fff');
  } else if (typ === 'BAUHOF') {
    riffel(c, x0, -B / 2, d, B, '#7d6a4a'); rr(c, x0 + 0.1, -B / 2 + 0.1, d - 0.2, B - 0.2, 0.05, null, F.grund, 0.14); for (let i = 0; i < 3; i++) schraffur(c, x0 + 0.4, -0.75 + i * 0.32, 1.9, 0.2, '#d8141c', '#fff'); for (let i = 0; i < 5; i++) kreis(c, e - 0.6, -0.8 + i * 0.4, 0.17, '#ff5a0e', '#fff', 0.05); oval(c, x0 + 1.4, 0.55, 0.8, 0.32, '#c9b07a');
  } else if (typ === 'NEA') {
    riffel(c, x0, -B / 2, d, B, '#8f969d'); blech(c, x0 + 0.25, -B / 2 + 0.12, d - 0.5, B - 0.24, 0.12, F.grund);
    for (const u of [x0 + 1.0, x0 + 2.2]) { kreis(c, u, 0, 0.5, '#1c2630', '#c9ced3', 0.07); for (let i = 0; i < 6; i++) linie(c, [[u, 0], [u + Math.cos(i * 1.047) * 0.42, Math.sin(i * 1.047) * 0.42]], '#77808a', 0.11); kreis(c, u, 0, 0.11, '#c9ced3'); }
    for (let u = x0 + 3.0; u < e - 1.1; u += 0.16) linie(c, [[u, -0.7], [u, 0.7]], '#0b2450', 0.07);
    kreis(c, e - 0.7, -0.45, 0.2, '#555b61', '#111'); kreis(c, e - 0.7, -0.45, 0.1, '#111'); kiste(c, e - 0.95, 0.15, 0.55, 0.55, '#f2d21b'); schrift(c, '⚡', e - 0.68, 0.43, 0.45, '#111');
      } else if (typ === 'LMK') {
    geraeteraum();
    linie(c, [[x0 + 0.6, 0], [e - 0.5, 0]], '#c9ced3', 0.34); linie(c, [[x0 + 0.6, 0], [e - 0.5, 0]], '#7b848e', 0.12);
    rr(c, x0 + 0.25, -0.85, 0.75, 1.7, 0.1, '#3a3f45', '#111');
    for (let i = 0; i < 4; i++) for (let j = 0; j < 2; j++) rr(c, x0 + 0.31 + j * 0.34, -0.79 + i * 0.41, 0.29, 0.35, 0.08, '#fdf3c4', '#8a8a6a', 0.02);
    kreis(c, e - 0.5, 0, 0.3, '#5b636c', '#111');
  } else { geraeteraum(); kiste(c, x0 + 0.5, -0.55, 1.2, 1.1, '#c3c9ce'); }
  heckwarn(c, x0, B); ruecklicht(c, x0 - 0.02, B); scheinwerfer(c, v + 0.01, B);
  if (F.art !== 'ext') { blitzer(c, x0 + 0.3, -B / 2 + 0.24, L, -1); blitzer(c, x0 + 0.3, B / 2 - 0.24, L, 1); blitzer(c, v - 0.02, -0.5, L, -1); blitzer(c, v - 0.02, 0.5, L, 1); }
  else { rr(c, v - 0.75, -0.6, 0.22, 1.2, 0.08, '#ffae12', '#7a4a00', 0.03); L.push({ x: v - 0.64, y: -0.4, s: -1 }, { x: v - 0.64, y: 0.4, s: 1 }); }
  return R;
}

function maleDlk(c, typ, F, L_, B, L) {
  const h = -L_ / 2, v = L_ / 2, x1 = v - 1.8;
  raeder(c, [h + 1.7, v - 1.3], B, 1.2); spiegel(c, v - 0.45, B, true);
  fahrerhaus(c, x1, v, B, F, L);
  aufbau(c, h + 0.4, x1 - 0.12, B, F);
  // Abstützungskästen (eingefahren)
  for (const x of [h + 0.55, x1 - 0.75]) for (const s of [-1, 1]) schraffur(c, x, s < 0 ? -B / 2 : B / 2 - 0.16, 0.55, 0.16, '#d8141c', '#fff', 0.09);
  const dx = h + 2.0;
  kreis(c, dx + 0.1, 0.1, 0.95, 'rgba(0,0,0,.3)'); kreis(c, dx, 0, 0.95, '#4a5057', '#111', 0.05); kreis(c, dx, 0, 0.72, '#6d747c', '#222');
  // Leiterpaket über das Fahrerhaus
  const l0 = h + 1.0, l1 = v + 0.25;
  re(c, l0 + 0.2, -0.3, l1 - l0, 0.94, 'rgba(0,0,0,.24)');
  leiter(c, l0, -0.5, l1 - l0, 1.0, '#8d959d');
  leiter(c, l0 + 0.25, -0.38, l1 - l0 - 0.45, 0.76, '#b9c0c6');
  leiter(c, l0 + 0.5, -0.27, l1 - l0 - 0.9, 0.54, '#e1e5e8');
  rr(c, dx - 0.5, -0.66, 0.8, 0.2, 0.05, '#c8102e', '#222'); rr(c, dx + 0.1, 0.5, 0.45, 0.45, 0.08, '#2b2f34', '#000'); // Bedienstand
  // Korb am Heck
  rr(c, h - 0.45, -0.72, 1.05, 1.44, 0.12, '#cfd4d9', '#222', 0.06); riffel(c, h - 0.3, -0.56, 0.74, 1.12, '#98a0a8');
  linie(c, [[h - 0.45, -0.72], [h - 0.45, 0.72]], '#e3131b', 0.1);
  for (const s of [-1, 1]) kreis(c, h - 0.3, s * 0.58, 0.09, '#fdf3c4', '#333', 0.02);
  scheinwerfer(c, v + 0.01, B); ruecklicht(c, h + 0.38, B);
  blitzer(c, h + 0.6, -B / 2 + 0.3, L, -1); blitzer(c, h + 0.6, B / 2 - 0.3, L, 1);
  return { dachX: x1 + 0.55, dachB: 0.95, labelY: 0.78, grund: F.grund };
}

function maleKran(c, typ, T, F, L) {
  const h = -T.l / 2, v = T.l / 2, B = T.b; for (const x of [h + 1.6, h + 3, v - 4.4, v - 2.2]) for (const s of [-1, 1]) rr(c, x - 0.55, s * (B / 2 - 0.12) - 0.2, 1.1, 0.4, 0.12, '#141518');
  blech(c, h, -B / 2, T.l - 2, B, 0.15, F.grund); rr(c, h + 0.4, -B / 2 + 0.2, T.l - 3.2, B - 0.4, 0.05, ton(F.grund, 0.08), 'rgba(0,0,0,.35)'); fahrerhaus(c, v - 2.4, v, B, F, L);
  for (const x of [h + 0.7, v - 3.6]) for (const s of [-1, 1]) rr(c, x, s * (B / 2 - 0.1) - 0.17, 0.7, 0.34, 0.05, '#e8b51c', '#5c4500', 0.03);
  kreis(c, h + 3.4, 0, 1.12, '#8f1020', '#2a0308', 0.06); rr(c, h + 1.2, -1.05, 2.6, 2.1, 0.15, '#b5121f', '#3a0308', 0.05); rr(c, h + 2.9, 0.42, 1.5, 0.72, 0.1, '#23343d', '#0c1418', 0.04); rr(c, h + 3, -0.36, T.l - 3.4, 0.7, 0.06, '#f4c51d', '#6c5200', 0.05); rr(c, h + 6.4, -0.27, T.l - 6.2, 0.52, 0.05, '#ffd94a', '#6c5200', 0.04); kreis(c, v + 0.15, 0, 0.24, '#33373d', '#000', 0.03);
  heckwarn(c, h, B); ruecklicht(c, h - 0.02, B); scheinwerfer(c, v + 0.01, B); blitzer(c, v - 1.2, -0.9, L, -1); blitzer(c, v - 1.2, 0.9, L, 1);
  return { dachX: h + 1.7, dachB: 1.2, grund: F.grund, text: 'KRAN' };
}
function maleWlf(c, typ, F, L_, B, L) {
  const h = -L_ / 2, v = L_ / 2, x1 = v - 2.35;
  raeder(c, [h + 1.3, h + 2.55, v - 1.2], B, 1.18); spiegel(c, v - 0.45, B, true);
  // Rahmen mit Hakenarm
  for (const s of [-1, 1]) re(c, h + 0.1, s * 0.55 - 0.11, x1 - h, 0.22, '#1d1f22');
  fahrerhaus(c, x1, v, B, F, L);
  const x0 = h + 0.05, e = x1 - 0.5, d = e - x0, log = typ === 'WLF_LOG';
  linie(c, [[e - 0.1, 0], [x1 - 0.05, 0]], '#e8b51c', 0.3); linie(c, [[e - 0.05, -0.18], [e + 0.12, 0], [e - 0.05, 0.18]], '#c9ced3', 0.09);
  if (typ === 'WLF_LEER') { linie(c, [[x0 + 0.4, 0], [e - 0.4, 0]], '#2b2f34', 0.16); for (const x of [x0 + 0.3, x0 + 2.1]) re(c, x, -0.7, 0.2, 1.4, '#3a3f45'); kreis(c, x0 + 0.15, -0.42, 0.13, '#c9ced3', '#222'); kreis(c, x0 + 0.15, 0.42, 0.13, '#c9ced3', '#222'); }
  else behaelter(c, log, x0, d, B);
  heckwarn(c, x0, B); ruecklicht(c, h - 0.02, B); scheinwerfer(c, v + 0.01, B);
  blitzer(c, v - 0.09, -0.34, L, -1); blitzer(c, v - 0.09, 0.34, L, 1); if (typ !== 'WLF_LEER') { blitzer(c, x0 + 0.34, -B / 2 + 0.2, L, -1); blitzer(c, x0 + 0.34, B / 2 - 0.2, L, 1); }
  return { dachX: x1 + 0.7, dachB: 1.0, grund: F.grund, text: 'WLF' };
}
/** Abrollbehälter: auf dem Fahrgestell oder am Boden abgesetzt */
function behaelter(c, log, x0, d, B) {
  const e = x0 + d, g = log ? '#9d1426' : '#c8102e';
  rr(c, x0 + 0.08, -B / 2 + 0.1, d, B, 0.08, 'rgba(0,0,0,.3)');
  blech(c, x0, -B / 2, d, B, 0.1, g);
  rr(c, x0 + 0.14, -B / 2 + 0.16, d - 0.28, B - 0.32, 0.05, ton(g, 0.1), 'rgba(0,0,0,.35)');
  for (let u = x0 + 0.55; u < e - 0.3; u += 0.55) linie(c, [[u, -B / 2 + 0.2], [u, B / 2 - 0.2]], 'rgba(0,0,0,.18)', 0.09);
  for (const x of [x0 + 0.04, e - 0.2]) for (const y of [-B / 2 + 0.04, B / 2 - 0.2]) re(c, x, y, 0.16, 0.16, '#c9ced3');
  rr(c, x0 + 0.6, -0.55, d - 1.2, 1.1, 0.1, '#f4f1e6', '#222', 0.05);
  if (log) { schraffur(c, x0 + 0.6, 0.36, d - 1.2, 0.19, '#111', '#f7e417', 0.12); schrift(c, 'AB-Log', x0 + d / 2, -0.09, 0.66, '#9d1426', d - 1.5); }
  else { kreuz(c, x0 + 1.05, 0, 0.3, '#e3131b'); schrift(c, 'AB-MANV', x0 + d / 2 + 0.35, 0, 0.66, '#9d1426', d - 2.1); }
}

function maleFkh(c, typ, F, L_, B, L) {
  const v = L_ / 2, h = -L_ / 2, zl = L_ * 0.55, z0 = v - zl;
  // Zugfahrzeug
  c.save(); c.translate((v + z0) / 2, 0); const R = maleBus(c, 'MTWSAN', F, zl, B * 0.92, L); c.restore();
  for (const q of L) q.x += (v + z0) / 2;
  // Deichsel und Anhänger
  const a = h, e = z0 - 0.75, d = e - a;
  linie(c, [[e, -0.55], [z0, 0]], '#2b2f34', 0.1); linie(c, [[e, 0.55], [z0, 0]], '#2b2f34', 0.1); kreis(c, z0 - 0.05, 0, 0.09, '#c9ced3');
  raeder(c, [a + d * 0.45], B * 0.95, 0.95);
  riffel(c, a, -B / 2 + 0.1, d, B - 0.2, '#6f7d55');
  for (const u of [a + 0.55, a + 1.4]) { kreis(c, u, -0.34, 0.37, '#d9dde0', '#444', 0.05); kreis(c, u - 0.05, -0.38, 0.25, '#eef0f2'); linie(c, [[u - 0.13, -0.34], [u + 0.13, -0.34]], '#333', 0.06); }
  rr(c, a + 0.2, 0.18, d * 0.55, 0.6, 0.06, '#b9bfc4', '#333'); for (let i = 0; i < 3; i++) kreis(c, a + 0.45 + i * 0.4, 0.48, 0.14, '#3a3f45', '#111');
  kreis(c, e - 0.35, 0.4, 0.24, '#2b2e33', '#c9ced3', 0.05); kreis(c, e - 0.35, 0.4, 0.11, '#000'); // Kamin
  oval(c, e - 0.65, 0.2, 0.2, 0.14, 'rgba(225,225,225,.35)'); oval(c, e - 0.95, 0.02, 0.28, 0.2, 'rgba(225,225,225,.22)');
  kiste(c, e - 0.75, -0.75, 0.55, 0.45, '#c9ced3'); ruecklicht(c, a - 0.02, B - 0.2);
  return { dachX: R.dachX + (v + z0) / 2, dachB: R.dachB, labelY: R.labelY, grund: R.grund };
}

function maleUtv(c, typ, F, L_, B, L) {
  const h = -L_ / 2, v = L_ / 2;
  for (const x of [h + 0.55, v - 0.55]) for (const s of [-1, 1]) {
    rr(c, x - 0.38, s * (B / 2 - 0.16) - 0.19, 0.76, 0.38, 0.14, '#17181b');
    for (let u = x - 0.28; u < x + 0.3; u += 0.15) linie(c, [[u, s * (B / 2 - 0.28)], [u + 0.07, s * (B / 2 - 0.02)]], '#41444a', 0.045);
  }
  const g = F.art === 'fw' ? '#c8102e' : F.art === 'thw' ? '#17468f' : F.art === 'rd' ? '#d8301f' : '#2c333c';
  blech(c, h + 0.12, -B * 0.3, L_ - 0.22, B * 0.6, 0.18, g);
  blech(c, v - 0.75, -B * 0.38, 0.72, B * 0.76, [0.08, 0.3, 0.3, 0.08], g);
  // Sitz, Lenker
  rr(c, h + 1.55, -0.45, 0.5, 0.42, 0.1, '#26282c'); rr(c, h + 1.55, 0.05, 0.5, 0.42, 0.1, '#26282c');
  linie(c, [[v - 0.85, -0.5], [v - 0.85, -0.1]], '#111', 0.07); kreis(c, v - 0.95, -0.3, 0.17, null, '#111', 0.05);
  // Tragenaufbau hinten
  rr(c, h - 0.02, -0.55, 1.55, 1.1, 0.08, '#b9bfc4', '#333');
  rr(c, h + 0.08, -0.32, 1.36, 0.64, 0.16, '#e8791a', '#5a2c00'); rr(c, h + 1.08, -0.24, 0.3, 0.48, 0.1, '#fff'); for (const u of [h + 0.4, h + 0.8]) re(c, u, -0.32, 0.1, 0.64, '#222');
  // Überrollbügel
  for (const x of [h + 1.5, v - 0.9]) linie(c, [[x, -B / 2 + 0.28], [x, B / 2 - 0.28]], '#2a2d31', 0.09);
  for (const s of [-1, 1]) linie(c, [[h + 1.5, s * (B / 2 - 0.28)], [v - 0.9, s * (B / 2 - 0.28)]], '#2a2d31', 0.09);
  if (F.art === 'rd') kreuz(c, v - 0.36, 0, 0.2, '#fff');
  balken(c, v - 0.9, B * 0.62, L); scheinwerfer(c, v, B * 0.85); ruecklicht(c, h - 0.04, B * 0.6);
  return { dachX: v - 0.36, dachB: 0, labelY: 0.56, grund: g };
}

/** Quad: vier Ballonreifen, weiss-oranger Rumpf, eine Person im Sattel, Rucksack und Blaulicht am Heck */
function maleAtv(c, typ, F, L_, B, L) {
  const h = -L_ / 2, v = L_ / 2, x1 = h + 0.42, x2 = v - 0.42;
  for (const x of [x1, x2]) for (const s of [-1, 1]) { rr(c, x - 0.36, s * (B / 2 - 0.17) - 0.17, 0.72, 0.34, 0.13, '#17181b', '#000', 0.02); for (let u = x - 0.28; u < x + 0.32; u += 0.12) linie(c, [[u, s * (B / 2 - 0.3)], [u + 0.05, s * (B / 2 - 0.03)]], '#44474d', 0.04); }
  linie(c, [[x1, -B / 2 + 0.3], [x1, B / 2 - 0.3]], '#2a2d31', 0.09); linie(c, [[x2, -B / 2 + 0.3], [x2, B / 2 - 0.3]], '#2a2d31', 0.09); rr(c, x1 + 0.3, -B / 2 + 0.2, x2 - x1 - 0.6, B - 0.4, 0.06, '#2b2e33');
  for (const x of [x1, x2]) for (const s of [-1, 1]) rr(c, x - 0.3, s < 0 ? -B / 2 + 0.16 : B / 2 - 0.42, 0.62, 0.26, 0.1, '#f4f2ec', '#777', 0.02); for (const s of [-1, 1]) { rr(c, x2 - 0.28, s < 0 ? -B / 2 + 0.2 : B / 2 - 0.3, 0.5, 0.1, 0.04, '#ee5a1c'); rr(c, x1 - 0.2, s < 0 ? -B / 2 + 0.2 : B / 2 - 0.3, 0.42, 0.1, 0.04, '#ee5a1c'); }
  blech(c, h + 0.14, -0.2, L_ - 0.26, 0.4, 0.14, '#f1efe8'); rr(c, v - 0.52, -0.24, 0.42, 0.48, 0.1, '#ee5a1c', '#7a2a08', 0.02); for (let u = v - 0.36; u < v - 0.04; u += 0.09) linie(c, [[u, -0.27], [u, 0.27]], '#1c1e21', 0.03);
  rr(c, h + 0.62, -0.17, 0.78, 0.34, 0.12, '#1f2125'); linie(c, [[v - 0.78, -0.4], [v - 0.7, 0], [v - 0.78, 0.4]], '#111', 0.06);
  /* Fahrer mit Helm, Rucksack mit Leuchtstreifen, Blaulichtstab */
  oval(c, h + 1.02, 0, 0.2, 0.3, '#e8472a'); for (const s of [-1, 1]) linie(c, [[h + 1.06, s * 0.24], [v - 0.8, s * 0.36]], '#e8472a', 0.13); re(c, h + 0.94, -0.28, 0.05, 0.56, '#f2f5ee'); kreis(c, h + 1.06, 0, 0.15, '#15171a', '#000', 0.02); rr(c, h + 1.12, -0.1, 0.07, 0.2, 0.03, '#6f8796');
  rr(c, h + 0.02, -0.34, 0.5, 0.68, 0.1, '#d3201c', '#3a0503', 0.03); re(c, h + 0.14, -0.34, 0.07, 0.68, '#e9f04a'); kreuz(c, h + 0.36, 0, 0.1, '#fff'); kreis(c, h + 0.06, 0.42, 0.08, '#1f6fe0', '#0a2a60', 0.02); L.push({ x: h + 0.06, y: 0.42, s: 1 });
  scheinwerfer(c, v, B * 0.45); ruecklicht(c, h, B * 0.4); return { dachX: 99, dachB: 0, labelY: 99, grund: '#f1efe8' };
}

function maleHeli(c, typ, F, L_, B, L) {
  const g = typ === 'ITH' ? '#d9362b' : typ === 'RTH' ? '#f2b705' : F.grund;
  // Kufen
  for (const s of [-1, 1]) { linie(c, [[-0.8, s * 1.35], [3.4, s * 1.35], [3.8, s * 1.22]], '#2a2d31', 0.13); linie(c, [[0.2, s * 0.6], [0.2, s * 1.35]], '#4a4e54', 0.09); linie(c, [[2.4, s * 0.6], [2.4, s * 1.35]], '#4a4e54', 0.09); }
  // Heckausleger, Leitwerk
  const t = -L_ * 0.5;
  vieleck(c, [[0, -0.5], [t, -0.14], [t, 0.14], [0, 0.5]], g, 'rgba(0,0,0,.6)');
  linie(c, [[t + 0.2, -0.04], [-0.3, -0.18]], 'rgba(255,255,255,.4)', 0.06);
  rr(c, t + 1.0, -1.15, 0.45, 2.3, 0.12, g, 'rgba(0,0,0,.6)'); for (const s of [-1, 1]) rr(c, t + 0.92, s * 1.1 - 0.09, 0.62, 0.18, 0.06, '#f1f1ec', '#333', 0.02);
  kreis(c, t + 0.05, 0, 0.55, g, '#222', 0.07); kreis(c, t + 0.05, 0, 0.4, '#3a4048'); for (let i = 0; i < 5; i++) linie(c, [[t + 0.05, 0], [t + 0.05 + Math.cos(i * 1.257) * 0.36, Math.sin(i * 1.257) * 0.36]], '#c9ced3', 0.07);
  // Zelle
  const rumpf = () => { c.beginPath(); c.moveTo(-0.9, -0.55); c.bezierCurveTo(0, -1.35, 3.6, -1.35, 4.35, -0.45); c.quadraticCurveTo(4.6, 0, 4.35, 0.45); c.bezierCurveTo(3.6, 1.35, 0, 1.35, -0.9, 0.55); c.closePath(); };
  rumpf(); const gr = c.createLinearGradient(0, -1.1, 0, 1.1); gr.addColorStop(0, ton(g, -0.15)); gr.addColorStop(0.25, ton(g, 0.35)); gr.addColorStop(0.65, g); gr.addColorStop(1, ton(g, -0.4)); c.fillStyle = gr; c.fill(); c.strokeStyle = 'rgba(0,0,0,.7)'; c.lineWidth = 0.05; c.stroke();
  glas(c, [[3.05, -0.93], [3.9, -0.7], [4.34, -0.25], [4.34, 0.25], [3.9, 0.7], [3.05, 0.93], [3.4, 0]]);
  linie(c, [[3.4, 0], [4.45, 0]], g, 0.1);
  for (const s of [-1, 1]) glas(c, [[1.7, s * 0.98], [2.7, s * 0.93], [2.6, s * 0.72], [1.75, s * 0.75]]);
  rr(c, -0.3, -0.55, 2.0, 1.1, 0.4, ton(g, 0.1), 'rgba(0,0,0,.4)'); for (const s of [-1, 1]) kreis(c, -0.35, s * 0.3, 0.15, '#333', '#999');
  kreis(c, 2.35, 0, 0.42, '#fff', '#1b5fc4', 0.05); kreuz(c, 2.35, 0, 0.29, '#e3131b');
  kreis(c, 1, 0, 0.3, '#44494f', '#111'); kreis(c, 1, 0, 0.12, '#c9ced3');
  L.push({ x: t + 0.95, y: 0, s: -1 }, { x: 3.0, y: 0, s: 1 });
  return { dachX: -0.05, dachB: 0.95, labelY: 0, grund: g };
}

const BAUER = { pkw: malePkw, bus: maleBus, reisebus: maleReisebus, koffer: maleKoffer, lkw: maleLkw, dlk: maleDlk, wlf: maleWlf, fwk: maleKran, fkh: maleFkh, utv: maleUtv, atv: maleAtv, heli: maleHeli };

/** Grundsprite ohne Dachkennung samt Zusatzangaben (Lampen, Kennungsplatz) */
function rohbau(typ, T) {
  return merke('fz:' + typ, () => {
    const form = formVon(typ, T), F = lackierung(typ, T), lampen = [];
    const L_ = T.l, B = T.b, vorn = L_ / 2 + RAND, hinten = -L_ / 2 - RAND, breit = Math.max(B / 2 + RAND, form === 'heli' ? 1.8 : 0);
    let info;
    const s = blatt(hinten, -breit, vorn - hinten, breit * 2, PPM_FZ, (c) => { info = BAUER[form](c, typ, F, L_, B, lampen); });
    return { ...s, form, F, lampen, info };
  });
}
/** Dachkennung als eigenes Sprite, damit sie nie auf dem Kopf steht */
function kennung(typ, T, info) {
  return merke('kz:' + typ, () => {
    const hell = /^#(f|e|d|c)/i.test(info.grund), text = info.text || T.kurz;
    const b = info.dachB ? Math.min(Math.max(info.dachB, 0.7), 2.6) : 1.3, gr = info.dachB && info.dachB < 1.2 ? 0.34 : 0.42;
    return blatt(-b / 2 - 0.08, -0.26, b + 0.16, 0.52, PPM_FZ, (c) => {
      c.font = `700 ${gr * 100}px ${SCHRIFT}`; const w = Math.min(b, c.measureText(text).width / 100 + 0.14);
      rr(c, -w / 2, -gr * 0.58, w, gr * 1.16, 0.07, hell ? 'rgba(255,255,255,.75)' : 'rgba(0,0,0,.4)');
      schrift(c, text, 0, 0, gr, hell ? '#15181c' : '#fff', w - 0.08);
    });
  });
}

/** Einmalig vorgerendertes Sprite eines Fahrzeugs: {cv, x, y, b, h} in Metern */
export function fahrzeugSprite(typ, T) {
  return merke('voll:' + typ, () => {
    const s = rohbau(typ, T), k = kennung(typ, T, s.info);
    const voll = blatt(s.x, s.y, s.b, s.h, PPM_FZ, (c) => {
      lege(c, s); c.translate(s.info.dachX, s.info.labelY || 0); lege(c, k);
    });
    return { cv: voll.cv, x: voll.x, y: voll.y, b: voll.b, h: voll.h };
  });
}

/** geöffnete Türen, Geräteräume, Trage, Abstützung: liegt unter dem Fahrzeug */
function offenSprite(typ, T, s) {
  return merke('offen:' + typ, () => {
    const L_ = T.l, B = T.b, h = -L_ / 2, v = L_ / 2, F = s.F, form = s.form;
    const tuer = (c, x, y, l, w) => { c.save(); c.translate(x, y); c.rotate(w); rr(c, -l, -0.07, l, 0.14, 0.05, F.grund, '#111', 0.035); re(c, -l + 0.1, -0.03, l * 0.55, 0.06, '#1d2a35'); c.restore(); };
    const trage = (c, x0) => {
      for (const y of [-0.34, 0.34]) linie(c, [[x0 - 0.12, y], [x0 + 2.05, y]], '#9aa1a8', 0.07);
      for (const u of [x0 + 0.15, x0 + 1.55]) for (const y of [-0.4, 0.4]) rr(c, u - 0.1, y - 0.05, 0.2, 0.1, 0.04, '#17181b');
      rr(c, x0, -0.31, 1.95, 0.62, 0.2, '#e8791a', '#5a2c00'); rr(c, x0 + 0.08, -0.22, 0.38, 0.44, 0.12, '#f7f7f4', '#999', 0.02);
      for (const u of [x0 + 0.75, x0 + 1.3]) re(c, u, -0.31, 0.1, 0.62, '#23262a');
    };
    const geraet = (c, x, s_, w, i) => {
      const y0 = s_ * (B / 2), y = (d) => (s_ < 0 ? y0 - d : y0 + d);
      rr(c, x, Math.min(y0, y(0.66)), w, 0.66, 0.05, '#8b939b', '#2b2f34');
      riffel(c, x + 0.05, Math.min(y(0.05), y(0.6)), w - 0.1, 0.55, '#c3c9ce');
      const a = Math.min(y(0.12), y(0.52));
      if (i % 4 === 0) { kreis(c, x + w * 0.3, a + 0.2, 0.19, '#e9e2cc', '#776a48', 0.05); kreis(c, x + w * 0.72, a + 0.2, 0.19, '#c22a22', '#511', 0.05); }
      else if (i % 4 === 1) { kiste(c, x + 0.12, a, w * 0.4, 0.4, '#e6a11c'); kiste(c, x + w * 0.56, a + 0.04, w * 0.34, 0.33, '#2f6fbd'); }
      else if (i % 4 === 2) { for (let u = x + 0.2; u < x + w - 0.15; u += 0.25) { linie(c, [[u, a], [u, a + 0.4]], '#f2d21b', 0.11); kreis(c, u, a + 0.03, 0.06, '#333'); } }
      else { kiste(c, x + 0.1, a, w - 0.2, 0.18, '#c8102e'); linie(c, [[x + 0.15, a + 0.3], [x + w - 0.15, a + 0.34]], '#5a4030', 0.08); kreis(c, x + w - 0.2, a + 0.33, 0.09, '#333'); }
    };
    return blatt(h - 2.9, -B / 2 - 2.4, L_ + 4, B + 4.8, PPM_FZ, (c) => {
      const med = F.art === 'rd' && (form === 'koffer' || form === 'bus') && T.platz > 0, leitet = T.kann.includes('fuehrung') && form !== 'lkw';
      if (form === 'heli') { for (const s_ of [-1, 1]) rr(c, 0.1, s_ < 0 ? -1.8 : 1.0, 1.2, 0.8, 0.1, F.art === 'rd' ? ton(s.info.grund, -0.15) : F.grund, '#222'); trage(c, -3.0); return; }
      if (form === 'atv') return; if (form === 'utv') { trage(c, h - 1.9); return; }
      // Fahrertüren
      const tx = form === 'pkw' ? v - 1.35 : form === 'bus' || form === 'reisebus' ? v - 0.9 : v - 0.55;
      const tm = form === 'fkh' ? v - 0.9 : tx;
      for (const s_ of [-1, 1]) tuer(c, tm, s_ * (B / 2 - 0.05), 0.95, -s_ * 0.95);
      if (form === 'pkw' && !leitet) {
        for (const s_ of [-1, 1]) tuer(c, v - 2.45, s_ * (B / 2 - 0.05), 0.85, -s_ * 0.8);
        rr(c, h - 0.85, -0.72, 0.9, 1.44, 0.08, '#8b939b', '#2b2f34'); kiste(c, h - 0.75, -0.6, 0.6, 0.55, F.art === 'rd' ? '#d8301f' : F.art === 'pol' ? '#22262b' : '#c3c9ce'); kiste(c, h - 0.75, 0.05, 0.6, 0.55, F.art === 'rd' ? '#1b5fc4' : F.art === 'pol' ? '#ff6a1a' : '#e6a11c');
      } else if (leitet) {
        /* Fuehrungsfahrzeug: Heckklappe offen, Auszug mit Funk und Lagekarte, Markise mit Stehtisch, keine Trage */
        rr(c, h - 0.95, -B / 2 + 0.12, 1.0, B - 0.24, 0.06, F.grund, '#111', 0.035); rr(c, h - 1.75, -0.74, 1.5, 1.48, 0.05, '#7b858b', '#2b2f34'); rr(c, h - 1.68, -0.66, 0.92, 1.32, 0.03, '#eef3e8', '#8a9', 0.02); linie(c, [[h - 1.6, 0.4], [h - 1.2, -0.05], [h - 0.85, 0.2]], '#6fa3c4', 0.06); linie(c, [[h - 1.62, -0.5], [h - 0.9, 0.5]], '#c0a25a', 0.05); re(c, h - 1.35, -0.3, 0.14, 0.1, '#c8102e'); re(c, h - 1.1, 0.3, 0.14, 0.1, '#1b5fc4'); kiste(c, h - 0.68, -0.6, 0.34, 0.5, '#23272b'); kiste(c, h - 0.68, 0.05, 0.34, 0.5, '#23272b'); for (const y of [-0.45, -0.3, 0.2, 0.35]) kreis(c, h - 0.5, y, 0.05, '#58d06d');
        if (form === 'bus') { const y = B / 2; rr(c, -1.9, y, 3.0, 2.0, 0.05, F.art === 'rd' ? 'rgba(236,232,220,.94)' : 'rgba(200,28,46,.9)', 'rgba(0,0,0,.5)', 0.035); for (let i = 0; i < 5; i++) re(c, -1.8 + i * 0.6, y + 0.03, 0.28, 1.94, 'rgba(255,255,255,.55)'); for (const x of [-1.85, 1.05]) kreis(c, x, y + 1.95, 0.07, '#333'); rr(c, -1.35, y + 1.35, 1.5, 0.75, 0.05, '#8b939b', '#2b2f34'); rr(c, -1.25, y + 1.42, 0.62, 0.42, 0.03, '#15181c'); re(c, -1.2, y + 1.46, 0.52, 0.3, '#8cc4e8'); re(c, -0.5, y + 1.45, 0.5, 0.5, '#fff'); kreis(c, 0.05, y + 1.55, 0.07, '#5b3a22', '#fff', 0.03); }
      } else if (med) {
        for (const s_ of [-1, 1]) tuer(c, h + 0.05, s_ * (B / 2 - 0.05), B / 2 - 0.05, -s_ * 0.42);
        rr(c, h - 0.45, -0.62, 0.5, 1.24, 0.04, '#aab1b7', '#333');
        trage(c, h - 2.15);
        rr(c, v - 3.4, B / 2, 1.1, 0.42, 0.05, '#9aa1a8', '#333'); tuer(c, v - 2.3, B / 2 + 0.06, 1.0, 0.16);
      } else if (form === 'bus' || form === 'reisebus') {
        for (const s_ of [-1, 1]) tuer(c, h + 0.05, s_ * (B / 2 - 0.05), B / 2 - 0.05, -s_ * 0.35);
        rr(c, h - 0.55, -0.7, 0.6, 1.4, 0.04, '#8b939b', '#333'); kiste(c, h - 0.45, -0.55, 0.4, 0.5, '#c3c9ce'); kiste(c, h - 0.45, 0.05, 0.4, 0.5, '#e6a11c');
        rr(c, -0.6, B / 2, 1.2, 0.5, 0.05, '#9aa1a8', '#333'); rr(c, -0.5, B / 2 + 0.08, 1.0, 0.34, 0.05, '#2b2f34');
      } else if (form === 'wlf') {
        for (const s_ of [-1, 1]) { tuer(c, h + 0.1, s_ * (B / 2 - 0.05), B / 2, -s_ * 0.3); geraet(c, h + 0.8, s_, 1.6, s_ < 0 ? 1 : 0); geraet(c, h + 2.8, s_, 1.6, s_ < 0 ? 2 : 3); }
        riffel(c, h - 1.5, -B / 2 + 0.2, 1.55, B - 0.4);
      } else {
        const x0 = form === 'fkh' ? h + 0.1 : h + (form === 'dlk' ? 0.6 : 0.2), e = form === 'fkh' ? h + L_ * 0.4 : v - (['HLF20', 'LF20', 'LF10', 'GKW', 'MZGW'].includes(typ) ? 3.2 : typ === 'TSFW' ? 2.9 : 1.75) - 0.2;
        const n = Math.max(1, Math.round((e - x0) / 1.5)), w = (e - x0) / n;
        for (let i = 0; i < n; i++) for (const s_ of [-1, 1]) geraet(c, x0 + i * w + 0.04, s_, w - 0.08, i * 2 + (s_ > 0 ? 1 : 0));
        if (form !== 'dlk' && form !== 'fkh') { rr(c, h - 0.6, -0.8, 0.65, 1.6, 0.05, '#8b939b', '#333'); kiste(c, h - 0.52, -0.66, 0.42, 0.6, '#2b2f34'); kreis(c, h - 0.31, -0.36, 0.14, '#c22a22'); kiste(c, h - 0.52, 0.06, 0.42, 0.6, '#d0d4d8'); }
      }
      if (form === 'dlk') for (const x of [h + 0.85, v - 2.95]) for (const s_ of [-1, 1]) {
        linie(c, [[x, s_ * (B / 2 - 0.2)], [x, s_ * (B / 2 + 1.35)]], '#2b2f34', 0.34); linie(c, [[x, s_ * (B / 2)], [x, s_ * (B / 2 + 1.3)]], '#c9ced3', 0.2);
        schraffur(c, x - 0.12, s_ * (B / 2 + 0.55) - 0.2, 0.24, 0.4, '#d8141c', '#fff', 0.08);
        rr(c, x - 0.34, s_ * (B / 2 + 1.4) - 0.34, 0.68, 0.68, 0.1, '#4a4f55', '#111'); kreis(c, x, s_ * (B / 2 + 1.4), 0.17, '#c9ced3', '#333');
      }
    });
  });
}

const kegel = () => merke('kegel', () => blatt(0, -5, 14, 10, 20, (c) => {
  const g = c.createRadialGradient(0, 0, 0.3, 0, 0, 14);
  g.addColorStop(0, 'rgba(255,240,190,.75)'); g.addColorStop(0.5, 'rgba(255,235,180,.25)'); g.addColorStop(1, 'rgba(255,235,180,0)');
  vieleck(c, [[0, -0.25], [14, -4.6], [14, 4.6], [0, 0.25]], g);
}));
const rotorscheibe = () => merke('rotor', () => blatt(-5.6, -5.6, 11.2, 11.2, 24, (c) => {
  const g = c.createRadialGradient(0, 0, 0.5, 0, 0, 5.4);
  g.addColorStop(0, 'rgba(50,50,55,.05)'); g.addColorStop(0.85, 'rgba(50,50,55,.17)'); g.addColorStop(0.96, 'rgba(50,50,55,.26)'); g.addColorStop(1, 'rgba(50,50,55,0)');
  kreis(c, 0, 0, 5.4, g);
}));
function rotorblaetter(c, a, alpha) {
  c.save(); c.translate(1, 0); c.rotate(a); c.globalAlpha = alpha;
  for (let i = 0; i < 4; i++) { c.rotate(TAU / 4); rr(c, 0.3, -0.11, 5.1, 0.22, 0.08, '#2b2e33'); re(c, 4.85, -0.11, 0.45, 0.22, '#f2f2ee'); }
  c.restore(); c.globalAlpha = 1;
}

/** LED-Doppelblitz links und rechts, hart an und aus, je Fahrzeug versetzt. p: Phase, l und r: Helligkeit 0 bis 1 */
export function blitzPhase(f, zeit) { const saat = typeof f.id === 'number' ? f.id : texthash(String(f.id ?? f.typ)), p0 = (hash(saat) % 1000) / 1000, p = (zeit * 1.5 + p0) % 1, hell = (a) => { for (const o of [a, a + 0.13]) { const d = p - o; if (d >= 0 && d < 0.07) return 1; } return 0; }; return { p: p0, l: hell(0), r: hell(0.5) }; }
/** Zeichnet ein Fahrzeug; der Kontext ist bereits auf f verschoben und um f.w gedreht. */
export function maleFahrzeug(c, f, T, zeit = 0, o = {}) {
  const roh = rohbau(f.typ, T), z = o.z ?? 20, nah = z >= 4;
  const L_ = T.l, B = T.b, h = -L_ / 2, v = L_ / 2, w = f.w || 0, co = Math.cos(w), si = Math.sin(w);
  const dunkel = o.dunkel || 0, heli = roh.form === 'heli';
  const saat = typeof f.id === 'number' ? f.id : texthash(String(f.id ?? f.typ));
  const phase = (hash(saat) % 1000) / 1000;
  // Schatten: Richtung in Weltkoordinaten fest (unten rechts)
  const sx = heli && o.fahrt ? 4.5 : 0.4, sy = heli && o.fahrt ? 5.5 : 0.55;
  const lx = sx * co + sy * si, ly = -sx * si + sy * co;
  if (heli) {
    oval(c, lx + 1, ly, L_ * 0.24, 1.15, `rgba(0,0,0,${o.fahrt ? 0.16 : 0.26})`); oval(c, lx - L_ * 0.28, ly, L_ * 0.24, 0.2, `rgba(0,0,0,${o.fahrt ? 0.14 : 0.22})`);
    if (o.fahrt) { c.globalAlpha = 0.35; c.drawImage(rotorscheibe().cv, lx + 1 - 5.6, ly - 5.6, 11.2, 11.2); c.globalAlpha = 1; }
  } else {
    rr(c, h + lx - 0.08, -B / 2 + ly - 0.08, L_ + 0.16, B + 0.16, 0.6, 'rgba(0,0,0,.14)');
    rr(c, h + lx * 0.75 + 0.05, -B / 2 + ly * 0.75 + 0.05, L_ - 0.1, B - 0.1, 0.4, 'rgba(0,0,0,.22)');
  }
  if (dunkel > 0.15 && (o.fahrt || o.blau) && !heli) {
    c.save(); c.globalCompositeOperation = 'lighter'; c.globalAlpha = Math.min(1, dunkel) * 0.55;
    for (const s of [-1, 1]) c.drawImage(kegel().cv, v - 0.1, s * (B / 2 - 0.4) - 5, 14, 10);
    c.restore();
  }
  if (o.offen && nah) lege(c, offenSprite(f.typ, T, roh));
  // Verkleinerungsstufe nach Gerätepixeln je Meter (inkl. devicePixelRatio)
  const m = c.getTransform(), px = Math.hypot(m.a, m.b);
  lege(c, px < 9 ? klein('fzk:' + f.typ, roh, 0.25) : px < 27 ? klein('fzm:' + f.typ, roh, 0.5) : roh);

  if (heli) {
    if (o.fahrt) { c.drawImage(rotorscheibe().cv, 1 - 5.6, -5.6, 11.2, 11.2); const a = zeit * 23 + phase * TAU; rotorblaetter(c, a - 0.3, 0.12); rotorblaetter(c, a - 0.15, 0.25); rotorblaetter(c, a, 0.55); }
    else rotorblaetter(c, 0.62 + phase * 0.5, 1);
    kreis(c, 1, 0, 0.2, '#c9ced3', '#222');
  }
  if (z >= 6) {
    const k = kennung(f.typ, T, roh.info);
    c.save(); c.translate(roh.info.dachX, roh.info.labelY || 0); if (co < -0.01) c.rotate(Math.PI); lege(c, k); c.restore();
  }
  if (o.bremst || (dunkel > 0.3 && o.fahrt && !heli)) {
    const rot = glimmen('rot', 255, 30, 20), r = o.bremst ? 0.75 : 0.35, x = roh.form === 'fkh' ? h : h + 0.02;
    for (const s of [-1, 1]) { re(c, x - 0.04, s * (B / 2 - 0.22) - 0.14, 0.13, 0.28, o.bremst ? '#ff2a1c' : '#c4121a'); c.save(); c.globalCompositeOperation = 'lighter'; licht(c, rot, x - 0.1, s * (B / 2 - 0.22), r); c.restore(); }
  }
  if (dunkel > 0.15 && !heli && (o.fahrt || o.blau)) {
    c.save(); c.globalCompositeOperation = 'lighter'; c.globalAlpha = Math.min(1, dunkel);
    const ws = glimmen('warm', 255, 244, 205); for (const s of [-1, 1]) licht(c, ws, v - 0.05, s * (B / 2 - 0.34), 0.55);
    c.restore();
  }
  if (o.signal === 1 && !o.defekt && (zeit * 1.4 + phase) % 1 < 0.5) { const am = glimmen('amber', 255, 170, 20); for (const x of [h + 0.1, v - 0.15]) for (const s of [-1, 1]) { kreis(c, x, s * (B / 2 - 0.12), 0.1, '#ffae12'); licht(c, am, x, s * (B / 2 - 0.1), 0.8); } }
  if (o.signal === 3 && o.blau && z > 3) { const k = (zeit * 1.3) % 1; c.strokeStyle = `rgba(27,95,196,${0.5 * (1 - k)})`; c.lineWidth = 0.12; for (const q of [0.5, 1.1]) { c.beginPath(); c.arc(v, 0, 0.9 + q + k * 1.6, -0.6, 0.6); c.stroke(); } }
  if ((o.blau || (o.gelb && o.signal)) && !o.defekt) {
    const p = (zeit * 1.5 + phase) % 1, an = (a) => (p >= a && p < a + 0.07) || (p >= a + 0.13 && p < a + 0.2);
    const links = an(0), rechts = an(0.5);
    const gl = o.gelb ? glimmen('amber', 255, 170, 20) : glimmen('blau', 50, 130, 255), kern = o.gelb ? glimmen('warm', 255, 244, 205) : glimmen('kern', 190, 225, 255);
    c.save(); c.globalCompositeOperation = 'lighter';
    let ersterL = true, ersterR = true;
    for (const q of roh.lampen) {
      if (q.s < 0 ? !links : !rechts) continue;
      const haupt = q.s < 0 ? ersterL : ersterR; if (q.s < 0) ersterL = false; else ersterR = false;
      if (haupt) { c.globalAlpha = 0.5 + 0.1 * dunkel; licht(c, gl, q.x, q.y, 3.2 + 0.8 * dunkel); c.globalAlpha = 1; if (!o.gelb) { rr(c, q.x - 0.13, q.y - 0.3, 0.26, 0.6, 0.06, 'rgba(120,185,255,.9)'); rr(c, q.x - 0.06, q.y - 0.24, 0.12, 0.48, 0.04, '#fff'); } }
      licht(c, gl, q.x, q.y, 1.25); licht(c, kern, q.x, q.y, 0.5);
    }
    c.restore();
  }
  if (o.leitet) { const x = roh.info.dachX - 0.75; c.save(); c.globalCompositeOperation = 'lighter'; licht(c, glimmen('rot', 255, 30, 20), x, 0, 1.1 + 0.25 * Math.sin(zeit * 4)); c.restore(); kreis(c, x, 0, 0.15, '#ff2a1c', '#5a0a08'); } // ruhendes rotes Licht kennzeichnet die Einsatzleitung
  if (o.defekt) {
    if ((zeit * 1.4) % 1 < 0.5) { const am = glimmen('amber', 255, 170, 20); for (const x of [h + 0.1, v - 0.1]) for (const s of [-1, 1]) { kreis(c, x, s * (B / 2 - 0.1), 0.13, '#ffae12'); licht(c, am, x, s * (B / 2 - 0.1), 0.9); } }
    linie(c, [[-1, -1], [1, 1]], '#fff', 0.5); linie(c, [[1, -1], [-1, 1]], '#fff', 0.5); linie(c, [[-1, -1], [1, 1]], '#c8102e', 0.3); linie(c, [[1, -1], [-1, 1]], '#c8102e', 0.3);
  }
}

/* ---------- Personen ---------- */
const FIGUR = {
  fw: { jacke: '#1c2745', hose: '#1a2038', helm: '#e9f0a6', reflex: ['#f2d81c', '#dfe6ea'], schuh: '#16171a' },
  san: { jacke: '#e2471f', hose: '#c23a1c', helm: '#f6f6f2', reflex: ['#eef2f4', '#e9ee3a'], schuh: '#1b1c20', sack: '#c4161c' },
  arzt: { jacke: '#e2471f', hose: '#2b3350', helm: '#ffffff', reflex: ['#eef2f4', '#e9ee3a'], schuh: '#1b1c20', sack: '#1b5fc4', schild: '#ff9a1f' },
  fuehr: { jacke: '#1c2745', hose: '#1a2038', helm: '#ffffff', reflex: ['#ffffff'], weste: '#f6d21b', schuh: '#16171a' },
  fuehrrot: { jacke: '#1c2745', hose: '#1a2038', helm: '#ffffff', reflex: ['#ffffff'], weste: '#d9141f', schuh: '#16171a' },
  thw: { jacke: '#1d4aa3', hose: '#173a80', helm: '#ffd21a', reflex: ['#dfe6ea', '#e9ee3a'], schuh: '#16171a' },
  pol: { jacke: '#1a2a52', hose: '#141f3d', muetze: '#f7f8fa', reflex: ['#aeb9c6'], schuh: '#101114' },
  sek: { jacke: '#262a30', hose: '#1d2025', helm: '#2f353c', reflex: [], weste: '#14161a', schuh: '#0c0d0f' },
  sanpf: { jacke: '#e2471f', hose: '#c23a1c', helm: '#f6f6f2', reflex: ['#eef2f4', '#e9ee3a'], schuh: '#1b1c20', hand: '#2f6fd0' },
  arztpf: { jacke: '#e2471f', hose: '#2b3350', helm: '#ffffff', reflex: ['#eef2f4', '#e9ee3a'], schuh: '#1b1c20', schild: '#ff9a1f', hand: '#2f6fd0' },
  psa: { jacke: '#f4f6f8', hose: '#e8ecef', haube: '#fbfcfd', reflex: [], schuh: '#c9d6e2', hand: '#2f6fd0' },
  ordner: { jacke: '#2a2d33', hose: '#22252a', reflex: ['#e8eef0'], weste: '#ff7a1a', schuh: '#16171a' },
  ext: { jacke: '#3b4a5a', hose: '#2b3138', reflex: ['#e8eef0'], weste: '#ff8a1f', schuh: '#24201c' },
  cbrn: { jacke: '#e6d51f', hose: '#cdbd10', haube: '#f0e02c', reflex: [], schuh: '#2a4a2a' },
  wr: { jacke: '#e2471f', hose: '#1d2530', helm: '#ffd21a', reflex: ['#eef2f4'], weste: '#ffd21a', schuh: '#16171a' },
  hund: { jacke: '#e2471f', hose: '#2b3350', reflex: ['#eef2f4'], schuh: '#3a2c1f' },
  bt: { jacke: '#2e5c33', hose: '#2b3040', reflex: ['#e8eef0'], weste: '#4c9a3f', schuh: '#24201c' },
  psnv: { jacke: '#3a3f4c', hose: '#2b3040', reflex: ['#e8e0f2'], weste: '#8a46b8', schuh: '#24201c' },
  kueche: { jacke: '#c9d0d8', hose: '#33373f', muetze: '#ffffff', schuerze: '#f7f7f2', reflex: [], schuh: '#24201c', kochmuetze: true },
};

/* Funktionswesten: Traegerkleidung mit farbiger Weste und Rueckenschild */
export const WESTE = { gelb: '#f6d21b', weiss: '#f4f6f4', rot: '#d9141f', orange: '#ff8a1f', gruen: '#3fa34d', blau: '#2a63b8' };
for (const k of ['fw', 'san', 'thw', 'pol']) for (const w in WESTE) FIGUR[`w-${k}-${w}`] = { ...FIGUR[k], ...(k === 'pol' ? {} : { helm: '#ffffff' }), sack: undefined, schild: undefined, reflex: ['#eef2f4'], weste: WESTE[w], funktion: w };

/** Figur von oben, Blick +x. pose: 0 steht, 1..8 Gehzyklus, 9 trägt */
function figurSprite(art, pose, atem, haar, nah) {
  const key = `p:${art}:${pose}:${atem ? 1 : 0}:${haar}`;
  const s = merke(key, () => blatt(-0.62, -0.5, 1.24, 1.0, PPM_FIGUR, (c) => figur(c, FIGUR[art] || FIGUR.san, art, pose, atem, haar)));
  return nah ? s : klein('k' + key, s, 0.3);
}
function figur(c, K, art, pose, atem, haar) {
  const geht = pose >= 1 && pose <= 8, schwung = geht ? Math.sin((pose - 1) / 8 * TAU) : 0, traegt = pose === 9;
  const haut = HAUT[haar % HAUT.length], R = 'rgba(8,10,14,.8)';
  // Beine und Schuhe
  for (const s of [-1, 1]) {
    const u = schwung * s * 0.25 + (geht ? 0 : traegt ? s * 0.07 : 0.02);
    linie(c, [[-0.02, s * 0.11], [u, s * 0.11]], K.hose, 0.14);
    rr(c, u - 0.06, s * 0.11 - 0.065, 0.21, 0.13, 0.06, K.schuh, R, 0.018);
  }
  // Arme: Oberarm Jacke, Hand Haut/Handschuh
  const hand = K.hand ? K.hand : art === 'fw' || art === 'thw' || art === 'sek' ? '#2a2c30' : art === 'cbrn' ? '#2f6a3a' : haut;
  for (const s of [-1, 1]) {
    const hx = traegt ? 0.34 : geht ? -schwung * s * 0.22 : 0.07, hy = s * (traegt ? 0.19 : 0.31);
    linie(c, [[-0.02, s * 0.23], [hx * 0.5, s * 0.3], [hx, hy]], R, 0.14);
    linie(c, [[-0.02, s * 0.23], [hx * 0.5, s * 0.3], [hx, hy]], K.jacke, 0.11);
    if (K.reflex[0]) { const mx = hx * 0.72, my = s * 0.3 + (hy - s * 0.3) * 0.45; kreis(c, mx, my, 0.043, K.reflex[0]); }
    kreis(c, hx + 0.035, hy, 0.05, hand, R, 0.015);
  }
  // Schultern/Rumpf
  const rumpf = () => { c.beginPath(); c.ellipse(-0.01, 0, 0.175, 0.29, 0, 0, TAU); };
  rumpf(); const g = c.createRadialGradient(-0.06, -0.12, 0.02, 0, 0, 0.32); g.addColorStop(0, ton(K.jacke, 0.22)); g.addColorStop(0.55, K.jacke); g.addColorStop(1, ton(K.jacke, -0.3));
  c.fillStyle = g; c.fill(); c.strokeStyle = R; c.lineWidth = 0.022; c.stroke();
  c.save(); rumpf(); c.clip();
  if (K.weste) { re(c, -0.17, -0.22, 0.34, 0.44, K.weste); if (art !== 'sek') { re(c, -0.135, -0.22, 0.035, 0.44, '#e9eef0'); re(c, 0.1, -0.22, 0.035, 0.44, '#e9eef0'); } }
  if (K.funktion) { rr(c, -0.165, -0.14, 0.085, 0.28, 0.015, '#1b1e22'); re(c, -0.137, -0.105, 0.03, 0.21, '#f4f6f4'); }
  if (K.schuerze) rr(c, 0.02, -0.215, 0.16, 0.43, 0.02, K.schuerze, '#667', 0.012);
  if (K.reflex.length && !K.weste) { re(c, -0.135, -0.3, 0.045, 0.6, K.reflex[0]); if (K.reflex[1]) { re(c, -0.085, -0.3, 0.025, 0.6, K.reflex[1]); re(c, -0.2, -0.235, 0.4, 0.038, K.reflex[0]); re(c, -0.2, 0.197, 0.4, 0.038, K.reflex[0]); } }
  c.restore();
  // Rückenausrüstung
  if ((art === 'fw' || art === 'cbrn') && atem) {
    rr(c, -0.33, -0.12, 0.2, 0.24, 0.04, '#1b1d20');
    for (const s of art === 'cbrn' ? [-1, 1] : [0]) { rr(c, -0.4, s * 0.075 - (s ? 0.065 : 0.085), 0.31, s ? 0.13 : 0.17, 0.065, '#c9d0d6', R, 0.018); re(c, -0.33, s * 0.075 - (s ? 0.035 : 0.05), 0.2, 0.03, '#fff'); kreis(c, -0.1, s * 0.075, 0.04, '#333'); }
    for (const s of [-1, 1]) linie(c, [[-0.18, s * 0.11], [0.09, s * 0.15]], '#111', 0.035);
  }
  if (K.sack) { rr(c, -0.37, -0.165, 0.22, 0.33, 0.07, K.sack, R, 0.02); re(c, -0.34, -0.165, 0.03, 0.33, '#eef2f4'); kreuz(c, -0.245, 0, 0.055, '#fff'); }
  if (K.schild) { rr(c, -0.185, -0.2, 0.09, 0.4, 0.02, K.schild, R, 0.015); re(c, -0.155, -0.14, 0.03, 0.28, '#7a3c00'); }
  if (art === 'sek') { rr(c, -0.27, -0.13, 0.14, 0.26, 0.04, '#15171a', R); }
  if (art === 'thw') rr(c, -0.2, -0.13, 0.08, 0.26, 0.02, '#f7f7f2'), re(c, -0.175, -0.09, 0.03, 0.18, '#1d4aa3');
  if (art === 'pol') { rr(c, -0.14, -0.14, 0.07, 0.28, 0.02, '#e8edf2'); re(c, -0.12, -0.1, 0.028, 0.2, '#1a2a52'); }
  // Kopf
  const kx = traegt ? 0.05 : 0.04;
  oval(c, kx + 0.03, 0.035, 0.135, 0.135, 'rgba(0,0,0,.25)');
  const kugel = (farbe, r) => { const q = c.createRadialGradient(kx - 0.045, -0.05, 0.01, kx, 0, r); q.addColorStop(0, ton(farbe, 0.55)); q.addColorStop(0.5, farbe); q.addColorStop(1, ton(farbe, -0.35)); kreis(c, kx, 0, r, q, R, 0.02); };
  if (K.haube) { kugel(K.haube, 0.165); rr(c, kx + 0.04, -0.09, 0.11, 0.18, 0.06, '#213340', '#111', 0.018); linie(c, [[kx + 0.07, -0.055], [kx + 0.11, -0.03]], '#bfe0ff', 0.022); }
  else if (K.helm) {
    kreis(c, kx + 0.065, 0, 0.08, haut);
    kugel(K.helm, 0.132); kreis(c, kx, 0, 0.103, null, 'rgba(0,0,0,.18)', 0.014);
    if (art === 'sek') { rr(c, kx + 0.07, -0.1, 0.09, 0.2, 0.05, '#141c24'); linie(c, [[kx + 0.11, -0.06], [kx + 0.12, 0.02]], '#7fa8c8', 0.02); }
    else {
      linie(c, [[kx - 0.13, 0], [kx + 0.13, 0]], ton(K.helm, -0.16), 0.045);
      if (art === 'fw') { kreis(c, kx, 0, 0.118, null, '#cfd6da', 0.02); rr(c, kx + 0.09, -0.085, 0.055, 0.17, 0.025, '#3a4a58'); }
      if (art.startsWith('san') || art.startsWith('arzt')) kreuz(c, kx - 0.01, 0, 0.055, '#e3131b');
      if (art === 'fuehr' || art === 'fuehrrot') { re(c, kx - 0.1, -0.022, 0.2, 0.044, '#d9141f'); }
      if (art === 'thw') rr(c, kx + 0.1, -0.075, 0.035, 0.15, 0.015, '#1d4aa3');
    }
    if (atem) { rr(c, kx + 0.1, -0.075, 0.08, 0.15, 0.04, '#141619', '#000', 0.015); linie(c, [[kx + 0.135, -0.045], [kx + 0.155, 0]], '#9fd0ff', 0.018); }
  } else if (K.muetze) {
    kreis(c, kx, 0, 0.12, HAAR[haar % HAAR.length], R, 0.015);
    if (K.kochmuetze) { kugel(K.muetze, 0.125); for (let i = 0; i < 5; i++) kreis(c, kx + Math.cos(i * 1.257) * 0.07, Math.sin(i * 1.257) * 0.07, 0.055, '#fff', 'rgba(0,0,0,.15)', 0.01); }
    else { rr(c, kx + 0.07, -0.095, 0.11, 0.19, 0.075, '#15171c', R, 0.015); kugel(K.muetze, 0.13); kreis(c, kx + 0.075, 0, 0.022, '#1a2a52'); }
  } else {
    kreis(c, kx + 0.02, 0, 0.115, haut, R, 0.018);
    c.fillStyle = HAAR[haar % HAAR.length]; c.beginPath(); c.arc(kx - 0.012, 0, 0.125, 0.75, TAU - 0.75); c.quadraticCurveTo(kx + 0.03, 0, kx + 0.08, 0.085); c.fill();
    oval(c, kx - 0.05, -0.045, 0.045, 0.028, 'rgba(255,255,255,.22)', 0.5);
  }
  if (art === 'sek') { rr(c, 0.22, -0.31, 0.095, 0.54, 0.035, '#4a5560', '#050607', 0.022); re(c, 0.24, -0.17, 0.045, 0.14, '#141c24'); linie(c, [[0.3, -0.28], [0.3, 0.2]], 'rgba(255,255,255,.3)', 0.014); }
  if (art === 'psnv' || art === 'bt') rr(c, -0.1, -0.05, 0.035, 0.1, 0.01, '#fff');
}

function trageSprite(hemd, sk, nah) {
  const s = merke(`tr:${hemd}:${sk}`, () => blatt(-1.3, -0.5, 2.6, 1.0, PPM_FIGUR, (c) => {
    for (const y of [-0.29, 0.29]) { linie(c, [[-1.2, y], [1.2, y]], '#9aa1a8', 0.055); for (const x of [-1.15, 1.15]) linie(c, [[x - 0.07, y], [x + 0.07, y]], '#17181b', 0.085); }
    rr(c, -0.98, -0.31, 1.96, 0.62, 0.14, '#e8791a', '#5a2c00', 0.025);
    rr(c, -0.94, -0.27, 1.88, 0.54, 0.1, null, 'rgba(255,255,255,.3)', 0.02);
    rr(c, -0.92, -0.2, 0.33, 0.4, 0.1, '#f4f4f0', '#999', 0.015);
    if (hemd) {
      for (const s_ of [-1, 1]) linie(c, [[0.12, s_ * 0.09], [0.82, s_ * 0.1]], '#34415a', 0.13), rr(c, 0.78, s_ * 0.1 - 0.065, 0.13, 0.13, 0.05, '#1d1e22');
      for (const s_ of [-1, 1]) { linie(c, [[-0.4, s_ * 0.19], [0.14, s_ * 0.22]], hemd, 0.1); kreis(c, 0.18, s_ * 0.22, 0.045, HAUT[0]); }
      rr(c, -0.52, -0.2, 0.7, 0.4, 0.15, hemd, 'rgba(0,0,0,.6)', 0.02);
      kreis(c, -0.72, 0, 0.13, HAUT[0], 'rgba(0,0,0,.6)', 0.018); c.fillStyle = HAAR[texthash(hemd) % HAAR.length]; c.beginPath(); c.arc(-0.76, 0, 0.13, 1.1, TAU - 1.1); c.fill();
      for (const x of [-0.15, 0.45]) re(c, x, -0.31, 0.07, 0.62, '#23262a');
      if (sk > 0 && SKF[sk]) { linie(c, [[-0.55, 0.05], [-0.2, -0.02]], '#eee', 0.012); rr(c, -0.33, -0.12, 0.22, 0.14, 0.02, SKF[sk], '#fff', 0.022); }
    }
  }));
  return nah ? s : klein(`ktr:${hemd}:${sk}`, s, 0.3);
}

const hundSprite = (nah) => {
  const s = merke('hund', () => blatt(-0.55, -0.35, 1.15, 0.7, PPM_FIGUR, (c) => {
    const F = '#8a5a2e', D = '#3b2718';
    oval(c, -0.05, 0, 0.3, 0.14, F); oval(c, -0.1, 0, 0.19, 0.1, D); oval(c, 0.17, 0, 0.15, 0.13, F);
    rr(c, 0.14, -0.135, 0.09, 0.27, 0.02, '#e2471f', '#111', 0.012); re(c, 0.17, -0.135, 0.025, 0.27, '#eef2f4');
    kreis(c, 0.34, 0, 0.1, F, '#22160c', 0.015); rr(c, 0.39, -0.05, 0.14, 0.1, 0.045, D);
    for (const s_ of [-1, 1]) { vieleck(c, [[0.3, s_ * 0.05], [0.29, s_ * 0.15], [0.38, s_ * 0.09]], D); kreis(c, 0.385, s_ * 0.042, 0.014, '#0a0a0a'); }
    kreis(c, 0.53, 0, 0.022, '#0a0a0a');
  }));
  return nah ? s : klein('hundk', s, 0.3);
};

/** Zeichnet die Personen eines Trupps rund um den Ursprung (Kontext verschoben und um t.w gedreht). */
export function maleTrupp(c, t, zeit = 0, o = {}) {
  const z = o.z ?? 20, pflege = !!o.pflege && !t.traegt, art0 = FIGUR[t.art] ? t.art : 'san', art = o.psa && ['san', 'arzt', 'san'].includes(art0) ? 'psa' : pflege && (art0 === 'san' || art0 === 'arzt') ? art0 + 'pf' : art0, nr = typeof t.nr === 'number' ? t.nr : texthash(String(t.id ?? ''));
  const trage = o.trage, traegt = !!trage || !!t.traegt, geht = !!t.geht;
  const platz = (i) => {
    if (traegt) return [[1.35, 0, 0], [-1.35, 0, 0], [0, 0.66, 0], [0, -0.66, 0]][i] || [-2.2 - (i - 4) * 0.8, 0.3, 0];
    if (pflege) return [[-0.3, 0.74, -1.57], [0.3, -0.74, 1.57], [-1.28, 0.05, 0], [0.75, 0.78, -1.75]][i] || [1.5, (i - 4) * 0.6, 3.14];
    if (geht) return [-i * 0.95, i % 2 ? 0.35 : -0.35, 0];
    if (t.n === 1) return [0, 0, 0];
    const a = i * TAU / Math.max(3, t.n) + nr * 0.7;
    return [Math.cos(a) * 0.64, Math.sin(a) * 0.64, a + Math.PI];
  };
  if (z < 4) {
    const K0 = FIGUR[art];
    if (traegt) rr(c, -1, -0.32, 2, 0.64, 0.2, '#e8791a');
    for (let i = 0; i < t.n; i++) {
      const [u, v] = platz(i), K = o.weste && i === 0 ? { ...K0, weste: WESTE[o.weste] } : art === 'fuehr' && o.weste ? { ...K0, weste: null } : K0;
      kreis(c, u, v, 0.34, K.weste && art !== 'sek' ? K.weste : K.jacke);
      kreis(c, u + 0.03, v, 0.17, K.helm || K.haube || K.muetze || HAAR[(nr + i) % HAAR.length]);
    }
    return;
  }
  const nah = z >= 14;
  // Schatten
  c.fillStyle = 'rgba(0,0,0,.22)'; c.beginPath();
  for (let i = 0; i < t.n; i++) { const [u, v] = platz(i); c.moveTo(u + 0.35, v + 0.12); c.ellipse(u + 0.09, v + 0.12, 0.26, 0.3, 0, 0, TAU); }
  if (traegt) c.roundRect(-0.9, -0.16, 2, 0.62, 0.2);
  c.fill();
  if (traegt) lege(c, trageSprite(trage?.hemd || null, trage?.sk || 0, nah));
  for (let i = 0; i < t.n; i++) {
    const [u, v, dreh] = platz(i), p = zeit * 1.5 + i * 0.5 + nr * 0.13;
    const pose = geht ? 1 + Math.floor((((p % 1) + 1) % 1) * 8) : traegt || (pflege && Math.sin(zeit * 0.9 + i * 2.4 + nr) > -0.35) ? 9 : 0;
    const a = o.weste && i === 0 && art !== 'psa' ? `w-${o.traeger || 'fw'}-${o.weste}` : art === 'fuehr' ? (o.traeger === 'san' ? 'san' : o.traeger === 'thw' ? 'thw' : 'fw') : art;
    const s = figurSprite(a, pose, !!o.atemschutz && (art === 'fw' || art === 'cbrn'), hash(nr * 7 + i) % 6, nah);
    // stehende schauen sich leicht um
    const w = dreh + (geht || traegt ? 0 : Math.sin(zeit * 0.7 + i * 2.1 + nr) * 0.22);
    if (w) { c.save(); c.translate(u, v); c.rotate(w); c.drawImage(s.cv, s.x, s.y, s.b, s.h); c.restore(); }
    else c.drawImage(s.cv, u + s.x, v + s.y, s.b, s.h);
  }
  if (t.art === 'hund') {
    const hx = 1.25 + Math.sin(zeit * 1.1 + nr) * (geht ? 0.12 : 0.35), hy = (traegt ? 1.25 : 0.45) + Math.sin(zeit * 1.7 + nr * 2) * 0.28;
    const [u, v] = platz(0), w = Math.sin(zeit * 1.3 + nr) * 0.45;
    c.strokeStyle = '#2b1d10'; c.lineWidth = 0.035; c.beginPath(); c.moveTo(u + 0.1, v + 0.28); c.quadraticCurveTo((u + hx) / 2, (v + hy) / 2 + 0.35, hx + Math.cos(w) * 0.2, hy + Math.sin(w) * 0.2); c.stroke();
    c.save(); c.translate(hx, hy); c.rotate(w);
    const wedel = Math.sin(zeit * 9 + nr) * 0.6;
    linie(c, [[-0.3, 0], [-0.44, wedel * 0.1], [-0.55, wedel * 0.26]], '#5a3a1f', 0.075);
    lege(c, hundSprite(nah)); c.restore();
  }
}

/** Sitzende Person auf einem Drehstuhl, Blick +x. weste: Farbe oder null, funk: mit Sprechgarnitur */
export function maleSitzend(c, weste, nr, z, funk) {
  kreis(c, -0.02, 0, 0.24, '#2b3036', '#111'); if (z < 5) { kreis(c, 0, 0, 0.24, weste ? WESTE[weste] : '#1c2745'); kreis(c, 0.03, 0, 0.12, HAAR[nr % HAAR.length]); return; }
  const j = weste ? '#1c2745' : ['#24344f', '#2f4a63', '#1c2745'][nr % 3]; for (const s of [-1, 1]) { linie(c, [[0, s * 0.1], [0.24, s * 0.11]], '#1a2038', 0.12); linie(c, [[-0.02, s * 0.21], [0.16, s * 0.24], [0.3, s * 0.13]], j, 0.095); kreis(c, 0.32, s * 0.12, 0.045, HAUT[nr % HAUT.length]); }
  oval(c, -0.02, 0, 0.17, 0.28, 'rgba(8,10,14,.8)'); oval(c, -0.02, 0, 0.15, 0.26, j); if (weste) { re(c, -0.14, -0.2, 0.25, 0.4, WESTE[weste]); re(c, -0.13, -0.1, 0.04, 0.2, '#1b1e22'); } kreis(c, 0.05, 0, 0.115, HAUT[nr % HAUT.length], 'rgba(8,10,14,.7)', 0.015); kreis(c, 0.015, 0, 0.112, HAAR[(nr * 5 + 2) % HAAR.length]);
  if (funk) { c.strokeStyle = '#15181b'; c.lineWidth = 0.035; c.beginPath(); c.arc(0.03, 0, 0.12, 1.57, 4.71); c.stroke(); for (const s of [-1, 1]) kreis(c, 0.04, s * 0.12, 0.04, '#15181b'); linie(c, [[0.05, 0.12], [0.17, 0.05]], '#15181b', 0.02); }
}

/* ---------- Patienten: siehe patient.js ---------- */
export { malePatient } from './patient.js';
export { merke, blatt, klein, lege, hash, streu, ton, rr, re, kreis, oval, linie, vieleck, HAAR, HAUT, SKF };

/* ---------- Objekte ---------- */
function autoForm(c, farbe, v) {
  rr(c, -1.6, -0.72, 4.4, 1.8, 0.6, 'rgba(0,0,0,.25)');
  for (const x of [-1.35, 1.25]) for (const s of [-1, 1]) rr(c, x - 0.36, s * 0.84 - 0.13, 0.72, 0.26, 0.1, '#141518');
  // Karosserie mit eingedrückter Front
  const front = [[1.55, -0.88], [2.12, -0.74], [1.82 - v * 0.05, -0.38], [2.02, -0.1], [1.62, 0.2], [1.95, 0.5], [1.74, 0.86]];
  const pkt = [[-2.05, -0.9], ...front, [-2.05, 0.9], [-2.2, 0.6], [-2.2, -0.6]];
  const g = c.createLinearGradient(0, -0.9, 0, 0.9); g.addColorStop(0, ton(farbe, -0.2)); g.addColorStop(0.2, ton(farbe, 0.3)); g.addColorStop(0.65, farbe); g.addColorStop(1, ton(farbe, -0.4));
  vieleck(c, pkt, g, 'rgba(10,10,12,.8)', 0.05);
  linie(c, [[0.9, -0.66], [1.45, -0.3], [1.2, 0.05], [1.6, 0.35]], ton(farbe, -0.45), 0.05); linie(c, [[1.0, -0.55], [1.5, -0.62]], 'rgba(255,255,255,.4)', 0.04);
  glas(c, [[0.95, -0.72], [0.4, -0.64], [0.4, 0.64], [0.95, 0.72], [1.05, 0]]);
  const x = 0.72; for (let i = 0; i < 9; i++) { const a = i * 0.7 + v; linie(c, [[x, 0.2], [x + Math.cos(a) * 0.3, 0.2 + Math.sin(a) * 0.42]], 'rgba(230,240,250,.75)', 0.018); }
  glas(c, [[-1.45, -0.62], [-1.85, -0.68], [-1.85, 0.68], [-1.45, 0.62]]);
  for (const s of [-1, 1]) glas(c, [[-1.4, s * 0.78], [0.4, s * 0.78], [0.34, s * 0.64], [-1.36, s * 0.64]]);
  blech(c, -1.42, -0.6, 1.8, 1.2, 0.2, farbe);
  for (const s of [-1, 1]) rr(c, -2.19, s * 0.62 - 0.14, 0.1, 0.28, 0.03, '#a3121a');
  // offene Tür
  const s = v % 2 ? -1 : 1; c.save(); c.translate(0.55, s * 0.88); c.rotate(-s * 0.95); rr(c, -1.05, -0.07, 1.05, 0.14, 0.05, farbe, '#111', 0.035); re(c, -0.95, -0.03, 0.6, 0.06, '#1d2a35'); c.restore();
  linie(c, [[1.02, -s * 0.8], [1.15, -s * 1.08]], '#17191c', 0.07);
  // Splitter und Teile
  const zuf = streu(v + 5);
  for (let i = 0; i < 46; i++) { const px = 1.7 + zuf() * 1.3, py = -1.3 + zuf() * 2.6, r = 0.025 + zuf() * 0.05; vieleck(c, [[px - r, py], [px, py - r * 1.4], [px + r, py + r * 0.6]], i % 3 ? 'rgba(215,240,255,.9)' : 'rgba(90,130,160,.9)'); }
  vieleck(c, [[2.3, 0.55], [2.75, 0.8], [2.62, 0.95], [2.25, 0.72]], farbe, '#111', 0.025); rr(c, 2.45, -0.6, 0.28, 0.14, 0.04, '#26282c');
}

const OBJ = {
  bagger: { box: () => [-4.6, -2.4, 11, 4.8], male: (c) => {
    rr(c, -2.4, -1.35, 5, 3.2, 0.4, 'rgba(0,0,0,.28)'); for (const y of [-1.25, 1.25]) { rr(c, -2.2, y - 0.38, 4.4, 0.76, 0.35, '#23262a', '#0c0d0e', 0.05); for (let x = -1.9; x < 2.1; x += 0.35) linie(c, [[x, y - 0.36], [x, y + 0.36]], '#4a4f55', 0.08); }
    rr(c, -1.9, -1.15, 3.2, 2.3, 0.3, '#e8a313', '#6a4704', 0.06); rr(c, -0.1, -1.05, 1.25, 1.05, 0.12, '#26323a', '#111', 0.05); rr(c, -1.75, -0.95, 1.1, 1.9, 0.2, '#c98909'); linie(c, [[0.8, 0.45], [3.4, 0.6]], '#6a4704', 0.62); linie(c, [[0.8, 0.45], [3.4, 0.6]], '#f0b025', 0.46); linie(c, [[3.3, 0.6], [4.9, 0.35]], '#6a4704', 0.5); linie(c, [[3.3, 0.6], [4.9, 0.35]], '#f0b025', 0.34); kreis(c, 3.35, 0.6, 0.2, '#3a3f45'); rr(c, 4.7, -0.15, 0.95, 1.05, 0.12, '#565d63', '#1c1f22', 0.06); for (let y = -0.02; y < 0.85; y += 0.26) re(c, 5.6, y, 0.2, 0.12, '#c9ced3');
  } },
  pkw: { box: () => [-3, -2.2, 6.4, 4.4], male: (c, o, v) => autoForm(c, /^#[0-9a-f]{6}$/i.test(o.farbe) ? o.farbe : '#8a97a3', v) },
  bus: { box: () => [-6.8, -2.2, 14, 4.8], male: (c) => {
    rr(c, -5.6, -0.55, 12.4, 2.7, 0.5, 'rgba(0,0,0,.25)');
    for (const x of [-4.2, 3.9]) for (const s of [-1, 1]) rr(c, x - 0.55, s * 1.3 - 0.17, 1.1, 0.34, 0.12, '#141518');
    for (const s of [-1, 1]) { linie(c, [[5.9, s * 1.25], [6.35, s * 1.65]], '#17191c', 0.09); rr(c, 6.25, s * 1.65 - 0.13, 0.2, 0.26, 0.05, '#222'); }
    blech(c, -6.2, -1.35, 12.4, 2.7, 0.45, '#e9e4d6');
    for (const s of [-1, 1]) { re(c, -6, s < 0 ? -1.3 : 1.12, 11.7, 0.18, '#2b4d78'); for (let i = 0; i < 9; i++) re(c, -5.6 + i * 1.22, s < 0 ? -1.08 : 0.88, 1.05, 0.2, '#22303c'); }
    glas(c, [[5.65, -1.18], [6.05, -1.0], [6.15, 0], [6.05, 1.0], [5.65, 1.18]]);
    rr(c, -5.7, -0.82, 11, 1.64, 0.25, '#f4f1e8', 'rgba(0,0,0,.25)');
    for (const x of [-3.6, 0.9]) { kiste(c, x, -0.55, 1.9, 1.1, '#d9dcde'); for (let u = x + 0.2; u < x + 1.8; u += 0.18) linie(c, [[u, -0.4], [u, 0.4]], '#8d949a', 0.04); }
    for (const x of [-4.8, -0.9, 3.6]) rr(c, x, -0.4, 0.8, 0.8, 0.1, '#c9d2d8', '#666', 0.04);
  } },
  lkw: { box: () => [-8, -2.3, 16, 7], male: (c, o, v) => {
    const zuf = streu(v + 2);
    oval(c, -3, 2.4, 4.5, 1.8, 'rgba(150,170,30,.45)'); oval(c, -2.4, 2.2, 2.6, 1.1, 'rgba(170,190,40,.45)');
    for (let i = 0; i < 9; i++) oval(c, -7 + zuf() * 8, 2 + zuf() * 2, 0.2 + zuf() * 0.6, 0.15 + zuf() * 0.35, 'rgba(160,180,35,.4)', zuf() * 3);
    linie(c, [[-4, 2.7], [-2.4, 2.1], [-1.2, 2.5]], 'rgba(235,245,200,.5)', 0.09);
    rr(c, -6.4, -0.55, 14, 2.6, 0.3, 'rgba(0,0,0,.25)');
    for (const x of [-5.6, -4.3, -3.0, 3.4, 6]) for (const s of [-1, 1]) rr(c, x - 0.52, s * 1.24 - 0.18, 1.04, 0.36, 0.12, '#141518');
    re(c, 3.6, -0.6, 1.6, 1.2, '#23262a');
    blech(c, -7, -1.3, 11.6, 2.6, 0.15, '#d5d8da');
    for (let x = -6.4; x < 4.3; x += 0.65) linie(c, [[x, -1.2], [x, 1.2]], 'rgba(0,0,0,.14)', 0.09);
    for (const s of [-1, 1]) re(c, -6.95, s < 0 ? -1.27 : 1.17, 11.5, 0.1, '#e38a1d');
    rr(c, -1.6, -0.45, 0.9, 0.9, 0.04, '#fff', '#111'); vieleck(c, [[-1.55, 0], [-1.15, -0.4], [-0.75, 0], [-1.15, 0.4]], '#fff', '#c8102e', 0.08);
    spiegel(c, 6.55, 2.6, true);
    blech(c, 4.9, -1.3, 2.1, 2.6, [0.12, 0.45, 0.45, 0.12], '#e38a1d');
    glas(c, [[6.4, -1.1], [6.82, -0.92], [6.9, 0], [6.82, 0.92], [6.4, 1.1]]);
    rr(c, 5.15, -0.85, 1.0, 1.7, 0.15, '#f09b34', 'rgba(0,0,0,.3)');
  } },
  waggon: { box: () => [-13.8, -2.6, 28, 5.4], male: (c, o) => {
    const ice = o.zug === 'ice', dosto = o.zug === 'dosto', g = o.lok || dosto ? '#b3242c' : ice ? '#f3f5f6' : '#ccd1d5';
    rr(c, -12, -0.85, 25.5, 2.9, 0.9, 'rgba(0,0,0,.28)');
    for (const x of [-9.2, 9.2]) {
      // Drehgestelle
      const y = o.gekippt ? -1.75 : 0;
      rr(c, x - 1.7, y - (o.gekippt ? 0.4 : 1.55), 3.4, o.gekippt ? 0.8 : 3.1, 0.2, '#2b2d31', '#111');
      for (const u of [-1, 1]) for (const s of o.gekippt ? [0] : [-1, 1]) rr(c, x + u - 0.45, y + s * 1.45 - 0.17, 0.9, 0.34, 0.15, '#55595f', '#111');
      if (o.gekippt) for (const u of [-1, 1]) { kreis(c, x + u, -1.95, 0.46, '#4a4e54', '#111', 0.07); kreis(c, x + u, -1.95, 0.14, '#8a9096'); }
    }
    for (const x of [-12.95, 12.75]) { re(c, x, -0.25, 0.25, 0.5, '#25272b'); for (const s of [-1, 1]) kreis(c, x + 0.12, s * 1.0, 0.18, '#3a3d42', '#111'); }
    if (o.gekippt) {
      // liegt auf der Seite: Seitenwand mit Fenstern nach oben, Dachkante sichtbar
      blech(c, -12.75, -1.45, 25.5, 2.9, 0.5, g);
      re(c, -12.6, 0.78, 25.2, 0.55, '#6d747b'); linie(c, [[-12.4, 1.05], [12.4, 1.05]], '#4c5258', 0.07);
      re(c, -12.55, -0.95, 25.1, 0.22, o.lok || dosto ? '#eceff1' : ice ? '#d0131f' : '#a8332f'); if (dosto) for (let i = 0; i < 16; i++) re(c, -11.4 + i * 1.45, -0.72, 1, 0.12, '#27333d');
      for (let i = 0; i < 13; i++) { const x = -10.9 + i * 1.68; if (i === 4 || i === 9) { rr(c, x, -0.55, 1.25, 1.1, 0.12, '#101418', '#000'); for (let k = 0; k < 6; k++) linie(c, [[x + 0.1 + k * 0.2, -0.5], [x + 0.25 + k * 0.17, -0.15 + (k % 3) * 0.2]], 'rgba(220,240,255,.8)', 0.03); } else glas(c, [[x, -0.55], [x + 1.3, -0.55], [x + 1.3, 0.55], [x, 0.55]]); }
      for (const x of [-12.2, 11.2]) rr(c, x, -0.7, 0.95, 1.35, 0.1, ton(g, -0.18), '#333');
      const zuf = streu(17); for (let i = 0; i < 70; i++) { const x = -12 + zuf() * 24, y = 1.35 + zuf() * 1.1, r = 0.04 + zuf() * 0.09; vieleck(c, [[x - r, y], [x, y - r], [x + r, y + r * 0.5]], i % 3 ? 'rgba(215,240,255,.85)' : '#6b625a'); }
      linie(c, [[-5, 0.2], [-2.5, 0.75], [-1.2, 0.5], [1.5, 1.3]], '#3a3f45', 0.08);
    } else {
      blech(c, -12.75, -1.45, o.kopf ? 26.3 : 25.5, 2.9, o.kopf ? [0.4, 1.44, 1.44, 0.4] : o.lok ? [0.5, 1.1, 1.1, 0.5] : ice ? 0.3 : 0.9, g);
      if (ice) {
        rr(c, -12.4, -0.9, o.kopf ? 21 : 24.8, 1.8, 0.4, '#dde2e5', 'rgba(0,0,0,.2)'); for (const s of [-1, 1]) { re(c, -12.5, s < 0 ? -1.4 : 1.12, o.kopf ? 21.5 : 25, 0.28, '#1d262e'); re(c, -12.5, s < 0 ? -1.06 : 0.94, o.kopf ? 23.5 : 25, 0.12, '#d0131f'); }
        for (const x of [-9, 0]) { rr(c, x, -0.55, 4.4, 1.1, 0.2, '#b9c0c5', '#666', 0.05); for (let u = x + 0.3; u < x + 4.2; u += 0.3) linie(c, [[u, -0.38], [u, 0.38]], '#7d858c', 0.08); } if (o.kopf) glas(c, [[9.6, -1], [11.9, -0.62], [12.5, 0], [11.9, 0.62], [9.6, 1], [10.2, 0]]);
      } else if (dosto && !o.lok) {
        rr(c, -12.2, -0.9, 24.4, 1.8, 0.5, '#a01c24', 'rgba(0,0,0,.3)'); for (const s of [-1, 1]) { re(c, -12.3, s < 0 ? -1.36 : 1.14, 24.6, 0.22, '#f2f2ee'); for (let i = 0; i < 16; i++) re(c, -11.6 + i * 1.47, s < 0 ? -1.12 : 0.98, 1.1, 0.14, '#27333d'); } for (const x of [-10.6, 8.8]) rr(c, x, -0.6, 1.8, 1.2, 0.2, '#8a8f94', '#444', 0.05);
      } else if (o.lok) {
        glas(c, [[11.2, -1.2], [12.35, -0.85], [12.55, 0], [12.35, 0.85], [11.2, 1.2], [11.6, 0]]);
        rr(c, -11.5, -0.95, 21.8, 1.9, 0.35, '#8a1b22', 'rgba(0,0,0,.45)');
        for (const x of [-8, -3.5, 1]) { kreis(c, x, 0, 0.75, '#2b2d31', '#c9ced3', 0.09); for (let i = 0; i < 5; i++) linie(c, [[x, 0], [x + Math.cos(i * 1.257) * 0.6, Math.sin(i * 1.257) * 0.6]], '#70767d', 0.12); }
        for (let x = 3.6; x < 7.6; x += 0.3) linie(c, [[x, -0.75], [x, 0.75]], '#3d0c10', 0.14);
        linie(c, [[8.2, -0.6], [9, 0], [8.2, 0.6]], '#2b2d31', 0.1); linie(c, [[9, -0.8], [9, 0.8]], '#2b2d31', 0.12);
        re(c, -12.5, -1.38, 23, 0.14, '#f2f2ee'); re(c, -12.5, 1.24, 23, 0.14, '#f2f2ee');
      } else {
        rr(c, -12.2, -0.95, 24.4, 1.9, 0.5, '#e0e4e6', 'rgba(0,0,0,.25)');
        for (const s of [-1, 1]) { re(c, -12.3, s < 0 ? -1.34 : 1.2, 24.6, 0.14, '#a8332f'); for (let i = 0; i < 16; i++) re(c, -11.6 + i * 1.47, s < 0 ? -1.17 : 1.03, 1.15, 0.14, '#27333d'); }
        for (const x of [-9, -2, 5]) { rr(c, x, -0.6, 3.6, 1.2, 0.2, '#b9c0c5', '#555', 0.05); for (let u = x + 0.3; u < x + 3.4; u += 0.28) linie(c, [[u, -0.4], [u, 0.4]], '#7d858c', 0.08); }
        rr(c, 10, -0.5, 1.4, 1, 0.3, '#9aa2a9', '#444');
      }
    }
  } },
  baum: { box: () => [-7, -4.6, 18.5, 9.4], male: (c, o, v) => {
    const zuf = streu(v + 41);
    linie(c, [[-5.6, 0.55], [5.4, 0.85]], 'rgba(0,0,0,.25)', 0.7);
    // Wurzelteller
    oval(c, -6, 0, 0.55, 1.25, '#5b4631'); for (let i = 0; i < 11; i++) { const a = 1.7 + i * 0.29, r = 0.9 + zuf() * 0.8; linie(c, [[-6, 0], [-6 + Math.cos(a) * r * 0.6, Math.sin(a) * r], [-6 + Math.cos(a + 0.2) * r * 0.8, Math.sin(a + 0.2) * r * 1.3]], i % 2 ? '#6b4f35' : '#4a3826', 0.12); }
    linie(c, [[-6, 0], [5, 0.3]], '#4f3a27', 0.78); linie(c, [[-6, -0.1], [5, 0.2]], '#7a5b3d', 0.46); linie(c, [[-5.6, -0.22], [4.6, 0.02]], '#94714e', 0.12);
    for (const [a, b] of [[1.5, -2.2], [2.8, 2.4], [4.5, -2.8], [4, 2.1]]) linie(c, [[a, 0.2], [a + 1.2, b * 0.5], [a + 2.4, b]], '#5f472f', 0.24);
    for (let i = 0; i < 260; i++) {
      const a = zuf() * TAU, r = Math.sqrt(zuf()), x = 6 + Math.cos(a) * r * 3.8, y = Math.sin(a) * r * 3.2;
      const hell = (x - 6) * -0.6 - y + zuf() * 3 - 1.5;
      oval(c, x, y, 0.3 + zuf() * 0.26, 0.2 + zuf() * 0.16, hell > 1.2 ? 'rgba(146,184,96,.85)' : hell > -0.8 ? 'rgba(98,140,66,.85)' : 'rgba(62,100,48,.85)', zuf() * 3);
    }
    linie(c, [[3, 0.3], [6.4, -0.3], [8.2, -1.2]], '#5f472f', 0.2);
  } },
  truemmer: { box: (o) => { const g = o.g || 1; return [-g * 1.9, -g * 1.6, g * 3.8, g * 3.4]; }, male: (c, o, v) => {
    const g = o.g || 1, zuf = streu(v + Math.round(g * 31));
    const f = ['#a79c91', '#8d8278', '#bdb2a6', '#9a6a55'][v % 4];
    const brocken = (x, y, r, farbe) => {
      const pkt = []; for (let i = 0; i < 6; i++) { const a = i * TAU / 6 + zuf() * 0.7, q = r * (0.65 + zuf() * 0.45); pkt.push([x + Math.cos(a) * q, y + Math.sin(a) * q * 0.8]); }
      vieleck(c, pkt.map(([a, b]) => [a + r * 0.18, b + r * 0.24]), 'rgba(0,0,0,.28)'); vieleck(c, pkt, farbe, 'rgba(40,32,26,.55)', Math.min(0.06, r * 0.07));
      vieleck(c, [pkt[3], pkt[4], pkt[5], [x, y]], 'rgba(255,255,255,.22)'); vieleck(c, [pkt[0], pkt[1], pkt[2], [x, y]], 'rgba(0,0,0,.14)');
    };
    brocken(0, 0, g, f);
    for (let i = 0; i < 9; i++) brocken((zuf() - 0.5) * g * 2.6, (zuf() - 0.5) * g * 2.2, g * (0.12 + zuf() * 0.2), ['#a79c91', '#6f675f', '#bdb2a6', '#9a5f48'][i % 4]);
    if (v % 2) { linie(c, [[g * 0.2, 0], [g * 1.1, -g * 0.5], [g * 1.35, -g * 0.95]], '#6e3f2a', Math.min(0.07, g * 0.08)); linie(c, [[-g * 0.2, g * 0.3], [-g * 1.3, g * 0.75]], '#5d3626', Math.min(0.07, g * 0.08)); }
    else linie(c, [[-g * 1.2, -g * 0.6], [g * 0.9, g * 0.8]], '#8a6a44', Math.min(0.22, g * 0.2));
  } },
  stall: { box: () => [-15, -8, 31, 17], male: (c) => {
    rr(c, -13, -5.6, 27.4, 13, 0.3, 'rgba(0,0,0,.28)'); rr(c, -13.5, -6.5, 27, 13, 0.2, '#8d4a38', '#3a1c14', 0.12); re(c, -13.5, -6.5, 27, 6.5, '#9c5542'); for (let x = -13; x < 13.5; x += 0.9) linie(c, [[x, -6.4], [x, 6.4]], 'rgba(60,25,18,.28)', 0.07); linie(c, [[-13.5, 0], [13.5, 0]], '#5b2c20', 0.28);
    for (let x = -11; x < 12; x += 4.4) for (const y of [-3.6, 3.2]) rr(c, x, y - 0.6, 1.9, 1.2, 0.08, '#b9d2dc', '#4b5b62', 0.06); re(c, -14.1, -1.7, 0.7, 3.4, '#4a3524'); for (const [x, y] of [[-14.4, 7.2], [-12.6, 7.4], [11, 7.3]]) kreis(c, x, y, 0.5, '#d9c27a', '#8a7433', 0.05);
  } },
  scheune: { box: () => [-13, -8, 27, 17], male: (c) => {
    rr(c, -10.5, -5.6, 22.4, 13, 0.2, 'rgba(0,0,0,.28)'); rr(c, -11, -6.5, 22, 13, 0.1, '#6d5138', '#2c2015', 0.12); re(c, -11, -6.5, 22, 6.5, '#7b5d42'); for (let y = -6.1; y < 6.4; y += 0.62) linie(c, [[-11, y], [11, y]], 'rgba(35,24,14,.3)', 0.06); linie(c, [[-11, 0], [11, 0]], '#3f2d1d', 0.3); re(c, 11, -2.3, 0.7, 4.6, '#3b2a1b'); for (const [x, y] of [[12.4, 3.6], [12.2, -4.2]]) kreis(c, x, y, 0.75, '#d9bd62', '#8a7433', 0.06);
  } },
  strohmiete: { box: () => [-8, -4.5, 17, 9.5], male: (c) => { rr(c, -6.6, -2.4, 14, 6, 0.4, 'rgba(0,0,0,.26)'); for (let i = 0; i < 8; i++) for (let j = 0; j < 3; j++) { const x = -6.9 + i * 1.75, y = -2.9 + j * 1.95; rr(c, x, y, 1.65, 1.85, 0.35, (i + j) % 2 ? '#d8bb5e' : '#cbac4e', '#8a7433', 0.05); for (let u = 0.3; u < 1.6; u += 0.35) linie(c, [[x + u, y + 0.15], [x + u, y + 1.7]], 'rgba(120,95,35,.4)', 0.04); } } },
  maehdrescher: { box: () => [-5.5, -4, 12, 8.4], male: (c) => { rr(c, -4, -1.5, 8.2, 3.9, 0.3, 'rgba(0,0,0,.26)'); for (const [x, b, l] of [[-3.2, 1.35, 1.2], [1.1, 1.6, 2]]) for (const s of [-1, 1]) rr(c, x, s * b - 0.35, l, 0.7, 0.2, '#17181b'); rr(c, -4.3, -1.5, 7, 3, 0.3, '#4c8a3a', '#1d3a14', 0.07); rr(c, -3.6, -1.1, 3.2, 2.2, 0.15, '#c9a63d', '#6c551a', 0.06); rr(c, 1.2, -0.95, 1.7, 1.9, 0.25, '#23343d', '#0c1418', 0.06); rr(c, 3.5, -3.3, 1.5, 6.6, 0.15, '#c43a22', '#5a130a', 0.07); for (let y = -3; y < 3.2; y += 0.5) linie(c, [[3.7, y], [4.8, y + 0.3]], '#e9d9b0', 0.06); linie(c, [[-1, 1.2], [-3.9, 3.2]], '#d5b23f', 0.35); } },
  traktor: { box: () => [-3.2, -2.2, 6.4, 4.4], male: (c) => {
    rr(c, -1.8, -0.8, 4.4, 2.2, 0.4, 'rgba(0,0,0,.25)');
    for (const s of [-1, 1]) {
      rr(c, -2.3, s * 0.95 - 0.33, 1.85, 0.66, 0.22, '#141518'); for (let u = -2.15; u < -0.55; u += 0.3) linie(c, [[u, s * 0.66], [u + 0.18, s * 0.95], [u, s * 1.24]], '#3d4046', 0.09);
      rr(c, 1.15, s * 0.8 - 0.2, 1.0, 0.4, 0.13, '#141518'); for (let u = 1.25; u < 2.1; u += 0.22) linie(c, [[u, s * 0.63], [u + 0.1, s * 0.97]], '#3d4046', 0.06);
    }
    re(c, -2.55, -0.55, 0.45, 1.1, '#2b2f34'); blech(c, -0.3, -0.45, 2.5, 0.9, [0.05, 0.25, 0.25, 0.05], '#2f7d32');
    for (let x = 1.35; x < 2.05; x += 0.14) linie(c, [[x, -0.3], [x, 0.3]], '#123a16', 0.05);
    kreis(c, 0.6, -0.32, 0.13, '#3a3d42', '#111'); for (const s of [-1, 1]) rr(c, -1.85, s < 0 ? -0.72 : 0.42, 1.15, 0.3, 0.1, '#2f7d32', '#123a16', 0.03);
    blech(c, -1.65, -0.62, 1.4, 1.24, 0.2, '#3b9440'); rr(c, -1.47, -0.46, 1.04, 0.92, 0.12, '#e9ece8', '#333'); rr(c, -0.66, -0.12, 0.18, 0.24, 0.07, '#ff9a1f', '#7a3c00', 0.02);
    for (const s of [-1, 1]) kreis(c, 2.18, s * 0.28, 0.1, '#fdf3c4', '#333', 0.02);
  } },
  krad: { box: () => [-1.6, -1.1, 3.2, 2.2], male: (c, o) => {
    oval(c, 0.1, 0.3, 1.1, 0.4, 'rgba(0,0,0,.22)'); const f = o.farbe || '#1d55a6';
    for (const x of [-0.75, 0.75]) rr(c, x - 0.34, -0.1, 0.68, 0.2, 0.09, '#141518');
    linie(c, [[-0.7, 0.2], [0.05, 0.22]], '#a8afb6', 0.11); linie(c, [[0.55, 0], [0.85, 0]], '#b9bfc4', 0.13);
    rr(c, -0.62, -0.19, 0.6, 0.38, 0.14, '#222428'); oval(c, 0.2, 0, 0.38, 0.24, f); oval(c, 0.14, -0.08, 0.22, 0.07, 'rgba(255,255,255,.4)');
    linie(c, [[0.52, -0.42], [0.45, -0.15], [0.45, 0.15], [0.52, 0.42]], '#17191c', 0.075); for (const s of [-1, 1]) oval(c, 0.55, s * 0.5, 0.08, 0.06, '#333');
    rr(c, 0.66, -0.13, 0.22, 0.26, 0.1, f, '#111', 0.03); rr(c, -0.98, -0.12, 0.28, 0.24, 0.08, f, '#111', 0.03);
    for (let i = 0; i < 14; i++) kreis(c, 1.1 + (hash(i) % 100) / 300, -0.5 + (hash(i + 50) % 100) / 100, 0.025, 'rgba(215,240,255,.85)');
  } },
  boot: { box: () => [-3.2, -1.7, 6.4, 3.4], male: (c) => {
    const rumpf = [[-2.5, -0.95], [0.9, -1.0], [2.0, -0.55], [2.5, 0], [2.0, 0.55], [0.9, 1.0], [-2.5, 0.95]];
    vieleck(c, rumpf.map(([x, y]) => [x + 0.25, y + 0.35]), 'rgba(0,0,0,.2)');
    vieleck(c, rumpf, '#c8102e', '#3a0810', 0.06);
    vieleck(c, rumpf.map(([x, y]) => [x * 0.84 - 0.06, y * 0.64]), '#9aa1a8', '#222', 0.05);
    for (const x of [-1.2, 0.3]) kiste(c, x, -0.62, 0.34, 1.24, '#d9c79c');
    linie(c, [[-2.35, -0.78], [0.8, -0.82], [2.15, -0.15]], 'rgba(255,255,255,.45)', 0.08);
    rr(c, -2.95, -0.28, 0.55, 0.56, 0.14, '#23262a', '#000'); linie(c, [[-2.45, 0], [-1.7, 0.3]], '#111', 0.07);
    linie(c, [[-1.9, -0.4], [1.3, -0.25]], '#8a6a44', 0.07); oval(c, 1.35, -0.25, 0.22, 0.09, '#8a6a44'); kreis(c, 1.25, 0.3, 0.22, null, '#ff7a1a', 0.1);
  } },
  stand: { box: () => [-3, -2.6, 6, 5.2], male: (c, o, v) => {
    const f = o.farbe || ['#c8362a', '#2b6cb0', '#2f8a46', '#d98a14'][v % 4];
    rr(c, -1.65, -1.15, 4, 3, 0.1, 'rgba(0,0,0,.25)');
    rr(c, 1.65, -1.2, 0.6, 2.4, 0.06, '#a5815a', '#4a3620'); for (let i = 0; i < 6; i++) kreis(c, 1.95, -0.95 + i * 0.38, 0.12, ['#e8c51c', '#c8362a', '#f4f1e6'][i % 3], '#333', 0.02);
    for (let i = 0; i < 8; i++) { const y = -1.5 + i * 0.375; vieleck(c, [[-2, y], [0, y * 0.45], [0, (y + 0.375) * 0.45], [-2, y + 0.375]], i % 2 ? '#f4f1e6' : f); vieleck(c, [[1.75, y], [0, y * 0.45], [0, (y + 0.375) * 0.45], [1.75, y + 0.375]], i % 2 ? '#e2ded2' : ton(f, -0.18)); }
    vieleck(c, [[-2, -1.5], [1.75, -1.5], [0, -0.67]], ton(f, 0.15)); vieleck(c, [[-2, 1.5], [1.75, 1.5], [0, 0.67]], ton(f, -0.3));
    for (const s of [-1, 1]) linie(c, [[-2, s * 1.5], [0, s * 0.67], [1.75, s * 1.5]], 'rgba(0,0,0,.3)', 0.04);
    linie(c, [[0, -0.67], [0, 0.67]], '#fff', 0.09); rr(c, -2, -1.5, 3.75, 3, 0.05, null, 'rgba(0,0,0,.6)', 0.06);
  } },
  zelttruemmer: { box: () => [-12, -7, 24, 14], male: (c, o, v) => {
    const zuf = streu(v + 77);
    const aussen = [[-11, -5.2], [-6, -6], [-1, -4.4], [5, -5.8], [11, -4.6], [9.6, 0], [11, 5.4], [4, 4.7], [-2, 6], [-8, 4.8], [-11, 5.6], [-10, 0.5]];
    vieleck(c, aussen.map(([x, y]) => [x + 0.5, y + 0.7]), 'rgba(0,0,0,.22)');
    vieleck(c, aussen, 'rgba(232,228,214,.93)', 'rgba(70,66,56,.8)', 0.14);
    for (let i = 0; i < 24; i++) { const x = -9 + zuf() * 18, y = -4 + zuf() * 8; vieleck(c, [[x, y], [x + 1 + zuf() * 3, y + (zuf() - 0.5) * 2], [x + zuf() * 2, y + 0.4 + zuf() * 1.6]], i % 2 ? 'rgba(255,255,255,.55)' : 'rgba(120,112,92,.2)'); }
    for (let i = 0; i < 9; i++) { const x = -8 + zuf() * 16, y = -4 + zuf() * 8, a = zuf() * 3.14, l = 2 + zuf() * 3; const p = [[x, y], [x + Math.cos(a) * l, y + Math.sin(a) * l]]; linie(c, p.map(([a_, b]) => [a_ + 0.15, b + 0.2]), 'rgba(0,0,0,.25)', 0.22); linie(c, p, '#8d949b', 0.2); linie(c, p, '#cfd4d8', 0.07); }
    for (const [x, y] of [[-11, -5.2], [11, -4.6], [11, 5.4], [-11, 5.6]]) { linie(c, [[x, y], [x * 1.07, y * 1.2]], '#555', 0.07); kreis(c, x * 1.07, y * 1.2, 0.16, '#333'); }
  } },
};

/** Unfall- und Einsatzobjekte; o.x/o.y/o.w sind bereits auf den Kontext angewandt. */
export function maleObjekt(c, o) {
  const d = OBJ[o.typ]; if (!d) return;
  const v = hash(Math.round((o.x || 0) * 10) * 31 + Math.round((o.y || 0) * 10)) % 4;
  const g = o.typ === 'truemmer' ? Math.round((o.g || 1) * 5) / 5 : 0;
  const key = `o:${o.typ}:${o.farbe || ''}:${o.lok ? 1 : 0}${o.gekippt ? 1 : 0}${o.zug || ''}${o.kopf ? 1 : 0}:${g}:${v}`;
  const s = merke(key, () => {
    const q = g ? { ...o, g } : o, [x, y, b, h] = d.box(q);
    return blatt(x, y, b, h, o.typ === 'zelttruemmer' || o.typ === 'waggon' ? 32 : PPM_FZ, (cc) => d.male(cc, q, v));
  });
  const m = c.getTransform(), skala = Math.hypot(m.a, m.b);
  lege(c, skala < 7 ? klein('k' + key, s, 0.25) : s);
}

/* ---------- Geräte ---------- */
const GERAET = {
  abrollbehaelter: [-3.4, -1.5, 6.8, 3, (c) => behaelter(c, false, -3.05, 6.1, 2.5)],
  zeltpaket: [-0.7, -0.4, 1.4, 0.8, (c) => { rr(c, -0.5, -0.16, 1.1, 0.44, 0.2, 'rgba(0,0,0,.25)'); rr(c, -0.55, -0.24, 1.1, 0.46, 0.2, '#d8d3bd', '#5b5744', 0.025); for (const x of [-0.25, 0.2]) re(c, x, -0.24, 0.07, 0.46, '#5b3b1c'); }],
  tragegestell: [-1.3, -0.6, 2.6, 1.2, (c) => { for (const x of [-0.72, 0.72]) { linie(c, [[x - 0.2, -0.4], [x + 0.2, 0.4]], '#59626a', 0.06); linie(c, [[x + 0.2, -0.4], [x - 0.2, 0.4]], '#59626a', 0.06); } for (const y of [-0.3, 0.3]) linie(c, [[-1.12, y], [1.12, y]], '#aab1b7', 0.06); rr(c, -0.96, -0.27, 1.92, 0.54, 0.1, '#f2f4ee', '#7a837c', 0.03); rr(c, 0.56, -0.2, 0.34, 0.4, 0.08, '#dfe6ea'); }],
  schlauchrolle: [-0.4, -0.4, 0.8, 0.8, (c) => { kreis(c, 0.04, 0.05, 0.28, 'rgba(0,0,0,.25)'); kreis(c, 0, 0, 0.28, '#e9e4d6', '#8a826c', 0.03); for (const r of [0.21, 0.14, 0.08]) kreis(c, 0, 0, r, null, '#a49b82', 0.025); kreis(c, 0.24, 0.1, 0.06, '#c9ced3', '#444', 0.015); }],
  schlauchkorb: [-0.6, -0.5, 1.2, 1, (c) => { rr(c, -0.42, -0.26, 0.92, 0.62, 0.05, 'rgba(0,0,0,.25)'); rr(c, -0.46, -0.32, 0.92, 0.62, 0.05, '#aeb5ba', '#50585e', 0.04); for (let i = 0; i < 5; i++) linie(c, [[-0.36 + i * 0.18, -0.24], [-0.36 + i * 0.18, 0.22]], '#eee8d8', 0.11); }],
  rucksack: [-0.55, -0.5, 1.1, 1, (c) => { rr(c, -0.3, -0.24, 0.66, 0.56, 0.1, 'rgba(0,0,0,.25)'); rr(c, -0.36, -0.32, 0.66, 0.56, 0.1, '#d3201c', '#3a0503', 0.03); re(c, -0.36, -0.07, 0.66, 0.05, '#eef2f4'); rr(c, -0.2, -0.27, 0.34, 0.17, 0.04, '#e8483a', '#5a0a06', 0.02); kreis(c, -0.03, 0.09, 0.1, '#fff'); kreuz(c, -0.03, 0.09, 0.07, '#e3131b'); for (const y of [-0.2, 0.12]) linie(c, [[-0.36, y], [-0.43, y + 0.03]], '#111', 0.04); }],
  rucksackoffen: [-0.7, -0.6, 1.4, 1.2, (c) => { rr(c, -0.5, -0.36, 1.06, 0.82, 0.08, 'rgba(0,0,0,.25)'); rr(c, -0.56, -0.44, 0.52, 0.8, 0.07, '#d3201c', '#3a0503', 0.03); rr(c, -0.02, -0.44, 0.52, 0.8, 0.07, '#b81a17', '#3a0503', 0.03); for (const [x, y, f] of [[-0.5, -0.36, '#2f6fbd'], [-0.27, -0.36, '#e8b51c'], [-0.5, -0.1, '#3a9a4a'], [-0.27, -0.1, '#f2f3f0'], [0.04, -0.36, '#f2f3f0'], [0.27, -0.36, '#d9e6f0'], [0.04, -0.06, '#e8772a'], [0.27, -0.06, '#f2f3f0']]) rr(c, x, y, 0.19, 0.2, 0.03, f, 'rgba(0,0,0,.35)', 0.012); }],
  zeltheizung: [-1.6, -0.8, 3.2, 1.6, (c) => { rr(c, -1.1, -0.38, 1.3, 0.9, 0.1, 'rgba(0,0,0,.25)'); for (const y of [-0.32, 0.32]) kreis(c, -0.8, y * 1.35, 0.13, '#17181b'); rr(c, -1.18, -0.46, 1.3, 0.92, 0.12, '#e0641a', '#5a2400', 0.03); riffel(c, -1.08, -0.34, 0.6, 0.68, '#c9ced3'); kreis(c, -0.22, -0.22, 0.12, '#3a3d42', '#c9ced3', 0.03); rr(c, -0.35, 0.02, 0.32, 0.26, 0.03, '#2b2e33'); kreis(c, -0.27, 0.15, 0.04, '#ff4a2a'); kreis(c, -0.13, 0.15, 0.04, '#4dd06a'); for (let i = 0; i < 9; i++) rr(c, 0.1 + i * 0.155, -0.24, 0.13, 0.48, 0.05, i % 2 ? '#e8a13a' : '#f3b34c', 'rgba(90,50,0,.5)', 0.015); }],
  toilette: [-0.8, -0.8, 1.6, 1.6, (c) => { rr(c, -0.5, -0.46, 1.1, 1.1, 0.06, 'rgba(0,0,0,.25)'); rr(c, -0.56, -0.56, 1.1, 1.1, 0.06, '#2a7fc0', '#0c2f4d', 0.03); rr(c, -0.44, -0.44, 0.86, 0.86, 0.05, '#e6edf2'); kreis(c, -0.2, -0.2, 0.09, '#9aa1a8', '#444', 0.02); }],
  lagertisch: [-1.2, -0.6, 2.4, 1.2, (c) => { rr(c, -0.95, -0.28, 2, 0.7, 0.04, 'rgba(0,0,0,.22)'); rr(c, -1, -0.35, 2, 0.7, 0.04, '#cfd5da', '#59626a', 0.025); for (const [x, f] of [[-0.92, '#f2f3f0'], [-0.62, '#2f6fbd'], [-0.32, '#e8b51c'], [-0.02, '#d3201c'], [0.28, '#f2f3f0'], [0.58, '#3a9a4a']]) { rr(c, x, -0.27, 0.25, 0.24, 0.02, f, 'rgba(0,0,0,.45)', 0.015); rr(c, x, 0.03, 0.25, 0.22, 0.02, ton(f, -0.12), 'rgba(0,0,0,.4)', 0.015); } }],
  aluboxen: [-0.9, -0.7, 1.8, 1.4, (c) => { for (const [x, y, w, f] of [[-0.65, -0.45, 0.6, '#c3c9ce'], [0.02, -0.45, 0.6, '#b4bbc1'], [-0.65, 0.02, 0.6, '#aeb5bb'], [0.02, 0.02, 0.6, '#c9ced3']]) { kiste(c, x, y, w, 0.4, f); linie(c, [[x + 0.2, y + 0.33], [x + 0.4, y + 0.33]], '#33383e', 0.03); re(c, x + 0.05, y + 0.08, 0.16, 0.12, '#fff'); } }],
  waschplatz: [-0.8, -0.6, 1.6, 1.2, (c) => { rr(c, -0.6, -0.3, 1.2, 0.62, 0.05, '#e9edf0', '#59626a', 0.03); for (const x of [-0.3, 0.3]) { oval(c, x, 0, 0.21, 0.19, '#bcd9ec'); kreis(c, x, 0, 0.03, '#555'); linie(c, [[x, -0.25], [x, -0.1]], '#8a939b', 0.05); } }],
  stromerzeuger: [-0.8, -0.6, 1.6, 1.2, (c) => {
    rr(c, -0.5, -0.3, 1.1, 0.75, 0.08, 'rgba(0,0,0,.25)'); rr(c, -0.58, -0.4, 1.1, 0.78, 0.08, '#d8301f', '#300', 0.025);
    rr(c, -0.58, -0.4, 1.1, 0.78, 0.08, null, '#1c1e21', 0.07); rr(c, -0.45, -0.28, 0.52, 0.54, 0.1, '#2b2e33'); kreis(c, -0.19, -0.01, 0.11, '#c9ced3', '#111');
    rr(c, 0.14, -0.28, 0.3, 0.54, 0.04, '#e6e8ea'); for (let i = 0; i < 3; i++) kreis(c, 0.29, -0.17 + i * 0.16, 0.05, '#1b5fc4', '#111', 0.012);
  }],
  lichtmast: [-1.3, -1.3, 2.6, 2.6, (c) => {
    for (let i = 0; i < 3; i++) { const a = i * TAU / 3 + 0.5; linie(c, [[0, 0], [Math.cos(a) * 1.0, Math.sin(a) * 1.0]], '#4a4f55', 0.09); kreis(c, Math.cos(a), Math.sin(a), 0.1, '#222'); }
    kreis(c, 0, 0, 0.16, '#9aa1a8', '#222'); rr(c, -0.14, -0.62, 0.28, 1.24, 0.07, '#33373d', '#000');
    for (const s of [-0.58, -0.16, 0.26]) rr(c, -0.08, s, 0.3, 0.32, 0.07, '#fff6c4', '#8a7a30', 0.025);
  }],
  sanbox: [-0.5, -0.4, 1, 0.8, (c) => { kiste(c, -0.34, -0.24, 0.66, 0.46, '#d8301f'); re(c, -0.34, -0.24, 0.66, 0.11, '#e8e8e4'); kreuz(c, -0.01, 0.05, 0.12, '#fff'); linie(c, [[-0.1, -0.2], [0.08, -0.2]], '#222', 0.045); }],
  sauerstoff: [-0.55, -0.4, 1.1, 0.8, (c) => { for (const y of [-0.13, 0.13]) { rr(c, -0.36, y - 0.08, 0.66, 0.2, 0.09, 'rgba(0,0,0,.25)'); rr(c, -0.4, y - 0.11, 0.66, 0.2, 0.09, '#f2f3f0', '#444', 0.02); rr(c, -0.4, y - 0.11, 0.17, 0.2, [0.09, 0, 0, 0.09], '#1b5fc4'); kreis(c, 0.32, y - 0.01, 0.065, '#9aa1a8', '#222', 0.02); } }],
  trage: [-1.3, -0.55, 2.6, 1.1, (c) => {
    for (const y of [-0.3, 0.3]) { linie(c, [[-1.15, y], [1.15, y]], '#9aa1a8', 0.06); for (const x of [-1.12, 1.12]) linie(c, [[x - 0.08, y], [x + 0.08, y]], '#17181b', 0.09); }
    rr(c, -0.93, -0.25, 1.94, 0.6, 0.16, 'rgba(0,0,0,.2)'); rr(c, -0.98, -0.31, 1.96, 0.62, 0.16, '#e8791a', '#5a2c00', 0.025); rr(c, -0.9, -0.2, 0.36, 0.4, 0.1, '#f4f4f0', '#888', 0.015);
    for (const x of [-0.1, 0.5]) re(c, x, -0.31, 0.08, 0.62, '#23262a');
  }],
  pylon: [-0.35, -0.35, 0.7, 0.7, (c) => { rr(c, -0.19, -0.19, 0.42, 0.42, 0.05, 'rgba(0,0,0,.2)'); rr(c, -0.22, -0.22, 0.44, 0.44, 0.06, '#26282b'); kreis(c, 0, 0, 0.18, '#ff5a0e', '#7a2a00', 0.015); kreis(c, 0, 0, 0.12, '#f4f4f0'); kreis(c, 0, 0, 0.07, '#ff6a1a'); kreis(c, -0.03, -0.03, 0.025, '#ffc7a0'); }],
  absperrband: [-2.2, -0.35, 4.4, 0.7, (c) => {
    c.save(); c.translate(0.08, 0.14); linie(c, [[-2, 0], [0, 0.07], [2, 0]], 'rgba(0,0,0,.18)', 0.1); c.restore();
    for (let i = 0; i < 20; i++) { const x = -2 + i * 0.2, y = (u) => Math.sin((u + 2) / 4 * Math.PI) * 0.07; linie(c, [[x, y(x)], [x + 0.2, y(x + 0.2)]], i % 2 ? '#f6f6f2' : '#d8141c', 0.1, 'butt'); }
    for (const x of [-2, 2]) { kreis(c, x, 0, 0.14, '#2b2e33', '#c9ced3', 0.04); kreis(c, x, 0, 0.05, '#c9ced3'); }
  }],
  funktisch: [-1.1, -1, 2.2, 2, (c) => {
    rr(c, -0.68, -0.33, 1.5, 0.82, 0.05, 'rgba(0,0,0,.25)'); rr(c, -0.75, -0.42, 1.5, 0.84, 0.05, '#b58c5c', '#4a3620', 0.025);
    rr(c, -0.66, -0.3, 0.56, 0.42, 0.03, '#f7f6f0', '#777', 0.012); for (let i = 0; i < 4; i++) linie(c, [[-0.6, -0.22 + i * 0.09], [-0.18, -0.22 + i * 0.09]], '#778', 0.014);
    for (let i = 0; i < 3; i++) { const y = -0.3 + i * 0.22; rr(c, 0.05, y, 0.26, 0.13, 0.04, '#1d1f23'); linie(c, [[0.3, y + 0.03], [0.45, y - 0.02]], '#111', 0.025); kreis(c, 0.1, y + 0.065, 0.02, '#4dd06a'); }
    rr(c, 0.45, -0.26, 0.24, 0.5, 0.03, '#33373d', '#000'); re(c, 0.47, -0.22, 0.17, 0.42, '#6fa8dc'); kiste(c, -0.6, 0.18, 0.5, 0.16, '#e8c51c');
    for (const x of [-0.35, 0.35]) rr(c, x - 0.2, 0.55, 0.4, 0.34, 0.09, '#3d5a40', '#1c2a1e');
  }],
  feldkueche: [-1.7, -1.3, 3.4, 2.6, (c) => {
    rr(c, -0.95, -0.55, 2.2, 1.45, 0.15, 'rgba(0,0,0,.25)'); for (const s of [-1, 1]) rr(c, -0.4, s * 0.8 - 0.14, 0.8, 0.28, 0.11, '#141518');
    linie(c, [[1.05, -0.35], [1.6, 0], [1.05, 0.35]], '#2b2f34', 0.09); riffel(c, -1.2, -0.7, 2.3, 1.4, '#6f7d55');
    for (const x of [-0.75, 0.05]) { kreis(c, x, -0.25, 0.34, '#d9dde0', '#444', 0.04); kreis(c, x - 0.05, -0.3, 0.22, '#eef0f2'); linie(c, [[x - 0.12, -0.25], [x + 0.12, -0.25]], '#333', 0.055); }
    rr(c, -1.0, 0.18, 1.3, 0.42, 0.05, '#2b2e33'); for (let i = 0; i < 3; i++) kreis(c, -0.75 + i * 0.4, 0.39, 0.12, '#b9bfc4', '#111', 0.025);
    kreis(c, 0.72, 0.3, 0.2, '#3a3d42', '#c9ced3', 0.04); kreis(c, 0.72, 0.3, 0.09, '#000'); oval(c, 0.95, 0.12, 0.2, 0.15, 'rgba(230,230,230,.4)'); oval(c, 1.25, -0.1, 0.28, 0.2, 'rgba(230,230,230,.25)');
    kiste(c, 0.45, -0.55, 0.45, 0.4, '#c9ced3');
  }],
  biertischgarnitur: [-1.35, -0.9, 2.7, 1.8, (c) => {
    for (const y of [-0.62, 0.36]) { rr(c, -1.04, y + 0.07, 2.2, 0.26, 0.03, 'rgba(0,0,0,.2)'); rr(c, -1.1, y, 2.2, 0.26, 0.03, '#d98a1f', '#6a3c06', 0.025); }
    rr(c, -1.02, -0.2, 2.2, 0.52, 0.03, 'rgba(0,0,0,.2)'); rr(c, -1.1, -0.27, 2.2, 0.52, 0.03, '#e89a2a', '#6a3c06', 0.025);
    for (const y of [-0.1, 0.08]) linie(c, [[-1.08, y], [1.08, y]], '#b06a10', 0.016);
    for (const [x, y] of [[-0.65, -0.12], [0.1, 0.08], [0.7, -0.1]]) { kreis(c, x, y, 0.09, '#f4f4f0', '#888', 0.015); kreis(c, x, y, 0.045, '#8a5a2e'); }
  }],
  muell: [-0.75, -0.65, 1.5, 1.3, (c) => {
    for (const [x, y, r, f] of [[-0.2, -0.08, 0.32, '#3a5ea8'], [0.25, 0.1, 0.28, '#2e3136'], [-0.05, 0.22, 0.2, '#2e3136']]) { kreis(c, x + 0.07, y + 0.09, r, 'rgba(0,0,0,.2)'); kreis(c, x, y, r, f, '#111', 0.02); oval(c, x - r * 0.3, y - r * 0.35, r * 0.35, r * 0.18, 'rgba(255,255,255,.3)', -0.6); linie(c, [[x, y], [x + r * 0.3, y - r * 0.2]], '#999', 0.035); }
    for (let i = 0; i < 16; i++) { const x = -0.6 + (hash(i) % 100) / 85, y = -0.5 + (hash(i + 31) % 100) / 100; re(c, x, y, 0.07, 0.045, ['#eee', '#e8c51c', '#c8362a', '#8a6a44'][i % 4]); }
  }],
  wassersack: [-0.9, -0.7, 1.8, 1.4, (c) => {
    rr(c, -0.62, -0.38, 1.4, 0.95, 0.4, 'rgba(0,0,0,.22)'); rr(c, -0.7, -0.48, 1.4, 0.96, 0.4, '#2b6cb0', '#0d2d55', 0.035);
    oval(c, -0.18, -0.17, 0.36, 0.15, 'rgba(255,255,255,.3)', -0.3); for (const x of [-0.3, 0.28]) linie(c, [[x, -0.44], [x + 0.04, 0.44]], '#194878', 0.04);
    kreis(c, 0.45, 0, 0.11, '#c9ced3', '#222'); kreis(c, 0.45, 0, 0.045, '#333');
  }],
};

/** Kleine Requisiten, zentriert im Ursprung */
export function maleGeraet(c, art) {
  const d = GERAET[art]; if (!d) return;
  lege(c, merke('g:' + art, () => blatt(d[0], d[1], d[2], d[3], 96, d[4])));
}
