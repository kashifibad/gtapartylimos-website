import assert from 'node:assert/strict';
import test from 'node:test';
import { carSeatOptions, isMobileNumber, returnFollowsPickup } from '../src/quote-rules.ts';
import { buildLimosQuoteNotification as buildNotification } from '../src/quote-notification.ts';
import { estimateLimosQuote } from '../src/quote-notification.ts';

function quote(values = {}) {
  const fields = new FormData();
  for (const [key, value] of Object.entries({
    name: 'Test Customer', email: 'customer@example.test', phone: '+1 (416) 555-0100',
    event_type: 'Wedding', pickup_location: 'City Hall', destination: 'The venue', dropoff_location: 'The venue',
    return_trip_required: 'No', return_address: 'Old value', consent: 'on', ...values,
  })) fields.set(key, value);
  return fields;
}

test('contact fields precede trip details; provider routing and Reply-To are independent', () => {
  const values = quote();
  const payload = buildNotification(values, 'quote-test-key', 'Brand-specific quote');
  assert.deepEqual([...payload.keys()].slice(0, 7),
    ['access_key', 'subject', 'from_name', 'replyto', 'Full Name', 'Email', 'Mobile Number']);
  assert.equal(payload.get('access_key'), 'quote-test-key');
  assert.equal(payload.get('subject'), 'Brand-specific quote');
  assert.equal(payload.get('replyto'), 'customer@example.test');
  assert.equal(payload.get('Email'), 'customer@example.test');
  assert.equal(payload.get('Mobile Number'), '+1 (416) 555-0100');
  assert.equal(payload.get('Event type'), 'Wedding');
  assert(![...payload.values()].includes('Old value'));
  assert.equal(payload.get('Contact consent'), 'Yes');
});

test('child-seat dropdown sends one known value, and omits empty and unknown values', () => {
  for (const choice of carSeatOptions) {
    assert.equal(buildNotification(quote({ car_seat: choice }), 'test', 'Quote').get('Car Seat Required'), choice);
  }
  for (const choice of ['', 'Unknown']) {
    assert.equal(buildNotification(quote({ car_seat: choice }), 'test', 'Quote').has('Car Seat Required'), false);
  }
});

test('mobile and return chronology validate accepted and rejected cases', () => {
  for (const value of ['+1 (416) 555-0100', '416-555-0100', '+44 7700 900123']) assert(isMobileNumber(value));
  for (const value of ['', '416', '4165550100 ext 1', 'abc4165550100']) assert(!isMobileNumber(value));
  assert(returnFollowsPickup('2026-12-10', '23:30', '2026-12-11', '00:15'));
  assert(!returnFollowsPickup('2026-12-10', '23:30', '2026-12-10', '23:30'));
  assert(!returnFollowsPickup('2026-12-10', '23:30', '2026-12-10', '21:30'));
});

test('round trips use their own pickup and destination and total only complete routes', async () => {
  const values = quote({ return_trip_required: 'Yes', return_address: 'Second venue', return_destination: 'South entrance' });
  const called = [];
  await estimateLimosQuote(values, async (from, to) => { called.push([from, to]); return 2200; });
  assert.deepEqual(called, [['City Hall', 'The venue'], ['Second venue', 'South entrance']]);
  assert.equal(values.get('estimated_total_distance'), '4.4 km');
  assert.equal(buildNotification(values, 'test', 'Quote').get('Return drop-off location'), 'South entrance');
  const partial = quote({ return_trip_required: 'Yes', return_address: 'Second venue' });
  await estimateLimosQuote(partial, async from => { if (from === 'Second venue') throw Error('unavailable'); return 2200; });
  assert.equal(partial.get('return_destination'), 'City Hall');
  assert.equal(partial.get('estimated_outbound_distance'), '2.2 km');
  assert.equal(partial.get('estimated_total_distance'), null);
});
