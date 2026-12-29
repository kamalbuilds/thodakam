export type Position = {
  price: number | null;
  firm: boolean;
  time: string | null;
  refused: boolean;
};

export type Outcome = 'quote' | 'over_limit' | 'not_firm' | 'refused';

export type Move =
  | { kind: 'offer'; price: number; step: number }
  | { kind: 'pin'; price: number }
  | { kind: 'close'; outcome: Outcome; price: number | null; time: string | null };

const MAX_PINS = 2;

/** Offers the caller may voice, lowest first. The last one is the customer's limit. */
export function ladder(limit: number): number[] {
  const unit = limit >= 500 ? 10 : 5;
  const steps = [0.75, 0.85, 0.94].map((f) => Math.round((limit * f) / unit) * unit);
  return [...new Set([...steps, limit])].filter((p) => p > 0 && p <= limit);
}

/**
 * Code picks every price. The language model only voices the move it is handed,
 * so it cannot leak the limit or agree to more than it.
 */
export function nextMove(limit: number, step: number, pins: number, pos: Position): Move {
  if (pos.refused) return { kind: 'close', outcome: 'refused', price: null, time: null };
  const offers = ladder(limit);
  const ceiling = offers[step] ?? limit;
  if (pos.price !== null && pos.price <= ceiling) {
    if (pos.firm && pos.time) return { kind: 'close', outcome: 'quote', price: pos.price, time: pos.time };
    if (pins >= MAX_PINS) return { kind: 'close', outcome: 'not_firm', price: pos.price, time: null };
    return { kind: 'pin', price: pos.price };
  }
  if (step < offers.length) return { kind: 'offer', price: offers[step], step: step + 1 };
  return {
    kind: 'close',
    outcome: pos.price !== null ? 'over_limit' : 'not_firm',
    price: pos.price,
    time: pos.price !== null ? pos.time : null,
  };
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

const BUDGET_WORDS =
  /budget|limit|maximum|बजट|लिमिट|सीमा|मर्यादा|বাজেট|সীমা|பட்ஜெட்|வரம்பு|బడ్జెట్|పరిమితి|ಬಜೆಟ್|ಮಿತಿ|ಗರಿಷ್ಠ|ബജറ്റ്|പരിധി|બજેટ|મર્યાદા|ਬਜਟ|ਸੀਮਾ|ବଜେଟ|ସୀମା/i;

/** True when a drafted line says only what this move allows. */
export function lineIsSafe(line: string, allowed: number[]): boolean {
  if (!line.trim() || line.length > 400 || BUDGET_WORDS.test(line)) return false;
  return numbersIn(line).every((n) => n < 32 || allowed.includes(n));
}
