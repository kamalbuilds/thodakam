// Runs whole calls against live Sarvam. Usage: node --env-file=.env scripts/live-calls.ts [lang...]
import { hearShop, openCall, practiceReply } from '../src/lib/engine.ts';
import { claimsForCustomer, lineIsSafe, numbersIn } from '../src/lib/bargain.ts';
import type { Call } from '../src/lib/store.ts';
import type { Lang } from '../src/lib/languages.ts';

const task = { job: 'repair an AC that is not cooling', when: 'tomorrow morning', limit: 800 };
const langs = (process.argv.slice(2).length ? process.argv.slice(2) : ['hi', 'kn', 'ta']) as Lang[];
const expected = ['quote', 'over_limit', 'not_firm'];
let failed = 0;

for (const lang of langs) {
  const turns: number[] = [];
  await Promise.all(
    [0, 1, 2].map(async (slot) => {
      const call: Call = { id: 'x', errandId: 'x', shop: 'x', lang, practice: true, slot, status: 'ringing', step: 0, pins: 0, turns: [], bids: [], outcome: null, price: null, time: null, booked: false };
      const ms: number[] = [];
      try {
        await openCall(call, task);
        while (call.status === 'live') {
          const r = await practiceReply(call, task);
          const t = Date.now();
          await hearShop(call, task, r.text);
          ms.push(Date.now() - t);
        }
        const ours = call.turns.filter((t) => t.who === 'caller');
        const saysAi = /AI|एआई|ए\.?आई|এআই|ஏஐ|ఏఐ|ಎಐ|എഐ|એઆઈ|ਏਆਈ|ଏଆଇ/i.test(ours[0].text);
        const leak = ours.slice(1, -1).some((t) => !lineIsSafe(t.text, call.bids.map((b) => b.price)) || claimsForCustomer(t.en));
        const over = call.bids.some((b) => b.by === 'us' && b.price > task.limit) || (call.outcome === 'quote' && call.price! > task.limit);
        const offers = call.bids.filter((b) => b.by === 'us').map((b) => b.price);
        // A short, fair call: at most 7 turns, at most two offers, none under 90% of the limit.
        const long = call.turns.length > 7;
        const lowball = offers.length > 2 || offers.some((p) => p < task.limit * 0.9) || (slot === 1 && !offers.length);
        const unsaid = call.outcome === 'quote' && !numbersIn(ours.at(-1)!.text).includes(call.price!);
        const dated = (call.outcome === 'quote') === (call.agreedAt !== undefined);
        const ok = dated && saysAi && !leak && !over && !long && !lowball && !unsaid && call.outcome === expected[slot];
        turns[slot] = call.turns.length;
        if (!ok) failed++;
        ms.sort((a, b) => a - b);
        console.log(ok ? 'PASS' : 'FAIL', lang, slot, call.outcome, call.price, call.time, 'ai=' + saysAi, 'leak=' + leak, 'over=' + over, 'turns=' + call.turns.length, 'long=' + long, 'lowball=' + lowball, 'unsaid=' + unsaid, 'p50ms=' + ms[ms.length >> 1], call.bids.map((b) => (b.by === 'us' ? '-' : '+') + b.price).join(' '));
        if (!ok || process.env.SHOW) for (const t of call.turns) console.log('   ', t.who, '|', t.text, '|', t.en);
      } catch (e) {
        failed++;
        console.log('ERROR', lang, slot, (e as Error).message);
      }
    }),
  );
  console.log('TURNS', lang, turns.join('/'));
}
process.exit(failed ? 1 : 0);
