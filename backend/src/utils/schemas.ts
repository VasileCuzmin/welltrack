import { z } from 'zod';

const isTimeZone = (value: string): boolean => {
  try {
    new Intl.DateTimeFormat('en', { timeZone: value });
    // Intl also accepts fixed offsets such as "+02:00", which ignore daylight saving.
    return /^[a-z]/i.test(value);
  } catch {
    return false;
  }
};

/** An IANA time zone name, such as "America/New_York". */
export const timezoneSchema = z.string().refine(isTimeZone, 'Must be an IANA time zone');

export const displayNameSchema = z.string().trim().min(1).max(100);
