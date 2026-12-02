export const airportTransferService = 'Airport Transfers';

export const carSeatOptions = ['Infant', 'Toddler', 'Booster'] as const;

export function isMobileNumber(value: string) {
  return /^\+?[\d(). -]+$/.test(value.trim()) && /^\d{10,15}$/.test(value.replace(/\D/g, ''));
}

export function returnFollowsPickup(pickupDate: string, pickupTime: string, returnDate: string, returnTime: string) {
  return `${returnDate}T${returnTime}` > `${pickupDate}T${pickupTime}`;
}

export function appendQuoteContact(payload: FormData, values: FormData) {
  const read = (key: string) => String(values.get(key) ?? '').trim();
  const email = read('email');
  if (email) payload.set('replyto', email);
  for (const [label, value] of [['Full Name', read('name')], ['Email', email], ['Mobile Number', read('phone')]]) {
    if (value) payload.set(label, value);
  }
}
