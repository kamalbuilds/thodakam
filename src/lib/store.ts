import { Redis } from '@upstash/redis';
import type { Lang } from './languages.ts';
import type { Outcome } from './bargain.ts';

export type Turn = { who: 'caller' | 'shop'; text: string; en: string };
export type Bid = { by: 'shop' | 'us'; price: number };

export type Call = {
  id: string;
  errandId: string;
  shop: string;
  lang: Lang;
  practice: boolean;
  slot: number;
  status: 'ringing' | 'live' | 'done' | 'declined';
  step: number;
  pins: number;
  turns: Turn[];
  bids: Bid[];
  outcome: Outcome | null;
  price: number | null;
  time: string | null;
  booked: boolean;
  /** Things the shop said beyond price and time, such as what costs extra. */
  notes?: string[];
  /** How sure Prism was that the last reply was a real yes, 0 to 1. */
  sure?: number;
  /** When the quote was agreed. "Tomorrow" means nothing on paper without it. */
  agreedAt?: number;
  /** The job, time and notes in the shop's language, translated once for the written quote. */
  spoken?: { job: string; time: string; notes: string[] };
};

export type Message = { who: 'you' | 'agent'; text: string };
/** What the customer told us after the booked job. */
export type Check = { came: boolean; paid: number | null; at: number };
export type Errand = { id: string; at?: number; said?: string; job: string; when: string; limit: number; callIds: string[]; bookedCallId: string | null; kept?: Check; lang?: Lang };

const MONTH = 60 * 60 * 24 * 30;
const url = process.env.KV_REST_API_URL ?? process.env.UPSTASH_REDIS_REST_URL;
const token = process.env.KV_REST_API_TOKEN ?? process.env.UPSTASH_REDIS_REST_TOKEN;
const redis = url && token ? new Redis({ url, token }) : null;
if (!redis && process.env.VERCEL) throw new Error('Redis is not connected to this project');

// Local development keeps state in this process.
const g = globalThis as unknown as { __mem?: Map<string, unknown> };
const mem = (g.__mem ??= new Map());

export async function put(key: string, value: object): Promise<void> {
  // The first save of a firm quote is the moment it was agreed.
  if ('outcome' in value && value.outcome === 'quote') (value as Call).agreedAt ??= Date.now();
  if (redis) await redis.set(key, value, { ex: MONTH });
  else mem.set(key, structuredClone(value));
}

export async function get<T>(key: string): Promise<T | null> {
  if (redis) return redis.get<T>(key);
  return (structuredClone(mem.get(key)) as T) ?? null;
}

export async function lock(key: string): Promise<boolean> {
  if (redis) return (await redis.set(`lock:${key}`, 1, { nx: true, ex: 60 })) === 'OK';
  if (mem.has(`lock:${key}`)) return false;
  mem.set(`lock:${key}`, 1);
  return true;
}

export async function unlock(key: string): Promise<void> {
  if (redis) await redis.del(`lock:${key}`);
  else mem.delete(`lock:${key}`);
}

/** Counts a hit and says whether the caller is still under the hourly cap. */
export async function underCap(name: string, cap: number): Promise<boolean> {
  const key = `cap:${name}:${Math.floor(Date.now() / 3_600_000)}`;
  if (!redis) {
    const n = ((mem.get(key) as number) ?? 0) + 1;
    mem.set(key, n);
    return n <= cap;
  }
  const n = await redis.incr(key);
  if (n === 1) await redis.expire(key, 3600);
  return n <= cap;
}

export const newId = () => crypto.randomUUID().replaceAll('-', '').slice(0, 20);

export type ErrandData = { errand: Errand; calls: Call[]; chat: Message[] };

export async function loadErrand(id: string): Promise<ErrandData | null> {
  const [errand, chat] = await Promise.all([get<Errand>(`errand:${id}`), get<Message[]>(`chat:${id}`)]);
  if (!errand) return null;
  const calls = (await Promise.all(errand.callIds.map((c) => get<Call>(`call:${c}`)))).filter((c) => c !== null);
  return { errand, calls, chat: chat ?? [] };
}
