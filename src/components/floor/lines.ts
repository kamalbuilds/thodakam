'use client';
import { useSyncExternalStore } from 'react';
import type { Call, ErrandData, Turn } from '@/lib/store';
import { post } from '../client';
import { focus, playLine, unlock } from './sound';
import { stageAt } from './stage';

/** A practice call this window is running. `shown` is the call up to the line being spoken. */
export type Line = { shown: Call; speaking: Turn['who'] | null; error?: string };
type Floor = { lines: Record<string, Line>; heard: string | null };
type Load = (errandId: string) => Promise<ErrandData>;

const EMPTY: Floor = { lines: {}, heard: null };
const GAP_MS = 350;
let floor = EMPTY;
const watchers = new Set<() => void>();
const subscribe = (f: () => void) => {
  watchers.add(f);
  return () => void watchers.delete(f);
};
const set = (next: Partial<Floor>) => {
  floor = { ...floor, ...next };
  watchers.forEach((f) => f());
};
const setLine = (id: string, line: Line) => set({ lines: { ...floor.lines, [id]: line } });

export const useFloor = () => useSyncExternalStore(subscribe, () => floor, () => EMPTY);

export function hear(id: string | null) {
  focus(id);
  if (floor.heard !== id) set({ heard: id });
}

const tapes = new Map<string, Promise<string>>();
/** The sound of one stored line: kept from the call if this window ran it, voiced again if not. */
export function tape(id: string, turn: number): Promise<string> {
  const key = `${id}:${turn}`;
  let t = tapes.get(key);
  if (!t) {
    t = post<{ audio: string }>(`/api/call/${id}/voice`, { turn }).then((r) => r.audio);
    t.catch(() => tapes.delete(key));
    tapes.set(key, t);
  }
  return t;
}
export const keep = (id: string, turn: number, audio: string) => tapes.set(`${id}:${turn}`, Promise.resolve(audio));

async function run(call: Call, load: Load) {
  const { id, errandId } = call;
  const latest = async () => (await load(errandId)).calls.find((c) => c.id === id)!;
  const advance = async (from: Call) => {
    let r: { shopAudio?: string; audio: string };
    try {
      r = await post(`/api/call/${id}/${from.status === 'ringing' ? 'answer' : 'practice'}`, { practice: true, errandId });
    } catch (e) {
      if ((e as { status?: number }).status !== 409) throw e;
      // The exchange asked for before a cut or a reload is still being worked out. Wait for it.
      for (let i = 0; i < 20; i++) {
        await new Promise((r) => setTimeout(r, 1500));
        const c = await latest();
        if (c.turns.length > from.turns.length) return c;
      }
      throw e;
    }
    [r.shopAudio, r.audio].filter((a) => a !== undefined).forEach((a, i) => keep(id, from.turns.length + i, a));
    return latest();
  };
  let before = call;
  setLine(id, { shown: call, speaking: null });
  try {
    // After a dropped line the server may already be ahead of what was shown.
    let after = await latest();
    for (;;) {
      // The next exchange is worked out while this one is still being spoken.
      const next = after.status === 'ringing' || after.status === 'live' ? advance(after) : null;
      next?.catch(() => {});
      for (let k = before.turns.length; k < after.turns.length; k++) {
        setLine(id, { shown: stageAt(before, after, k), speaking: after.turns[k].who });
        await playLine(id, await tape(id, k));
      }
      before = after;
      if (!next) break;
      setLine(id, { shown: after, speaking: null });
      after = await next;
    }
    const { [id]: _, ...rest } = floor.lines;
    set({ lines: rest });
  } catch (e) {
    setLine(id, { shown: floor.lines[id].shown, speaking: null, error: (e as Error).message });
  }
}

/** Sends one caller to each shop, one after another. Also picks a stopped practice call up again. */
export function dispatch(calls: Call[], load: Load) {
  unlock();
  const silent = !floor.heard || !floor.lines[floor.heard];
  calls.forEach((c, i) => (i ? setTimeout(() => void run(c, load), i * GAP_MS) : void run(c, load)));
  if (silent) hear(calls[0].id);
}
