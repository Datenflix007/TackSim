// Baukasten fuer taktische Zeichen nach den "Empfehlungen fuer Taktische Zeichen im Bevoelkerungsschutz" (SKK/BBK).
// Alle Funktionen liefern SVG-Fragmente fuer die viewBox 0 0 120 100. Grundkoerper: x 18..102, y 26..76.
export const FARBE = { rot: '#e30613', blau: '#0a4a9b', weiss: '#ffffff', gelb: '#ffed00', gruen: '#18a03c', orange: '#ec6726', schwarz: '#000000' };
export const ORG = {
  fw: { farbe: FARBE.rot, stift: '#000', name: 'Feuerwehr' },
  thw: { farbe: FARBE.blau, stift: '#fff', name: 'Technisches Hilfswerk' },
  hiorg: { farbe: FARBE.weiss, stift: '#000', name: 'Hilfsorganisation' },
  fuehrung: { farbe: FARBE.gelb, stift: '#000', name: 'Einrichtung der Führung' },
  pol: { farbe: FARBE.gruen, stift: '#000', name: 'Polizei, Bundespolizei, Zoll' },
  sonst: { farbe: FARBE.orange, stift: '#000', name: 'Sonstige Einrichtung der Gefahrenabwehr' },
  bw: { farbe: FARBE.weiss, stift: '#000', name: 'Bundeswehr' },
  ohne: { farbe: '#fff', stift: '#000', name: '' },
};
const S = 2.6;
export const p = (d, s = '#000', o = '') => `<path d="${d}" fill="none" stroke="${s}" stroke-width="${S}" stroke-linejoin="round" stroke-linecap="butt" ${o}/>`;
export const f = (d, c = '#000', o = '') => `<path d="${d}" fill="${c}" ${o}/>`;
export const kreis = (x, y, r, fill = 'none', s = '#000', w = S) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}" stroke="${s}" stroke-width="${w}"/>`;
export const t = (x, y, txt, gr = 15, s = '#000', o = '') => `<text x="${x}" y="${y}" font-family="Arial, Helvetica, sans-serif" font-weight="700" font-size="${gr}" fill="${s}" text-anchor="middle" ${o}>${String(txt).replace(/&/g, '&amp;').replace(/</g, '&lt;')}</text>`;
const g = (inhalt, trafo) => `<g transform="${trafo}">${inhalt}</g>`;
export const skaliert = (inhalt, x, y, k) => g(inhalt, `translate(${x} ${y}) scale(${k}) translate(-60 -51)`);
const wellen = (x, y, b, n, h) => { let d = `M${x} ${y}`; const q = b / n; for (let i = 0; i < n; i++) d += ` q${q / 2} ${i % 2 ? h : -h} ${q} 0`; return d; };
export const stern = (x, y, r = 7) => { let d = ''; for (let i = 0; i < 4; i++) { const a = i * Math.PI / 4; const c = Math.cos(a) * r, q = Math.sin(a) * r; d += `M${(x - c).toFixed(1)} ${(y - q).toFixed(1)}L${(x + c).toFixed(1)} ${(y + q).toFixed(1)}`; } return `<path d="${d}" stroke="#000" stroke-width="1.6" fill="none"/>`; };

/* ---------- Grundformen ---------- */
export const FORM = {
  formation: 'M18 26H102V76H18Z',
  fahrzeug: 'M18 24Q60 38 102 24V76H18Z',
  person: 'M60 21L90 51L60 81L30 51Z',
  boot: 'M22 32H98A38 38 0 0 1 22 32Z',
  massnahme: 'M60 12L102 84H18Z',
  gefahr: 'M18 18H102L60 88Z',
  gebaeude: 'M18 40H102V84H18ZM18 40L60 20L102 40',
  gebiet: 'M22 60C16 40 26 26 46 32C56 35 60 14 78 16C94 18 92 34 100 46C108 62 90 82 68 86C46 88 26 78 22 60Z',
};
export const grund = {
  formation: (c = '#fff', s = '#000') => `<path d="${FORM.formation}" fill="${c}" stroke="#000" stroke-width="${S}"/>${s === '#fff' ? `<path d="M20.5 28.5H99.5V73.5H20.5Z" fill="none" stroke="#fff" stroke-width="1.6"/>` : ''}`,
  befehlsstelle: (c = '#fff', s) => grund.formation(c, s) + p('M18 74V92'),
  fahrzeug: (c = '#fff', s = '#000') => `<path d="${FORM.fahrzeug}" fill="${c}" stroke="#000" stroke-width="${S}"/>${s === '#fff' ? `<path d="M20.5 27.6Q60 41 99.5 27.6V73.5H20.5Z" fill="none" stroke="#fff" stroke-width="1.6"/>` : ''}`,
  stelle: (c = '#fff') => kreis(60, 51, 33, c),
  person: (c = '#fff') => `<path d="${FORM.person}" fill="${c}" stroke="#000" stroke-width="${S}" stroke-linejoin="miter"/>`,
  boot: (c = '#fff') => `<path d="${FORM.boot}" fill="${c}" stroke="#000" stroke-width="${S}"/>`,
  gebiet: (c = '#fff', rand = '#000', w = S) => `<path d="${FORM.gebiet}" fill="${c}" stroke="${rand}" stroke-width="${w}"/>`,
  massnahme: () => `<path d="${FORM.massnahme}" fill="#fff" stroke="#000" stroke-width="${S}"/>`,
  gefahr: (s = FARBE.rot) => `<path d="${FORM.gefahr}" fill="#fff" stroke="${s}" stroke-width="${S}"/>`,
  gebaeude: () => `<path d="M18 40L60 20L102 40Z" fill="#fff" stroke="#000" stroke-width="${S}"/><path d="M18 40H102V84H18Z" fill="#fff" stroke="#000" stroke-width="${S}"/>`,
};
const rad = (x) => kreis(x, 83, 5, '#fff', '#000', 2);
export const raeder = {
  kfz: rad(28) + rad(92), gelaende: rad(28) + rad(60) + rad(92),
  schiene: rad(26) + rad(37) + rad(83) + rad(94),
  kette: `<rect x="21" y="78" width="78" height="9" rx="4.5" fill="#fff" stroke="#000" stroke-width="2"/>`,
  wechsellader: p('M14 24V79H104', '#000') + rad(30) + rad(92),
  container: `<path d="M18 30a7 7 0 0 0 0 14" fill="none" stroke="#000" stroke-width="${S}"/>`,
  anhaenger: p('M8 52H18'), ohne: '',
};
const pk = (x, y = 15, r = 5.6) => `<circle cx="${x}" cy="${y}" r="${r}"/>`;
const balken = (x, y = 3, h = 20) => `<rect x="${x - 3.5}" y="${y}" width="7" height="${h}"/>`;
export const groesse = {
  trupp: pk(60), staffel: pk(60, 7, 4.6) + pk(60, 18, 4.6), gruppe: pk(46) + pk(74), zug: pk(38) + pk(60) + pk(82),
  bereitschaft: balken(60), abteilung: balken(54) + balken(66), grossverband: balken(48) + balken(60) + balken(72), ohne: '',
};
/* ueber dem Personenzeichen etwas hoeher */
export const groessePerson = {
  trupp: pk(60, 12, 4.4), gruppe: pk(53, 12, 4.4) + pk(67, 12, 4.4), zug: pk(46, 12, 4.4) + pk(60, 12, 4.4) + pk(74, 12, 4.4), bereitschaft: `<rect x="57.5" y="5" width="5" height="13"/>`,
  s1: stern(60, 11), s2: stern(50, 11) + stern(70, 11), s3: stern(43, 11) + stern(60, 11) + stern(77, 11), s5: [28, 44, 60, 76, 92].map((x) => stern(x, 11, 6.5)).join(''),
  eu: stern(36, 13, 6) + stern(52, 7, 6) + stern(68, 7, 6) + stern(84, 13, 6) + stern(52, 17, 6) + stern(68, 17, 6), ohne: '',
};
export const kopf = { fuehrer: f('M60 21L72.5 33.5H47.5Z'), sonder: p('M47.5 33.5H72.5') };

/* ---------- Fachaufgaben: "frei" steht allein, "in" fuellt den Grundkoerper ---------- */
const zangen = (s) => p('M20 40L44 47M20 62L44 55', s) + `<rect x="44" y="40" width="30" height="22" fill="none" stroke="${s}" stroke-width="${S}"/>` + p('M74 47q6-8 12 0t14-2M74 57q6-8 12 0t14-2', s);
const cbrn = (s) => p('M41 32L80 72M79 32L40 72', s) + `<circle cx="41" cy="32" r="6" fill="${s}"/><circle cx="79" cy="32" r="6" fill="${s}"/>`;
const pfeilfuss = (s) => p('M40 61V72H51M80 61V72H69', s);
const radsym = (x, y, r, s) => { const k = r * 0.7071; return kreis(x, y, r, 'none', s) + p(`M${x - r} ${y}H${x + r}M${x} ${y - r}V${y + r}M${x - k} ${y - k}L${x + k} ${y + k}M${x + k} ${y - k}L${x - k} ${y + k}`, s); };
const doppelwelle = (x, y, b, s, n = 4, h = 9) => p(wellen(x, y, b, n, h), s) + p(wellen(x, y + 8, b, n, h), s);
const wanne = (s) => p('M20 28V74H100V28', s) + `<rect x="20" y="65" width="80" height="10" fill="${s}"/>`;
const pacman = (x, y, r, s) => p(`M${x + r * 0.86} ${y - r * 0.5}A${r} ${r} 0 1 0 ${x + r * 0.86} ${y + r * 0.5}L${x + r * 0.15} ${y}Z`, s);
const trichter = (x, y, k, s) => p(`M${x - 13 * k} ${y - 16 * k}H${x + 13 * k}L${x + 3.5 * k} ${y - 4 * k}V${y + 18 * k}M${x - 13 * k} ${y - 16 * k}L${x - 3.5 * k} ${y - 4 * k}V${y + 18 * k}`, s);
const schluessel = (x, y, l, s, r = 8) => p(`M${x - l} ${y - r}a${r} ${r} 0 0 1 0 ${2 * r}M${x + l} ${y - r}a${r} ${r} 0 0 0 0 ${2 * r}M${x - l + r} ${y}H${x + l - r}`, s);
const bett = (s) => p('M22 28V74M98 28V74M22 60H98M22 60C30 34 90 34 98 60', s);
const hahn = (x, y, l, s) => p(`M${x - l} ${y + 16}q0-16 16-16H${x + l}M${x - l + 24} ${y - 7}V${y + 7}M${x - l + 18} ${y - 7}h12`, s);
const mine = (x, y, r, s) => kreis(x, y, r, 'none', s) + `<circle cx="${x}" cy="${y}" r="${r * 0.52}" fill="${s}"/>` + p(`M${x - r * 0.62} ${y - r * 0.8}l${-r * 0.3} ${-r * 0.4}M${x + r * 0.62} ${y - r * 0.8}l${r * 0.3} ${-r * 0.4}`, s);
const blitz = (s) => p('M20 28L58 62V44L100 74', s);
const zacken = (x, y, b, n, h, s) => { let d = `M${x} ${y}`; for (let i = 0; i < n; i++) d += `l${b / n / 2} ${h}l${b / n / 2} ${-h}`; return p(d, s); };
const spitze = (x, y, a, gr = 8, s = '#000') => { const w = a * Math.PI / 180; const e = (o) => `${(x - gr * Math.cos(w + o)).toFixed(1)} ${(y - gr * Math.sin(w + o)).toFixed(1)}`; return f(`M${x} ${y}L${e(0.42)}L${e(-0.42)}Z`, s); };
const vet = (s) => p('M30 28H40L60 72L80 28H90', s);
const hund = (s) => p('M20 52H34H86L94 40M30 52L38 34L48 52M46 52L38 72M46 52L56 72M84 52L72 72M84 52L94 72', s);
const leiter = (s) => p('M28 76L66 40', s) + `<rect x="62" y="26" width="15" height="15" fill="none" stroke="${s}" stroke-width="${S}"/>`;
const pumpe = (s) => { let d = ''; for (let i = 0; i < 5; i++) { const a = -Math.PI / 2 + i * 2 * Math.PI / 5 - 0.3; const x = 60 + 17 * Math.cos(a), y = 51 + 17 * Math.sin(a); d += `M${x.toFixed(1)} ${y.toFixed(1)}Q${(60 + 26 * Math.cos(a)).toFixed(1)} ${(51 + 26 * Math.sin(a)).toFixed(1)} ${(60 + 29 * Math.cos(a + 0.35)).toFixed(1)} ${(51 + 29 * Math.sin(a + 0.35)).toFixed(1)}`; } return kreis(60, 51, 17, 'none', s) + p(d, s); };
const rotor = (s, y = 40) => `<rect x="22" y="${y - 7}" width="37" height="13" rx="4" fill="none" stroke="${s}" stroke-width="${S}"/><rect x="61" y="${y - 7}" width="37" height="13" rx="4" fill="none" stroke="${s}" stroke-width="${S}"/>`;
export const teil = { zangen, cbrn, pfeilfuss, radsym, doppelwelle, wanne, pacman, trichter, schluessel, bett, hahn, mine, blitz, zacken, spitze, vet, hund, leiter, pumpe, rotor, wellen, pk, balken };

/** Symbole innerhalb eines Rechtecks/Fahrzeugs (fuellen den Koerper bis an den Rand) */
export const innen = {
  brand: (s) => p('M18 51H74M102 26L74 51L102 76', s),
  brandwasser: (s) => p('M18 51H74M102 26L74 51L102 76', s) + p(wellen(24, 44, 36, 4, 10), s),
  hoehe: (s) => p('M38 70L70 44', s) + `<rect x="69" y="33" width="13" height="13" fill="none" stroke="${s}" stroke-width="${S}"/>` + p('M75.5 72V49M69 56L75.5 48L82 56M70 72H81', s),
  leiter: (s) => p('M60 73L84 49', s) + `<rect x="82" y="36" width="12" height="12" fill="none" stroke="${s}" stroke-width="${S}"/>`,
  th: (s) => skaliert(zangen(s), 60, 46, 0.85),
  cbrn: (s) => cbrn(s),
  messen: (s) => cbrn(s) + p('M18 76L102 26', s),
  dekon: (s) => cbrn(s) + pfeilfuss(s),
  dekonp: (s) => cbrn(s) + pfeilfuss(s) + t(60, 74, 'P', 12, s),
  dekong: (s) => cbrn(s) + pfeilfuss(s) + t(60, 74, 'G', 12, s),
  tauchen: (s) => doppelwelle(34, 42, 52, s, 4, 12) + p('M60 54L69 63L60 72L51 63Z', s),
  rett: (s) => p('M18 51H102M60 27V76', s),
  rettkfz: (s) => p('M18 53H102M60 32V76', s),
  arzt: (s) => p('M18 51H102M60 27V76M46 63H74', s),
  arztkfz: (s) => p('M18 53H102M60 32V76M46 64H74', s),
  transport: (s) => p('M18 51H44M76 51H102', s) + radsym(60, 51, 16, s),
  betreuung: (s) => p('M18 76L60 26L102 76', s),
  einsatzeinheit: (s) => p('M18 51H102M60 26V76M18 76L60 26L102 76', s),
  technik: (s) => schluessel(60, 54, 34, s, 9),
  verpflegung: (s) => pacman(60, 57, 12, s),
  iuk: (s) => blitz(s),
  bergung: (s) => p('M30 46H46A14 14 0 0 0 74 46H90', s),
  raeumen: (s) => p('M34 54H78M78 40V58L90 66', s),
  hund: (s) => skaliert(hund(s), 60, 52, 0.75),
  wasserrettung: (s) => doppelwelle(26, 40, 36, s, 4, 9) + p('M42 55L51 64L42 73L33 64Z', s),
  strom: (s) => p('M66 34L50 52H68L54 70', s) + spitze(52, 72, 128, 10, s),
  vet: (s) => vet(s),
  logistik: (s) => `<rect x="18" y="66" width="84" height="10" fill="${s}"/>`,
  fuehrung: (s) => `<rect x="18" y="26" width="84" height="10" fill="${s}"/>`,
  licht: (s) => p('M54 72V44A10 10 0 0 1 74 42', s) + kreis(74, 48, 5, 'none', s),
  pumpen: (s) => skaliert(pumpe(s), 60, 51, 0.75),
  hubschrauber: (s) => skaliert(rotor(s, 45) + p('M60 45V66M50 66H70', s), 60, 51, 0.85),
  ohne: () => '',
};

/** Zusammengesetztes Zeichen → SVG-Inhalt */
export function setze({ form = 'formation', org = 'ohne', farbe, fach, gr, rad: r, text, tx, ty, tg, ecke, ecke2, traeger, rechts, unten, zusatz = '' }) {
  const o = ORG[org] || ORG.ohne; const c = farbe || o.farbe; const s = o.stift; let h = '';
  const kfz = form === 'fahrzeug';
  if (gr && form !== 'person') h += groesse[gr];
  h += grund[form](c, s);
  if (fach) for (const n of [].concat(fach)) h += innen[n](s);
  if (r) h += raeder[r];
  if (text) {
    const l = String(text).length;
    if (form === 'person') h += t(60, 56, text, tg || (l > 5 ? 10 : l > 3 ? 13 : 16), s);
    else if (form === 'stelle') h += t(tx || 60, ty || 57, text, tg || 17, s);
    else h += t(tx || 60, ty || (kfz ? 60 : 57), text, tg || (l > 8 ? 13 : l > 6 ? 15 : l > 4 ? 18 : 22), s);
  }
  if (ecke) { const l = String(ecke).length; h += `<text x="22" y="${kfz ? 45 : 41}" font-family="Arial, Helvetica, sans-serif" font-weight="700" font-size="${l > 6 ? 9.5 : l > 4 ? 11 : 13.5}" fill="${s}">${ecke}</text>`; }
  if (ecke2) h += `<text x="22" y="73" font-family="Arial, Helvetica, sans-serif" font-weight="700" font-size="9.5" fill="${s}">${ecke2}</text>`;
  if (traeger) h += `<text x="99" y="73" text-anchor="end" font-family="Arial, Helvetica, sans-serif" font-weight="700" font-size="11.5" fill="${s}">${traeger}</text>`;
  return h + zusatz;
}
export const person = ({ org = 'fuehrung', gr = 'ohne', text, art = 'fuehrer', fach = '', rechts, rechts2 }) => {
  const o = ORG[org]; let h = `${groessePerson[gr]}${grund.person(o.farbe)}`;
  if (fach === 'brand') h += p('M30 51H78M90 51L78 45M90 51L78 57', '#000');
  if (fach === 'rett') h += p('M30 51H90M60 33V81');
  if (fach === 'einheit') h += p('M30 51H90M60 33V81M60 51L45 66M60 51L75 66');
  if (fach === 'betreuung') h += p('M45 66L60 51L75 66');
  h += art ? kopf[art] : '';
  if (text) h += t(60, 57, text, text.length > 5 ? 10.5 : text.length > 3 ? 13 : 16, org === 'thw' ? '#fff' : '#000');
  if (rechts) h += `<text x="118" y="${rechts2 ? 78 : 86}" text-anchor="end" font-family="Arial, Helvetica, sans-serif" font-weight="700" font-size="11">${rechts}</text>`;
  if (rechts2) h += `<text x="118" y="90" text-anchor="end" font-family="Arial, Helvetica, sans-serif" font-weight="700" font-size="11">${rechts2}</text>`;
  return h;
};
export const svg = (inhalt, vb = '0 0 120 100') => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${vb}" width="240" height="200">${inhalt}</svg>`;
