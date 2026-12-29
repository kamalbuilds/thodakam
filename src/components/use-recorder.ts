'use client';
import { useCallback, useEffect, useRef, useState } from 'react';

const QUIET_MS = 1300;
const MAX_MS = 28_000;
const NOBODY_MS = 9000;

/** Records one spoken reply and stops by itself when the speaker goes quiet. */
export function useRecorder(onDone: (audio: Blob | null) => void) {
  const [recording, setRecording] = useState(false);
  const [level, setLevel] = useState(0);
  const stopRef = useRef<() => void>(() => {});
  const dropRef = useRef(false);
  const doneRef = useRef(onDone);
  useEffect(() => {
    doneRef.current = onDone;
  });
  useEffect(() => () => stopRef.current(), []);

  const start = useCallback(async () => {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
    const type = ['audio/webm;codecs=opus', 'audio/mp4', 'audio/ogg'].find((t) => MediaRecorder.isTypeSupported(t));
    const rec = new MediaRecorder(stream, type ? { mimeType: type } : undefined);
    const ctx = new AudioContext();
    const meter = ctx.createAnalyser();
    ctx.createMediaStreamSource(stream).connect(meter);
    const samples = new Float32Array(meter.fftSize);
    const chunks: Blob[] = [];
    const began = Date.now();
    let lastLoud = 0;
    let floor = 0.01;

    const timer = setInterval(() => {
      meter.getFloatTimeDomainData(samples);
      const rms = Math.sqrt(samples.reduce((s, v) => s + v * v, 0) / samples.length);
      const now = Date.now();
      if (now - began < 300) floor = Math.max(floor, Math.min(rms * 1.5, 0.03));
      else if (rms > floor * 1.8) lastLoud = now;
      setLevel(Math.min(1, rms * 9));
      if ((lastLoud && now - lastLoud > QUIET_MS) || (!lastLoud && now - began > NOBODY_MS) || now - began > MAX_MS) stopRef.current();
    }, 80);

    rec.ondataavailable = (e) => e.data.size && chunks.push(e.data);
    rec.onstop = () => {
      clearInterval(timer);
      stream.getTracks().forEach((t) => t.stop());
      void ctx.close();
      setRecording(false);
      setLevel(0);
      doneRef.current(lastLoud && !dropRef.current ? new Blob(chunks, { type: rec.mimeType }) : null);
    };
    stopRef.current = () => {
      if (rec.state !== 'inactive') rec.stop();
    };
    dropRef.current = false;
    rec.start();
    setRecording(true);
  }, []);

  return { recording, level, start, stop: useCallback(() => stopRef.current(), []), cancel: useCallback(() => { dropRef.current = true; stopRef.current(); }, []) };
}
