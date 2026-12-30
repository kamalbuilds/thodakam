import { numbersIn } from './bargain.ts';
import { CUSTOMER_TEXT } from './customer-text.ts';
import type { Lang } from './languages.ts';
import type { Call } from './store.ts';

/** The day in India, counted from 1970. */
export const indiaDay = (at: number) => Math.floor((at + 19_800_000) / 86_400_000);
const dayName = (day: number) => new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'long', timeZone: 'UTC' }).format(day * 86_400_000);

const TODAY = /\b(today|tonight|this (?=morning|afternoon|evening))/i;
const dayOffset = (t: string) => (/day after tomorrow/i.test(t) ? 2 : /tomorrow/i.test(t) ? 1 : TODAY.test(t) ? 0 : null);

/** The agreed time as it reads now: "tomorrow 10 AM" becomes "31 December 10 AM" once the day of the call is over. */
export function timeNow(time: string, agreedAt: number | undefined, now = Date.now()): string {
  if (!agreedAt || indiaDay(agreedAt) === indiaDay(now)) return time;
  const offset = dayOffset(time);
  if (offset === null) return `${time}, agreed on ${dayName(indiaDay(agreedAt))}`;
  const date = dayName(indiaDay(agreedAt) + offset);
  return time.replace(offset === 2 ? /(the )?day after tomorrow/i : offset === 1 ? /tomorrow/i : TODAY, (w) => (/^this/i.test(w) ? `${date} ` : date));
}

/**
 * Minutes from midnight of the day the shop was called, such as 2040 for "tomorrow 10 AM".
 * Null unless the words pin one moment, so "earliest" is never guessed.
 */
export function whenMinutes(time: string): number | null {
  const t = time.toLowerCase();
  if (/\b(after|before|by|or|between)\b|\d\s*(-|to|and)\s*\d|(mon|tues|wednes|thurs|fri|satur|sun)day|next week/.test(t)) return null;
  const day = dayOffset(t);
  const clock = [...t.matchAll(/(\d{1,2})(?::(\d\d))?/g)];
  if (day === null || clock.length !== 1) return null;
  const hour = Number(clock[0][1]);
  const am = /\d\s*a\.?m|morning/.test(t);
  const pm = /\d\s*p\.?m|afternoon|evening|night/.test(t);
  if (hour < 1 || hour > 12 || am === pm) return null;
  return day * 1440 + ((hour % 12) + (pm ? 12 : 0)) * 60 + Number(clock[0][2] ?? 0);
}

type Quote = Call & { price: number; time: string };
const quotesIn = (calls: Call[]) => calls.filter((c): c is Quote => c.outcome === 'quote' && c.price !== null && c.time !== null);

/** Two calls may be made on different days, so "today" and "tomorrow" count from the day of the call. */
const momentOf = (c: Quote) => {
  const m = whenMinutes(c.time);
  return m === null ? null : m + indiaDay(c.agreedAt ?? Date.now()) * 1440;
};

/** The booked shop, or else the cheapest yes, earliest first among equal prices. */
function pickOf(calls: Call[], bookedCallId: string | null): Quote | undefined {
  const at = (c: Quote) => momentOf(c) ?? Infinity;
  const quotes = quotesIn(calls).sort((a, b) => a.price - b.price || (at(a) < at(b) ? -1 : at(a) > at(b) ? 1 : 0));
  return quotes.find((c) => c.id === bookedCallId) ?? quotes[0];
}

/** What happened on the calls, in English, one checkable sentence at a time. Only code writes these. */
export function tellFacts(calls: Call[], bookedCallId: string | null): string[] {
  const quotes = quotesIn(calls);
  const pick = pickOf(calls, bookedCallId);
  const time = (c: Quote) => timeNow(c.time, c.agreedAt);
  if (!pick) {
    const dear = calls.filter((c) => c.outcome === 'over_limit' && c.price !== null).sort((a, b) => a.price! - b.price!)[0];
    return ['No shop agreed this time.', ...(dear ? [`The lowest price asked was ${dear.price} rupees, by ${dear.shop}.`] : [])];
  }
  if (pick.id === bookedCallId) return [`You booked ${pick.shop}.`, `They agreed to come ${time(pick)}. It will cost ${pick.price} rupees.`];
  if (quotes.length === 1)
    return [`Only ${pick.shop} agreed.`, `They can come ${time(pick)}. It will cost ${pick.price} rupees.`];
  const timed = quotes.every((c) => momentOf(c) !== null);
  const first = timed ? [...quotes].sort((a, b) => momentOf(a)! - momentOf(b)! || a.price - b.price)[0] : null;
  if (first?.id === pick.id) return ['More than one shop agreed.', `${pick.shop} can come first, ${time(pick)}, and is also the cheapest, at ${pick.price} rupees.`];
  const other = first ?? quotes.filter((c) => c.id !== pick.id).sort((a, b) => a.price - b.price)[0];
  return [
    first ? `${other.shop} can come first, ${time(other)}, for ${other.price} rupees.` : `${other.shop} agreed at ${other.price} rupees, coming ${time(other)}.`,
    `${pick.shop} is the cheapest, at ${pick.price} rupees, coming ${time(pick)}.`,
  ];
}

export function sameNumbers(a: string, b: string): boolean {
  const list = (s: string) => numbersIn(s).sort((x, y) => x - y).join();
  return list(a) === list(b);
}

const COUNTS = ['one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'];

/** For a read-back: no new number and no lost amount. A small count may be a word on either side, as in "two cans". */
export function readsSameNumbers(en: string, out: string): boolean {
  const asDigits = en.replace(new RegExp(`\\b(${COUNTS.join('|')})\\b`, 'gi'), (w) => String(COUNTS.indexOf(w.toLowerCase()) + 1));
  const said = numbersIn(out);
  const meant = numbersIn(asDigits);
  return said.every((n) => meant.includes(n)) && meant.every((n) => n <= 10 || said.includes(n));
}

/**
 * The facts in the customer's language. Each sentence is translated on its own and must keep its numbers,
 * so a price cannot move to another shop. On any mismatch a fixed sentence is filled from the records.
 */
export async function tellText(calls: Call[], bookedCallId: string | null, lang: Lang, translate: (en: string) => Promise<string>): Promise<string> {
  const checked = async (en: string) => {
    // A failed request throws, so it is tried again later and never kept as the answer.
    const out = await translate(en);
    return out && sameNumbers(en, out) ? out : null;
  };
  const lines = await Promise.all(tellFacts(calls, bookedCallId).map(checked));
  const t = CUSTOMER_TEXT[lang];
  // Mayura often leaves "Rs." or "rupees" in Latin letters inside an Indian sentence.
  if (lines.every((l) => l !== null)) return lines.join(' ').replace(/\bRs\.?\s?(\d[\d,]*)/g, `$1 ${t.rupees}`).replace(/\brupees\b/gi, t.rupees);
  const pick = pickOf(calls, bookedCallId);
  if (!pick) return t.noneAgreed;
  const time = await checked(timeNow(pick.time, pick.agreedAt));
  return `${pick.id === bookedCallId ? t.booked : t.cheapest}: ${pick.shop}, ${pick.price} ${t.rupees}.${time ? ` ${time}.` : ''}`;
}
