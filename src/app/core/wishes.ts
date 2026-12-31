import { CelebrationKind, Family, TempleProfile } from './models';
import { waDigits } from './phone';

export interface TodayWish { who: string; family: string; kind: CelebrationKind; /** digits for wa.me; empty when no number is saved */ phone: string; }

/** Everyone whose birthday or wedding day is today, with their own WhatsApp number. */
export function wishesFor(families: Family[], md: string): TodayWish[] {
  const out: TodayWish[] = [];
  const add = (who: string, family: string, kind: CelebrationKind, phone: string) => {
    const same = out.find(w => w.who === who && w.kind === kind && w.family === family);
    if (same) same.phone ||= phone;
    else if (who) out.push({ who, family, kind, phone });
  };
  for (const f of families) {
    const head = (f.member || f.name).trim();
    const persons = [{ name: head, birthDate: f.birthDate, weddingDate: f.weddingDate, number: f.whatsapp || f.mobile },
      ...(f.people ?? []).map(p => ({ name: p.name.trim(), birthDate: p.birthDate, weddingDate: p.weddingDate, number: p.whatsapp || p.mobile }))];
    for (const p of persons) {
      if (p.birthDate?.slice(5) === md) add(p.name, f.name, 'Birthday', waDigits(p.number));
      if (p.weddingDate?.slice(5) === md) add(p.name, f.name, 'Wedding Anniversary', waDigits(p.number));
    }
    for (const c of f.celebrations ?? []) {
      if (c.md === md) add(c.who, f.name, c.kind, waDigits(c.phone || persons.find(p => p.name === c.who)?.number));
    }
  }
  return out;
}

/** Tamil first, then the same in English. No emojis: WhatsApp links can show them as broken characters. */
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
