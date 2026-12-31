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
