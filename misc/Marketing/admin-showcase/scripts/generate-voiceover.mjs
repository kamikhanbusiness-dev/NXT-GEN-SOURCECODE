// Generates one narration clip per scene with Gemini Flash TTS and writes
// public/audio/manifest.json with each clip's duration so the video can time itself.
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
// --script <json> and --out <dir> (relative to the project) let the reels reuse this script.
const arg = (name, fallback) => {
  const i = process.argv.indexOf(name);
  return i > -1 ? process.argv[i + 1] : fallback;
};
const scriptPath = path.join(root, arg('--script', 'src/narration.json'));
const audioDir = path.join(root, arg('--out', 'public/audio'));
const publicPrefix = path.relative(path.join(root, 'public'), audioDir).split(path.sep).join('/');

if (existsSync(path.join(root, '.env'))) process.loadEnvFile(path.join(root, '.env'));

const API_KEY = process.env.GEMINI_API_KEY ?? process.env.GOOGLE_API_KEY;
const MODELS = process.env.GEMINI_TTS_MODEL
  ? [process.env.GEMINI_TTS_MODEL]
  : ['gemini-3.8-flash-tts', 'gemini-3.1-flash-tts-preview', 'gemini-2.5-flash-preview-tts'];
let MODEL = MODELS[0];
const VOICE = process.env.GEMINI_TTS_VOICE ?? 'Charon';
const STYLE =
  process.env.GEMINI_TTS_STYLE ??
  'Say in a warm, confident British English narrator voice for a premium product walkthrough, relaxed and clear';
const FORCE = process.argv.includes('--force');

const SAMPLE_RATE = 24000;
const CHANNELS = 1;
const BYTES_PER_SAMPLE = 2;

if (!API_KEY) {
  console.error('Set GEMINI_API_KEY (Google AI Studio key) before running this script.');
  process.exit(1);
}

// Gemini returns raw 16-bit PCM; wrap it in a WAV header.
function pcmToWav(pcm) {
  const header = Buffer.alloc(44);
  const byteRate = SAMPLE_RATE * CHANNELS * BYTES_PER_SAMPLE;
  header.write('RIFF', 0);
  header.writeUInt32LE(36 + pcm.length, 4);
  header.write('WAVE', 8);
  header.write('fmt ', 12);
  header.writeUInt32LE(16, 16);
  header.writeUInt16LE(1, 20);
  header.writeUInt16LE(CHANNELS, 22);
  header.writeUInt32LE(SAMPLE_RATE, 24);
  header.writeUInt32LE(byteRate, 28);
  header.writeUInt16LE(CHANNELS * BYTES_PER_SAMPLE, 32);
  header.writeUInt16LE(BYTES_PER_SAMPLE * 8, 34);
  header.write('data', 36);
  header.writeUInt32LE(pcm.length, 40);
  return Buffer.concat([header, pcm]);
}

function wavDurationSeconds(wav) {
  return wav.readUInt32LE(40) / (SAMPLE_RATE * CHANNELS * BYTES_PER_SAMPLE);
}

// Say the brand the way it's pronounced: "Next Gen".
function spokenText(scene) {
  return (scene.speak ?? scene.text).replace(/NXTGEN/g, 'Next Gen');
}

async function synthesize(text, attempt = 1) {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`;
  let res;
  try {
    res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-goog-api-key': API_KEY },
    body: JSON.stringify({
      contents: [{ parts: [{ text: `${STYLE}: ${text}` }] }],
      generationConfig: {
        responseModalities: ['AUDIO'],
        speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: VOICE } } },
      },
    }),
    });
  } catch (err) {
    if (attempt >= 5) throw err;
    console.warn(`  ${err.cause?.code ?? err.message}, retrying…`);
    await new Promise((r) => setTimeout(r, 2000 * 2 ** attempt));
    return synthesize(text, attempt + 1);
  }
  if (!res.ok) {
    const body = await res.text();
    if ((res.status === 404 || (res.status === 429 && /PerDay/i.test(body))) && MODELS.indexOf(MODEL) < MODELS.length - 1) {
      MODEL = MODELS[MODELS.indexOf(MODEL) + 1];
      console.warn(`  model unavailable or daily quota used, switching to ${MODEL}`);
      return synthesize(text, 1);
    }
    if ((res.status === 429 || res.status >= 500) && attempt < 5) {
      const wait = 2000 * 2 ** attempt;
      console.warn(`  ${res.status}, retrying in ${wait / 1000}s…`);
      await new Promise((r) => setTimeout(r, wait));
      return synthesize(text, attempt + 1);
    }
    throw new Error(`Gemini TTS failed (${res.status}): ${body}`);
  }
  const json = await res.json();
  const data = json.candidates?.[0]?.content?.parts?.find((p) => p.inlineData)?.inlineData?.data;
  if (!data) throw new Error(`No audio in response: ${JSON.stringify(json).slice(0, 500)}`);
  return pcmToWav(Buffer.from(data, 'base64'));
}

const scenes = JSON.parse(await readFile(scriptPath, 'utf8'));
await mkdir(audioDir, { recursive: true });

const BATCH = process.argv.includes('--batch');
// --offline: only index clips that already exist (e.g. while the TTS quota is exhausted).
const OFFLINE = process.argv.includes('--offline');
const manifest = {};
const saveManifest = () => writeFile(path.join(audioDir, 'manifest.json'), JSON.stringify(manifest, null, 2));
const record = async (scene, wav) => {
  manifest[scene.id] = { file: `${publicPrefix}/${scene.id}.wav`, seconds: wavDurationSeconds(wav) };
  console.log(`  ${scene.id}: ${manifest[scene.id].seconds.toFixed(2)}s`);
  await saveManifest();
};

// Split one long narration into `n` clips at its n-1 longest pauses.
function splitAtPauses(wav, n) {
  const pcm = wav.subarray(44);
  const samples = pcm.length / 2;
  const win = SAMPLE_RATE / 100; // 10ms
  const frames = Math.floor(samples / win);
  const rms = new Float64Array(frames);
  for (let f = 0; f < frames; f++) {
    let sum = 0;
    for (let i = 0; i < win; i++) {
      const v = pcm.readInt16LE((f * win + i) * 2) / 32768;
      sum += v * v;
    }
    rms[f] = Math.sqrt(sum / win);
  }
  const threshold = Math.max(...rms) * 0.04;
  const runs = [];
  let run = -1;
  for (let f = 0; f < frames; f++) {
    if (rms[f] < threshold) {
      if (run < 0) run = f;
    } else if (run >= 0) {
      if (run > 0) runs.push({ start: run, end: f });
      run = -1;
    }
  }
  const cuts = runs
    .sort((a, b) => b.end - b.start - (a.end - a.start))
    .slice(0, n - 1)
    .map((r) => Math.round((r.start + r.end) / 2) * win)
    .sort((a, b) => a - b);
  if (cuts.length !== n - 1) throw new Error(`Found ${cuts.length + 1} parts, expected ${n}`);
  const edges = [0, ...cuts, samples];
  const pad = SAMPLE_RATE * 0.12;
  return edges.slice(0, -1).map((from, i) => {
    let a = from;
    let b = edges[i + 1];
    // trim silence at both ends, keeping a little air
    while (a < b && rms[Math.floor(a / win)] < threshold) a += win;
    while (b > a && rms[Math.min(frames - 1, Math.floor((b - 1) / win))] < threshold) b -= win;
    a = Math.max(from, a - pad);
    b = Math.min(edges[i + 1], b + pad);
    return pcmToWav(pcm.subarray(Math.floor(a) * 2, Math.floor(b) * 2));
  });
}

const pending = [];
for (const scene of scenes) {
  if (scene.silent) continue;
  const file = path.join(audioDir, `${scene.id}.wav`);
  if (scene.reuse) continue;
  if (!FORCE && existsSync(file)) {
    console.log(`✓ ${scene.id} (cached)`);
    await record(scene, await readFile(file));
  } else {
    pending.push(scene);
  }
}

if (OFFLINE) {
  if (pending.length) console.log(`Skipping ${pending.length} clips without audio: ${pending.map((s) => s.id).join(', ')}`);
} else if (BATCH) {
  // One request per reel: scenes read as paragraphs with long pauses, then split.
  const groups = Map.groupBy(pending, (s) => s.reel ?? s.id);
  for (const [group, list] of groups) {
    console.log(`… ${group} (${list.length} scenes in one request)`);
    const text = list.map((s) => spokenText(s)).join('\n\n[pause for two full seconds]\n\n');
    const parts = splitAtPauses(await synthesize(text), list.length);
    for (const [i, scene] of list.entries()) {
      await writeFile(path.join(audioDir, `${scene.id}.wav`), parts[i]);
      await record(scene, parts[i]);
    }
  }
} else {
  for (const scene of pending) {
    console.log(`… ${scene.id}`);
    const wav = await synthesize(spokenText(scene));
    await writeFile(path.join(audioDir, `${scene.id}.wav`), wav);
    await record(scene, wav);
  }
}

for (const scene of scenes) {
  if (scene.reuse && manifest[scene.reuse]) manifest[scene.id] = manifest[scene.reuse];
}

await writeFile(path.join(audioDir, 'manifest.json'), JSON.stringify(manifest, null, 2));
console.log(`\nWrote ${Object.keys(manifest).length} clips with ${MODEL} / ${VOICE}.`);
