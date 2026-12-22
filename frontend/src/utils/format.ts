const numberFormat = new Intl.NumberFormat('en');
// Days arrive as YYYY-MM-DD already in the user's time zone, so they are formatted as UTC dates
// to keep the browser's own zone from shifting them.
const dayFormat = new Intl.DateTimeFormat('en', {
  month: 'short',
  day: 'numeric',
  timeZone: 'UTC',
});

/** Formats a count with thousands separators, e.g. 1234 becomes "1,234". */
export const formatNumber = (value: number): string => numberFormat.format(value);

/**
 * Formats a count with the right form of a word, e.g. "1 entry" or "1,234 entries".
 * @param count - The number
 * @param one - The word for exactly one
 * @param many - The word for any other number
 */
export const pluralize = (count: number, one: string, many: string): string =>
  `${formatNumber(count)} ${count === 1 ? one : many}`;

/**
 * Formats a range of calendar days, e.g. "Nov 23 – Dec 22".
 * @param from - The first day, YYYY-MM-DD
 * @param to - The last day, YYYY-MM-DD
 */
export const formatDayRange = (from: string, to: string): string =>
  dayFormat.formatRange(new Date(`${from}T00:00:00Z`), new Date(`${to}T00:00:00Z`));

const moodLabels = ['Very low', 'Low', 'Okay', 'Good', 'Great'];

/**
 * Describes a mood score in words, rounding to the nearest whole score.
 * @param score - A mood score from 1 to 5, possibly an average
 */
export const describeMood = (score: number): string =>
  moodLabels[Math.min(5, Math.max(1, Math.round(score))) - 1]!;
