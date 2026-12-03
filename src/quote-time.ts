export type TimePeriod = 'AM' | 'PM';

export function parseQuoteTime(value: string) {
  const text = value.trim();
  const match = /^(\d{1,2}):?(\d{2})$/.exec(text);
  const hour = Number(match ? match[1] : /^\d{1,2}$/.test(text) ? text : NaN);
  const minute = match ? Number(match[2]) : 0;
  if (!Number.isFinite(hour) || hour < 1 || hour > 12 || minute > 59) return null;
  return { hour, minute, display: `${hour}:${String(minute).padStart(2, '0')}` };
}

export function quoteTimeValue(value: string, period: TimePeriod | '') {
  const time = parseQuoteTime(value);
  if (!time || !period) return '';
  const hour = time.hour % 12 + (period === 'PM' ? 12 : 0);
  return `${String(hour).padStart(2, '0')}:${String(time.minute).padStart(2, '0')}`;
}

function suggestion(display: string, period: TimePeriod) {
  return { display, period, label: `${display} ${period}`, value: quoteTimeValue(display, period) };
}

export type TimeSuggestion = ReturnType<typeof suggestion>;

const quarterHours = Array.from({ length: 96 }, (_, i) => {
  const hour = Math.floor(i / 4);
  return suggestion(`${hour % 12 || 12}:${String((i % 4) * 15).padStart(2, '0')}`, hour < 12 ? 'AM' : 'PM');
});

export function quoteTimeSuggestions(value = '') {
  const query = value.trim();
  if (!query) return quarterHours;

  const partial = /^(\d{1,2})(?::(\d?))?$/.exec(query);
  if (partial) {
    const hour = Number(partial[1]);
    const minutePrefix = partial[2] ?? '';
    return quarterHours.filter(time => {
      const [choiceHour, choiceMinute] = time.display.split(':');
      return Number(choiceHour) === hour && choiceMinute.startsWith(minutePrefix);
    });
  }

  const exact = parseQuoteTime(query);
  return exact ? [suggestion(exact.display, 'AM'), suggestion(exact.display, 'PM')] : [];
}
