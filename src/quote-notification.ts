import { appendQuoteContact } from './quote-rules.ts';

const fields = [
  ['event_type', 'Event type'],
  ['pickup_date', 'Pickup date'],
  ['pickup_time', 'Pickup time (ET)'],
  ['pickup_location', 'Pickup location'],
  ['dropoff_location', 'Drop-off location'],
  ['passengers', 'Number of passengers'],
  ['service_duration', 'Service duration'],
  ['vehicle_preference', 'Vehicle preference'],
  ['return_trip_required', 'Return trip required'],
  ['return_pickup_date', 'Return pickup date'],
  ['return_pickup_time', 'Return pickup time (ET)'],
  ['return_address', 'Return pickup location'],
  ['return_destination', 'Return drop-off location'],
  ['driver_standby_required', 'Driver standby needed'],
  ['occasion', 'Occasion'],
  ['message', 'Message'],
  ['estimated_outbound_distance', 'Estimated outbound distance'],
  ['estimated_return_distance', 'Estimated return distance'],
  ['estimated_total_distance', 'Estimated total distance'],
  ['estimated_distance_note', 'Distance calculation status'],
] as const;
const returnFields = new Set(['return_pickup_date', 'return_pickup_time', 'return_address',
  'return_destination', 'driver_standby_required', 'estimated_return_distance']);
const read = (values: FormData, key: string) => String(values.get(key) ?? '').trim();

export function buildLimosQuoteNotification(values: FormData, accessKey: string, subject: string) {
  const payload = new FormData();
  payload.set('access_key', accessKey);
  payload.set('subject', subject);
  payload.set('from_name', read(values, 'name') || 'GTA Party Limos Website');
  appendQuoteContact(payload, values);
  for (const [key, label] of fields) {
    if (returnFields.has(key) && read(values, 'return_trip_required') !== 'Yes') continue;
    const value = read(values, key);
    if (value) payload.set(label, value);
  }
  if (values.has('consent')) payload.set('Contact consent', 'Yes');
  return payload;
}

export async function estimateLimosQuote(values: FormData, drive: (from: string, to: string) => Promise<number>, timeoutMs = 4500) {
  const pickup = read(values, 'pickup_location');
  const dropoff = read(values, 'dropoff_location');
  const roundTrip = read(values, 'return_trip_required') === 'Yes';
  const returnPickup = read(values, 'return_address');
  const returnDropoff = read(values, 'return_destination') || pickup;
  if (roundTrip && returnDropoff) values.set('return_destination', returnDropoff);
  const km = (meters: number) => (meters / 1000).toFixed(1) + ' km';
  let timer: ReturnType<typeof setTimeout> | undefined;
  const deadline = new Promise<null>(resolve => { timer = setTimeout(() => resolve(null), timeoutMs); });
  const leg = (from: string, to: string) => from && to
    ? Promise.race([Promise.resolve().then(() => drive(from, to)).then(meters => Number.isFinite(meters) && meters >= 0 ? meters : null, () => null), deadline])
    : Promise.resolve(null);
  try {
    const [outbound, returning] = await Promise.all([
      leg(pickup, dropoff), roundTrip ? leg(returnPickup, returnDropoff) : Promise.resolve(null),
    ]);
    if (outbound !== null) values.set('estimated_outbound_distance', km(outbound));
    if (returning !== null) values.set('estimated_return_distance', km(returning));
    if (outbound !== null && (!roundTrip || returning !== null)) {
      values.set('estimated_total_distance', km(outbound + (returning ?? 0)));
    } else {
      values.set('estimated_distance_note', outbound !== null || returning !== null
        ? 'Partial estimate only. Confirm the remaining leg manually.'
        : 'Driving distance unavailable. Confirm the route manually.');
    }
  } finally {
    clearTimeout(timer);
  }
}
