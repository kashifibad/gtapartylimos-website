import assert from 'node:assert/strict';
import test from 'node:test';
import { parseQuoteTime, quoteTimeSuggestions, quoteTimeValue } from '../src/quote-time.ts';

test('typed times preserve exact minutes, including on numeric mobile keyboards', () => {
  assert.equal(parseQuoteTime('9:07')?.display, '9:07');
  assert.equal(parseQuoteTime('907')?.display, '9:07');
  assert.equal(parseQuoteTime('1237')?.display, '12:37');
  assert.equal(parseQuoteTime('7')?.display, '7:00');
  for (const invalid of ['', '0:30', '13:00', '8:60', '9:7', '09:07 PM']) {
    assert.equal(parseQuoteTime(invalid), null, invalid);
  }
});

test('AM and PM convert to the same local 24-hour values used for validation and email', () => {
  assert.equal(quoteTimeValue('12:00', 'AM'), '00:00');
  assert.equal(quoteTimeValue('12:00', 'PM'), '12:00');
  assert.equal(quoteTimeValue('9:07', 'PM'), '21:07');
  assert.equal(quoteTimeValue('9:07', ''), '');
});

test('the unfiltered list has all 96 quarter-hour choices and typed suggestions retain manual minutes', () => {
  const choices = quoteTimeSuggestions();
  assert.equal(choices.length, 96);
  assert.equal(choices[0].label, '12:00 AM');
  assert.equal(choices.at(-1)?.label, '11:45 PM');
  assert.equal(choices.find(option => option.label === '6:15 PM')?.value, '18:15');
  assert.deepEqual(quoteTimeSuggestions('9:07').map(option => option.label), ['9:07 AM', '9:07 PM']);
  assert.deepEqual(quoteTimeSuggestions('9:3').map(option => option.label), ['9:30 AM', '9:30 PM']);
});
