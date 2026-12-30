'use client';

const offline = () => {
  throw new Error('No connection. Check your internet and try again.');
};

export async function post<T>(url: string, body: object | FormData = {}): Promise<T> {
  const form = body instanceof FormData;
  const res = await fetch(url, {
    method: 'POST',
    headers: form ? undefined : { 'Content-Type': 'application/json' },
    body: form ? body : JSON.stringify(body),
  }).catch(offline);
  const data = await res.json().catch(() => ({ error: 'The line dropped. Please try again.' }));
  if (!res.ok) throw Object.assign(new Error(data.error ?? 'Something went wrong. Please try again.'), { status: res.status });
  return data as T;
}

export async function read<T>(url: string): Promise<T> {
  const res = await fetch(url, { cache: 'no-store' }).catch(offline);
  const data = await res.json().catch(() => ({ error: 'The line dropped. Please try again.' }));
  if (!res.ok) throw new Error(data.error ?? 'Something went wrong. Please try again.');
  return data as T;
}

export const audioForm = (blob: Blob) => {
  const f = new FormData();
  f.set('audio', blob);
  return f;
};

const SILENCE = 'data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAIA+AAACABAAZGF0YQAAAAA=';
let speaker: HTMLAudioElement | null = null;

/** Call inside a tap: phones only let audio start from one. */
export function unlockSpeaker() {
  speaker ??= new Audio();
  speaker.src = SILENCE;
  void speaker.play().catch(() => {});
}

export function stopSpeaker() {
  if (speaker) {
    speaker.pause();
    speaker.dispatchEvent(new Event('ended'));
  }
}

/** Plays a base64 MP3 and resolves when it ends. */
export function play(b64: string | null): Promise<void> {
  if (!b64) return Promise.resolve();
  speaker ??= new Audio();
  const el = speaker;
  return new Promise((done) => {
    el.onended = el.onerror = () => done();
    el.src = `data:audio/mpeg;base64,${b64}`;
    el.play().catch(() => done());
  });
}
