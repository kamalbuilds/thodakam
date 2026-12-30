import assert from 'node:assert/strict';
import { test } from 'node:test';
import { claimsForCustomer, heardPrice, lineIsSafe, nextMove, numbersIn, offers, spelledIn, type Position } from './bargain.ts';

const pos = (p: Partial<Position>): Position => ({ price: null, firm: false, time: null, refused: false, hedged: false, ...p });
const yes = (price: number) => pos({ price, firm: true, time: '10 AM' });

test('at most two offers: the first at 90% of the limit or more, the last the limit', () => {
  for (const limit of [12, 50, 137, 505, 800, 4999]) {
    const o = offers(limit);
    assert.ok(o.length <= 2);
    assert.equal(o.at(-1), limit);
    assert.ok(o[0] >= limit * 0.9 && o.every((p) => p <= limit));
    assert.deepEqual(o, [...o].sort((a, b) => a - b));
  }
  assert.deepEqual(offers(800), [720, 800]);
});

test('no sequence of shop replies makes us offer or accept above the limit', () => {
  for (let price = 100; price <= 2000; price += 50)
    for (let step = 0; step <= 3; step++)
      for (const pins of [0, 1])
        for (const first of [true, false])
          for (const firm of [true, false])
            for (const time of ['10 AM', null]) {
              const m = nextMove(800, step, pins, pos({ price, firm, time }), first);
              if (m.kind === 'offer' || m.kind === 'pin') assert.ok(m.price <= 800);
              if (m.kind === 'close' && m.outcome === 'quote') assert.ok(m.price! <= 800);
            }
});

test('a first reply without a time gets the time asked before any bargaining', () => {
  for (const p of [pos({}), pos({ price: 1000 }), pos({ price: 600, firm: true })])
    assert.deepEqual(nextMove(800, 0, 0, p, true), { kind: 'time' });
});

test('the time is asked only once', () => {
  assert.deepEqual(nextMove(800, 0, 0, pos({ price: 1000 }), false), { kind: 'offer', price: 720, step: 1 });
});

test('a firm yes with a time, at or under the first offer, is taken at once', () => {
  for (const price of [500, 720])
    assert.deepEqual(nextMove(800, 0, 0, yes(price), true), { kind: 'close', outcome: 'quote', price, time: '10 AM' });
});

test('a price between the first offer and the limit is countered once', () => {
  assert.deepEqual(nextMove(800, 0, 0, yes(800), true), { kind: 'offer', price: 720, step: 1 });
  assert.equal(nextMove(800, 1, 0, yes(800), false).kind, 'close');
});

test('a maybe is pinned once, then closed, never quoted', () => {
  const maybe = pos({ price: 600, time: '9 AM' });
  assert.deepEqual(nextMove(800, 0, 0, maybe, true), { kind: 'pin', price: 600 });
  assert.deepEqual(nextMove(800, 0, 1, maybe, false), { kind: 'close', outcome: 'not_firm', price: 600, time: null });
});

test('a shop still vague after the time question is pinned, not bargained', () => {
  assert.deepEqual(nextMove(800, 0, 0, pos({ price: 800, hedged: true }), false), { kind: 'pin', price: 800 });
  // A shop that names its own price without hedging is countered, not pinned.
  assert.deepEqual(nextMove(800, 0, 0, pos({ price: 750 }), false), { kind: 'offer', price: 720, step: 1 });
  // Saying yes to the pinned price is a quote, and a new higher price ends the call.
  assert.deepEqual(nextMove(800, 0, 1, yes(800), false), { kind: 'close', outcome: 'quote', price: 800, time: '10 AM' });
  assert.deepEqual(nextMove(800, 0, 1, pos({ price: 900, time: '9 AM' }), false), { kind: 'close', outcome: 'over_limit', price: 900, time: '9 AM' });
});

test('a shop that names no price and no time is pinned, not outbid against ourselves', () => {
  for (const step of [0, 1]) assert.deepEqual(nextMove(800, step, 0, pos({ hedged: true }), false), { kind: 'pin', price: 720 });
  // With a time in hand, a no to our offer still gets the last offer.
  assert.deepEqual(nextMove(800, 1, 0, pos({ time: '9 AM', hedged: true }), false), { kind: 'offer', price: 800, step: 2 });
});

test('a firm yes without a time is not a quote', () => {
  assert.equal(nextMove(800, 0, 0, pos({ price: 600, firm: true }), false).kind, 'pin');
});

test('a dear shop ends over the limit, a refusal ends the call', () => {
  assert.equal((nextMove(800, 2, 0, yes(950), false) as { outcome: string }).outcome, 'over_limit');
  assert.equal((nextMove(800, 0, 0, pos({ refused: true }), true) as { outcome: string }).outcome, 'refused');
});

test('unsafe lines are caught', () => {
  assert.equal(lineIsSafe('हमारा बजट 600 रुपये है।', [600]), false);
  assert.equal(lineIsSafe('எங்க customer அதிகபட்சம் 600 rupees தான் தர முடியும்.', [600]), false);
  assert.equal(lineIsSafe('मैं 800 रुपये दे सकता हूँ।', [600]), false);
  assert.equal(lineIsSafe('मैं ८०० रुपये दे सकता हूँ।', [600]), false);
  assert.equal(lineIsSafe('क्या 600 रुपये में कल 10 बजे आ सकते हैं?', [600]), true);
});

test('a line that speaks for the customer is caught in its English', () => {
  for (const s of ['My family was expecting a budget of 540 rupees.', 'We thought it could be done in 540.', 'The customer wants to pay 540 rupees.', 'They can only afford 540.']) assert.equal(claimsForCustomer(s), true, s);
  for (const s of ['Can you do it for 540 rupees?', '840 rupees seems a bit high. What time can you come?', 'I will check with the customer.', 'Is 540 rupees confirmed for 6 PM?']) assert.equal(claimsForCustomer(s), false, s);
});

test('a price is the top of a range, a sum the shop said, or nothing', () => {
  assert.equal(heardPrice(500, 'It will be 500 to 600 rupees, tomorrow 10 AM, confirmed.', [500, 600, 10], [500, 600, 10]), 600);
  assert.equal(heardPrice(900, 'Labour 500 and the part 400 more.', [500, 400], [500, 400]), 900);
  assert.equal(heardPrice(700, 'I will do it for seven hundred.', [800, 660, 700], [800, 700]), 700);
  assert.equal(heardPrice(710, 'I will do it for that.', [800, 660], [800]), null);
});

test('amounts spelled out in English are read', () => {
  assert.deepEqual(spelledIn('Okay, seven hundred, tomorrow at ten.'), [700, 10]);
  assert.deepEqual(spelledIn('It will be seven hundred and fifty rupees'), [750]);
  assert.deepEqual(spelledIn('One and a half thousand rupees'), [1500]);
  assert.deepEqual(spelledIn('twelve hundred'), [1200]);
});

test('a price we did not catch is asked again, never outbid', () => {
  for (const step of [0, 1, 2]) assert.deepEqual(nextMove(730, step, 0, pos({ price: 800, unheard: true, firm: true, time: '10 AM' }), false), { kind: 'price' });
});

test('numbers are read in every script', () => {
  assert.deepEqual(numbersIn('₹1,100 / ೯೫೦ / ௭௫௦ / ৮০০'), [1100, 950, 750, 800]);
});
