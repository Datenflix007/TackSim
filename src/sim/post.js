// E-Mails und Faxe zwischen Behoerden und Einsatzleitung. Ohne Fuehrungsunterstuetzung landet alles beim Menschen, der die
// Antwort aus Bausteinen zusammensetzt. Je besser die Einsatzleitung besetzt ist, desto weniger kommt noch bei ihm an:
// Stufe 1 nimmt Alltaegliches ab, Stufe 2 auch Wichtiges und berichtet darueber per Funk, Stufe 3 erledigt es schneller.
import { POST, AUSGANG } from '../data/post.js';
const VORLAGE = Object.fromEntries([...POST, ...AUSGANG].map((q) => [q.id, q]));
export const post = {
  offenePost(lid) { return this.post.filter((m) => m.stand === 'offen' && !m.still && (!lid || m.lage === lid)); },
  /** Schreiben nur bei Lagen, zu denen Behoerden wirklich nachfragen */
  postLage(l) { return l.status === 'aktiv' && (l.eintreffen || l.art === 'kats') && !['rd', 'sanfall', 'wachdienst'].includes(l.art) && (l.manv || l.art === 'kats' || l.nKraefte > 3 || l.gruppe === 'CBRN') && !this.abgearbeitet(l); },
  baueBausteine(v, l) { return v.bausteine(this, l).map((q) => { const W = q.wahl.slice(); for (let i = W.length - 1; i > 0; i--) { const j = Math.floor(this.rp() * (i + 1)); [W[i], W[j]] = [W[j], W[i]]; } return { name: q.name, wahl: W }; }); },
  neuePost(id, lid) {
    const l = this.L[lid], v = VORLAGE[id]; if (!l || !v?.von) return null; const st = this.fuStufe(l), wichtig = !!v.wichtig; const m = { id: 'm' + (this.postNr = (this.postNr || 0) + 1), v: id, t: Math.round(this.t), lage: lid, art: v.art, von: v.von, betreff: v.betreff, text: v.text(this, l), wichtig, bausteine: this.baueBausteine(v, l), stand: 'offen', frist: this.D(1500), still: !!this.postAuto || st >= 2 || (st === 1 && !wichtig) }; if (m.still) m.bis = this.t + this.D(st === 3 ? 90 : 260); (l.postWar ||= {})[id] = this.t; this.post.push(m); if (this.post.length > 90) this.post.splice(0, 20); if (!m.still) this.melde('post', { id: m.id, von: m.von, art: m.art }); return m;
  },
  postTick() {
    if (this.t % 5 >= 1 || this.planung) return; for (const m of this.post) { if (m.stand !== 'offen' || m.raus) continue; const l = this.L[m.lage]; if (!l || l.status === 'beendet') { m.stand = 'erledigt'; m.durch = 'Einsatz beendet'; continue; }
      const st = this.fuStufe(l); if (!m.still && (this.postAuto || st >= 2 || (st === 1 && !m.wichtig)) && this.t - m.t > this.D(60) && !(m.liest > this.t)) { m.still = true; m.bis = this.t + this.D(st === 3 ? 90 : 260); this.melde('stand'); }
      if (m.still && this.t >= m.bis) { this.erledigePost(m, l, st); continue; } if (!m.still && this.t - m.t > m.frist) { if (!m.erinnert) { m.erinnert = true; m.frist += this.D(900); this.melde('post', { id: m.id, von: m.von, art: m.art, erinnert: true }); } else { m.stand = 'versaeumt'; m.t2 = Math.round(this.t); if (!VORLAGE[m.v].muell) { this.vertrauen = Math.max(0, this.vertrauen - (m.wichtig ? 4 : 1.5)); if (m.wichtig) this.wertung(-1, `Schriftverkehr: ${m.betreff} nicht beantwortet`); } this.melde('stand'); } } }
    if (this.mikro < 2 || (this.szenario?.anleitung && !this.szenario.post) || this.stopp) return; for (const l of Object.values(this.L)) { if (!this.postLage(l)) continue; l.postNaechste ??= this.t + this.D(420 + this.rp() * 300); if (this.t < l.postNaechste) continue; const offen = this.post.filter((m) => m.lage === l.id && m.stand === 'offen').length; l.postNaechste = this.t + this.D((l.manv ? 620 : 1000) * (0.7 + this.rp() * 0.7)); if (offen > 3) continue; const K = POST.filter((v) => { if (l.postWar?.[v.id]) return false; try { return v.wenn(this, l); } catch { return false; } }); if (!K.length) continue; let n = this.rp() * K.reduce((s, v) => s + v.gewicht, 0), v = K[0]; for (const q of K) { n -= q.gewicht; if (n <= 0) { v = q; break; } } this.neuePost(v.id, l.id); }
  },
  /** Die Einsatzleitung antwortet selbst und meldet nur Wichtiges */
  erledigePost(m, l, st) {
    const v = VORLAGE[m.v], P = m.bausteine.map((q) => { const L = q.wahl.map((w, i) => [w.p, i]).sort((a, b) => b[0] - a[0]); return this.rp() < (st >= 2 ? 0.95 : 0.85) || L.length < 2 ? L[0][1] : L[1][1]; }); this.schliessePost(m, l, P, 'Einsatzleitung'); if (m.wichtig) this.sprich('Fernmeldestelle', v.info ? v.info(this, l) : `Schreiben von ${m.von} ist beantwortet.`, { prio: 2, lage: l.id });
  },
  liestPost(id) { const m = this.post.find((q) => q.id === id); if (m) m.liest = this.t + 60; },
  /** wahl: gewaehlter Baustein je Abschnitt */
  beantwortePost(id, wahl) { const m = this.post.find((q) => q.id === id), l = m && this.L[m.lage]; if (!m || m.stand !== 'offen' || !l || !Array.isArray(wahl) || wahl.length !== m.bausteine.length || wahl.some((w, i) => !m.bausteine[i].wahl[w])) return; m.still = false; this.schliessePost(m, l, wahl, null); },
  legePostAb(id) { const m = this.post.find((q) => q.id === id); if (!m || m.stand !== 'offen') return; const v = VORLAGE[m.v]; m.stand = 'abgelegt'; m.t2 = Math.round(this.t); if (!m.raus && !v.muell) { this.vertrauen = Math.max(0, this.vertrauen - (m.wichtig ? 4 : 1)); } this.melde('stand'); },
  schliessePost(m, l, wahl, durch) {
    const v = VORLAGE[m.v], P = m.bausteine.map((q, i) => q.wahl[wahl[i]].p), max = P.length * 2, summe = P.reduce((a, q) => a + q, 0), q = summe / max; m.stand = 'erledigt'; m.wahl = wahl; m.durch = durch || this.el; m.t2 = Math.round(this.t); m.guete = Math.round(q * 100); m.antwort = m.bausteine.map((b, i) => b.wahl[wahl[i]].t); this.notiere({ t: this.t, lage: l.id, von: durch || this.el, an: m.an || m.von, text: `${m.art === 'fax' ? 'Fax' : 'E-Mail'} „${m.betreff}“: ${m.antwort.join(' ')}`, prio: m.wichtig ? 2 : 1 });
    if (!durch) { this.vertrauen = Math.max(0, Math.min(100, this.vertrauen + (q >= 0.8 ? 2 : q < 0.35 ? -3 : 0))); if (m.wichtig || q < 0.35) this.wertung(q >= 0.8 ? 1 : q < 0.35 ? -1 : 0, `Schriftverkehr: ${m.betreff}`); l.belastung = Math.min(100, (l.belastung || 0) + 0.6); } if (q >= 0.6 && v.gut) this.postWirkung(v.gut, l); this.melde('stand');
  },
  postWirkung(w, l) {
    if (w === 'klinik') { for (const f of Object.values(this.F)) if (f.lage === l.id && f.pat.length && f.klinik) f.vorangemeldet = true; l.znaInfo = true; } else if (w === 'presse') l.medien = Math.max(0, (l.medien || 0) - 12); else if (w === 'ruhe') { l.unruhe = 0; l.medien = Math.max(0, (l.medien || 0) - 6); } else if (w === 'erholung') l.belastung = Math.max(0, (l.belastung || 0) - 12); else if (w === 'thw') this.fordereUeberregional('thw', l.id); else if (w === 'manv') { const k = this.kliniken.find((q) => q.konzept && !q.extern && !q.stelle && !q.manv); if (k) this.alarmiereKlinik(k.id, l.id); }
  },
  /** Eigenes Schreiben aufsetzen */
  postAusgaenge(l) { return AUSGANG.filter((v) => !this.post.some((m) => m.v === v.id && m.lage === l.id && m.stand === 'offen') && (!v.wenn || v.wenn(this, l))).map((v) => ({ id: v.id, art: v.art, an: v.an, betreff: v.betreff, text: v.text })); },
  schreibePost(lid, id) { const l = this.L[lid], v = AUSGANG.find((q) => q.id === id); if (!l || !v || l.status === 'beendet' || !this.postAusgaenge(l).some((q) => q.id === id)) return null; const m = { id: 'm' + (this.postNr = (this.postNr || 0) + 1), v: id, raus: true, t: Math.round(this.t), lage: lid, art: v.art, an: v.an, betreff: v.betreff, text: v.text, bausteine: this.baueBausteine(v, l), stand: 'offen' }; this.post.push(m); this.melde('stand'); return m.id; },
};
