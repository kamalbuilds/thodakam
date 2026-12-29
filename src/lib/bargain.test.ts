import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ladder, lineIsSafe, nextMove, numbersIn, type Position } from './bargain.ts';

const pos = (p: Partial<Position>): Position => ({ price: null, firm: false, time: null, refused: false, ...p });

test('offers rise to the limit and never pass it', () => {
  for (const limit of [50, 137, 800, 4999]) {
    const l = ladder(limit);
    assert.equal(l.at(-1), limit);
    assert.deepEqual(l, [...l].sort((a, b) => a - b));
    assert.ok(l.every((p) => p <= limit));
  }
});

test('no sequence of shop replies makes us offer or accept above the limit', () => {
  for (let price = 100; price <= 2000; price += 50)
    for (let step = 0; step <= 6; step++)
      for (const firm of [true, false]) {
        const m = nextMove(800, step, 0, pos({ price, firm, time: '10 AM' }));
        if (m.kind === 'offer' || m.kind === 'pin') assert.ok(m.price <= 800);
        if (m.kind === 'close' && m.outcome === 'quote') assert.ok(m.price! <= 800);
      }
});

test('a price inside the limit is bargained before it is taken', () => {
  assert.deepEqual(nextMove(800, 0, 0, pos({ price: 800, firm: true, time: '10 AM' })), { kind: 'offer', price: 600, step: 1 });
});

test('a maybe is pinned twice, then dropped, never quoted', () => {
  const maybe = pos({ price: 600, time: '9 AM' });
  assert.equal(nextMove(800, 0, 0, maybe).kind, 'pin');
  assert.deepEqual(nextMove(800, 0, 2, maybe), { kind: 'close', outcome: 'not_firm', price: 600, time: null });
});

test('a firm yes without a time is not a quote', () => {
  assert.equal(nextMove(800, 0, 0, pos({ price: 600, firm: true })).kind, 'pin');
});

test('a dear shop ends over the limit, a refusal ends the call', () => {
  assert.equal((nextMove(800, 4, 0, pos({ price: 950, firm: true, time: '9 AM' })) as { outcome: string }).outcome, 'over_limit');
  assert.equal((nextMove(800, 0, 0, pos({ refused: true })) as { outcome: string }).outcome, 'refused');
});

test('unsafe lines are caught', () => {
  assert.equal(lineIsSafe('हमारा बजट 600 रुपये है।', [600]), false);
  assert.equal(lineIsSafe('मैं 800 रुपये दे सकता हूँ।', [600]), false);
  assert.equal(lineIsSafe('मैं ८०० रुपये दे सकता हूँ।', [600]), false);
  assert.equal(lineIsSafe('क्या 600 रुपये में कल 10 बजे आ सकते हैं?', [600]), true);
});

test('numbers are read in every script', () => {
  assert.deepEqual(numbersIn('₹1,100 / ೯೫೦ / ௭௫௦ / ৮০০'), [1100, 950, 750, 800]);
});
