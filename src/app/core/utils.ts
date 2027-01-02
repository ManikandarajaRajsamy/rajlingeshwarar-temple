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

/** Rupee amount in words, Indian numbering: 2001 -> "Two thousand one rupees". */
export function rupeesInWords(n: number): string {
  const ones = ['', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen'];
  const tens = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'];
  const words = (v: number): string =>
    v < 20 ? ones[v]
    : v < 100 ? `${tens[Math.floor(v / 10)]} ${ones[v % 10]}`
    : v < 1000 ? `${ones[Math.floor(v / 100)]} hundred ${words(v % 100)}`
    : v < 100000 ? `${words(Math.floor(v / 1000))} thousand ${words(v % 1000)}`
    : v < 10000000 ? `${words(Math.floor(v / 100000))} lakh ${words(v % 100000)}`
    : `${words(Math.floor(v / 10000000))} crore ${words(v % 10000000)}`;
  const whole = Math.floor(n);
  if (!(whole >= 1)) return '';
  const text = words(whole).replace(/\s+/g, ' ').trim();
  return `${text.charAt(0).toUpperCase()}${text.slice(1)} rupee${whole === 1 ? '' : 's'}`;
}

/** How many people a donor family has: the members listed, and the head unless already among them. */
export function familySize(f: { name: string; member?: string; people?: { name: string }[] }): number {
  const people = f.people ?? [], head = (f.member ?? '').trim();
  return people.length + (head && head !== f.name && !people.some(p => p.name.trim() === head) ? 1 : 0);
}
