// Sprachmodell fuer freie Fragen am Notruf. Laeuft als Web Worker: sprachhirn.js startet den Quelltext dieser Funktion, deshalb darf
// sie nichts von ausserhalb benutzen. Modell: Qwen3.5-2B (Alibaba, Apache-2.0) in der ONNX-Fassung von onnx-community, gerechnet mit
// Transformers.js (Hugging Face, Apache-2.0). Beides kommt beim ersten Mal aus dem Netz, das Modell bleibt im Speicher des Browsers.
export function hirnMotor() {
  const LIB = 'https://cdn.jsdelivr.net/npm/@huggingface/transformers@4.4.0', STAND = 'ed446636739bf426e73c5a00714fd8e010d36c21'; let tok = null, modell = null, lib = null; const sag = (d) => postMessage(d);
  async function lade({ id, dtype, geraet, nurDa, stand }) {
    if (nurDa) { const c = await caches.open('transformers-cache'), da = (await c.keys()).some((r) => r.url.includes(id) && r.url.includes('decoder') && r.url.includes('_data')); if (!da) throw new Error('FEHLT'); }
    let art = dtype; if (!art) { const g = await navigator.gpu?.requestAdapter(); if (!g) throw new Error('KEINEGPU'); art = g.features.has('shader-f16') ? 'q4f16' : 'q4'; }
    lib = await import(LIB); lib.env.allowLocalModels = false; const D = {}; const progress_callback = (p) => { if (p.status !== 'progress' || !p.file) return; D[p.file] = [p.loaded || 0, p.total || 0]; let n = 0, ges = 0; for (const [a, b] of Object.values(D)) { n += a; ges += b; } sag({ art: 'laden', n, ges }); };
    const o = { revision: stand || (id.includes('Qwen3.5-2B') ? STAND : 'main'), progress_callback }; tok = await lib.AutoTokenizer.from_pretrained(id, o); modell = await lib.AutoModelForCausalLM.from_pretrained(id, { ...o, device: geraet || 'webgpu', dtype: { embed_tokens: art, decoder_model_merged: art } });
    const t = performance.now(); await rechne([{ role: 'user', content: 'Sag Hallo.' }], 4); sag({ art: 'bereit', dtype: art, ms: Math.round(performance.now() - t) });
  }
  async function rechne(M, n) { const i = tok.apply_chat_template(M, { add_generation_prompt: true, return_dict: true, enable_thinking: false }), o = await modell.generate({ ...i, max_new_tokens: n, do_sample: false, repetition_penalty: 1.05 }); return tok.batch_decode(o.slice(null, [i.input_ids.dims[1], null]), { skip_special_tokens: true })[0] || ''; }
  let kette = Promise.resolve(); onmessage = ({ data: a }) => { kette = kette.then(async () => { try { if (a.art === 'lade') await lade(a); else if (a.art === 'frage') sag({ art: 'fertig', nr: a.nr, text: await rechne(a.verlauf, a.n || 44) }); } catch (e) { sag({ art: 'fehler', nr: a.nr, text: String(e?.message || e).slice(0, 200) }); } }); };
}
