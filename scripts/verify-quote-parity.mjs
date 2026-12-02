import assert from 'node:assert/strict';
import test from 'node:test';
import { airportTransferService, carSeatOptions, isMobileNumber, returnFollowsPickup } from '../src/quote-rules.ts';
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

test('one-way email orders contact, summary and outbound fields; skips blank and inapplicable details', () => {
  const values = quote({
    passengers: '4', pickup_date: '2026-12-10', pickup_time: '00:15', service_duration: '4 hours',
    message: '   ', vehicle_preference: '', estimated_outbound_distance: '0 km', estimated_total_distance: '0 km',
    estimated_return_distance: 'Old value', driver_standby_required: 'Old value',
  });
  const payload = buildNotification(values, 'quote-test-key', 'Brand-specific quote');
  assert.deepEqual([...payload.entries()], [
    ['access_key', 'quote-test-key'], ['subject', 'Brand-specific quote'], ['from_name', 'Test Customer'],
    ['replyto', 'customer@example.test'], ['Full Name', 'Test Customer'], ['Email', 'customer@example.test'],
    ['Mobile Number', '+1 (416) 555-0100'], ['Service', 'Wedding'], ['Trip type', 'One way'],
    ['Number of passengers', '4'], ['Pickup location', 'City Hall'], ['Drop-off location', 'The venue'],
    ['Pickup date', '2026-12-10'], ['Pickup time (ET)', '12:15 AM'],
    ['Vehicle preference', 'Please recommend one'], ['Car seat', 'Not required'], ['Requested hours', '4 hours'],
    ['Estimated outbound distance', '0 km'], ['Estimated total distance', '0 km'], ['Contact consent', 'Yes'],
  ]);
});

test('child seat sends a selected option or Not required', () => {
  for (const choice of carSeatOptions) {
    assert.equal(buildNotification(quote({ car_seat: choice }), 'test', 'Quote').get('Car seat'), choice);
  }
  for (const choice of ['', 'Unknown']) {
    assert.equal(buildNotification(quote({ car_seat: choice }), 'test', 'Quote').get('Car seat'), 'Not required');
  }
});

test('quote emails keep zero luggage and include flight numbers only for airport transfers', () => {
  const airport = buildNotification(quote({
    event_type: airportTransferService, luggage_count: '0', flight_number: 'AC 123',
  }), 'test', 'Quote');
  assert.equal(airport.get('Luggage count'), '0');
  assert.equal(airport.get('Flight number'), 'AC 123');

  const event = buildNotification(quote({ flight_number: 'AC 123' }), 'test', 'Quote');
  assert.equal(event.has('Flight number'), false);
  assert.equal(event.has('Luggage count'), false);
});

test('mobile and return chronology validate accepted and rejected cases', () => {
  for (const value of ['+1 (416) 555-0100', '416-555-0100', '+44 7700 900123']) assert(isMobileNumber(value));
  for (const value of ['', '416', '4165550100 ext 1', 'abc4165550100']) assert(!isMobileNumber(value));
  assert(returnFollowsPickup('2026-12-10', '23:30', '2026-12-11', '00:15'));
  assert(!returnFollowsPickup('2026-12-10', '23:30', '2026-12-10', '23:30'));
  assert(!returnFollowsPickup('2026-12-10', '23:30', '2026-12-10', '21:30'));
});

test('round-trip email keeps each leg together and puts preferences before distances and consent', async () => {
  const values = quote({
    return_trip_required: 'Yes', return_address: 'Second venue', return_destination: 'South entrance',
    passengers: '6', pickup_date: '2026-12-10', pickup_time: '12:00', return_pickup_date: '2026-12-10',
    return_pickup_time: '23:30', driver_standby_required: 'No', vehicle_preference: 'SUV', car_seat: 'Booster',
    service_duration: '12 hours', occasion: 'Reception', message: 'Use the south entrance',
  });
  const called = [];
  await estimateLimosQuote(values, async (from, to) => { called.push([from, to]); return 2200; });
  assert.deepEqual(called, [['City Hall', 'The venue'], ['Second venue', 'South entrance']]);
  assert.deepEqual([...buildNotification(values, 'test', 'Quote').entries()].slice(4), [
    ['Full Name', 'Test Customer'], ['Email', 'customer@example.test'], ['Mobile Number', '+1 (416) 555-0100'],
    ['Service', 'Wedding'], ['Trip type', 'Round trip'], ['Number of passengers', '6'],
    ['Pickup location', 'City Hall'], ['Drop-off location', 'The venue'],
    ['Pickup date', '2026-12-10'], ['Pickup time (ET)', '12:00 PM'],
    ['Return pickup location', 'Second venue'], ['Return drop-off location', 'South entrance'],
    ['Return pickup date', '2026-12-10'], ['Return pickup time (ET)', '11:30 PM'], ['Driver standby needed', 'No'],
    ['Vehicle preference', 'SUV'], ['Car seat', 'Booster'], ['Requested hours', '12 hours'],
    ['Occasion', 'Reception'], ['Special requests', 'Use the south entrance'],
    ['Estimated outbound distance', '2.2 km'], ['Estimated return distance', '2.2 km'],
    ['Estimated total distance', '4.4 km'], ['Contact consent', 'Yes'],
  ]);
});

test('partial return estimates preserve the available leg without claiming a total', async () => {
  const partial = quote({ return_trip_required: 'Yes', return_address: 'Second venue' });
  await estimateLimosQuote(partial, async from => { if (from === 'Second venue') throw Error('unavailable'); return 2200; });
  assert.equal(partial.get('return_destination'), 'City Hall');
  assert.equal(partial.get('estimated_outbound_distance'), '2.2 km');
  assert.equal(partial.get('estimated_total_distance'), null);
});
