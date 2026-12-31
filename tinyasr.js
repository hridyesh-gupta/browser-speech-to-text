// Speech to text inside the browser with tinyasr. No server, no API key, no npm package.
//   const asr = await createTranscriber();
//   const { text } = await asr.transcribe(fileOrBlob);
export async function createTranscriber({
  wasm = "files/tinyasr.wasm",
  model = "files/en-ru-uk.tzf.gz",
  vad = "files/silero_vad.onnx.gz",
  worker = new URL("./tinyasr-worker.js", import.meta.url),
} = {}) {
  const w = new Worker(worker), waiting = new Map();
  let next = 0;
  w.onmessage = ({ data }) => {
    const j = waiting.get(data.id);
    if (!j) return;
    if (!data.done) return j.onWords?.(data.words);
    waiting.delete(data.id);
    data.error ? j.reject(new Error(data.error)) : j.resolve(data.result);
  };
  w.onerror = e => { for (const j of waiting.values()) j.reject(new Error(e.message || "The worker stopped")); waiting.clear(); };
  const send = (job, args, move = [], onWords) => new Promise((resolve, reject) => {
    waiting.set(++next, { resolve, reject, onWords });
    w.postMessage({ id: next, job, args }, move);
  });
  const full = u => new URL(u, document.baseURI).href;
  await send("load", { wasm: full(wasm), model: full(model), vad: full(vad) });

  return {
    // audio: a File or Blob (mp3, wav, m4a, webm...) or an ArrayBuffer
    async transcribe(audio, { language = "en", onText } = {}) {
      const pcm = await toPcm16k(audio);
      const seconds = pcm.length / 16000;
      let soFar = [];
      const words = await send("transcribe", { pcm, language }, [pcm.buffer],
        onText && (some => { soFar = soFar.concat(some); onText(join(soFar)); }));
      return { text: join(words), words, seconds };
    },
    close: () => w.terminate(),
  };
}

// tinyasr wants one channel at 16,000 samples a second. The browser converts any audio file for us.
async function toPcm16k(audio) {
  const data = audio instanceof ArrayBuffer ? audio.slice(0) : await audio.arrayBuffer();
  const decoded = await new OfflineAudioContext(1, 1, 16000).decodeAudioData(data);
  const ctx = new OfflineAudioContext(1, Math.ceil(decoded.duration * 16000), 16000);
  const src = ctx.createBufferSource();
  src.buffer = decoded; src.connect(ctx.destination); src.start();
  return (await ctx.startRendering()).getChannelData(0).slice();
}

const join = words => words.map(w => w.text).join(" ").trim();
