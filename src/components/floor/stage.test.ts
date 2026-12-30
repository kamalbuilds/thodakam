import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Call } from '../../lib/store.ts';
import { at, scaleOf, stageAt } from './stage.ts';

const call = (over: Partial<Call>): Call => ({
  id: 'c', errandId: 'e', shop: 'S', lang: 'hi', practice: true, slot: 0, status: 'live', step: 0, pins: 0,
  turns: [], bids: [], outcome: null, price: null, time: null, booked: false, ...over,
});
const caller = { who: 'caller' as const, text: 'a', en: 'a' };
const shop = { who: 'shop' as const, text: 'b', en: 'b' };

test('our answer stays hidden while the shop is still speaking', () => {
  const before = call({ turns: [caller] });
  const after = call({ turns: [caller, shop, caller], bids: [{ by: 'shop', price: 1000 }, { by: 'us', price: 720 }] });
  const first = stageAt(before, after, 1);
  assert.deepEqual(first.turns, [caller, shop]);
  assert.deepEqual(first.bids, [{ by: 'shop', price: 1000 }]);
  assert.deepEqual(stageAt(before, after, 2).bids, after.bids);
});

test('the result is not shown until the last line has been spoken', () => {
  const before = call({ turns: [caller], bids: [{ by: 'shop', price: 700 }] });
  const after = call({ ...before, turns: [caller, shop, caller], status: 'done', outcome: 'quote', price: 700, time: 'today 5 PM', notes: ['Gas extra'], sure: 0.95 });
  for (const k of [1, 2]) {
    const s = stageAt(before, after, k);
    assert.deepEqual([s.status, s.outcome, s.price, s.time, s.notes, s.sure], ['live', null, null, null, undefined, undefined]);
  }
});

test('one scale holds every price and the limit', () => {
  const calls = [call({ bids: [{ by: 'shop', price: 3000 }] }), call({ bids: [{ by: 'us', price: 500 }] })];
  const s = scaleOf(calls, 800);
  assert.equal(at(3000, s), 1);
  assert.ok(at(2000, s) < 1);
  assert.equal(at(500, s), 0);
  assert.ok(at(800, s) > 0 && at(800, s) < 1);
  assert.equal(s.chars, 6);
  const quiet = scaleOf([call({})], 800);
  assert.ok(at(800, quiet) > 0 && at(800, quiet) < 1);
});
