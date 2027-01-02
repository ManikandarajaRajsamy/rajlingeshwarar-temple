/** Reads the JSON made from filled paper forms and turns each record into a donor, listing what is wrong with it. */
import { sameDonor } from './donor-match';
import type { Celebration, CelebrationKind, Family, FamilyMember, Fund } from './models';
import { NAKSHATRAS, RASIS } from './models';
import { COUNTRIES, formatPhone, isPhone } from './phone';

export interface ImportRow {
  donor: Omit<Family, 'id'>;
  /** Problems that stop this record from being saved. */
  errors: string[];
  /** Things to check; the record can still be saved. */
  warnings: string[];
  /** Already a donor, or repeated in the same upload. It is not saved. */
  duplicate: boolean;
}

type Json = Record<string, any>;
const obj = (v: unknown): Json => v && typeof v === 'object' && !Array.isArray(v) ? v as Json : {};
const list = (v: unknown): Json[] => Array.isArray(v) ? v.map(obj) : [];
const text = (v: unknown): string => typeof v === 'string' || typeof v === 'number' ? String(v).trim() : '';

/** The blank record, in the structure the upload accepts. */
export function blankRecord() {
  const date = () => ({ day: null, month: null, year: null });
  return {
    form_type: 'Pooja registration form', registration_type: null, registration_type_options: ['family', 'individual'],
    primary_person: { photo_attached: null, name: null, name_tamil: null, family_name: null, family_name_tamil: null, mobile: null, whatsapp_if_different: null, place_village: null, place_village_tamil: null, address: null, rasi: null, nakshatram: null, birthday: date(), wedding_day: date(), registration_date: date() },
    fund_supported: null, dedication_message: null,
    consents: { temple_may_keep_details: null, names_photo_and_wishes_on_website: null, signature_present: null },
    family_members: [1, 2, 3, 4, 5].map(slot => ({ slot, photo_attached: null, name: null, name_tamil: null, relation: null, rasi: null, nakshatram: null, birthday: date(), wedding_day: date(), mobile: null, whatsapp: null })),
    other_occasions: [1, 2, 3].map(() => ({ occasion: null, whose: null, date: { day: null, month: null }, whatsapp_for_online_display: null })),
  };
}

/** One record, a list of records, or { records: [...] }. Throws when the text is not that. */
export function parseRecords(source: string): Json[] {
  let data: any;
  try { data = JSON.parse(source.replace(/^\uFEFF/, '')); } catch { throw new Error('This is not valid JSON.'); }
  const records: unknown[] = Array.isArray(data) ? data : Array.isArray(data?.records) ? data.records : [data];
  if (!records.length || records.some(r => !obj(obj(r)['primary_person']) || !Object.keys(obj(obj(r)['primary_person'])).length))
    throw new Error('Each record needs a "primary_person" section, as in the blank template.');
  return records.map(obj);
}

function phone(value: unknown, label: string, errors: string[]): string {
  const raw = text(value);
  if (!raw) return '';
  let digits = raw.replace(/[\s\-().]/g, '');
  if (!digits.startsWith('+')) digits = digits.replace(/^(91(?=\d{10}$)|0(?=\d{10}$))/, '');
  const stored = digits.startsWith('+91') ? formatPhone(COUNTRIES[0], digits.slice(3)) : digits.startsWith('+') ? digits : formatPhone(COUNTRIES[0], digits);
  if (!isPhone(stored)) errors.push(`${label}: "${raw}" is not a valid number`);
  return stored;
}

const two = (n: number) => String(n).padStart(2, '0');
/** A real calendar day; without a year, 29 February is accepted. */
const isDay = (year: number, month: number, day: number) => month >= 1 && month <= 12 && day >= 1 && day <= new Date(year, month, 0).getDate();

/** Full dates give `iso`; day and month alone give `md`. */
function date(value: unknown, label: string, errors: string[]): { iso: string; md: string } {
  const none = { iso: '', md: '' };
  const [d, m, y] = ['day', 'month', 'year'].map(k => text(obj(value)[k]));
  if (!d && !m && !y) return none;
  const day = Number(d), month = Number(m), year = Number(y);
  if (!d || !m || !isDay(y ? year : 2000, month, day) || (y && !(year >= 1900 && year <= 2100))) {
    errors.push(`${label}: ${d || '?'}.${m || '?'}.${y || '?'} is not a complete date`);
    return none;
  }
  const md = `${two(month)}-${two(day)}`;
  return { iso: y ? `${year}-${md}` : '', md };
}

function star(value: unknown, allowed: string[], label: string, warnings: string[]): string {
  const raw = text(value);
  if (raw && !allowed.includes(raw)) warnings.push(`${label} "${raw}" is not one of the listed names`);
  return raw;
}

/** Pooja details of one person. A date with no year cannot be a birth date, so it becomes a wish instead. */
function pooja(p: Json, who: string, wishes: Celebration[], errors: string[], warnings: string[]) {
  const born = date(p['birthday'], `${who}: birthday`, errors), wed = date(p['wedding_day'], `${who}: wedding day`, errors);
  for (const [kind, d] of [['Birthday', born], ['Wedding Anniversary', wed]] as [CelebrationKind, typeof born][]) {
    if (d.md && !d.iso) { wishes.push({ who, kind, md: d.md }); warnings.push(`${who}: ${kind.toLowerCase()} has no year, saved as a day and month only`); }
  }
  return {
    rasi: star(p['rasi'], RASIS, `${who}: rasi`, warnings), star: star(p['nakshatram'], NAKSHATRAS, `${who}: nakshatram`, warnings),
    birthDate: born.iso, weddingDate: wed.iso,
  };
}

function readRecord(record: Json, funds: Fund[], today: string): Omit<ImportRow, 'duplicate'> {
  const errors: string[] = [], warnings: string[] = [];
  const main = obj(record['primary_person']), consents = obj(record['consents']);
  const members = list(record['family_members']).filter(m => ['name', 'name_tamil', 'relation', 'mobile', 'whatsapp', 'rasi', 'nakshatram'].some(k => text(m[k]))
    || [m['birthday'], m['wedding_day']].some(d => Object.values(obj(d)).some(v => text(v))));

  const type = text(record['registration_type']).toLowerCase();
  const kind = type === 'individual' ? 'Individual' : type === 'family' || members.length || text(main['family_name']) ? 'Family' : 'Individual';
  if (type !== 'family' && type !== 'individual') warnings.push(`Family / Individual not ticked, taken as ${kind}`);

  const person = text(main['name']) || text(main['name_tamil']), familyName = text(main['family_name']) || text(main['family_name_tamil']);
  if (!person) errors.push('Name of the person is missing');
  if (kind === 'Family' && !familyName) warnings.push('Family name is missing, the person’s name is used');

  const mobile = phone(main['mobile'], 'Mobile', errors);
  const whatsapp = phone(main['whatsapp_if_different'], 'WhatsApp', errors);
  if (!mobile) warnings.push('Mobile number is missing');

  const wishes: Celebration[] = [];
  const head = pooja(main, person || 'Main person', wishes, errors, warnings);

  if (kind === 'Individual' && members.length) warnings.push(`${members.length} family member(s) ignored for an Individual`);
  const people: FamilyMember[] = (kind === 'Family' ? members : []).map((m, i) => {
    const name = text(m['name']) || text(m['name_tamil']);
    if (!name) errors.push(`Member ${text(m['slot']) || i + 1}: name is missing`);
    const who = name || `Member ${text(m['slot']) || i + 1}`;
    const own = phone(m['mobile'], `${who}: mobile`, errors), wa = phone(m['whatsapp'], `${who}: WhatsApp`, errors);
    if (!own) warnings.push(`${who}: no mobile number`);
    return { name, nameTa: text(m['name_tamil']) || undefined, relation: text(m['relation']), mobile: own, whatsapp: wa && wa !== own ? wa : undefined, ...pooja(m, who, wishes, errors, warnings) };
  });

  for (const o of list(record['other_occasions'])) {
    const occasion = text(o['occasion']), who = text(o['whose']);
    const day = date(o['date'], `Occasion of ${who || '?'}`, errors);
    if (!occasion && !who && !day.md) continue;
    const kindOf: CelebrationKind | null = /wedding|anniv|marriage|திருமண/i.test(occasion) ? 'Wedding Anniversary' : /birth|பிறந்த/i.test(occasion) ? 'Birthday' : null;
    if (!kindOf || !who || !day.md) { warnings.push(`Other occasion "${occasion || who}" skipped: it needs Birthday or Anniversary, a name and a date`); continue; }
    wishes.push({ who, kind: kindOf, md: day.md, phone: phone(o['whatsapp_for_online_display'], `Occasion of ${who}: WhatsApp`, errors) || undefined });
  }

  const fundText = text(record['fund_supported']);
  const fund = fundText ? funds.find(f => [f.id, f.nameEn, f.nameTa].some(n => n?.toLowerCase() === fundText.toLowerCase())) : undefined;
  if (fundText && !fund) warnings.push(`Fund "${fundText}" not found, left empty`);

  if (consents['temple_may_keep_details'] === false) errors.push('They did not agree that the temple may keep these details');
  else if (consents['temple_may_keep_details'] !== true) warnings.push('Agreement to keep the details is not marked');
  if (consents['signature_present'] === false) warnings.push('The form is not signed');
  if ([main, ...members].some(p => p['photo_attached'] === true)) warnings.push('Photos are not in the file, add them after upload');

  const untranslated = [
    ...(kind === 'Family' && familyName && !text(main['family_name_tamil']) ? ['family name'] : []),
    ...(person && !text(main['name_tamil']) ? [person] : []),
    ...people.filter(p => p.name && !p.nameTa).map(p => p.name),
  ].filter(n => !/[\u0B80-\u0BFF]/.test(n === 'family name' ? familyName : n));
  if (untranslated.length) warnings.push(`No Tamil name for ${untranslated.join(', ')}: the website will show English`);

  const registeredOn = date(main['registration_date'], 'Registration date', errors).iso || today;
  const donor: Omit<Family, 'id'> = {
    kind, name: kind === 'Family' ? familyName || person : person, member: person,
    // the website shows these; the English names stay for receipts and search
    nameTa: text(kind === 'Family' ? main['family_name_tamil'] || main['name_tamil'] : main['name_tamil']) || undefined,
    memberTa: text(main['name_tamil']) || undefined, placeTa: text(main['place_village_tamil']) || undefined,
    mobile, whatsapp: whatsapp && whatsapp !== mobile ? whatsapp : undefined,
    place: text(main['place_village']) || text(main['place_village_tamil']), address: text(main['address']), ...head, people, celebrations: wishes,
    dedication: text(record['dedication_message']), fundId: fund?.id ?? '',
    consent: consents['names_photo_and_wishes_on_website'] === true,
    registeredOn, year: Number(registeredOn.slice(0, 4)), photo: '', headPhoto: '',
  };
  return { donor, errors, warnings };
}

export function readImport(records: Json[], existing: Family[], funds: Fund[], today: string): ImportRow[] {
  const known: Pick<Family, 'name' | 'member' | 'mobile'>[] = [...existing];
  return records.map(record => {
    const row = readRecord(record, funds, today);
    const match = !!row.donor.name && known.find(f => sameDonor(f, row.donor));
    if (match) row.errors.push(`Already a donor or repeated in this upload: ${match.name}`);
    else if (!row.errors.length) known.push(row.donor);
    return { ...row, duplicate: !!match };
  });
}
