export function paginationItems(page: number, total: number): (number | 'start-gap' | 'end-gap')[] {
  if (total <= 9) return Array.from({ length: total }, (_, index) => index + 1);
  const start = Math.max(2, Math.min(page - 2, total - 5));
  const end = Math.min(total - 1, Math.max(page + 2, 6));
  return [
    1, ...(start > 2 ? ['start-gap' as const] : []),
    ...Array.from({ length: end - start + 1 }, (_, index) => start + index),
    ...(end < total - 1 ? ['end-gap' as const] : []), total,
  ];
}

export function displayBlogTitle(title: string) {
  const clean = title.trim();
  return clean.charAt(0).toUpperCase() + clean.slice(1);
}

export function blogReadingMinutes(body: string | undefined, wordCount?: number, minutes?: number) {
  if (typeof minutes === 'number' && Number.isSafeInteger(minutes) && minutes > 0) return minutes;
  const words = typeof wordCount === 'number' && Number.isSafeInteger(wordCount) && wordCount > 0
    ? wordCount : body?.match(/[\p{L}\p{N}]+(?:['\u2019-][\p{L}\p{N}]+)*/gu)?.length;
  return words ? Math.max(1, Math.round(words / 220)) : undefined;
}
const blogDate = new Intl.DateTimeFormat('en-CA', {
  month: 'long', day: 'numeric', year: 'numeric', timeZone: 'America/Toronto',
});

export function formatBlogDate(date: string) {
  return blogDate.format(new Date(date));
}
