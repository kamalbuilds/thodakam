const BASE = 'https://api.sarvam.ai';

async function call<T>(path: string, body: object | FormData): Promise<T> {
  const key = process.env.SARVAM_API_KEY;
  if (!key) throw new Error('SARVAM_API_KEY is not set');
  const form = body instanceof FormData;
  for (let attempt = 0; ; attempt++) {
    const res = await fetch(BASE + path, {
      method: 'POST',
      headers: { 'api-subscription-key': key, ...(form ? {} : { 'Content-Type': 'application/json' }) },
      body: form ? body : JSON.stringify(body),
      signal: AbortSignal.timeout(25_000),
    });
    if (res.ok) return (await res.json()) as T;
    if ((res.status === 429 || res.status >= 500) && attempt < 3) {
      await new Promise((r) => setTimeout(r, 1200 * 2 ** attempt));
      continue;
    }
    throw new Error(`Sarvam ${path} ${res.status}: ${(await res.text()).slice(0, 200)}`);
  }
}

export type Message = { role: 'system' | 'user' | 'assistant'; content: string };

export async function chat(
  messages: Message[],
  { model = 'sarvam-105b-conversations', temperature = 0.3, maxTokens = 200 } = {},
): Promise<string> {
  const r = await call<{ choices: { message: { content: string | null } }[] }>('/v1/chat/completions', {
    model,
    messages,
    temperature,
    max_tokens: maxTokens,
  });
  return (r.choices[0]?.message.content ?? '').trim();
}

export async function chatJson(prompt: string): Promise<Record<string, unknown>> {
  const text = await chat([{ role: 'user', content: prompt }], { temperature: 0 });
  const match = text.match(/\{[\s\S]*\}/);
  if (!match) throw new Error('Sarvam 105B returned no JSON');
  return JSON.parse(match[0]) as Record<string, unknown>;
}

/** Prism: probability that the answer is yes. */
export async function decide(state: string, instructions: string, yes: string, no: string): Promise<number> {
  const r = await call<{ answers: { q: { noul: number } } }>('/v2/systemone', {
    model: 'sarvam-prism',
    state,
    questions: { q: { type: 'noul', instructions, criteria: { true: yes, false: no } } },
  });
  return r.answers.q.noul;
}

/** English to the way people talk on the phone. */
export async function toSpoken(text: string, to: string): Promise<string> {
  if (to === 'en-IN') return text;
  const r = await call<{ translated_text: string }>('/translate', {
    input: text,
    source_language_code: 'en-IN',
    target_language_code: to,
    model: 'mayura:v1',
    mode: 'modern-colloquial',
  });
  return r.translated_text;
}

/** For the customer to read. Sarvam Translate keeps refusals and doubt that Mayura softens. */
export async function toEnglish(text: string, from: string): Promise<string> {
  if (from === 'en-IN') return text;
  const r = await call<{ translated_text: string }>('/translate', {
    input: text,
    source_language_code: from,
    target_language_code: 'en-IN',
    model: 'sarvam-translate:v1',
  });
  // Very short replies ("haan") can make the translator ramble; 105B handles those.
  if (r.translated_text.length <= text.length * 4 + 40) return r.translated_text;
  return chat([{ role: 'user', content: `Translate this shopkeeper's spoken reply to plain English. Reply with only the translation.\n${text}` }], {
    temperature: 0,
  });
}

/** Base64 MP3. */
export async function speak(text: string, languageCode: string, speaker: string): Promise<string> {
  const r = await call<{ audios: string[] }>('/text-to-speech', {
    text,
    language_code: languageCode,
    speaker,
    model: 'bulbul:v4-flash',
    output_audio_codec: 'mp3',
  });
  return r.audios[0];
}

export async function transcribe(audio: Blob): Promise<string> {
  const form = new FormData();
  form.set('model', 'saaras:v4');
  form.set('mode', 'transcribe');
  form.set('language_code', 'unknown');
  const type = audio.type.split(';')[0] || 'audio/webm';
  form.set('file', new Blob([audio], { type }), `speech.${type.split('/')[1]}`);
  const r = await call<{ transcript: string }>('/speech-to-text', form);
  return r.transcript.trim();
}
