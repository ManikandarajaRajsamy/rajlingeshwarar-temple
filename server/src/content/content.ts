import { BadRequestException, Body, ConflictException, Controller, Get, HttpCode, Module, NotFoundException, Param, Post, Put } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { IsEmail, IsOptional, IsString, MaxLength, MinLength } from 'class-validator';
import { CurrentUser, FounderOnly, Public, User, audit, newId } from '../common/common';
import { Db } from '../db/db.service';
import { Files } from '../files/files';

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
const PUBLIC_FAMILY = ['id', 'name', 'member', 'kind', 'place', 'photo', 'headPhoto', 'dedication', 'fundId'];

@Controller()
export class ContentController {
  constructor(private readonly db: Db, private readonly files: Files) {}

  @Public() @Get('public/site')
  async site() {
    const docs = Object.fromEntries((await this.db.query<{ key: string; data: any }>('select key, data from documents')).map(r => [r.key, r.data]));
    const families = (await this.db.query<{ data: any }>(`select data from families where data->>'consent' = 'true' order by created_at desc`)).map(r => r.data);
    const events = (await this.db.query<{ data: any }>(`select data from events where data->>'status' = 'Published' order by data->>'date'`)).map(r => r.data);
    const listed = new Set(families.map(f => f.id));
    return {
      ...Object.fromEntries(PUBLIC_DOCUMENTS.filter(k => docs[k] !== undefined).map(k => [k, docs[k]])),
      funds: await this.db.query(`select id, name_en as "nameEn", name_ta as "nameTa", description, image from funds order by position`),
      trustees: (docs['trustees'] ?? []).filter((t: any) => t.status === 'Approved'),
      families: families.map(f => ({
        ...Object.fromEntries(PUBLIC_FAMILY.filter(k => f[k] !== undefined).map(k => [k, f[k]])),
        people: (f.people ?? []).map((p: any) => ({ name: p.name, relation: p.relation, photo: p.photo })),
        // month and day only, never the year of birth; a number only where one was entered for the wishes
        celebrations: (f.celebrations ?? []).map((c: any) => ({ who: c.who, kind: c.kind, md: c.md, ...(c.phone ? { phone: c.phone } : {}) })),
      })),
      // a booking is named only when that donor agreed to be listed
      events: events.map(e => ({ ...e, sponsorIds: (e.sponsorIds ?? []).filter((s: string) => listed.has(s.split('#')[0])) })),
    };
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
        `insert into donations (id, receipt_no, date, fund_id, donor_name, family, mobile, amount, method, status, reference, source, event_id, pooja, pooja_date, void_kind, voided_on, replaced_by, created_by)
         values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19)`,
        [d.id, d.receiptNo ?? '', d.date, d.fundId, d.donorName, d.family ?? '', d.mobile ?? '', d.amount, d.method, d.status, d.reference ?? '', d.source,
          d.eventId ?? null, d.pooja ?? null, d.poojaDate || null, d.voidKind ?? null, d.voidedOn || null, d.replacedBy ?? null, user.username]);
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
