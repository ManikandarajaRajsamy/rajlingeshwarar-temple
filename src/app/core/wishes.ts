import { Celebration, CelebrationKind, Family, TempleProfile, Focus } from './models';
import { waDigits } from './phone';

/** Registration details of one person. Only the temple's own message uses them; the public site never shows them. */
export interface PersonDetails { rasi?: string; star?: string; birthDate?: string; }
export interface TodayWish extends PersonDetails { who: string; family: string; kind: CelebrationKind; /** digits for wa.me; empty when no number is saved */ phone: string; }

/**
 * The wishes a listed family has: those entered as wishes, and the birthdays and wedding days saved for pooja.
 * Only month and day leave this function; a couple who share a wedding day are wished together.
 */
export function publicCelebrations(f: Family): Celebration[] {
  const out: Celebration[] = [...(f.celebrations ?? [])];
  const md = (date?: string) => /^\d{4}-(\d{2}-\d{2})$/.exec(date ?? '')?.[1];
  const persons = [{ name: (f.member || f.name || '').trim(), birthDate: f.birthDate, weddingDate: f.weddingDate },
    ...(f.people ?? []).map(p => ({ name: (p.name ?? '').trim(), birthDate: p.birthDate, weddingDate: p.weddingDate }))];
  const weddings = new Map<string, string[]>();
  for (const p of persons) {
    const born = md(p.birthDate), wed = md(p.weddingDate);
    if (born && p.name && !out.some(c => c.kind === 'Birthday' && c.who === p.name)) out.push({ who: p.name, kind: 'Birthday', md: born });
    if (wed && p.name && !weddings.get(wed)?.includes(p.name)) weddings.set(wed, [...(weddings.get(wed) ?? []), p.name]);
  }
  for (const [day, names] of weddings) {
    if (!out.some(c => c.kind === 'Wedding Anniversary' && c.md === day)) out.push({ who: names.join(' & '), kind: 'Wedding Anniversary', md: day });
  }
  if (!f.wishDirect) return out;
  // with the family's permission each wish carries that person's own number; a couple's goes to the first of them
  const numbers = new Map([[(f.member || f.name || '').trim(), f.whatsapp || f.mobile], ...(f.people ?? []).map(p => [(p.name ?? '').trim(), p.whatsapp || p.mobile] as const)]
    .filter((x): x is [string, string] => !!x[1]));
  return out.map(c => ({ ...c, phone: c.phone || c.who.split(' & ').map(n => numbers.get(n.trim())).find(Boolean) }));
}

/** Everyone whose birthday or wedding day is today, with their own WhatsApp number. */
export function wishesFor(families: Family[], md: string): TodayWish[] {
  const out: TodayWish[] = [];
  const add = (who: string, family: string, kind: CelebrationKind, phone: string, details: PersonDetails = {}) => {
    const same = out.find(w => w.who === who && w.kind === kind && w.family === family);
    const { rasi, star, birthDate } = details;
    if (same) { same.phone ||= phone; same.rasi ||= rasi; same.star ||= star; same.birthDate ||= birthDate; }
    else if (who) out.push({ who, family, kind, phone, rasi, star, birthDate });
  };
  for (const f of families) {
    const head = (f.member || f.name).trim();
    const persons = [{ name: head, birthDate: f.birthDate, weddingDate: f.weddingDate, number: f.whatsapp || f.mobile, rasi: f.rasi, star: f.star },
      ...(f.people ?? []).map(p => ({ name: p.name.trim(), birthDate: p.birthDate, weddingDate: p.weddingDate, number: p.whatsapp || p.mobile, rasi: p.rasi, star: p.star }))];
    for (const p of persons) {
      if (p.birthDate?.slice(5) === md) add(p.name, f.name, 'Birthday', waDigits(p.number), p);
      if (p.weddingDate?.slice(5) === md) add(p.name, f.name, 'Wedding Anniversary', waDigits(p.number));
    }
    for (const c of f.celebrations ?? []) {
      const person = persons.find(p => p.name === c.who);
      if (c.md === md) add(c.who, f.name, c.kind, waDigits(c.phone || person?.number), person);
    }
  }
  return out;
}

/**
 * The temple's birthday message: the person's details and the pooja done for the day. Sent by the admin only.
 * No emojis: WhatsApp links can show them as broken characters.
 */
export function birthdayMessage(w: TodayWish, temple: TempleProfile): string {
  const born = w.birthDate?.split('-').reverse().join('-');
  const details = [
    ['பெயர் / Name', w.who], ['குடும்பம் / Family', w.family === w.who ? '' : w.family],
    ['ராசி / Rasi', w.rasi], ['நட்சத்திரம் / Nakshathiram', w.star], ['பிறந்த தேதி / Date of birth', born],
  ].filter(([, value]) => value).map(([label, value]) => `${label}: ${value}`);
  const under = w.rasi || w.star ? 'பெயர், ராசி, நட்சத்திரத்தில்' : 'பெயரில்';
  const underEn = w.rasi || w.star ? 'in your name, rasi and nakshathiram' : 'in your name';
  return [
    `*${temple.nameTa}*\nஓம் நமசிவாய`,
    `அன்புடையீர் ${w.who} அவர்களுக்கு வணக்கம்.\n*இனிய பிறந்தநாள் நல்வாழ்த்துகள்!*`,
    ['*உங்கள் விவரம் / Your details*', ...details].join('\n'),
    `உங்கள் பிறந்தநாளை முன்னிட்டு, ஆலயத்தில் உங்கள் ${under} சிறப்புப் பூஜையும் அபிஷேகமும் செய்யப்பட்டது.\nஸ்ரீ ராஜ் லிங்கேஸ்வரர் அருளால் உடல்நலம், அமைதி, மகிழ்ச்சி என்றும் நிறைக.`,
    `Dear ${w.who}, happy birthday!\nA special pooja and abhishekam have been performed at the temple ${underEn} on the occasion of your birthday.\nMay Lord Raj Lingeshwarar bless you with good health, peace and happiness.`,
    `– அன்புடன் / With love,\n${temple.nameTa}`,
  ].join('\n\n');
}

/** The short greeting anyone can send from the website. Tamil first, then the same in English. No emojis: WhatsApp links can show them as broken characters. */
export function wishMessage(who: string, kind: CelebrationKind, temple: TempleProfile): string {
  const birthday = kind === 'Birthday';
  return [
    `நமஸ்காரம் ${who},\nஇனிய ${birthday ? 'பிறந்தநாள்' : 'திருமண நாள்'} நல்வாழ்த்துகள்! ${birthday
      ? 'ஸ்ரீ ராஜ் லிங்கேஸ்வரர் அருளால் உடல்நலம், அமைதி, மகிழ்ச்சி என்றும் நிறைக.'
      : 'ஸ்ரீ ராஜ் லிங்கேஸ்வரர் அருளால் உங்கள் இல்லறம் அன்பும் ஆனந்தமும் நிறைந்து விளங்கட்டும்.'}\n\n– அன்புடன், ${temple.nameTa} குடும்பத்தினர்`,
    `Namaskaram ${who},\n${birthday
      ? 'Happy Birthday! May Lord Raj Lingeshwarar bless you with good health, peace and happiness.'
      : 'Happy Wedding Anniversary! May Lord Raj Lingeshwarar bless your life together with love and joy.'}\n\n– With love from the ${temple.nameEn} family`,
  ].join('\n\n');
}

export interface ComingCelebration { key: string; who: string; kind: CelebrationKind; family: Family; date: Date; days: number; phone?: string; }

/** Wishes of the listed families within the next `window` days, the soonest first. */
export function comingCelebrations(families: Family[], window: number): ComingCelebration[] {
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const out: ComingCelebration[] = [];
  for (const f of families) {
    publicCelebrations(f).forEach((c, i) => {
      const m = /^(\d{2})-(\d{2})$/.exec(c.md);
      if (!m || !c.who) return;
      let date = new Date(today.getFullYear(), +m[1] - 1, +m[2]);
      if (date < today) date = new Date(today.getFullYear() + 1, +m[1] - 1, +m[2]);
      const days = Math.round((date.getTime() - today.getTime()) / 86400000);
      if (days <= window) out.push({ key: `${f.id}-${i}`, who: c.who, kind: c.kind, family: f, date, days, phone: c.phone });
    });
  }
  return out.sort((a, b) => a.days - b.days);
}

/** The person's own picture. A family's picture only stands for a couple; an individual's donor photo is their own. */
export function celebrantPicture(f: Family, name: string): { src: string; focus?: Focus } {
  const who = name.trim(), whole = { src: f.photo ?? '', focus: f.focus };
  if (who.includes('&')) return whole;
  const person = f.people?.find(p => p.name.trim() === who), own = { src: person?.photo ?? '', focus: person?.focus };
  const head = { src: f.headPhoto ?? '', focus: f.headFocus };
  const donor = who === (f.member || f.name).trim() || who === f.name.trim();
  if (f.kind === 'Individual' && donor) return f.photo ? whole : head;
  return who === (f.member || f.name).trim() && head.src ? head : own;
}
export const celebrantPhoto = (f: Family, name: string): string => celebrantPicture(f, name).src;
