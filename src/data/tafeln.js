// Nachschlagetafeln, die mehrere Module des Kerns brauchen (eigene Datei, damit keine Importkreise entstehen).
import { TRAUMA, SANDIENST, RETTUNGSDIENST } from './faelle.js';
import { RETTUNGSDIENST2, SANDIENST2 } from './faelle2.js';
/** Alle Krankheitsbilder nach Kennung */
export const FALL = Object.fromEntries([...TRAUMA, ...SANDIENST, ...RETTUNGSDIENST, ...RETTUNGSDIENST2, ...SANDIENST2].map((f) => [f.id, f]));
/** Einrichtungen der Raumordnung mit taktischem Zeichen und Aufbauzeit */
export const STELLEN = {
  pa: { name: 'Patientenablage', nr: '10.3.12', bau: 130, braucht: 'einen RTW oder GW-San vor Ort' }, bhp: { name: 'Behandlungsplatz 50', nr: '10.3.14', bau: 1500, braucht: 'einen AB-MANV (Wechsellader) vor Ort' },
  rmhp: { name: 'Rettungsmittelhalteplatz', nr: '10.3.15', bau: 0 }, br: { name: 'Bereitstellungsraum', nr: '10.6.1.13', bau: 0 }, el: { name: 'Einsatzleitung', nr: '10.6.1.4', bau: 60 }, eal: { name: 'Einsatzabschnittsleitung', nr: '10.6.1.5', bau: 60 },
  aufenthalt: { name: 'Aufenthaltszelt', nr: 'E.26', bau: 240 }, leuchtturm: { name: 'Katastrophenschutz-Leuchtturm', nr: 'E.21', bau: 480, braucht: 'einen Stromerzeuger und eine Besatzung vor Ort' }, krisenstab: { name: 'Krisenstab', nr: 'E.28', bau: 0 }, infopunkt: { name: 'Katastrophenschutz-Infopunkt', nr: 'E.22', bau: 120 }, sandsack: { name: 'Sandsackfüllplatz', nr: 'E.23', bau: 240, braucht: 'THW oder Feuerwehr vor Ort' },
  betreuung: { name: 'Betreuungsstelle', nr: '10.3.24', bau: 420, braucht: 'eine Betreuungseinheit vor Ort' }, sammel: { name: 'Sammelstelle Unverletzte', nr: '10.3.22', bau: 0 }, dekon: { name: 'Dekontaminationsplatz', nr: 'E.13', bau: 700, braucht: 'ein Fahrzeug Dekon-P vor Ort' }, triage: { name: 'Sichtungsstelle', nr: '10.3.3', bau: 45 }, unterkunft: { name: 'Notunterkunft', nr: '10.3.25', bau: 600, braucht: 'Betreuungskombi oder Betreuungs-Lkw vor Ort' }, verpflegung: { name: 'Verpflegungsstelle', nr: '10.6.1.8', bau: 420, braucht: 'einen Feldkochherd vor Ort oder ein Lokal' }, psnv: { name: 'PSNV-Stelle', nr: '10.3.31', bau: 120, braucht: 'ein Kriseninterventionsteam vor Ort' }, hlp: { name: 'Hubschrauberlandeplatz', nr: '10.6.1.16', bau: 0 }, presse: { name: 'Pressesammelpunkt', nr: '10.3.23', bau: 60 }, tot: { name: 'Totenablage', nr: 'E.14', bau: 0 }, uhs: { name: 'Unfallhilfsstelle', nr: 'E.12', bau: 300, braucht: 'einen GW-San vor Ort' },
};
