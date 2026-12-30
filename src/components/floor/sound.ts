'use client';

let ctx: AudioContext | null = null;
let meter: AnalyserNode | null = null;
let ear: string | null = null;
const playing = new Map<string, { gain: GainNode; stop: () => void }>();

/** An iPhone on silent mutes web audio unless the page says it is playback. 'auto' gives the mic back. */
const session = (type: 'playback' | 'auto') => {
  const s = (navigator as { audioSession?: { type: string } }).audioSession;
  if (s) s.type = type;
};

/** Call inside a tap: phones only let audio start from one. */
export function unlock() {
  if (!ctx) {
    ctx = new AudioContext();
    meter = ctx.createAnalyser();
    meter.fftSize = 512;
    meter.connect(ctx.destination);
  }
  void ctx.resume();
}

/** Every line on the floor plays; only this one is let through to the speaker. */
export function focus(id: string | null) {
  ear = id;
  for (const [k, p] of playing) p.gain.gain.value = k === id ? 1 : 0;
}

export const hush = (id: string) => playing.get(id)?.stop();

/** Resolves when the line has been spoken in full, heard or not. */
export async function playLine(id: string, b64: string): Promise<void> {
  if (!ctx || !meter) return;
  const bytes = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
  const buffer = await ctx.decodeAudioData(bytes.buffer).catch(() => null);
  if (!buffer) return;
  hush(id);
  const src = ctx.createBufferSource();
  const gain = ctx.createGain();
  src.buffer = buffer;
  gain.gain.value = ear === id ? 1 : 0;
  src.connect(gain).connect(meter);
  session('playback');
  src.start();
  // A clock, not onended: the call goes on even if the browser suspends sound.
  await new Promise<void>((done) => {
    const t = setTimeout(done, buffer.duration * 1000);
    playing.set(id, { gain, stop: () => { clearTimeout(t); done(); } });
  });
  src.stop();
  gain.disconnect();
  if (playing.get(id)?.gain === gain) playing.delete(id);
  if (!playing.size) session('auto');
}

/** Loudness of what is coming out of the speaker now, 0 to 1 per band of the voice range. */
export function levels(bands: number): number[] {
  if (!meter) return Array(bands).fill(0);
  const bins = new Uint8Array(meter.frequencyBinCount);
  meter.getByteFrequencyData(bins);
  return Array.from({ length: bands }, (_, i) => Math.max(bins[2 + i * 2], bins[3 + i * 2]) / 255);
}
