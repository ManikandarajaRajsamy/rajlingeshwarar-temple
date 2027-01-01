import { Family } from './models';
/** Tamil wording for amounts and dates on receipts. */
const UNITS = ['', 'ஒன்று', 'இரண்டு', 'மூன்று', 'நான்கு', 'ஐந்து', 'ஆறு', 'ஏழு', 'எட்டு', 'ஒன்பது', 'பத்து',
  'பதினொன்று', 'பன்னிரண்டு', 'பதிமூன்று', 'பதினான்கு', 'பதினைந்து', 'பதினாறு', 'பதினேழு', 'பதினெட்டு', 'பத்தொன்பது'];
const TENS = ['', '', 'இருபது', 'முப்பது', 'நாற்பது', 'ஐம்பது', 'அறுபது', 'எழுபது', 'எண்பது', 'தொண்ணூறு'];
const HUNDREDS = ['', 'நூறு', 'இருநூறு', 'முந்நூறு', 'நானூறு', 'ஐநூறு', 'அறுநூறு', 'எழுநூறு', 'எண்ணூறு', 'தொள்ளாயிரம்'];

/** The form a word takes when more follows: நூறு → நூற்று, ஆயிரம் → ஆயிரத்து. */
const joined = (word: string) => word.endsWith('ம்') ? `${word.slice(0, -2)}த்து`
  : word.endsWith('று') && word !== 'மூன்று' ? `${word.slice(0, -2)}ற்று` : word;

function upTo99(n: number): string {
  if (n < 20) return UNITS[n];
  const tens = TENS[Math.floor(n / 10)];
  if (!(n % 10)) return tens;
  return `${n >= 90 ? 'தொண்ணூற்று' : `${tens.slice(0, -2)}த்து`} ${UNITS[n % 10]}`;
}

function upTo999(n: number): string {
  const hundred = HUNDREDS[Math.floor(n / 100)], rest = n % 100;
  if (!hundred) return upTo99(rest);
  return rest ? `${joined(hundred)} ${upTo99(rest)}` : hundred;
}

/** 2 → இரண்டாயிரம், 25 → இருபத்து ஐந்தாயிரம். */
function thousands(n: number): string {
  if (n === 1) return 'ஆயிரம்';
  const last: Record<number, string> = { 3: 'மூவாயிரம்', 5: 'ஐயாயிரம்' };
  if (last[n]) return last[n];
  const words = upTo99(n);
  return words.endsWith('ு') ? `${words.slice(0, -1)}ாயிரம்` : `${words} ஆயிரம்`;
}

export function rupeesInTamil(amount: number): string {
  let n = Math.floor(amount);
  const parts: string[] = [];
  const take = (size: number) => { const count = Math.floor(n / size); n %= size; return count; };
  const crore = take(10_000_000), lakh = take(100_000), thousand = take(1000);
  if (crore) parts.push(`${crore === 1 ? 'ஒரு' : upTo999(crore)} ${lakh || thousand || n ? 'கோடியே' : 'கோடி'}`);
  if (lakh) parts.push(`${lakh === 1 ? 'ஒரு' : upTo99(lakh)} ${thousand || n ? 'லட்சத்து' : 'லட்சம்'}`);
  if (thousand) parts.push(n ? joined(thousands(thousand)) : thousands(thousand));
  if (n) parts.push(upTo999(n));
  return `ரூபாய் ${parts.join(' ') || 'பூஜ்ஜியம்'} மட்டும்`;
}

export const tamilDate = (iso: string) => new Date(`${iso}T00:00:00`).toLocaleDateString('ta-IN', { day: 'numeric', month: 'long', year: 'numeric' });

/** Tamil wording for stored values that stay in English underneath (types, kinds, statuses). */
const LABELS: Record<string, string> = {
  All: 'அனைத்தும்', Other: 'மற்றவை',
  'Daily Pooja': 'தினசரி பூஜை', 'Festival Pooja': 'திருவிழா பூஜை', Abhishekam: 'அபிஷேகம்', Annadhanam: 'அன்னதானம்',
  Birthday: 'பிறந்தநாள்', 'Wedding Anniversary': 'திருமண நாள்', Family: 'குடும்பம்', Individual: 'தனிநபர்',
  'Temple News': 'ஆலயச் செய்தி', 'Temple Life': 'ஆலய வாழ்வு', Festivals: 'திருவிழாக்கள்', Community: 'சமூகம்', News: 'செய்தி',
  Pending: 'நிலுவையில்', Registered: 'பதிவு செய்யப்பட்டது', Cancelled: 'ரத்து', Approved: 'ஒப்புதல்', Rejected: 'நிராகரிப்பு', Draft: 'வரைவு', Published: 'வெளியிடப்பட்டது',
  Cash: 'ரொக்கம்', UPI: 'UPI', 'Bank transfer': 'வங்கிப் பரிமாற்றம்',
  'Make a donation': 'நன்கொடை வழங்க', 'Book a pooja': 'பூஜை முன்பதிவு', 'Renovation fund': 'திருப்பணி நிதி',
  Head: 'தலைவர்', Wife: 'மனைவி', Husband: 'கணவர்', Son: 'மகன்', Daughter: 'மகள்', Father: 'தந்தை', Mother: 'தாய்',
  Brother: 'சகோதரன்', Sister: 'சகோதரி', Grandson: 'பேரன்', Granddaughter: 'பேத்தி', Grandfather: 'தாத்தா', Grandmother: 'பாட்டி',
  'Son in law': 'மருமகன்', 'Son-in-law': 'மருமகன்', 'Daughter in law': 'மருமகள்', 'Daughter-in-law': 'மருமகள்', Spouse: 'துணைவர்',
  founder: 'நிறுவனர்', admin: 'நிர்வாகி', Founder: 'நிறுவனர்', Admin: 'நிர்வாகி',
};
export const ta = (value: string | null | undefined): string => (value && LABELS[value]) || value || '';

export const TA_MONTHS = ['ஜன', 'பிப்', 'மார்', 'ஏப்', 'மே', 'ஜூன்', 'ஜூலை', 'ஆக', 'செப்', 'அக்', 'நவ', 'டிச'];

/** True on the public website. The admin portal stays in English. */
export const onWebsite = () => !location.pathname.startsWith('/admin');

/** The titles of "Founder President · நிறுவனத் தலைவர்" as the website shows them: the Tamil ones, where there are any. */
export const tamilRoles = (designation: string): string[] => {
  const all = designation.split('·').map(x => x.trim()).filter(Boolean), tamil = all.filter(x => /[\u0B80-\u0BFF]/.test(x));
  return tamil.length ? tamil : all.map(ta);
};

/** A donor with the Tamil names in place of the English ones, wherever a Tamil one was entered. */
export function inTamil(f: Family): Family {
  const names = new Map<string, string>();
  const add = (en?: string, tamil?: string) => { if (en?.trim() && tamil?.trim()) names.set(en.trim(), tamil.trim()); };
  add(f.name, f.nameTa);
  add(f.member, f.memberTa);
  f.people?.forEach(p => add(p.name, p.nameTa));
  const show = (name: string) => names.get(name.trim()) ?? name;
  return {
    ...f, name: f.nameTa?.trim() || f.name, member: show(f.member ?? ''), place: f.placeTa?.trim() || f.place,
    people: f.people?.map(p => ({ ...p, name: show(p.name) })),
    // a couple's wish carries both names: "A & B"
    celebrations: f.celebrations?.map(c => ({ ...c, who: c.who.split(' & ').map(show).join(' & ') })),
  };
}

/** The first letter of a word as it is read: "ரா", not the bare "ர". */
export const firstLetter = (word: string): string => [...new Intl.Segmenter('ta').segment(word)][0]?.segment ?? '';

/** Initials for a picture that is missing. A Tamil name gives its first letter only: two can spell another word. */
export const initialsOf = (words: string[]): string => /^[\u0B80-\u0BFF]/.test(words[0] ?? '') ? firstLetter(words[0]) : words.map(firstLetter).join('').toUpperCase();

/** The Tamil spelling of a name in this donor's record (the family, its head or a member), else the name itself. */
export function tamilNameOf(f: Family | undefined, name: string): string {
  const wanted = name.trim();
  if (!f) return name;
  const found = wanted === f.name.trim() ? f.nameTa : wanted === f.member?.trim() ? f.memberTa : f.people?.find(p => p.name.trim() === wanted)?.nameTa;
  return found?.trim() || name;
}

/** Every Tamil spelling of a donor, so a search finds them in either language. */
export const tamilWords = (f: Family | undefined): string => f ? [f.nameTa, f.memberTa, f.placeTa, ...(f.people ?? []).map(p => p.nameTa)].filter(Boolean).join(' ') : '';
