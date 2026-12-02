export const carSeatOptions = ['Infant', 'Toddler', 'Booster'] as const;

export function isMobileNumber(value: string) {
  return /^\+?[\d(). -]+$/.test(value.trim()) && /^\d{10,15}$/.test(value.replace(/\D/g, ''));
}

export function returnFollowsPickup(pickupDate: string, pickupTime: string, returnDate: string, returnTime: string) {
  return `${returnDate}T${returnTime}` > `${pickupDate}T${pickupTime}`;
}

export function appendQuoteContact(payload: FormData, values: FormData) {
  const read = (key: string) => String(values.get(key) ?? '').trim();
  payload.set('replyto', read('email'));
  payload.set('Full Name', read('name'));
  payload.set('Email', read('email'));
  payload.set('Mobile Number', read('phone'));
  if (carSeatOptions.some(option => option === read('car_seat'))) {
    payload.set('Car Seat Required', read('car_seat'));
  }
}
