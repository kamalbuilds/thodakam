export type Position = {
  price: number | null;
  firm: boolean;
  time: string | null;
  refused: boolean;
  /** The last reply put off committing: maybe, we will see, call later. */
  hedged: boolean;
  /** The shop named a price that could not be made out for certain. */
  unheard?: boolean;
};

export type Outcome = 'quote' | 'over_limit' | 'not_firm' | 'refused';

export type Move =
  | { kind: 'time' }
  | { kind: 'price' }
  | { kind: 'offer'; price: number; step: number }
  | { kind: 'pin'; price: number }
  | { kind: 'close'; outcome: Outcome; price: number | null; time: string | null };

/** At most two offers: a fair one, never under 90% of the limit, then the limit. */
export function offers(limit: number): number[] {
  const unit = limit >= 500 ? 10 : 5;
  const fair = Math.ceil((limit * 9) / (10 * unit)) * unit;
  return fair < limit ? [fair, limit] : [limit];
}

/**
 * Code picks every price. The language model only voices the move it is handed,
 * so it cannot leak the limit or agree to more than it.
 * `first` is true on the shop's first reply.
 */
export function nextMove(limit: number, step: number, pins: number, pos: Position, first: boolean): Move {
  if (pos.refused) return { kind: 'close', outcome: 'refused', price: null, time: null };
  // Never answer a price we did not catch: our next offer could be above it.
  if (pos.unheard) return { kind: 'price' };
  // The slot comes before the price. Only the first reply can get this, so it is asked once.
  if (first && !pos.time) return { kind: 'time' };
  const ladder = offers(limit);
  const price = pos.price;
  // A price we have pinned is one we will take.
  const ceiling = pins ? limit : (ladder[step] ?? limit);
  if (price !== null && price <= ceiling && pos.firm && pos.time) return { kind: 'close', outcome: 'quote', price, time: pos.time };
  if (!pins) {
    // A shop that dodges the price and the time is pinned, not outbid against ourselves.
    if (!first && price === null && !pos.time && pos.hedged) return { kind: 'pin', price: ladder[Math.max(step - 1, 0)] };
    // Past the first reply with nothing offered yet means we had to ask the time: a dodge now is pinned, not bargained.
    const soft = !first && step === 0 && pos.hedged;
    if (price !== null && price <= (soft ? limit : ceiling)) return { kind: 'pin', price };
    if (step < ladder.length) return { kind: 'offer', price: ladder[step], step: step + 1 };
  }
  const dear = price !== null && price > limit;
  return { kind: 'close', outcome: dear ? 'over_limit' : 'not_firm', price, time: dear ? pos.time : null };
}

/** Indic digits to ASCII, thousands separators removed. */
export function plainDigits(text: string): string {
  return text
    .replace(/[\u0966-\u096F\u09E6-\u09EF\u0A66-\u0A6F\u0AE6-\u0AEF\u0B66-\u0B6F\u0BE6-\u0BEF\u0C66-\u0C6F\u0CE6-\u0CEF\u0D66-\u0D6F]/g, (d) =>
      String((d.charCodeAt(0) - 0x0966) % 0x80),
    )
    .replace(/(\d),(?=\d)/g, '$1');
}

export const numbersIn = (text: string): number[] => (plainDigits(text).match(/\d+/g) ?? []).map(Number);

const WORDS = 'one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen'.split(' ');
const TENS = 'twenty thirty forty fifty sixty seventy eighty ninety'.split(' ');

/** Amounts an English line spells out, such as 750 for "seven hundred and fifty". */
export function spelledIn(en: string): number[] {
  const out: number[] = [];
  let total = 0;
  let part = 0;
  const end = () => {
    if (total + part) out.push(total + part);
    total = part = 0;
  };
  for (const w of en.toLowerCase().match(/[a-z]+|[^a-z\s-]/g) ?? []) {
    if (WORDS.includes(w)) part += WORDS.indexOf(w) + 1;
    else if (TENS.includes(w)) part += TENS.indexOf(w) * 10 + 20;
    else if (w === 'half' && part) part += 0.5;
    else if (w === 'hundred') part = (part || 1) * 100;
    else if (w === 'thousand') {
      total += (part || 1) * 1000;
      part = 0;
    } else if (w !== 'and' && w !== 'a') end();
  }
  end();
  return out;
}

/**
 * The price the model read, checked against what was said. Of a range it is the top.
 * Null when nobody said it and it is not two of the shop's amounts added up.
 */
export function heardPrice(price: number, lastEn: string, said: number[], shopSaid: number[]): number | null {
  for (const [, low, high] of plainDigits(lastEn).matchAll(/(\d{2,})\s*(?:-|–|to|or)\s*(\d{2,})/g))
    if (Number(low) === price && Number(high) > price) return Number(high);
  if (said.includes(price)) return price;
  const amounts = [...new Set(shopSaid.filter((n) => n >= 32))];
  return amounts.some((a, i) => amounts.slice(i + 1).some((b) => a + b === price)) ? price : null;
}

const BUDGET_WORDS =
  /budget|limit|maximum|अधिकतम|ज़्यादा से ज़्यादा|जास्तीत जास्त|সর্বোচ্চ|அதிகபட்ச|గరిష్ట|പരമാവധി|વધુમાં વધુ|ਵੱਧ ਤੋਂ ਵੱਧ|ସର୍ବାଧିକ|बजट|लिमिट|सीमा|मर्यादा|বাজেট|সীমা|பட்ஜெட்|வரம்பு|బడ్జెట్|పరిమితి|ಬಜೆಟ್|ಮಿತಿ|ಗರಿಷ್ಠ|ബജറ്റ്|പരിധി|બજેટ|મર્યાદા|ਬਜਟ|ਸੀਮਾ|ବଜେଟ|ସୀମା/i;

/** Words that put a claim in the customer's mouth, checked on the English of a drafted line in any language. */
const CUSTOMER_CLAIMS = /\b(budget|limit|maximum|afford\w*|expect\w*|hop(?:e|es|ed|ing)|thought|think\w*|family|willing|agreed|told|wants? to (?:pay|spend)|only ha(?:s|ve))\b/i;
export const claimsForCustomer = (en: string): boolean => CUSTOMER_CLAIMS.test(en);

/** True when a drafted line says only what this move allows. */
export function lineIsSafe(line: string, allowed: number[]): boolean {
  if (!line.trim() || line.length > 400 || BUDGET_WORDS.test(line)) return false;
  return numbersIn(line).every((n) => n < 32 || allowed.includes(n));
}
