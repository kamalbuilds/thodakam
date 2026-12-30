import assert from 'node:assert/strict';
import { test } from 'node:test';
import { againPath, distinct, faithful, paperNotes, parseCheck, reminder, tally, verdict, verdictLine } from './quote.ts';
import { type Call, type Errand, type ErrandData } from './store.ts';

const call = (p: Partial<Call>): Call => ({ id: 'c', errandId: 'e', shop: 'Sharma AC', lang: 'hi', practice: false, slot: 0, status: 'done', step: 0, pins: 0, turns: [], bids: [], outcome: 'quote', price: 650, time: 'tomorrow 10 AM', booked: false, ...p });
const errand = (p: Partial<Errand>): Errand => ({ id: 'e', job: 'repair an AC', when: 'tomorrow', limit: 800, callIds: ['c'], bookedCallId: 'c', ...p });

test('a translation that changes or drops a number is thrown away', () => {
  assert.equal(faithful('tomorrow 10 AM', 'कल सुबह 10 बजे'), 'कल सुबह 10 बजे');
  assert.equal(faithful('tomorrow 10 AM', 'कल सुबह १० बजे'), 'कल सुबह १० बजे');
  assert.equal(faithful('tomorrow 10 AM', 'कल सुबह 11 बजे'), 'tomorrow 10 AM');
  assert.equal(faithful('gas refill 1,200 extra', 'गैस अलग'), 'gas refill 1,200 extra');
  assert.equal(faithful('parts extra', '  '), 'parts extra');
});

test('the haggle stays off the paper, real extra charges stay on', () => {
  const bids = [{ by: 'shop', price: 900 }, { by: 'us', price: 600 }, { by: 'shop', price: 720 }] as const;
  const notes = ['The 600 rupees offer was too little', 'The quoted price is 720 rupees', 'Your offer was low', 'Visit charge 150 is extra', 'Compressor costs extra', 'Gas refill is 600 extra', 'Could not go down to 600 rupees'];
  assert.deepEqual(paperNotes(notes, [...bids]), ['Visit charge 150 is extra', 'Compressor costs extra', 'Gas refill is 600 extra']);
});

test('a note said twice in other words is listed once, a new figure is not lost', () => {
  assert.deepEqual(distinct(['The thermostat part might need separate installation', 'The thermostat part might need to be installed separately', 'Quality parts are required for the repair work']), [
    'The thermostat part might need separate installation',
    'Quality parts are required for the repair work',
  ]);
  assert.equal(distinct(['Gas refill is 600 extra', 'Gas refill is 900 extra']).length, 2);
  assert.deepEqual(distinct(['The shop agreed to the lower price', 'The shop will not come for less than 720 rupees', 'Thermostat costs extra', 'The shop agreed to a 3 month guarantee']), ['Thermostat costs extra', 'The shop agreed to a 3 month guarantee']);
});

test('only a yes or no and whole rupees are accepted', () => {
  assert.deepEqual(parseCheck({ came: true, paid: 700 }), { came: true, paid: 700 });
  assert.deepEqual(parseCheck({ came: true, paid: null }), { came: true, paid: null });
  assert.deepEqual(parseCheck({ came: false, paid: 700 }), { came: false, paid: null });
  for (const bad of [null, {}, { came: 'yes' }, { came: true, paid: '700' }, { came: true, paid: -1 }, { came: true, paid: 6.5 }, { came: true, paid: 2_000_000 }, { came: true, paid: NaN }])
    assert.equal(parseCheck(bad), null, JSON.stringify(bad));
});

test('a price holds only if the shop came and took no more than agreed', () => {
  assert.equal(verdict(650, { came: true, paid: 650 }), 'kept');
  assert.equal(verdict(650, { came: true, paid: 600 }), 'kept');
  assert.equal(verdict(650, { came: true, paid: 651 }), 'raised');
  assert.equal(verdict(650, { came: false, paid: null }), 'no_show');
  assert.equal(verdict(650, { came: true, paid: null }), 'unpriced');
  assert.match(verdictLine('Sharma AC', 650, { came: true, paid: 900 }), /did not keep its price.*₹250 more/);
});

test('practice and unanswered bookings never count', () => {
  const one = (c: Partial<Call>, kept?: Errand['kept']): ErrandData => ({ errand: errand({ kept }), calls: [call(c)], chat: [] });
  const ok = { came: true, paid: 650, at: 1 };
  assert.deepEqual(tally([one({}, ok), one({}, { came: false, paid: null, at: 1 }), one({ practice: true }, ok), one({}), one({}, { came: true, paid: null, at: 1 })]), { kept: 1, of: 2 });
});

test('the same-again link carries words, shop and language, never the errand id', () => {
  const url = new URL(againPath(errand({ said: 'AC ठीक करो' }), call({ shop: 'A & B' })), 'https://x.test');
  assert.deepEqual(Object.fromEntries(url.searchParams), { say: 'AC ठीक करो', shop: 'A & B', lang: 'hi' });
});

test('the reminder lands on a real day and its lines stay within 75 bytes', () => {
  const link = 'https://x.test/?say=' + 'a'.repeat(200);
  const ics = reminder('Call शर्मा ए सी again, for the AC; yearly service शर्मा शर्मा शर्मा', link, 1, new Date(2027, 0, 31, 12));
  assert.match(ics, /DTSTART;VALUE=DATE:20270228\r\n/);
  assert.ok(ics.split('\r\n').every((l) => Buffer.byteLength(l) <= 75));
  assert.ok(ics.replaceAll('\r\n ', '').includes(`URL:${link}`));
  assert.ok(ics.replaceAll('\r\n ', '').includes('again\\, for the AC\\; yearly'));
});
