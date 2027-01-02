import { Db } from '../db/db.service';

/** Used when there is no photo of the people or the family. */
const CARDS: Record<string, string> = { 'Birthday': 'images/birthday.jpg', 'Wedding Anniversary': 'images/wedding.jpg' };
const PREFIX: Record<string, string> = { 'Birthday': 'birthday', 'Wedding Anniversary': 'wedding' };

const same = (a: unknown, b: string) => String(a ?? '').trim().toLowerCase() === b.trim().toLowerCase();
/** A short fixed code for a name, so one person or couple has one article a year. */
const code = (name: string) => [...name.trim().toLowerCase()].reduce((h, c) => (h * 31 + c.codePointAt(0)!) >>> 0, 7).toString(36);
/** Month and day of a date in a year; 29 February is kept on 1 March in other years. */
const inYear = (md: string, year: number) => new Date(Date.UTC(year, +md.slice(0, 2) - 1, +md.slice(3), 12)).toISOString().slice(0, 10);

/**
 * One person: their own photo, else the family's. A couple: the family's, else either one's own.
 * A portrait in a wide frame keeps the upper part, where the faces are.
 */
function pictureOf(f: any, who: string[]): { photo?: string; focus?: unknown } {
  const head = String(f.member || f.name || '').trim();
  const own = (name: string) => {
    const person = (f.people ?? []).find((p: any) => same(p.name, name) && p.photo);
    return person ? { photo: person.photo, focus: person.focus } : same(name, head) && f.headPhoto ? { photo: f.headPhoto, focus: f.headFocus } : undefined;
  };
  const family = f.photo ? { photo: f.photo, focus: f.focus } : undefined;
  const found = who.length > 1 ? family ?? who.map(own).find(Boolean) : own(who[0]) ?? family;
  return found?.photo ? { photo: found.photo, focus: found.focus ?? { x: 50, y: 20, zoom: 1 } } : {};
}

/** "… நட்சத்திரம், … ராசியில் பிறந்த " for one person, as far as the record has them. */
function bornUnder(f: any, name: string): string {
  const head = String(f.member || f.name || '').trim();
  const person = (f.people ?? []).find((p: any) => same(p.name, name));
  const rasi = person?.rasi || (same(name, head) ? f.rasi : ''), star = person?.star || (same(name, head) ? f.star : '');
  const under = [star && `${star} நட்சத்திரம்`, rasi && `${rasi} ராசி`].filter(Boolean).join(', ');
  return under ? `${under}யில் பிறந்த `.replace('நட்சத்திரம்யில்', 'நட்சத்திரத்தில்') : '';
}

function article(f: any, kind: string, who: string[], id: string, today: string, stars = true) {
  const head = String(f.member || f.name || '').trim();
  const tamil = (name: string) => (f.people ?? []).find((p: any) => same(p.name, name))?.nameTa
    || (same(name, head) ? f.memberTa || (same(head, String(f.name)) ? f.nameTa : '') : '') || name;
  const wedding = kind === 'Wedding Anniversary';
  const names = who.map(tamil).join(' & '), couple = wedding && who.length > 1;
  const to = couple ? `${names} தம்பதியருக்கு` : `${names} அவர்களுக்கு`;
  const occasion = wedding ? 'திருமண நாள்' : 'பிறந்தநாள்';
  // a family saved as "… குடும்பம்" is not called a family twice
  const family = String(f.nameTa || f.name).replace(/\s*(குடும்பம்|Family)\s*$/i, '');
  const place = f.placeTa || f.place;
  const body = [
    `${place ? `${place} ஊரைச் சேர்ந்த ` : ''}${family !== names ? `${family} குடும்பத்தைச் சேர்ந்த ` : ''}${to} ஸ்ரீ ராஜ் மீனாம்பிகை உடனுறை ஸ்ரீ ராஜ் லிங்கேஸ்வரர் ஆலயத்தின் சார்பாக இனிய ${occasion} நல்வாழ்த்துகள்.`,
    wedding
      ? 'இந்த நன்னாளில் இறைவனிடம் பிரார்த்தனை செய்கிறோம். அன்பும் புரிதலும் என்றும் நிறைந்து, இல்லறம் சிறந்து, குடும்பம் செழித்து விளங்க வேண்டுகிறோம்.'
      : `இந்த நன்னாளில் ${stars ? bornUnder(f, who[0]) : ''}அவர்களின் நலனுக்காக ஆலயத்தில் இறைவனிடம் பிரார்த்தனை செய்கிறோம். அவர்கள் உடல்நலமும் மன அமைதியும் பெற்று, எடுக்கும் முயற்சிகள் அனைத்திலும் வெற்றி காண வேண்டுகிறோம்.`,
    `${family} குடும்பத்தினர் ஆலயத்தின் அன்பர்களாக இணைந்திருப்பது ஆலய நிர்வாகத்திற்கு மகிழ்ச்சியளிக்கிறது.`,
    `ஸ்ரீ ராஜ் லிங்கேஸ்வரர் அருளால் ${couple ? `${names} தம்பதியர்` : `${names} அவர்கள்`} நீண்ட ஆயுளுடன், நலமும் வளமும் பெற்று வாழ ஆலய நிர்வாகம் மனதார வாழ்த்துகிறது.`,
  ].join('\n\n');
  const picture = pictureOf(f, who);
  return {
    id, category: kind, date: today, author: 'ஆலய நிர்வாகம்', title: `${to} இனிய ${occasion} வாழ்த்துகள்`, body,
    image: picture.photo || CARDS[kind], ...(picture.focus ? { focus: picture.focus } : {}),
  };
}

/**
 * Writes the news article for each listed donor's birthday or wedding anniversary that falls today, India time.
 * It runs whenever the website or the admin portal loads, so no one has to be signed in. Safe to repeat: one a year,
 * and an article the staff deleted stays deleted. One still showing the temple's card takes the photo once there is one.
 */
export async function writeTodaysGreetings(db: Db, celebrationsOf: (family: any) => { who: string; kind: string; md: string }[]): Promise<void> {
  const today = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
  const families = await db.query<{ data: any }>(`select data from families where data->>'consent' = 'true'`);
  const due = families.flatMap(({ data: f }) => celebrationsOf(f)
    .filter(c => inYear(c.md, +today.slice(0, 4)) === today)
    .map(c => ({ f, kind: c.kind, who: c.who.split(' & ').map(n => n.trim()).filter(Boolean), id: `${PREFIX[c.kind]}-${f.id}-${today.slice(0, 4)}-${code(c.who)}` }))
    .filter(d => d.who.length && PREFIX[d.kind]));
  if (!due.length) return;
  await db.tx(async query => {
    // one request at a time, so two visitors arriving together do not both write it
    await query('select pg_advisory_xact_lock(1002)');
    const [news] = await query(`select data from documents where key = 'news' for update`) as { data: any[] }[];
    const [site] = await query(`select data from documents where key = 'site'`) as { data: any }[];
    const list = news?.data ?? [], skipped: string[] = site?.data?.skippedArticles ?? [];
    const on = site?.data?.autoArticles ?? {};
    let changed = false;
    const added = [];
    for (const d of due) {
      const at = list.findIndex(n => n.id === d.id);
      const fresh = article(d.f, d.kind, d.who, d.id, today);
      if (at < 0) { if (on[PREFIX[d.kind]] !== false && !skipped.includes(d.id)) added.push(fresh); }
      else {
        if (list[at].image === CARDS[d.kind] && fresh.image !== CARDS[d.kind]) { list[at] = { ...list[at], image: fresh.image, focus: fresh.focus }; changed = true; }
        // a rasi or star entered later goes in, unless the staff have rewritten the text
        if (fresh.body !== list[at].body && list[at].body === article(d.f, d.kind, d.who, d.id, today, false).body) { list[at] = { ...list[at], body: fresh.body }; changed = true; }
      }
    }
    if (added.length || changed) {
      await query(`insert into documents (key, data) values ('news', $1) on conflict (key) do update set data = excluded.data`, [JSON.stringify([...added, ...list])]);
    }
  });
}
