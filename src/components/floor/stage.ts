import type { Call } from '@/lib/store';

/**
 * The server settles a shop's reply and ours in one go. This is the call as it stood
 * while line `k` was being spoken, so no price shows before it is said.
 */
export function stageAt(before: Call, after: Call, k: number): Call {
  const fresh = after.bids.slice(before.bids.length);
  return {
    ...after,
    status: 'live',
    outcome: null,
    price: null,
    time: null,
    notes: undefined,
    sure: undefined,
    turns: after.turns.slice(0, k + 1),
    bids: after.turns[k].who === 'shop' ? [...before.bids, ...fresh.filter((b) => b.by === 'shop')] : after.bids,
  };
}

export type Scale = { lo: number; hi: number; chars: number };

/** One scale for every line on the page, so prices compare down the page. */
export function scaleOf(calls: Pick<Call, 'bids'>[], limit: number): Scale {
  const prices = calls.flatMap((c) => c.bids.map((b) => b.price));
  const hi = Math.max(limit * 1.25, ...prices);
  return { lo: Math.min(limit * 0.8, ...prices), hi, chars: `₹${hi.toLocaleString('en-IN')}`.length };
}

export const at = (price: number, { lo, hi }: Scale) => Math.min(1, Math.max(0, (price - lo) / (hi - lo)));
