# Browser speech to text

This code turns speech into text inside your user's browser, using [tinyasr](https://github.com/dkaraush/tinyasr). There is no server, no API key and no bill per minute. The audio stays on the user's device.

## What you get

| File | What it does |
| --- | --- |
| `tinyasr.js` | The part you import in your app |
| `tinyasr-worker.js` | Does the heavy work away from the page, so the page never freezes |
| `index.html` | A small working example with a file button and a Record button |

## Set it up

**1. Get the code, then download these three files into the `files` folder.**

```
git clone https://github.com/hridyesh-gupta/browser-speech-to-text
cd browser-speech-to-text
```


- The engine (0.9 MB): https://raw.githubusercontent.com/dkaraush/tinyasr/main/web/tinyasr.wasm
- The language model for English, Russian and Ukrainian (33 MB): https://raw.githubusercontent.com/dkaraush/tinyasr/main/models/en-ru-uk.tzf.gz
- The speech finder (1.9 MB): https://raw.githubusercontent.com/dkaraush/tinyasr/main/models/silero_vad.onnx.gz

**2. Start a small local server in the main folder.** Opening the page by double click will not work.

```
npx serve
```

**3. Open the address it prints.** Wait for "Ready", then pick an audio file or press Record.

## Use it in your own app

```js
import { createTranscriber } from "./tinyasr.js";

const asr = await createTranscriber();              // loads the three files once
const { text, words } = await asr.transcribe(file); // a File or Blob: mp3, wav, m4a, webm
```

- `text` is the full text.
- `words` is a list of `{ text, start, end }`, with times in seconds. Use it for subtitles.
- To show text while it works: `asr.transcribe(file, { onText: t => box.textContent = t })`
- When you are done: `asr.close()`

If your files live somewhere else, pass their addresses:

```js
createTranscriber({ wasm: "/asr/tinyasr.wasm", model: "/asr/en-ru-uk.tzf.gz", vad: "/asr/silero_vad.onnx.gz" })
```

## Another language

Pick the model for your language in https://github.com/dkaraush/tinyasr/tree/main/models and pass its language code:

```js
const asr = await createTranscriber({ model: "files/fr-de.tzf.gz" });
await asr.transcribe(file, { language: "fr" });
```

One model covers a small group of languages, so you need the right file for each group.

## What it is good at, and what it is not

- I tested it on 27 seconds of clear English speech. It finished in about 4 seconds on one processor thread. Your speed depends on the device.
- A small model makes more mistakes than a big paid one, mostly with noise, strong accents and rare names. In my test it dropped the dollar sign from "$270". Try it on your own recordings before you replace a paid service.
- The first visit downloads about 36 MB. Host the files yourself and let the browser cache them.
- It does not say who is speaking.
- Very long files use a lot of memory while the browser opens them. Split recordings longer than about an hour.

## The price comparison

1,000 hours is 60,000 minutes. OpenAI's gpt-transcribe costs $0.0045 a minute, so that is $270 (checked 30 December 2026). With this code the work runs on the user's device, so you pay nothing per minute. You still pay for your normal website hosting.

## Licence

This code uses the MIT licence. tinyasr and its models use the Apache 2.0 licence, so you can use them in paid apps. Keep the licence text with the files. The speech finder is Silero VAD (MIT licence).
