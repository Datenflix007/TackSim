// Sprachmotor der Zusatzstimmen. Laeuft als Web Worker: stimmen.js startet den Quelltext dieser Funktion, deshalb darf sie nichts
// von ausserhalb benutzen. Modelle kommen beim ersten Mal aus dem Netz und bleiben dann im Browser gespeichert. Text wird nie gesendet.
// Supertonic 3: Modell OpenRAIL-M, Ablauf nach dem MIT-Beispiel von Supertone Inc. Piper: MIT, Aussprache mit eSpeak NG (GPL-3.0),
// das hier nur zur Laufzeit von jsDelivr geladen und nicht mitgeliefert wird.
export function motor() {
  const CDN = 'https://cdn.jsdelivr.net/npm/', HF = 'https://huggingface.co/';
  const ORT = CDN + 'onnxruntime-web@1.31.1/dist/', ST = HF + 'Supertone/supertonic-3/resolve/main/', PI = HF + 'rhasspy/piper-voices/resolve/main/de/de_DE/';
  const PIPER = { mls: 'mls/medium/de_DE-mls-medium', emotion: 'thorsten_emotional/medium/de_DE-thorsten_emotional-medium' };
  let ort, st = null, wgpu = null; let nurDa = false; const piper = {}, stile = {}; const sag = (d, t) => postMessage(d, t || []);

  // ---------- Speicher im Browser ----------
  const db = new Promise((ok) => { try { const r = indexedDB.open('tacksim-stimmen', 1); r.onupgradeneeded = () => r.result.createObjectStore('d'); r.onsuccess = () => ok(r.result); r.onerror = () => ok(null); } catch { ok(null); } });
  const lies = async (k) => { const d = await db; if (!d) return null; return new Promise((ok) => { const r = d.transaction('d').objectStore('d').get(k); r.onsuccess = () => ok(r.result || null); r.onerror = () => ok(null); }); };
  const lege = async (k, v) => { const d = await db; if (!d) return; await new Promise((ok) => { try { const t = d.transaction('d', 'readwrite'); t.objectStore('d').put(v, k); t.oncomplete = t.onerror = t.onabort = () => ok(); } catch { ok(); } }); };
  async function datei(url, name) {
    const da = await lies(url); if (da) return da.arrayBuffer(); if (nurDa) throw new Error('FEHLT');
    const r = await fetch(url); if (!r.ok) throw new Error(`${name}: Server antwortet mit ${r.status}`);
    const ges = +r.headers.get('content-length') || 0, L = r.body.getReader(), T = []; let n = 0, alt = 0;
    for (;;) { const { done, value } = await L.read(); if (done) break; T.push(value); n += value.length; if (n - alt > 1e6 || n === ges) { alt = n; sag({ art: 'laden', name, n, ges }); } }
    const b = new Blob(T); await lege(url, b); return b.arrayBuffer();
  }
  const json = async (u, n) => JSON.parse(new TextDecoder().decode(await datei(u, n)));
  async function holOrt() { if (ort) return; ort = await import(ORT + 'ort.webgpu.bundle.min.mjs'); ort.env.wasm.wasmPaths = ORT; ort.env.logLevel = 'error'; ort.env.wasm.numThreads = self.crossOriginIsolated ? Math.min(4, navigator.hardwareConcurrency || 1) : 1; }

  // ---------- Supertonic 3 ----------
  async function ladeSt(weg) {
    await holOrt(); const N = ['duration_predictor', 'text_encoder', 'vector_estimator', 'vocoder'], cfg = await json(ST + 'onnx/tts.json', 'Einstellungen'), idx = await json(ST + 'onnx/unicode_indexer.json', 'Zeichentabelle');
    const S = {}; for (const n of N) { const b = await datei(ST + `onnx/${n}.onnx`, `Supertonic, Teil ${N.indexOf(n) + 1} von 4`); sag({ art: 'laden', name: `Supertonic wird vorbereitet (${N.indexOf(n) + 1} von 4)`, n: 0, ges: 0 }); S[n] = await ort.InferenceSession.create(b, { executionProviders: [weg], graphOptimizationLevel: 'all' }); }
    return { cfg, idx, S, weg };
  }
  async function holSt(wunsch) {
    if (st && (wunsch === 'auto' || st.weg === wunsch)) return st; if (st) for (const s of Object.values(st.S)) await s.release?.(); st = null;
    if (wunsch !== 'wasm' && wgpu !== false && navigator.gpu) { try { const g = await navigator.gpu.requestAdapter(); if (g && (wunsch === 'webgpu' || !(g.isFallbackAdapter || g.info?.isFallbackAdapter || /swiftshader|llvmpipe/i.test(`${g.info?.description} ${g.info?.architecture} ${g.info?.vendor}`)))) { st = await ladeSt('webgpu'); const s1 = await stil('M1'); await Promise.race([rechneSt('Test.', s1, 2, 1.05), new Promise((_, nein) => setTimeout(() => nein(new Error('zu langsam')), 25000))]); return st; } } catch (e) { if (e.message === 'FEHLT') throw e; wgpu = false; st = null; sag({ art: 'hinweis', text: `Grafikkarte nicht nutzbar (${e.message.slice(0, 90)}). Es geht mit dem Prozessor weiter.` }); } }
    return st = await ladeSt('wasm');
  }
  async function stil(k) {
    if (stile[k]) return stile[k]; const [a, b, q = 0.5] = k.split('+'), eins = async (n) => stile['_' + n] ||= await (async () => { const j = await json(ST + `voice_styles/${n}.json`, 'Stimme ' + n), f = (o) => ({ d: Float32Array.from(o.data.flat(Infinity)), dims: o.dims }); return { ttl: f(j.style_ttl), dp: f(j.style_dp) }; })();
    const A = await eins(a); if (!b) return stile[k] = A; const B = await eins(b), m = (x, y) => ({ d: x.d.map((v, i) => v * (1 - q) + y.d[i] * q), dims: x.dims }); return stile[k] = { ttl: m(A.ttl, B.ttl), dp: m(A.dp, B.dp) };
  }
  async function rechneSt(text, s, schritte, tempo) {
    const { cfg, idx, S } = st; let t = text.normalize('NFKD').replace(/[–—‑]/g, '-').replace(/[„“”]/g, '"').replace(/[‘’´`]/g, "'").replace(/[[\]|/#_]/g, ' ').replace(/\s+/g, ' ').trim(); if (!/[.!?;:,'")]$/.test(t)) t += '.'; t = `<de>${t}</de>`;
    const f = (d, dims) => new ort.Tensor('float32', d, dims), n = t.length, ids = new ort.Tensor('int64', BigInt64Array.from([...Array(n).keys()].map((i) => { const c = t.charCodeAt(i); return BigInt(c < idx.length ? idx[c] : -1); })), [1, n]), tm = f(new Float32Array(n).fill(1), [1, 1, n]), ttl = f(s.ttl.d, s.ttl.dims);
    const dauer = (await S.duration_predictor.run({ text_ids: ids, style_dp: f(s.dp.d, s.dp.dims), text_mask: tm })).duration.data[0] / tempo; const emb = (await S.text_encoder.run({ text_ids: ids, style_ttl: ttl, text_mask: tm })).text_emb;
    const sr = cfg.ae.sample_rate, stueck = cfg.ae.base_chunk_size * cfg.ttl.chunk_compress_factor, dim = cfg.ttl.latent_dim * cfg.ttl.chunk_compress_factor, len = Math.ceil(Math.floor(dauer * sr) / stueck); let x = new Float32Array(dim * len); for (let i = 0; i < x.length; i++) x[i] = Math.sqrt(-2 * Math.log(Math.max(1e-4, Math.random()))) * Math.cos(2 * Math.PI * Math.random());
    const lm = f(new Float32Array(len).fill(1), [1, 1, len]); for (let i = 0; i < schritte; i++) x = Float32Array.from((await S.vector_estimator.run({ noisy_latent: f(x, [1, dim, len]), text_emb: emb, style_ttl: ttl, latent_mask: lm, text_mask: tm, current_step: f(new Float32Array([i]), [1]), total_step: f(new Float32Array([schritte]), [1]) })).denoised_latent.data);
    const w = (await S.vocoder.run({ latent: f(x, [1, dim, len]) })).wav_tts.data; return { w: Float32Array.from(w.subarray(0, Math.min(w.length, Math.floor(dauer * sr)))), sr };
  }

  // ---------- Piper ----------
  let laute = null;
  async function phoneme(text) {
    laute ||= Promise.all([import(CDN + '@diffusionstudio/vits-web@1.0.3/dist/piper-DeOu3H9E.js'), datei(CDN + '@diffusionstudio/piper-wasm@1.0.0/build/piper_phonemize.wasm', 'Aussprache'), datei(CDN + '@diffusionstudio/piper-wasm@1.0.0/build/piper_phonemize.data', 'Aussprache')]).then(([m, w, d]) => ({ m, w: URL.createObjectURL(new Blob([w], { type: 'application/wasm' })), d: URL.createObjectURL(new Blob([d])) }));
    const { m, w, d } = await laute; return new Promise((ok, nein) => { m.createPiperPhonemize({ print: (z) => { try { ok(JSON.parse(z).phoneme_ids); } catch (e) { nein(e); } }, printErr: () => {}, locateFile: (u) => (u.endsWith('.wasm') ? w : u.endsWith('.data') ? d : u) }).then((M) => M.callMain(['-l', 'de', '--input', JSON.stringify([{ text }]), '--espeak_data', '/espeak-ng-data'])).catch(nein); });
  }
  async function rechnePi(text, modell, sprecher, tempo) {
    await holOrt(); const p = piper[modell] ||= { cfg: await json(PI + PIPER[modell] + '.onnx.json', 'Einstellungen'), s: await ort.InferenceSession.create(await datei(PI + PIPER[modell] + '.onnx', 'Piper ' + modell), { executionProviders: ['wasm'] }) };
    text = text.replace(/mayday/gi, 'Mäidäi');
    // Kurze Einzelsaetze verschluckt Piper. Deshalb bleibt ein Spruch in einem Zug, geteilt wird erst ab etwa 200 Zeichen
    const teile = []; for (const q of text.match(/[^.!?]+[.!?]*/g).map((x) => x.trim()).filter(Boolean)) { const v = teile.at(-1); if (v && (v.length + q.length < 200 || q.length < 45)) teile[teile.length - 1] = v.replace(/[.!?]+$/, ',') + ' ' + q; else teile.push(q); }
    const W = [], sr = p.cfg.audio.sample_rate, i = p.cfg.inference;
    for (const q of teile) { const ids = await phoneme(q), e = { input: new ort.Tensor('int64', BigInt64Array.from(ids.map(BigInt)), [1, ids.length]), input_lengths: new ort.Tensor('int64', BigInt64Array.from([BigInt(ids.length)]), [1]), scales: new ort.Tensor('float32', new Float32Array([i.noise_scale, i.length_scale / tempo, i.noise_w]), [3]) }; if (p.cfg.num_speakers > 1) e.sid = new ort.Tensor('int64', BigInt64Array.from([BigInt(sprecher)]), [1]); const d = Float32Array.from((await p.s.run(e)).output.data), z = Math.min(d.length, Math.round(sr * 0.09)); for (let k = 0; k < z; k++) d[d.length - 1 - k] *= (k / z) ** 2; W.push(d, new Float32Array(Math.round(sr * 0.12))); }
    const w = new Float32Array(W.reduce((a, b) => a + b.length, 0)); let o = 0; for (const b of W) { w.set(b, o); o += b.length; } return { w, sr };
  }

  let kette = Promise.resolve();
  self.onmessage = ({ data: a }) => { kette = kette.then(async () => {
    try {
      if (a.art === 'leeren') { const d = await db; if (d) await new Promise((ok) => { const t = d.transaction('d', 'readwrite'); t.objectStore('d').clear(); t.oncomplete = t.onerror = () => ok(); }); return sag({ art: 'geleert', nr: a.nr }); }
      if (a.art === 'lade') { nurDa = !!a.nurDa; if (a.motor === 'st') await holSt('auto'); else for (const n of Object.keys(PIPER)) await rechnePi('Test.', n, 0, 1); nurDa = false; let last = 1; if (a.motor === 'st') { const s = await stil('F4+F5'); await rechneSt('Achtung, Probe.', s, 5, 1.1); const t = performance.now(), r = await rechneSt('Einsatzstelle an, wir erkunden die Lage und melden uns gleich wieder.', s, 5, 1.1); last = (performance.now() - t) / 1000 / (r.w.length / r.sr); } return sag({ art: 'bereit', weg: st?.weg || 'wasm', last }); }
      let weg = 'Prozessor'; if (a.motor === 'st') { await holSt(a.weg); weg = st.weg === 'webgpu' ? 'Grafikkarte' : 'Prozessor'; await stil(a.stimme); } else if (!piper[a.modell]) await rechnePi('Test.', a.modell, 0, 1);
      const t0 = performance.now(), r = a.motor === 'st' ? await rechneSt(a.text, await stil(a.stimme), a.schritte, a.tempo) : await rechnePi(a.text, a.modell, a.stimme, a.tempo);
      sag({ art: 'fertig', nr: a.nr, w: r.w, sr: r.sr, ms: performance.now() - t0, weg }, [r.w.buffer]);
    } catch (e) { sag({ art: 'fehler', nr: a.nr, text: e?.message || String(e) }); }
  }); };
}
