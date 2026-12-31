// Runs tinyasr away from the page, so the page never freezes while it works.
let x, model;
const mem = () => new Uint8Array(x.memory.buffer);
const put = b => { const p = x.tinyasr_alloc(b.length); mem().set(b, p); return [p, b.length]; };
const free = ([p, n]) => x.tinyasr_dealloc(p, n);
const text = p => { if (!p) return null; const m = mem(); let e = p; while (m[e]) e++; return new TextDecoder().decode(m.slice(p, e)); };

async function get(url) {
  const r = await fetch(url);
  if (!r.ok) throw new Error(`Could not load ${url} (${r.status})`);
  const b = new Uint8Array(await r.arrayBuffer());
  if (b[0] !== 0x1f || b[1] !== 0x8b) return b;                       // not zipped
  return new Uint8Array(await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream("gzip"))).arrayBuffer());
}

// Calls a tinyasr function that reports problems through a small error text.
function call(run) {
  const err = x.tinyasr_alloc(512); mem()[err] = 0;
  const p = run(err, 512), why = text(err);
  x.tinyasr_dealloc(err, 512);
  if (!p) throw new Error(why || "tinyasr could not start");
  return p;
}

const jobs = {
  async load({ wasm, model: modelUrl, vad }) {
    const [w, m, v] = await Promise.all([get(wasm), get(modelUrl), get(vad)]);
    x = (await WebAssembly.instantiate(w, { env: { now: () => performance.now() / 1000 } })).instance.exports;
    const a = put(m), b = put(v);
    model = call((e, n) => x.tinyasr_load(a[0], a[1], b[0], b[1], e, n));
    free(a); free(b);
  },
  transcribe({ pcm, language }, id) {
    if (!model) throw new Error("Call load() first");
    const lang = put(new TextEncoder().encode(language + "\0"));
    let f;
    try { f = call((e, n) => x.tinyasr_file_new(model, lang[0], 1, e, n)); } finally { free(lang); }
    const words = [];
    const drain = () => { for (let r; (r = x.tinyasr_file_next(f));) { const w = JSON.parse(text(r)); words.push(...w); postMessage({ id, words: w }); } };
    try {
      for (let i = 0; i < pcm.length; i += 80000) {                   // 5 seconds at a time
        const c = pcm.subarray(i, i + 80000), p = x.tinyasr_alloc(c.length * 4);
        new Float32Array(x.memory.buffer, p, c.length).set(c);
        x.tinyasr_file_push(f, p, c.length);
        x.tinyasr_dealloc(p, c.length * 4);
        drain();
      }
      x.tinyasr_file_finish(f); drain();
    } finally { x.tinyasr_file_free(f); }
    return words;
  },
};

onmessage = async ({ data: { id, job, args } }) => {
  try { postMessage({ id, done: true, result: await jobs[job](args, id) }); }
  catch (e) { postMessage({ id, done: true, error: e.message }); }
};
