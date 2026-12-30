import { numbersIn } from './bargain.ts';
import type { Bid, Call, Check, Errand, ErrandData } from './store.ts';

const inr = (n: number) => `₹${n.toLocaleString('en-IN')}`;

/** A translation is used only if it carries the same numbers as the English. */
export function faithful(english: string, translated: string): string {
  const figures = (s: string) => numbersIn(s).sort((a, b) => a - b).join();
  return translated.trim() && figures(english) === figures(translated) ? translated.trim() : english;
}

const COSTS = /extra|separate|additional|charge|includ|exclud/i;

/** A forwarded quote carries one price. Haggle remarks stay off it, anything about extra cost stays on. */
export function paperNotes(notes: string[], bids: Bid[]): string[] {
  return notes.filter((n) => !/\boffer/i.test(n) && (COSTS.test(n) || !numbersIn(n).some((x) => bids.some((b) => b.price === x))));
}

const wordsOf = (s: string) => new Set(s.toLowerCase().match(/[\p{L}\p{N}]{4,}/gu) ?? []);

const ABOUT_THE_BARGAIN = /\b(agree\w* (?:to|on|at|with) (?:the |our |a |this )?(?:lower |reduced |final |offered )*(?:price|offer|\d+ rupees)|lower price|less than|our offer)\b/i;

/** Drops notes about the bargaining itself, and a note that mostly repeats the words and the figures of an earlier one. */
export function distinct(notes: string[]): string[] {
  const kept: string[] = [];
  for (const n of notes) {
    if (ABOUT_THE_BARGAIN.test(n)) continue;
    const w = wordsOf(n);
    const repeats = kept.some((k) => {
      const v = wordsOf(k);
      const shared = [...w].filter((x) => v.has(x)).length;
      return shared / Math.max(1, Math.min(w.size, v.size)) >= 0.6 && numbersIn(k).join() === numbersIn(n).join();
    });
    if (!repeats) kept.push(n);
  }
  return kept;
}

/** Null when the body is not an answer to "did they come, and what did you pay". */
export function parseCheck(body: unknown): Omit<Check, 'at'> | null {
  const { came, paid = null } = (body ?? {}) as Record<string, unknown>;
  if (typeof came !== 'boolean') return null;
  if (paid !== null && !(typeof paid === 'number' && Number.isInteger(paid) && paid >= 0 && paid <= 1_000_000)) return null;
  return { came, paid: came ? paid : null };
}

export type Verdict = 'kept' | 'raised' | 'no_show' | 'unpriced';

export function verdict(agreed: number, c: Omit<Check, 'at'>): Verdict {
  if (!c.came) return 'no_show';
  if (c.paid === null) return 'unpriced';
  return c.paid <= agreed ? 'kept' : 'raised';
}

export function verdictLine(shop: string, agreed: number, c: Omit<Check, 'at'>): string {
  const v = verdict(agreed, c);
  if (v === 'no_show') return `${shop} did not come, so the price of ${inr(agreed)} did not hold.`;
  if (v === 'unpriced') return `${shop} came. Add what you paid to see if the price held.`;
  const gap = Math.abs(c.paid! - agreed);
  if (v === 'raised') return `${shop} did not keep its price. You paid ${inr(c.paid!)}, ${inr(gap)} more than the ${inr(agreed)} agreed.`;
  return gap
    ? `${shop} kept its price. You paid ${inr(c.paid!)}, ${inr(gap)} less than the ${inr(agreed)} agreed.`
    : `${shop} kept its price. You paid the ${inr(agreed)} agreed.`;
}

/** Of the real bookings the customer has answered for, how many came and kept their price. */
export function tally(errands: ErrandData[]): { kept: number; of: number } {
  let kept = 0;
  let of = 0;
  for (const { errand, calls } of errands) {
    const call = calls.find((c) => c.id === errand.bookedCallId);
    if (!errand.kept || !call || call.practice || call.price === null) continue;
    const v = verdict(call.price, errand.kept);
    if (v === 'unpriced') continue;
    of++;
    if (v === 'kept') kept++;
  }
  return { kept, of };
}

/** The home page with the same words, shop and language filled in. */
export function againPath(errand: Errand, call: Call): string {
  const say = (errand.said || `${errand.job}, ${errand.when}`).slice(0, 400);
  return `/?${new URLSearchParams({ say, shop: call.shop, lang: call.lang })}`;
}

const escapeIcs = (s: string) => s.replace(/[\\;,]/g, '\\$&').replace(/\r?\n/g, '\\n');

/** Calendar lines may be 75 bytes long at most; longer ones continue after a space. */
function fold(line: string): string {
  let out = '';
  let size = 0;
  for (const ch of line) {
    const n = new TextEncoder().encode(ch).length;
    if (size + n > 75) {
      out += '\r\n ';
      size = 1;
    }
    out += ch;
    size += n;
  }
  return out;
}

/** An all day calendar entry some months from now. A day the month lacks becomes its last day. */
export function reminder(title: string, url: string, months: number, now = new Date()): string {
  const last = new Date(Date.UTC(now.getFullYear(), now.getMonth() + months + 1, 0));
  last.setUTCDate(Math.min(now.getDate(), last.getUTCDate()));
  const date = (d: Date) => d.toISOString().slice(0, 10).replaceAll('-', '');
  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Thoda Kam//Reminder//EN',
    'BEGIN:VEVENT',
    `UID:${now.getTime()}-${months}@thodakam`,
    `DTSTAMP:${now.toISOString().replace(/[-:]|\.\d{3}/g, '')}`,
    `DTSTART;VALUE=DATE:${date(last)}`,
    `SUMMARY:${escapeIcs(title)}`,
    `DESCRIPTION:${escapeIcs(url)}`,
    `URL:${url}`,
    'BEGIN:VALARM',
    'ACTION:DISPLAY',
    `DESCRIPTION:${escapeIcs(title)}`,
    'TRIGGER:PT9H',
    'END:VALARM',
    'END:VEVENT',
    'END:VCALENDAR',
    '',
  ]
    .map(fold)
    .join('\r\n');
}
