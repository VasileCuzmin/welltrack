/**
 * Up to two initials from a display name, e.g. "Sarah M." becomes "SM".
 * @param name - The display name
 * @returns The initials in upper case, or "?" if there are none
 */
export function initials(name: string): string {
  const letters = name
    .split(/\s+/)
    .map((word) => word.match(/\p{L}/u)?.[0] ?? '')
    .filter(Boolean);
  const picked = letters.length > 1 ? [letters[0], letters.at(-1)] : letters;
  return picked.join('').toUpperCase() || '?';
}
