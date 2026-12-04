const pad = (n: number) => String(n).padStart(2, '0');

export const toIsoDate = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const todayIso = () => toIsoDate(new Date());
export const offsetIso = (days: number) => {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return toIsoDate(d);
};

export const sumBy = <T>(items: readonly T[], pick: (item: T) => number) =>
  items.reduce((total, item) => total + (Number(pick(item)) || 0), 0);

export const percentOf = (part: number, whole: number) =>
  whole > 0 ? Math.max(0, Math.min(100, Math.round((part / whole) * 100))) : 0;

/** Splits "a | b | c" lines into trimmed cells, ignoring blank lines. */
export const parseLines = (text: string): string[][] =>
  text.split('\n').map(l => l.trim()).filter(Boolean).map(l => l.split('|').map(c => c.trim()));

export const MOBILE_PATTERN = /^\d{10}$/;

/** ISO date for a given day of the current month (clamped to the month length) – used by DEMO events. */
export const dayOfThisMonthIso = (day: number) => {
  const now = new Date();
  const last = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
  return toIsoDate(new Date(now.getFullYear(), now.getMonth(), Math.min(day, last)));
};

/**
 * Lower-cases text and folds common alternative spellings of pooja names
 * (Pradhosham / Pradosham, Pournami / Pournima / Poornima, Amavasai / Amavasya …) so search finds them whichever way they are typed.
 */
export const foldSpelling = (text: string): string => text.toLowerCase()
  .replace(/prad?h?osh?[ae]?m/g, 'pradosham')
  .replace(/p(?:ou|oo|avu|au|o)r?n[aie]?m[ia]/g, 'pournami')
  .replace(/amav?asy?[ai]+/g, 'amavasai')
  .replace(/amavasya/g, 'amavasai');
