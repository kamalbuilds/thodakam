'use client';
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import type { Call, ErrandData } from '@/lib/store';
import { timeNow } from '@/lib/tell';
import { read } from './client';
import { useFloor, type Line } from './floor/lines';
import { rupees } from './slip';

const KEY = 'errands';
const saved = (): string[] => {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? '[]');
    return Array.isArray(v) ? v.filter((x) => typeof x === 'string') : [];
  } catch {
    return [];
  }
};

type History = { errands: ErrandData[] | null; load: (id: string) => Promise<ErrandData> };
const Ctx = createContext<History>({ errands: null, load: (id) => read(`/api/errand/${id}`) });
export const useHistory = () => useContext(Ctx);

/** Every errand this browser has opened, newest first. */
export function HistoryProvider({ children }: { children: React.ReactNode }) {
  const [errands, setErrands] = useState<ErrandData[] | null>(null);
  const { lines } = useFloor();

  useEffect(() => {
    const ids = saved();
    const merge = (found: ErrandData[]) => setErrands((now) => [...(now ?? []), ...found.filter((f) => !now?.some((n) => n.errand.id === f.errand.id))]);
    if (!ids.length) return merge([]);
    read<{ errands: ErrandData[] }>(`/api/history?ids=${ids.join(',')}`).then((r) => merge(r.errands), () => merge([]));
  }, []);

  const load = useCallback(async (id: string) => {
    const data = await read<ErrandData>(`/api/errand/${id}`);
    const ids = saved();
    if (!ids.includes(id)) localStorage.setItem(KEY, JSON.stringify([id, ...ids].slice(0, 30)));
    setErrands((now) => (now?.some((e) => e.errand.id === id) ? now.map((e) => (e.errand.id === id ? data : e)) : [data, ...(now ?? [])]));
    return data;
  }, []);

  // A call this window is speaking aloud is shown only as far as it has been said.
  const said = useMemo(() => errands?.map((e) => ({ ...e, calls: e.calls.map((c) => lines[c.id]?.shown ?? c) })) ?? null, [errands, lines]);
  return <Ctx.Provider value={useMemo(() => ({ errands: said, load }), [said, load])}>{children}</Ctx.Provider>;
}

export const over = (c: Call) => c.status === 'done' || c.status === 'declined';
export const agreed = (c: Call) => c.outcome === 'quote';
export const upper = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

export function stamp(c: Call): { text: string; tone: string } {
  if (agreed(c)) return { text: 'Agreed', tone: 'text-yes' };
  if (over(c)) return { text: 'Did not agree', tone: 'text-serial' };
  return { text: c.status !== 'live' ? 'Waiting for pickup' : c.bids.length ? 'Bargaining' : 'Talking', tone: 'text-ink' };
}

/** Prism heard a hedge in the last reply. The engine asks for 0.8. */
export const unsure = (c: Call) => c.sure !== undefined && c.sure < 0.8;

export function reason(c: Call): string {
  if (c.status === 'declined') return 'Did not take the call';
  if (c.outcome === 'over_limit') return `Will not go below ${rupees(c.price!)}`;
  if (c.outcome === 'not_firm') return unsure(c) ? 'Never gave a clear yes' : 'Did not commit to a price and time';
  if (c.outcome === 'refused') return 'Does not do this job';
  return '';
}

export function summary({ errand, calls }: ErrandData, lines: Record<string, Line>): string {
  const booked = calls.find((c) => c.id === errand.bookedCallId);
  if (booked) return `Booked ${rupees(booked.price!)}, ${timeNow(booked.time!, booked.agreedAt)}`;
  const yes = calls.filter(agreed).length;
  if (calls.every(over)) return yes ? `${yes} of ${calls.length} agreed` : 'No one agreed';
  const live = calls.filter((c) => c.status === 'live');
  if (live.length) return live.some((c) => !c.practice || (lines[c.id] && !lines[c.id].error)) ? 'On the calls now' : 'Calls stopped';
  return 'Waiting for pickup';
}
