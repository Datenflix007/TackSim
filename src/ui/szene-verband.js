// Lesbare Lagekarte: Vor Ort steht nur die wichtigste Stelle. Alles, was dort liegt oder steht (weitere Stellen, Zuege,
// Gruppen, Einzelfahrzeuge), haengt als Gliederung mit Verbindungslinien seitlich daneben. Beschriftungen weichen aus.
import { TYPEN, staerke } from '../data/fahrzeuge.js';
import { inPoly } from '../karte/geo.js';
import { maleTrupp } from './grafik.js';
const TAU = 6.2832; const SCHRIFT = '"Barlow Semi Condensed","Bahnschrift","Arial Narrow",sans-serif';
const RANG = ['uhs', 'bhp', 'pa', 'el', 'dekon', 'triage', 'leuchtturm', 'infopunkt', 'sandsack', 'unterkunft', 'betreuung', 'verpflegung', 'rmhp', 'br', 'eal', 'psnv', 'hlp', 'sammel', 'presse', 'tot'];
const ORGS = ['fw', 'hiorg', 'thw', 'pol', 'ext'];
export const ORGFARBE = { fw: '#d0131f', hiorg: '#e06a00', thw: '#1d4aa3', pol: '#14803a', ext: '#6a7278' };
const ARTORG = { fw: 'fw', cbrn: 'fw', san: 'hiorg', arzt: 'hiorg', fuehr: 'fw', hund: 'hiorg', bt: 'hiorg', psnv: 'hiorg', wr: 'hiorg', kueche: 'hiorg', thw: 'thw', pol: 'pol', sek: 'pol', ext: 'ext' };
const LINKS = ['pa', 'bhp', 'uhs', 'triage', 'rmhp', 'betreuung', 'unterkunft', 'verpflegung', 'psnv', 'leuchtturm', 'infopunkt', 'tot'];
const KURZ = { leuchtturm: 'Leuchtturm', infopunkt: 'Infopunkt', sandsack: 'Sandsackplatz', pa: 'Ablage', bhp: 'BHP 50', rmhp: 'Halteplatz', br: 'Bereitstellung', triage: 'Sichtung', unterkunft: 'Unterkunft', verpflegung: 'Verpflegung', psnv: 'PSNV', presse: 'Presse', el: 'Einsatzleitung', eal: 'EAL', betreuung: 'Betreuung', dekon: 'Dekon', hlp: 'Landeplatz', uhs: 'UHS', sammel: 'Sammelstelle', tot: 'Totenablage' };

export const verbandSzene = {
  /* ---------- Platzverwaltung im Bild ---------- */
  nimm(x, y, b, h) { this.belegt.push([x, y, x + b, y + h]); },
  deckung(x, y, b, h) { let s = 0; for (const q of this.belegt) { const u = Math.min(x + b, q[2]) - Math.max(x, q[0]), v = Math.min(y + h, q[3]) - Math.max(y, q[1]); if (u > 0 && v > 0) s += u * v; } return s; },
  /** Beschriftung an der ersten freien Stelle rund um den Punkt; ohne Platz entfaellt sie, ausser sie ist wichtig */
  textFrei(t, X, Y, o = {}) {
    const c = this.c, gr = o.gr || 12; c.font = `${o.gew || 600} ${gr}px ${SCHRIFT}`; const b = c.measureText(t).width + 10, h = gr * 1.5, r = o.r || 12; const L = [[X - b / 2, Y + (o.unten ?? r)], [X + r + 2, Y - h / 2 + (o.mitte || 0)], [X - r - b - 2, Y - h / 2 + (o.mitte || 0)], [X - b / 2, Y - (o.oben ?? r) - h]]; let best = null, bw = 1e9; for (const [x, y] of L) { const w = this.deckung(x, y, b, h); if (w < bw) { bw = w; best = [x, y]; if (!w) break; } } if (bw > b * h * 0.12 && !o.muss) return false;
    this.nimm(best[0], best[1], b, h); this.text(t, best[0] + b / 2, best[1] + h / 2, o); return true;
  },
  stelleText(s) { const sim = this.sim; if (s.status !== 'ok') return `${KURZ[s.typ]} ${s.status === 'schluessel' ? 'wird geöffnet' : s.status === 'geplant' ? 'wartet auf Material' : Math.round(s.bau * 100) + ' %'}`; const D = { fw: 'Feuerwehr', rd: 'Rettungsdienst', pol: 'Polizei' }[s.fuer]; return KURZ[s.typ] + (D ? ' ' + D : '') + (['pa', 'bhp', 'uhs', 'triage'].includes(s.typ) && !this.blind ? ` ${s.n || 0}/${sim.kap(s)}` : ['rmhp', 'br'].includes(s.typ) ? ' ' + this.belegung(s) : ''); },

  /* ---------- Verbaende an Stellen ---------- */
  /** Ordnet Stellen und stehende Fahrzeuge Ankern zu. Liefert die Kennungen, die damit gezeichnet sind */
  _verbaende() {
    const { sim } = this, z = this.s.z, G = this.optionen.groesse; const weg = { S: new Set(), F: new Set() }; if (z >= 5) return weg; const nah = (z < 0.5 ? 78 : z < 1.2 ? 62 : 46) * Math.sqrt(G); const A = [], zu = new Map();
    const S = Object.values(sim.S).filter((s) => this.sichtbar(s.x, s.y)).sort((a, b) => RANG.indexOf(a.typ) - RANG.indexOf(b.typ) || a.angelegt - b.angelegt);
    for (const s of S) { const [X, Y] = this.zuPx(s.x, s.y); const a = this.auswahl.has(s.id) && z > 1.2 ? null : A.find((q) => q.s.lage === s.lage && Math.hypot(q.X - X, q.Y - Y) < nah); if (a) { a.sub.push(s); zu.set(s.id, a); } else { const n = { s, X, Y, sub: [], F: [] }; A.push(n); zu.set(s.id, n); } weg.S.add(s.id); }
    // Ohne eingerichtete Stelle wird die Einsatzstelle selbst zum Anker
    if (z < 3.2) for (const l of Object.values(sim.L)) { if (l.status === 'beendet' || !l.eintreffen || ['sanfall', 'wachdienst', 'kats'].includes(l.art) || !this.sichtbar(l.x, l.y)) continue; const [X, Y] = this.zuPx(l.x, l.y); if (A.some((q) => q.s.lage === l.id && Math.hypot(q.X - X, q.Y - Y) < 130)) continue; A.push({ s: { id: 'L' + l.id, typ: 'lage', lage: l.id, pseudo: true, x: l.x, y: l.y }, X, Y, sub: [], F: [] }); }
    const halt = sim.veranst?.halt; for (const f of Object.values(sim.F)) { if (f.status === 2 || f.weg || (f.ab !== null && f.status !== 1) || this.auswahl.has(f.id) || !this.sichtbar(f.x, f.y)) continue; const [X, Y] = this.zuPx(f.x, f.y); let a = f.stelle ? zu.get(f.stelle) : f.standort && f.status === 1 ? zu.get(halt) : null; if (!a && z < 3.2) { let d = Math.max(72, 40 * z) * Math.sqrt(G); for (const q of A) { if (f.lage && q.s.lage !== f.lage && q.s.lage !== sim.veranst?.lage) continue; const e = Math.hypot(q.X - X, q.Y - Y); if (e < d) { d = e; a = q; } } } if (a) { a.F.push(f); weg.F.add(f.id); } }
    this.anker = A; for (const a of A) this._anker(a); for (const a of A) this._gliederung(a); this._randstellen(weg); return weg;
  },
  _anker(a) {
    const { sim } = this, z = this.s.z, G = this.optionen.groesse, br = Math.min(48, 38 + z * 5) * G; a.br = br; const s = a.s; if (s.pseudo) { a.br = 26; a.Y -= 20; return; } if (z > 1.6) a.Y -= Math.min(z > 5 ? 260 : 70, ({ bhp: 20, pa: 8, uhs: 7, dekon: 8, rmhp: 0, br: 0, unterkunft: 9 }[s.typ] ?? 5) * (s.k || 1) * z * 0.9) + (['rmhp', 'br'].includes(s.typ) ? 0 : 12); const { X, Y } = a; this.stellenBild(s, X, Y, br); this.nimm(X - br / 2, Y - br * 0.45, br, br * 0.9); const voll = s.n >= sim.kap(s) && ['pa', 'bhp', 'uhs'].includes(s.typ); const t = this.stelleText(s); this.c.font = `600 12px ${SCHRIFT}`; const b = this.c.measureText(t).width + 10; this.nimm(X - b / 2, Y + br * 0.42, b, 18); this.text(t, X, Y + br * 0.42 + 9, { gr: 12, feld: 'rgba(255,255,255,.94)', farbe: voll ? '#c8102e' : '#14191c' }); this.warnung(s, X, Y, br); this.treff('stelle', s.id, X, Y, br * 0.5, 3);
  },
  warnung(s, X, Y, br) { if (!(s.strom === 'aus' || s.o2 || s.stoerung) || Math.sin(this.zeit * 6) < -0.3) return; this.text(s.strom === 'aus' ? 'kein Strom' : s.o2 ? 'O₂ knapp' : 'Unruhe', X, Y - br * 0.42 - 9, { gr: 12, feld: '#c8102e', farbe: '#fff' }); },
  /** Zeilen: weitere Stellen, dann Verbaende je Organisation */
  zeilen(a) {
    const Z = a.sub.map((s) => ({ art: 'stelle', re: LINKS.includes(s.typ) ? -1 : 1, id: s.id, mal: (x, y, b) => this.stellenBild(s, x, y, b), text: this.stelleText(s), rot: s.n >= this.sim.kap(s) && ['pa', 'bhp', 'uhs'].includes(s.typ) })); const je = {}; for (const f of a.F) (je[TYPEN[f.typ].org] ||= []).push(f);
    for (const org of ORGS) { const F = je[org]; if (!F) continue; if (F.length === 1) { const f = F[0]; Z.push({ art: 'fz', re: org === 'hiorg' ? -1 : 1, id: f.id, mal: (x, y, b) => this.fzBild(f, x, y, b), text: `${TYPEN[f.typ].kurz} ${f.ruf.split(' ').at(-1)}`, pause: f.pause?.txt }); continue; } const n = {}; for (const f of F) n[TYPEN[f.typ].kurz] = (n[TYPEN[f.typ].kurz] || 0) + 1; const S = F.reduce((s, f) => staerke(f.typ).map((v, i) => v + s[i]), [0, 0, 0, 0]); const T = Object.entries(n).sort((p, q) => q[1] - p[1]); const text = T.slice(0, 4).map(([k, m]) => m > 1 ? `${m} ${k}` : k).join(', ') + (T.length > 4 ? ` +${T.slice(4).reduce((s, q) => s + q[1], 0)}` : ''); Z.push({ art: 'gruppe', re: org === 'hiorg' ? -1 : 1, id: F.map((f) => f.id), mal: (x, y, b) => this.formationsBild(org, S[3], x, y, b), text, st: S.join('/') }); }
    return Z;
  },
  /** Hilfsorganisationen stehen immer links, Feuerwehr, THW und Polizei immer rechts */
  _gliederung(a) { const Z = this.zeilen(a); for (const re of [-1, 1]) this._seite(a, Z.filter((q) => q.re === re), re); },
  _seite(a, Z, fest) {
    if (!Z.length) return; const c = this.c, G = Math.sqrt(this.optionen.groesse), H = 27 * G, IB = 31 * G, L = 15; let tb = 0; for (const q of Z) { c.font = `600 12px ${SCHRIFT}`; q.b = c.measureText(q.text).width; if (q.st) { c.font = `600 10.5px ${SCHRIFT}`; q.b = Math.max(q.b, c.measureText(q.st).width); } tb = Math.max(tb, q.b); } const B = IB + tb + 16, HH = Z.length * H + 4; const { X, Y, br } = a;
    const merk = (this.seiten ||= new Map()), alt = merk.get(a.s.id + fest); const kand = []; for (const dy of [0, -0.5, 0.5, -1, 1]) for (const re of [1, -1]) kand.push({ re, dy, x: re > 0 ? X + br / 2 + L + 5 : X - br / 2 - L - 5 - B, y: Y - HH / 2 + dy * (HH + 10) }); let best = null, bw = 1e12; for (const k of kand) { let w = this.deckung(k.x, k.y, B, HH) + Math.abs(k.dy) * 260 + (k.re !== fest ? 4e4 : 0); if (k.x < 4 || k.x + B > this.s.w - 4) w += 9e4; if (k.y < 60 || k.y + HH > this.s.h - 60) w += 2e4; if (alt && alt.re === k.re && alt.dy === k.dy) w -= 900; if (w < bw) { bw = w; best = k; } } merk.set(a.s.id + fest, { re: best.re, dy: best.dy });
    const { re, x, y } = best; this.nimm(x, y, B, HH); const tx = re > 0 ? x - 8 : x + B + 8, ix = re > 0 ? x + IB / 2 + 3 : x + B - IB / 2 - 3;
    (this.nachher ||= []).push(() => {
    c.strokeStyle = 'rgba(255,255,255,.85)'; const linien = () => { c.beginPath(); const y0 = y + 2 + H / 2, y1 = y + 2 + H * (Z.length - 0.5); c.moveTo(X + re * (br / 2 - 1), Y); c.lineTo(tx, Y); c.moveTo(tx, Math.min(y0, Y)); c.lineTo(tx, Math.max(y1, Y)); for (let i = 0; i < Z.length; i++) { c.moveTo(tx, y + 2 + H * (i + 0.5)); c.lineTo(re > 0 ? x : x + B, y + 2 + H * (i + 0.5)); } c.stroke(); }; c.lineWidth = 4.5; linien(); c.strokeStyle = '#14191c'; c.lineWidth = 1.6; linien();
    c.fillStyle = 'rgba(250,250,247,.93)'; c.strokeStyle = 'rgba(20,25,28,.45)'; c.lineWidth = 1; c.beginPath(); c.roundRect(x, y, B, HH, 4); c.fill(); c.stroke();
    Z.forEach((q, i) => { const Q = y + 2 + H * (i + 0.5); q.mal(ix, Q, IB); const t = re > 0 ? x + IB + 9 : x + 7; this.text(q.text, t, q.st || q.pause ? Q - 5.5 : Q, { al: 'left', gr: 12, farbe: q.rot ? '#c8102e' : '#14191c', hof: 'transparent' }); if (q.st || q.pause) this.text(q.st || q.pause, t, Q + 6.5, { al: 'left', gr: 10.5, farbe: '#4a555b', hof: 'transparent' }); for (let u = x + 12; u < x + B; u += 24) this.treff(q.art, q.id, u, Q, H * 0.45, 3.2); }); });
  },

  /* ---------- Trupps erkennbar machen ---------- */
  /** Farbiger Ring am Boden: gehoert zusammen, gehoert zu welcher Organisation */
  _truppRing(t) { const c = this.c, z = this.s.z, f = this.truppFarbe(t), r = t.traegt ? 1.9 : t.n > 2 ? 1.45 : 1.25; const an = this.auswahl.has(t.id); c.save(); c.translate(t.x, t.y); c.beginPath(); c.arc(0, 0, r, 0, TAU); c.fillStyle = f + '38'; c.fill(); c.lineWidth = Math.max(0.07, 2.2 / z); c.strokeStyle = 'rgba(255,255,255,.85)'; c.stroke(); c.lineWidth = Math.max(0.05, 1.5 / z); c.strokeStyle = an ? '#d94a12' : f; if (t.im === false && !t.auf && !t.streife && !t.halt) c.setLineDash([0.35, 0.25]); c.stroke(); c.setLineDash([]); c.restore(); },
  truppFarbe(t) { return ORGFARBE[t.fz && this.sim.F[t.fz] ? TYPEN[this.sim.F[t.fz].typ].org : ARTORG[t.art]] || '#444c51'; },
  truppName(t) { if (!t.fz) return t.name; const f = this.sim.F[t.fz]; const n = t.name.split(' ').at(-1), k = f ? TYPEN[f.typ].kurz : ''; return `${k === n ? '' : k} ${n}${f && f.trupps.length > 1 ? ', Trupp ' + (t.nr + 1) : ''}`.trim(); },

  /* ---------- Festgelaende: Zaun und Tore ---------- */
  _tore() {
    const V = this.sim.veranst; if (!V?.tore) return; const c = this.c, z = this.s.z;
    if (z > 1.4) { c.strokeStyle = '#8b959b'; c.lineWidth = 0.14; c.beginPath(); V.gebiet.forEach((q, i) => i ? c.lineTo(q[0], q[1]) : c.moveTo(q[0], q[1])); c.closePath(); c.stroke(); if (z > 3) { c.fillStyle = '#c9ced1'; V.gebiet.forEach((a, i) => { const b = V.gebiet[(i + 1) % V.gebiet.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]); for (let s = 0; s < L; s += 3.5) { const x = a[0] + (b[0] - a[0]) * s / L, y = a[1] + (b[1] - a[1]) * s / L; if (this.sichtbar(x, y, 1)) c.fillRect(x - 0.18, y - 0.18, 0.36, 0.36); } }); } }
    for (const t of V.tore) { if (!this.sichtbar(t.x, t.y, 30)) continue; const w = Math.atan2(t.ny, t.nx); this.bei(t.x, t.y, w, () => { if (t.modus === 'frei') { c.fillStyle = 'rgba(255,255,255,.3)'; c.fillRect(-24, -3, 30, 6); c.strokeStyle = 'rgba(23,128,58,.75)'; c.lineWidth = Math.max(0.2, 1.4 / z); c.setLineDash([1.6, 1.2]); c.beginPath(); c.moveTo(-24, -3); c.lineTo(6, -3); c.moveTo(-24, 3); c.lineTo(6, 3); c.stroke(); c.setLineDash([]); }
      const d = Math.max(0.5, 3.2 / z); c.fillStyle = '#59646b'; for (const s of [-1, 1]) c.fillRect(-d / 2, s * 4.2 - d / 2, d, d); c.strokeStyle = t.modus === 'zu' ? '#c8102e' : t.auf >= 1 ? '#17803a' : '#c98b00'; c.lineWidth = Math.max(0.35, 3 / z); c.lineCap = 'round'; for (const s of [-1, 1]) { const a = t.auf * 1.35; c.beginPath(); c.moveTo(0, s * 4.1); c.lineTo(-Math.sin(a) * 4, s * (4.1 - Math.cos(a) * 4)); c.stroke(); } c.lineCap = 'butt'; if (z > 2.4) for (const s of [-1, 1]) this.bei(-1.6, s * 5.6, s > 0 ? -1.57 : 1.57, () => maleTrupp(c, { art: 'ordner', n: 1, nr: t.nr || 3 + s }, this.zeit, { z: z * 1.3 }), 1.3); }); }
  },
  _toreText() { const V = this.sim.veranst; if (!V?.tore || this.s.z < 0.55) return; for (const t of V.tore) { if (!this.sichtbar(t.x, t.y)) continue; const [X, Y] = this.zuPx(t.x, t.y); this.textFrei(t.name, X, Y, { gr: 11, gew: 700, r: 10, feld: t.modus === 'zu' ? '#c8102e' : t.auf >= 1 ? '#17803a' : '#8a6200', farbe: '#fff', muss: this.auswahl.has(t.id) }); this.treff('tor', t.id, X, Y, 12, 2.4); } },

  /* ---------- Tankstellen, Maerkte ---------- */
  _orteText() { const z = this.s.z, c = this.c; if (z < 0.32 || z > 9) return; for (const art of ['tanke', 'markt']) for (const o of this.sim.orte?.[art] || []) { if (!this.sichtbar(o.hx, o.hy)) continue; const [X, Y] = this.zuPx(o.hx, o.hy); if (this.deckung(X - 9, Y - 9, 18, 18) > 60) continue; c.fillStyle = art === 'tanke' ? '#1b5fa0' : '#7a4a93'; c.beginPath(); c.roundRect(X - 9, Y - 9, 18, 18, 3); c.fill(); c.strokeStyle = '#fff'; c.lineWidth = 1.5; c.stroke(); c.beginPath(); if (art === 'tanke') { c.rect(X - 4.5, Y - 5, 6, 10); c.moveTo(X + 1.5, Y - 1); c.lineTo(X + 4, Y - 1); c.lineTo(X + 4, Y + 4); c.moveTo(X - 3, Y - 2); c.lineTo(X, Y - 2); } else { c.moveTo(X - 6, Y - 5); c.lineTo(X - 4, Y - 5); c.lineTo(X - 2, Y + 2); c.lineTo(X + 4, Y + 2); c.lineTo(X + 5.5, Y - 3); c.lineTo(X - 3.4, Y - 3); c.moveTo(X - 0.6, Y + 5); c.arc(X - 1.4, Y + 5, 0.9, 0, TAU); c.moveTo(X + 4.4, Y + 5); c.arc(X + 3.6, Y + 5, 0.9, 0, TAU); } c.stroke(); this.nimm(X - 9, Y - 9, 18, 18); if (z > 0.9) this.textFrei(o.name, X, Y, { gr: 11, r: 10, feld: 'rgba(255,255,255,.85)' }); } },

  /* ---------- Einsatz hervorheben, etwa beim Zeigen in einer Auswahlliste ---------- */
  _hervor() {
    const l = this.hervor && this.sim.L[this.hervor]; if (!l) return; const c = this.c, { w, h } = this.s, [X, Y] = this.zuPx(l.x, l.y); c.fillStyle = 'rgba(12,18,22,.34)'; c.beginPath(); c.rect(0, 0, w, h); const r = Math.max(46, (l.radius || 12) * this.s.z * 1.2), da = X > 20 && Y > 60 && X < w - 20 && Y < h - 20; if (da) c.arc(X, Y, r, 0, TAU, true); c.fill('evenodd'); const k = (this.zeit * 1.1) % 1;
    if (da) { for (const q of [k, (k + 0.5) % 1]) { c.strokeStyle = `rgba(255,122,40,${1 - q})`; c.lineWidth = 4; c.beginPath(); c.arc(X, Y, r + q * 34, 0, TAU); c.stroke(); } c.strokeStyle = '#ff7a28'; c.lineWidth = 3; c.beginPath(); c.arc(X, Y, r, 0, TAU); c.stroke(); this.text(l.titel, X, Y - r - 15, { gr: 15, gew: 700, feld: '#d94a12', farbe: '#fff' }); return; }
    const a = Math.atan2(Y - h / 2, X - w / 2), m = Math.min((w / 2 - 330) / Math.max(0.01, Math.abs(Math.cos(a))), (h / 2 - 120) / Math.max(0.01, Math.abs(Math.sin(a)))), px = w / 2 + Math.cos(a) * Math.max(90, m), py = h / 2 + Math.sin(a) * Math.max(90, m); c.save(); c.translate(px, py); c.rotate(a); c.fillStyle = '#ff7a28'; c.strokeStyle = '#fff'; c.lineWidth = 2; c.beginPath(); c.moveTo(24 + k * 8, 0); c.lineTo(-10 + k * 8, -17); c.lineTo(-3 + k * 8, 0); c.lineTo(-10 + k * 8, 17); c.closePath(); c.fill(); c.stroke(); c.restore(); this.text(`${l.titel}, ${Math.round(Math.hypot(l.x - this.s.x, l.y - this.s.y))} m`, px, py + 32, { gr: 14, gew: 700, feld: '#d94a12', farbe: '#fff' });
  },

  /* ---------- CBRN-Raumordnung ---------- */
  /** Wirkzone, Sicherheitszone und aeussere Absperrung als Ellipsen in Windrichtung */
  _cbrnZonen(g) {
    const c = this.c, z = this.s.z, w = this.sim.wind.w, L = Math.max(0, g.fahne - 60) * 0.35; for (const [a, f, st] of [[100, 'rgba(23,128,58,.13)', '#17803a'], [66, 'rgba(255,214,0,.17)', '#c79d00'], [50, 'rgba(208,19,31,.15)', '#c8102e']]) { const v = L * a / 100; this.bei(g.x + Math.cos(w) * v * 0.6, g.y + Math.sin(w) * v * 0.6, w, () => { c.beginPath(); c.ellipse(0, 0, a + v * 0.6, a * (a === 50 ? 1 : 0.94), 0, 0, TAU); c.fillStyle = f; c.fill(); c.strokeStyle = st; c.lineWidth = Math.max(0.4, 2 / z); c.setLineDash([9 / z, 5 / z]); c.stroke(); c.setLineDash([]); }); }
    if (z * 100 < 70) return; const schild = (d, t, f, fa = '#fff') => { const x = g.x + Math.cos(w + 1.5708) * d, y = g.y + Math.sin(w + 1.5708) * d; const [X, Y] = this.zuPx(x, y); (this.nachher ||= []).push(() => this.text(t, X, Y, { gr: 11.5, gew: 700, feld: f, farbe: fa })); }; schild(40, 'Wirkzone', '#c8102e'); schild(58, 'Sicherheitszone, innere Absperrung Polizei', '#ffd600', '#111'); schild(88, 'Äußere Absperrung Feuerwehr', '#17803a');
    const D = Object.values(this.sim.S).some((s) => s.typ === 'dekon' && s.lage === g.lage); const q = [g.x - Math.cos(w) * 80, g.y - Math.sin(w) * 80], b = [g.x - Math.cos(w) * 128, g.y - Math.sin(w) * 128]; const [X, Y] = this.zuPx(...q), [U, V] = this.zuPx(...b); (this.nachher ||= []).push(() => { if (!D) this.text('Dekon hier (Schwarzbereich)', X, Y, { gr: 11.5, gew: 700, feld: 'rgba(30,32,34,.85)', farbe: '#fff' }); this.text('Weißbereich, Bereitstellung', U, V, { gr: 11.5, gew: 700, feld: 'rgba(255,255,255,.9)' }); });
  },
};
void inPoly;
