// Speaks a whole shopkeeper side into a running app, as the browser would.
// Usage: node --env-file=.env scripts/voice-e2e.ts [baseUrl]   (needs ffmpeg)
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { speak } from '../src/lib/sarvam.ts';

const base = process.argv[2] ?? 'http://localhost:4310';
type Json = Record<string, any>;
const req = async (path: string, init?: RequestInit) => {
  const r = await fetch(base + path, init);
  return { status: r.status, body: (await r.json()) as Json };
};
const post = (path: string, body: object = {}) => req(path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });

const draft = await post('/api/draft', { text: 'AC ठंडा नहीं कर रहा। कल सुबह मिस्त्री चाहिए, 800 से ज़्यादा नहीं दूँगा।' });
console.log('draft', draft.body);
assert.equal(draft.body.limit, 800);

const { body: errand } = await post('/api/errand', { job: draft.body.job, when: draft.body.when, limit: 800, shops: [{ name: 'Voice test', lang: 'hi' }] });
const board = async () => (await req(`/api/errand/${errand.id}`)).body;
const id: string = (await board()).calls[0].id;

const seen = JSON.stringify((await req(`/api/call/${id}`)).body);
assert.ok(!seen.includes('800') && !seen.includes(errand.id), 'the shop page must not carry the limit or the errand id');

const early = await post(`/api/errand/${errand.id}/book`, { callId: id });
assert.equal(early.status, 409, 'cannot book before a firm quote');

const opened = await post(`/api/call/${id}/answer`);
console.log('caller:', opened.body.view.turns.at(-1).text);
assert.match(opened.body.view.turns[0].text, /AI/);

const lines = ['हज़ार रुपये लगेंगे भाई।', 'नहीं, साढ़े सात सौ से कम में नहीं होगा।', 'साढ़े सात सौ, शायद आ जाएँगे, देखते हैं।', 'ठीक है, साढ़े सात सौ में पक्का, कल सुबह दस बजे आ जाऊँगा।', 'हाँ पक्का, साढ़े सात सौ, सुबह दस बजे।'];
let view: Json = opened.body.view;
for (const [i, line] of lines.entries()) {
  if (view.status !== 'live') break;
  const mp3 = Buffer.from(await speak(line, 'hi-IN', 'rahul_hi_conversational'), 'base64');
  const [fmt, codec] = i % 2 ? ['mp4', 'aac'] : ['webm', 'libopus'];
  const flags = fmt === 'mp4' ? ['-movflags', 'frag_keyframe+empty_moov'] : [];
  const out = execFileSync('ffmpeg', ['-loglevel', 'error', '-i', 'pipe:0', '-c:a', codec, ...flags, '-f', fmt, 'pipe:1'], { input: mp3 });
  const form = new FormData();
  form.set('audio', new Blob([new Uint8Array(out)], { type: `audio/${fmt}${fmt === 'webm' ? ';codecs=opus' : ''}` }));
  const t = Date.now();
  const r = await req(`/api/call/${id}/reply`, { method: 'POST', body: form });
  assert.equal(r.status, 200, JSON.stringify(r.body));
  view = r.body.view;
  console.log(`shop (${fmt}): ${view.turns.at(-2).text}\ncaller ${Date.now() - t}ms: ${view.turns.at(-1).text}`);
  if (line.includes('शायद')) assert.equal(view.status, 'live', 'a maybe must not end in a quote');
}
console.log('result', view.status, view.outcome, view.price, view.time);
assert.equal(view.outcome, 'quote');
assert.equal(view.price, 750);

assert.equal((await post(`/api/call/${id}/confirm`)).status, 409, 'no confirmation before the customer books');
assert.equal((await post(`/api/errand/${errand.id}/book`, { callId: id })).status, 200);
assert.equal((await post(`/api/errand/${errand.id}/book`, { callId: id })).status, 409, 'cannot book twice');
const confirmed = await post(`/api/call/${id}/confirm`);
console.log('confirm:', confirmed.body.view.turns.at(-1).text);
assert.ok(confirmed.body.audio && confirmed.body.view.confirmed);
assert.equal((await post('/api/errand', {})).status, 400);
assert.equal((await req('/api/call/nope')).status, 404);
console.log('PASS');
