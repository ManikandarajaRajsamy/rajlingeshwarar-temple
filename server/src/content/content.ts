import { BadRequestException, Body, ConflictException, Controller, Get, Header, HttpCode, Module, NotFoundException, Param, Post, Put } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { IsEmail, IsOptional, IsString, MaxLength, MinLength } from 'class-validator';
import { CurrentUser, FounderOnly, Public, User, audit, newId } from '../common/common';
import { config } from '../config';
import { Db } from '../db/db.service';
import { Files } from '../files/files';
import { writeTodaysGreetings } from './celebrations';

/** The single documents of the web app. */
export const DOCUMENTS = ['temple', 'site', 'hero', 'trustees', 'gallery', 'news', 'expenseCategories', 'timingsText', 'scheduleText', 'dayScheduleText', 'newsletter'];
/** The documents a visitor may read; anything not named here stays private. */
const PUBLIC_DOCUMENTS = ['temple', 'site', 'hero', 'gallery', 'news', 'timingsText', 'scheduleText', 'dayScheduleText'];

class EnquiryDto {
  @IsString() @MinLength(1) @MaxLength(100) name: string;
  @IsString() @MinLength(6) @MaxLength(20) mobile: string;
  @IsOptional() @IsString() @MaxLength(120) email?: string;
  @IsString() @MaxLength(150) subject: string;
  @IsString() @MaxLength(2000) message: string;
}

class NewsletterDto {
  @IsEmail() @MaxLength(120) email: string;
}

/** Exactly what a visitor may see of a donor: never numbers, addresses, birth dates or amounts. */
const PUBLIC_FAMILY = ['id', 'name', 'member', 'kind', 'place', 'photo', 'headPhoto', 'dedication', 'fundId', 'nameTa', 'memberTa', 'placeTa', 'focus', 'headFocus'];

/**
 * The wishes a listed family has: those entered as wishes, and the birthdays and wedding days saved for pooja.
 * Only month and day leave this function; a couple who share a wedding day are wished together.
 */
export const celebrationsOf = (f: any): { who: string; kind: string; md: string; phone?: string }[] => {
  const out = [...(f.celebrations ?? [])];
  const md = (date: unknown) => /^\d{4}-(\d{2}-\d{2})$/.exec(String(date ?? ''))?.[1];
  const persons = [{ name: String(f.member || f.name || '').trim(), birthDate: f.birthDate, weddingDate: f.weddingDate },
    ...(f.people ?? []).map((p: any) => ({ name: String(p.name ?? '').trim(), birthDate: p.birthDate, weddingDate: p.weddingDate }))];
  const weddings = new Map<string, string[]>();
  for (const p of persons) {
    const born = md(p.birthDate), wed = md(p.weddingDate);
    if (born && p.name && !out.some((c: any) => c.kind === 'Birthday' && c.who === p.name)) out.push({ who: p.name, kind: 'Birthday', md: born });
    if (wed && p.name && !weddings.get(wed)?.includes(p.name)) weddings.set(wed, [...(weddings.get(wed) ?? []), p.name]);
  }
  for (const [day, names] of weddings) {
    if (!out.some((c: any) => c.kind === 'Wedding Anniversary' && c.md === day)) out.push({ who: names.join(' & '), kind: 'Wedding Anniversary', md: day });
  }
  // numbers leave the server only for a family that agreed to receive wishes directly; a couple's goes to the first of them
  if (f.wishDirect !== true) return out;
  const numbers = new Map<string, string>([[String(f.member || f.name || '').trim(), f.whatsapp || f.mobile],
    ...(f.people ?? []).map((p: any): [string, string] => [String(p.name ?? '').trim(), p.whatsapp || p.mobile])].filter(x => !!x[1]) as [string, string][]);
  return out.map((c: any) => ({ ...c, phone: c.phone || String(c.who).split(' & ').map(n => numbers.get(n.trim())).find(Boolean) }));
};

@Controller()
export class ContentController {
  constructor(private readonly db: Db, private readonly files: Files) {}

  @Public() @Get('public/site')
  async site() {
    // never worth losing the website over: a failure here is logged and the page is served without it
    await writeTodaysGreetings(this.db, celebrationsOf).catch(e => console.error('greetings', e));
    const docs = Object.fromEntries((await this.db.query<{ key: string; data: any }>('select key, data from documents')).map(r => [r.key, r.data]));
    const families = (await this.db.query<{ data: any }>(`select data from families where data->>'consent' = 'true' order by created_at desc`)).map(r => r.data);
    const events = (await this.db.query<{ data: any }>(`select data from events where data->>'status' = 'Published' order by data->>'date'`)).map(r => r.data);
    const listed = new Set(families.map(f => f.id));
    // pooja charges are for the temple's own staff: visitors get the names of the poojas only
    const rates = docs['site']?.rates;
    if (rates) docs['site'] = { ...docs['site'], rates: { ...rates, note: '', items: (rates.items ?? []).map(({ price, ...r }: any) => r) } };
    return {
      ...Object.fromEntries(PUBLIC_DOCUMENTS.filter(k => docs[k] !== undefined).map(k => [k, docs[k]])),
      funds: await this.db.query(`select id, name_en as "nameEn", name_ta as "nameTa", description, image from funds order by position`),
      trustees: (docs['trustees'] ?? []).filter((t: any) => t.status === 'Approved'),
      families: families.map(f => ({
        ...Object.fromEntries(PUBLIC_FAMILY.filter(k => f[k] !== undefined).map(k => [k, f[k]])),
        people: (f.people ?? []).map((p: any) => ({ name: p.name, nameTa: p.nameTa, relation: p.relation, photo: p.photo, focus: p.focus })),
        // month and day only, never the year of birth; a number only where one was entered for the wishes
        celebrations: celebrationsOf(f).map((c: any) => ({ who: c.who, kind: c.kind, md: c.md, ...(c.phone ? { phone: c.phone } : {}) })),
      })),
      // a booking is named only when that donor agreed to be listed
      events: events.map(e => ({ ...e, sponsorIds: (e.sponsorIds ?? []).filter((s: string) => listed.has(s.split('#')[0])) })),
    };
  }

  /** The pages search engines should know about. Articles about one family or person are left out. */
  @Public() @Get('sitemap.xml') @Header('Content-Type', 'application/xml; charset=utf-8')
  async sitemap() {
    const [row] = await this.db.query<{ data: any[] }>(`select data from documents where key = 'news'`);
    const entry = (path: string, date?: string) => `<url><loc>https://srirajlingeshwarar.com${path}</loc>${/^\d{4}-\d{2}-\d{2}$/.test(date ?? '') ? `<lastmod>${date}</lastmod>` : ''}</url>`;
    const articles = (row?.data ?? []).filter(n => !/^(birthday|wedding|welcome)-/.test(n.id) && n.category !== 'Birthday' && n.category !== 'Wedding Anniversary')
      .map(n => entry(`/news/${encodeURIComponent(n.id)}`, n.date));
    return `<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${[entry('/'), entry('/news'), ...articles].join('')}</urlset>`;
  }

  /**
   * The link shared on WhatsApp. WhatsApp reads the headline and picture from this page (it cannot run the website),
   * and a person who opens it is sent straight on to the article.
   */
  @Public() @Get('share/news/:id') @Header('Content-Type', 'text/html; charset=utf-8')
  async share(@Param('id') id: string) {
    const [row] = await this.db.query<{ data: any[] }>(`select data from documents where key = 'news'`);
    const article = row?.data.find(n => n.id === id);
    const { siteUrl, publicUrl } = config();
    const page = article ? `${siteUrl}/news/${encodeURIComponent(article.id)}` : siteUrl;
    const picture = !article?.image || /^data:/.test(article.image) ? '' : new URL(article.image, `${siteUrl}/`).href;
    const text = String(article?.body ?? '').replace(/\s+/g, ' ').trim();
    const tags = {
      'og:type': 'article', 'og:site_name': 'Sri Raj Lingeshwarar Aalayam', 'og:title': article?.title ?? 'Sri Raj Lingeshwarar Aalayam',
      'og:description': text.length > 160 ? `${text.slice(0, 157)}...` : text, 'og:url': `${publicUrl}/api/share/news/${encodeURIComponent(id)}`,
      ...(picture ? { 'og:image': picture } : {}),
    };
    const safe = (v: string) => String(v).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
    return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${safe(tags['og:title'])}</title>
${Object.entries(tags).map(([k, v]) => `<meta property="${k}" content="${safe(v)}">`).join('\n')}
<meta http-equiv="refresh" content="0; url=${safe(page)}"></head>
<body><p><a href="${safe(page)}">Read the article</a></p></body></html>`;
  }

  /** Readers of each article: a number only, nothing about who read it. */
  @Public() @Get('public/news/views')
  async views() {
    return Object.fromEntries((await this.db.query<{ id: string; views: number }>('select id, views from article_views')).map(r => [r.id, r.views]));
  }

  /** For the admin: readers, and every time the article was opened, so repeat visits can be told apart. */
  @Get('news/reads')
  async reads() {
    return Object.fromEntries((await this.db.query<{ id: string; views: number; opens: number }>('select id, views, opens from article_views'))
      .map(r => [r.id, { views: r.views, opens: r.opens }]));
  }

  /** An article was opened. "first" is true the first time a browser opens it: that one is a new reader. */
  @Public() @Throttle({ default: { limit: 30, ttl: 60_000 } }) @Post('public/news/:id/view') @HttpCode(200)
  async view(@Param('id') id: string, @Body() body: { first?: unknown }) {
    const [news] = await this.db.query<{ data: any[] }>(`select data from documents where key = 'news'`);
    if (!news?.data.some(n => n.id === id)) throw new NotFoundException();
    const [row] = await this.db.query<{ views: number }>(`insert into article_views values ($1, $2, 1)
      on conflict (id) do update set views = article_views.views + excluded.views, opens = article_views.opens + 1 returning views`, [id, body?.first === true ? 1 : 0]);
    await this.db.query(`insert into site_visits (day, readers, reads) values ((now() at time zone 'Asia/Kolkata')::date, $1, 1)
      on conflict (day) do update set readers = site_visits.readers + excluded.readers, reads = site_visits.reads + 1`, [body?.first === true ? 1 : 0]);
    return { views: row.views };
  }

  /** The website was opened. "first" is true the first time a browser opens it that day: that one is a new visitor. */
  @Public() @Throttle({ default: { limit: 30, ttl: 60_000 } }) @Post('public/visit') @HttpCode(200)
  async visit(@Body() body: { first?: unknown }) {
    await this.db.query(`insert into site_visits (day, visitors, visits) values ((now() at time zone 'Asia/Kolkata')::date, $1, 1)
      on conflict (day) do update set visitors = site_visits.visitors + excluded.visitors, visits = site_visits.visits + 1`, [body?.first === true ? 1 : 0]);
    return { ok: true };
  }

  /** For the admin: the last year, day by day. */
  @Get('visits')
  async visits() {
    return this.db.query(`select to_char(day, 'YYYY-MM-DD') as day, visitors, visits, readers, reads from site_visits
      where day > (now() at time zone 'Asia/Kolkata')::date - 365 order by day`);
  }

  @Public() @Throttle({ default: { limit: 5, ttl: 60_000 } }) @Post('public/enquiries') @HttpCode(201)
  async enquiry(@Body() body: EnquiryDto) {
    const data = { ...body, email: body.email ?? '', id: newId('q'), date: new Date().toISOString().slice(0, 10) };
    await this.db.query('insert into enquiries (id, data) values ($1, $2)', [data.id, JSON.stringify(data)]);
    return { id: data.id };
  }

  @Public() @Throttle({ default: { limit: 5, ttl: 60_000 } }) @Post('public/newsletter') @HttpCode(201)
  async newsletter(@Body() body: NewsletterDto) {
    await this.db.query(`insert into documents values ('newsletter', jsonb_build_array($1::text))
      on conflict (key) do update set data = documents.data || excluded.data
      where jsonb_array_length(documents.data) < 10000 and not documents.data ? $1`, [body.email.toLowerCase()]);
    return { ok: true };
  }

  @Get('content/:key')
  async read(@Param('key') key: string) {
    const [row] = await this.db.query('select data from documents where key = $1', [this.known(key)]);
    if (!row) throw new NotFoundException();
    return row.data;
  }

  @Put('content/:key')
  async write(@CurrentUser() user: User, @Param('key') key: string, @Body() body: { data?: unknown }) {
    if (body?.data === undefined) throw new BadRequestException('Send { "data": ... }');
    await this.db.query('insert into documents values ($1, $2) on conflict (key) do update set data = excluded.data', [this.known(key), JSON.stringify(await this.files.extract(body.data))]);
    await audit(this.db.query, user.username, 'content', key);
    return { key };
  }

  private known(key: string): string {
    if (!DOCUMENTS.includes(key)) throw new NotFoundException();
    return key;
  }

  /** Brings in the backup file downloaded from the app. Only into an empty database, so nothing is ever overwritten. */
  @FounderOnly() @Post('import') @HttpCode(201)
  async import(@CurrentUser() user: User, @Body() file: any) {
    const raw = file?.app === 'temple-backup' ? file.state : null;
    const lists = ['funds', 'families', 'events', 'donations', 'expenses', 'enquiries'];
    if (!raw || lists.some(k => !Array.isArray(raw[k]))) throw new BadRequestException('This is not a temple backup file');
    const s = await this.files.extract(raw);
    return this.db.tx(async query => {
      await query('select pg_advisory_xact_lock(2)');
      const [used] = await query('select exists(select 1 from donations) or exists(select 1 from families) as used');
      if (used.used) throw new ConflictException('The database already has records');
      // the standing funds are already there: the backup's goals, balances and order replace them
      for (const [at, f] of s.funds.entries()) await query(
        `insert into funds (id, name_en, name_ta, description, goal, opening, transfers_in, transfers_out, image, position) values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)
         on conflict (id) do update set name_en = $2, name_ta = $3, description = $4, goal = $5, opening = $6, transfers_in = $7, transfers_out = $8, image = $9, position = $10`,
        [f.id, f.nameEn, f.nameTa ?? '', f.description ?? '', f.goal ?? 0, f.opening ?? 0, f.transfersIn ?? 0, f.transfersOut ?? 0, f.image ?? '', at + 1]);
      await query(`select setval(pg_get_serial_sequence('funds', 'position'), (select max(position) from funds))`);
      for (const f of s.families) await query('insert into families (id, data) values ($1, $2)', [f.id, JSON.stringify(f)]);
      for (const e of s.events) await query('insert into events values ($1, $2)', [e.id, JSON.stringify(e)]);
      for (const d of s.donations) await query(
        `insert into donations (id, receipt_no, date, fund_id, donor_name, family, mobile, amount, method, status, reference, source, event_id, pooja, pooja_date, void_kind, voided_on, replaced_by, created_by, tax)
         values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20)`,
        [d.id, d.receiptNo ?? '', d.date, d.fundId, d.donorName, d.family ?? '', d.mobile ?? '', d.amount, d.method, d.status, d.reference ?? '', d.source,
          d.eventId ?? null, d.pooja ?? null, d.poojaDate || null, d.voidKind ?? null, d.voidedOn || null, d.replacedBy ?? null, user.username, d.tax ? JSON.stringify(d.tax) : null]);
      for (const e of s.expenses) await query('insert into expenses values ($1,$2,$3,$4,$5,$6,$7,$8,$9)',
        [e.id, e.date, e.category, e.amount, e.fundId, e.method ?? null, e.note ?? null, e.status, e.createdBy ?? user.username]);
      for (const q of s.enquiries) await query('insert into enquiries (id, data) values ($1, $2)', [q.id, JSON.stringify(q)]);
      for (const key of DOCUMENTS) if (s[key] !== undefined) await query('insert into documents values ($1, $2) on conflict (key) do update set data = excluded.data', [key, JSON.stringify(s[key])]);
      // new receipt numbers continue after the highest one brought in
      for (const d of s.donations) {
        const m = /^RC-(\d{4})-(\d+)$/.exec(d.receiptNo ?? '');
        if (m) await query('insert into counters values ($1, $2) on conflict (name) do update set value = greatest(counters.value, excluded.value)', [`receipt-${m[1]}`, Number(m[2])]);
      }
      await audit(query, user.username, 'import', `${s.families.length} donors, ${s.donations.length} payments`);
      return { families: s.families.length, donations: s.donations.length, expenses: s.expenses.length, events: s.events.length };
    });
  }
}

@Module({ controllers: [ContentController] })
export class ContentModule {}
