/** Phone numbers are stored as "+<dial code> <number>"; older 10 digit entries are Indian. */
export interface Country { code: string; name: string; dial: string; min: number; max: number; start?: RegExp; }

/** Dial codes with the allowed length of the national number (digits after the country code). */
export const COUNTRIES: Country[] = [
  { code: 'IN', name: 'India', dial: '+91', min: 10, max: 10, start: /^[6-9]/ },
  { code: 'MY', name: 'Malaysia', dial: '+60', min: 9, max: 10 },
  { code: 'SG', name: 'Singapore', dial: '+65', min: 8, max: 8 },
  { code: 'LK', name: 'Sri Lanka', dial: '+94', min: 9, max: 9 },
  { code: 'AE', name: 'UAE', dial: '+971', min: 9, max: 9 },
  { code: 'QA', name: 'Qatar', dial: '+974', min: 8, max: 8 },
  { code: 'KW', name: 'Kuwait', dial: '+965', min: 8, max: 8 },
  { code: 'OM', name: 'Oman', dial: '+968', min: 8, max: 8 },
  { code: 'BH', name: 'Bahrain', dial: '+973', min: 8, max: 8 },
  { code: 'SA', name: 'Saudi Arabia', dial: '+966', min: 9, max: 9 },
  { code: 'US', name: 'USA / Canada', dial: '+1', min: 10, max: 10 },
  { code: 'GB', name: 'United Kingdom', dial: '+44', min: 10, max: 10 },
  { code: 'AU', name: 'Australia', dial: '+61', min: 9, max: 9 },
  { code: 'NZ', name: 'New Zealand', dial: '+64', min: 8, max: 10 },
  { code: 'DE', name: 'Germany', dial: '+49', min: 10, max: 11 },
  { code: 'FR', name: 'France', dial: '+33', min: 9, max: 9 },
  { code: 'XX', name: 'Other country', dial: '+', min: 7, max: 15 },
];
const OTHER = COUNTRIES[COUNTRIES.length - 1];

export function parsePhone(value: string | undefined): { country: Country; number: string } {
  const raw = (value ?? '').trim();
  if (!raw.startsWith('+')) return { country: COUNTRIES[0], number: raw };
  const compact = raw.replace(/[^\d+]/g, '');
  const country = COUNTRIES.find(c => c !== OTHER && compact.startsWith(c.dial));
  return country ? { country, number: compact.slice(country.dial.length) } : { country: OTHER, number: compact.slice(1) };
}

export function formatPhone(country: Country, typed: string): string {
  let number = typed.replace(/[\s\-().]/g, '');
  if (country !== OTHER) number = number.replace(/^0+/, '');
  if (!number) return '';
  return country === OTHER ? `+${number.replace(/^\+/, '')}` : `${country.dial} ${number}`;
}

export function isPhone(value: string | undefined): boolean {
  const { country, number } = parsePhone(value);
  const digits = number.replace(/[\s\-().]/g, '');
  return /^\d+$/.test(digits) && digits.length >= country.min && digits.length <= country.max && (!country.start || country.start.test(digits));
}

/** Digits for a wa.me link. */
export function waDigits(value: string | undefined): string {
  const { country, number } = parsePhone(value);
  return number ? (country.dial + number).replace(/\D/g, '') : '';
}
