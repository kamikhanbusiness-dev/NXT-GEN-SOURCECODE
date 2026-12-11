// Transcribes each narration clip with Gemini and prints it next to the script, to catch bad splits.
import { readFileSync, existsSync } from 'node:fs';
process.loadEnvFile('.env');
const scenes = JSON.parse(readFileSync('src/narration.json', 'utf8'));
const only = process.argv.slice(2);
for (const s of scenes) {
  if (s.silent || (only.length && !only.includes(s.id))) continue;
  const f = `public/audio/${s.id}.wav`;
  if (!existsSync(f)) continue;
  const res = await fetch('https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-goog-api-key': process.env.GEMINI_API_KEY },
    body: JSON.stringify({ contents: [{ parts: [{ inlineData: { mimeType: 'audio/wav', data: readFileSync(f).toString('base64') } }, { text: 'Transcribe this audio verbatim. Output only the words spoken.' }] }] }),
  });
  const j = await res.json();
  const heard = j.candidates?.[0]?.content?.parts?.[0]?.text?.trim() ?? JSON.stringify(j).slice(0, 200);
  console.log(`\n## ${s.id}\nSCRIPT: ${(s.speak ?? s.text).replace(/NXTGEN/g, 'Next Gen')}\nHEARD:  ${heard}`);
}
