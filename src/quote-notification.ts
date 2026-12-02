import { airportTransferService, appendQuoteContact, carSeatOptions } from './quote-rules.ts';

const read = (values: FormData, key: string) => String(values.get(key) ?? '').trim();

function formatTorontoTime(value: string) {
  const parts = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(value);
  if (!parts) return '';
  const hour = Number(parts[1]);
  return `${hour % 12 || 12}:${parts[2]} ${hour < 12 ? 'AM' : 'PM'}`;
}

export function buildLimosQuoteNotification(values: FormData, accessKey: string, subject: string) {
  const payload = new FormData();
  payload.set('access_key', accessKey);
  payload.set('subject', subject);
  payload.set('from_name', read(values, 'name') || 'GTA Party Limos Website');
  appendQuoteContact(payload, values);
  const get = (key: string) => read(values, key);
  const add = (label: string, value: string) => {
    if (value) payload.set(label, value);
  };
  const returnTrip = get('return_trip_required');
  const roundTrip = returnTrip === 'Yes';

  const service = get('event_type');
  add('Service', service);
  if (roundTrip) add('Trip type', 'Round trip');
  else if (returnTrip === 'No') add('Trip type', 'One way');
  add('Number of passengers', get('passengers'));
  add('Luggage count', get('luggage_count'));

  add('Pickup location', get('pickup_location'));
  add('Drop-off location', get('dropoff_location'));
  add('Pickup date', get('pickup_date'));
  add('Pickup time (ET)', formatTorontoTime(get('pickup_time')));
  if (service === airportTransferService) add('Flight number', get('flight_number'));

  if (roundTrip) {
    add('Return pickup location', get('return_address'));
    add('Return drop-off location', get('return_destination'));
    add('Return pickup date', get('return_pickup_date'));
    add('Return pickup time (ET)', formatTorontoTime(get('return_pickup_time')));
    add('Driver standby needed', get('driver_standby_required'));
  }

  add('Vehicle preference', get('vehicle_preference') || 'Please recommend one');
  const carSeat = get('car_seat');
  add('Car seat', carSeatOptions.find(option => option === carSeat) ?? 'Not required');
  add('Requested hours', get('service_duration'));
  add('Occasion', get('occasion'));
  add('Special requests', get('message'));

  add('Estimated outbound distance', get('estimated_outbound_distance'));
  if (roundTrip) add('Estimated return distance', get('estimated_return_distance'));
  add('Estimated total distance', get('estimated_total_distance'));
  add('Distance calculation status', get('estimated_distance_note'));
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
