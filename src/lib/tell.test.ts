import assert from 'node:assert/strict';
import { test } from 'node:test';
import { numbersIn } from './bargain.ts';
import { CUSTOMER_TEXT, guessLang } from './customer-text.ts';
import { LANGUAGES } from './languages.ts';
import type { Call } from './store.ts';
import { readsSameNumbers, tellFacts, tellText, timeNow, whenMinutes } from './tell.ts';

const call = (id: string, c: Partial<Call>): Call => ({
  id, errandId: 'e', shop: id, lang: 'hi', practice: false, slot: 0, status: 'done', step: 0, pins: 0, turns: [], bids: [],
  outcome: 'quote', price: 500, time: 'tomorrow 10 AM', booked: false, ...c,
});
const two = [call('Early', { price: 700, time: 'today 6 PM' }), call('Cheap', { price: 600 })];

test('one moment is read, anything vague is not', () => {
  assert.ok(whenMinutes('today 6 PM')! < whenMinutes('tomorrow 10 AM')!);
  assert.ok(whenMinutes('tomorrow morning 9')! < whenMinutes('tomorrow 10:30 AM')!);
  assert.equal(whenMinutes('today 12 PM'), 720);
  for (const vague of ['tomorrow', '10 AM', 'tomorrow 10', 'tomorrow between 10 and 11 AM', 'today after 4 PM', 'Saturday 10 AM'])
    assert.equal(whenMinutes(vague), null, vague);
});

test('a time is dated once the day of the call is over', () => {
  const mon = Date.parse('2026-12-30T17:00:00+05:30');
  const tue = mon + 86_400_000;
  assert.equal(timeNow('tomorrow 10 AM', mon, mon), 'tomorrow 10 AM');
  assert.equal(timeNow('tomorrow 10 AM', mon, tue), '31 December 10 AM');
  assert.equal(timeNow('the day after tomorrow, 9 AM', mon, tue), '1 January, 9 AM');
  assert.equal(timeNow('this evening 5 PM', mon, tue), '30 December evening 5 PM');
  assert.equal(timeNow('10 AM', mon, tue), '10 AM, agreed on 30 December');
  // Late evening in India is still the same day there, whatever the server's clock says.
  assert.equal(timeNow('tomorrow 10 AM', Date.parse('2026-12-30T00:30:00+05:30'), mon), 'tomorrow 10 AM');
  assert.match(tellFacts([call('Mon', { price: 700, agreedAt: mon }), call('Tue', { price: 600, time: 'today 5 PM', agreedAt: tue })], null)[0], /^Mon can come first/);
});

test('earliest and cheapest are named from the records', () => {
  const [first, cheap] = tellFacts(two, null);
  assert.equal(first, 'Early can come first, today 6 PM, for 700 rupees.');
  assert.equal(cheap, 'Cheap is the cheapest, at 600 rupees, coming tomorrow 10 AM.');
});

test('a time that cannot be compared is never called first', () => {
  assert.doesNotMatch(tellFacts([two[0], call('Cheap', { price: 600, time: 'tomorrow' })], null).join(' '), /first/);
});

test('no quote is never turned into one, and a booking is reported', () => {
  const none = [call('A', { outcome: 'over_limit', price: 900, time: null }), call('B', { status: 'declined', outcome: null, price: null, time: null })];
  assert.deepEqual(tellFacts(none, null), ['No shop agreed this time.', 'The lowest price asked was 900 rupees, by A.']);
  assert.deepEqual(tellFacts(two, 'Early'), ['You booked Early.', 'They agreed to come today 6 PM. It will cost 700 rupees.']);
});

test('a faithful translation is kept, native digits included', async () => {
  const text = await tellText(two, null, 'hi', async (en) => en.replace(/\d/g, (d) => String.fromCharCode(0x966 + Number(d))));
  assert.match(text, /७००.*६००/);
});

test('a translation that changes, drops or moves a number is thrown away', async () => {
  const lies: ((en: string) => string)[] = [
    (en) => en.replace('700', '70'),
    (en) => en.replace('600 rupees', 'little money'),
    (en) => en.replace(/700|600/, (n) => (n === '700' ? '600' : '700')),
  ];
  for (const lie of lies) {
    const text = await tellText(two, null, 'ta', async (en) => lie(en));
    assert.ok(text.startsWith(`${CUSTOMER_TEXT.ta.cheapest}: Cheap, 600 ${CUSTOMER_TEXT.ta.rupees}.`), text);
    assert.ok(!text.includes('70'), text);
  }
});

test('a failed translation request is an error, not an answer', async () => {
  await assert.rejects(tellText(two, null, 'ta', async () => { throw new Error('rate limit'); }), /rate limit/);
});

test('"rupees" is said in the customer\'s script', async () => {
  assert.doesNotMatch(await tellText(two, null, 'hi', async (en) => en), /rupees/);
  assert.match(await tellText(two, null, 'hi', async (en) => en.replace(/(\d+) rupees/, 'Rs. $1')), /700 रुपये/);
});

test('a read-back may spell a count either way but never changes an amount', () => {
  const en = 'deliver two 20 litre water cans';
  assert.ok(readsSameNumbers(en, '2 cans, 20 litre'));
  assert.ok(readsSameNumbers(en, 'दो कैन, 20 लीटर'));
  assert.ok(!readsSameNumbers(en, '3 cans, 20 litre'));
  assert.ok(!readsSameNumbers(en, 'दो कैन पानी'));
});

test('every language has every string, with the same numbers as English', () => {
  for (const lang of Object.keys(LANGUAGES) as (keyof typeof LANGUAGES)[])
    for (const [key, en] of Object.entries(CUSTOMER_TEXT.en)) {
      const s = CUSTOMER_TEXT[lang][key as keyof typeof CUSTOMER_TEXT.en];
      assert.ok(s, `${lang}.${key}`);
      assert.deepEqual(numbersIn(s), numbersIn(en), `${lang}.${key}`);
    }
  assert.deepEqual(['ta-IN', 'or-IN', 'fr-FR'].map(guessLang), ['ta', 'od', 'en']);
});
