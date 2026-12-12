/** Normalize a Czech clue for duplicate detection: drop diacritics, punctuation, case and extra spaces. */
export function normalizeClue(cs: string): string {
  return cs
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9 ]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/** The clue without its parenthesized disambiguation ("kolo (jízdní)" -> "kolo"). */
export function baseClue(cs: string): string {
  return normalizeClue(cs.replace(/\([^)]*\)/g, ' '));
}

const SUFFIXES = ['S', 'ES', 'D', 'ED', 'R', 'ER', 'ERS', 'ING', 'LY', 'Y', 'FUL', 'NESS', 'MENT'];

/** True if one word looks like a derived form of the other (PLAY / PLAYER). */
export function sameStem(a: string, b: string): boolean {
  if (a === b) return true;
  const [short, long] = a.length <= b.length ? [a, b] : [b, a];
  if (short.length < 3 || !long.startsWith(short)) return false;
  return SUFFIXES.includes(long.slice(short.length));
}
