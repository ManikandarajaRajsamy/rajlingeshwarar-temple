import { BadRequestException, Body, Controller, Delete, Get, HttpCode, Module, NotFoundException, Param, Post } from '@nestjs/common';
import { CurrentUser, User, audit } from '../common/common';
import { DOCUMENTS } from '../content/content';
import { Db, Query } from '../db/db.service';
import { Files } from '../files/files';
import { EVENT_FUND, POOJA_FUND, donationRow, DONATION } from '../finance/finance';
import { writeTodaysGreetings } from '../content/celebrations';
import { celebrationsOf } from '../content/content';

type Row = Record<string, any>;
const ID = /^[\w.#-]{1,80}$/;
const DAY = /^\d{4}-\d{2}-\d{2}$/;
const fail = (what: string): never => { throw new BadRequestException(what); };

function records(value: unknown, what: string, text: string[]): Row[] {
  if (value === undefined) return [];
  if (!Array.isArray(value) || value.length > 5000) fail(`${what}: expected a list`);
  for (const r of value as Row[]) {
    if (!r || typeof r !== 'object' || typeof r.id !== 'string' || !ID.test(r.id)) fail(`${what}: bad id`);
    const missing = text.filter(k => typeof r[k] !== 'string' || !r[k].trim());
    if (missing.length) fail(`${what}: missing ${missing.join(', ')}`);
  }
  return value as Row[];
}
const money = (v: unknown, what: string): number => typeof v === 'number' && Number.isFinite(v) && v >= 0 && v <= 100_000_000 ? v : fail(`${what}: bad amount`);

/** The whole of the temple's records for the admin screens, and the saving of what changed on them. */
@Controller()
export class StateController {
  constructor(private readonly db: Db, private readonly files: Files) {}

  @Get('state')
  async state(@CurrentUser() user: User) {
    await writeTodaysGreetings(this.db, celebrationsOf).catch(e => console.error('greetings', e));
    const q = this.db.query;
    const docs = Object.fromEntries((await q<{ key: string; data: unknown }>('select key, data from documents')).map(r => [r.key, r.data]));
    const data = async (sql: string) => (await q<{ data: unknown }>(sql)).map(r => r.data);
    return {
      ...docs,
      funds: await q(`select id, name_en as "nameEn", name_ta as "nameTa", description, goal, opening, transfers_in as "transfersIn",
        transfers_out as "transfersOut", image from funds order by position`),
      families: await data('select data from families order by created_at'),
      events: await data(`select data from events order by data->>'date', id`),
      donations: (await q(`select ${DONATION} from donations order by date, created_at`)).map(donationRow),
      expenses: (await q(`select id, date, category, amount, fund_id as "fundId", method, note, status, created_by as "createdBy" from expenses order by date`))
        .map(e => ({ ...e, method: e.method ?? undefined, note: e.note ?? undefined })),
      enquiries: await data('select data from enquiries order by created_at desc'),
      newsletter: docs['newsletter'] ?? [],
      audit: user.role === 'founder' ? await q(`select to_char(at at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"') as time, username as user, action, detail from audit order by id desc limit 500`) : [],
    };
  }

  /** Removes a donor's record. Payments and receipts carry the name themselves and stay. */
  @Delete('families/:id')
  async removeFamily(@CurrentUser() user: User, @Param('id') id: string) {
    await this.db.tx(async query => {
      const [gone] = await query('delete from families where id = $1 returning data', [id]);
      if (!gone) throw new NotFoundException('This donor was already removed');
      await audit(query, user.username, 'delete-donor', gone.data.name);
    });
    return { ok: true };
  }

  /**
   * Saves what an admin screen changed: donors, events, funds, new expenses and page content.
   * Money received is not accepted here; it is recorded only through POST receipts.
   */
  @Post('sync') @HttpCode(200)
  async sync(@CurrentUser() user: User, @Body() body: any) {
    const families = records(body?.families, 'Donor', ['name']);
    const events = records(body?.events, 'Event', ['title', 'date', 'status']);
    const funds = records(body?.funds, 'Fund', ['nameEn']);
    const expenses = records(body?.expenses, 'Expense', ['date', 'category', 'fundId']);
    const removed: string[] = Array.isArray(body?.removedEvents) ? body.removedEvents.filter((id: unknown) => typeof id === 'string') : [];
    const documents = Object.entries(body?.documents ?? {});
    if (documents.some(([key]) => !DOCUMENTS.includes(key))) fail('Unknown page content');
    // pictures are saved as files first; only their addresses go into the database
    const saved = await this.files.extract({ families, documents });

    await this.db.tx(async query => {
      // held until the save is done, so two admins cannot add the same donor at the same moment
      if (saved.families.length) await query('lock table families in share row exclusive mode');
      for (const f of saved.families) {
        await this.refuseDuplicate(query, f);
        await this.upsert(query, 'families', f);
      }
      for (const e of events) await this.upsert(query, 'events', e);
      for (const id of removed) {
        if ((await query('select 1 from donations where event_id = $1 limit 1', [id])).length) fail('Money was received for this event, so it is kept');
        await query('delete from events where id = $1', [id]);
      }
      for (const f of funds) await query(
        `insert into funds (id, name_en, name_ta, description, goal, opening, image) values ($1,$2,$3,$4,$5,$6,$7)
         on conflict (id) do update set name_en = $2, name_ta = $3, description = $4, goal = $5, opening = $6`,
        [f.id, f.nameEn, f.nameTa ?? '', f.description ?? '', money(f.goal, 'Fund goal'), money(f.opening, 'Opening balance'), f.image ?? '']);
      for (const e of expenses) {
        if (e.fundId === POOJA_FUND || e.fundId === EVENT_FUND) fail('Booking money is not spent from the expense form');
        if (!DAY.test(e.date) || !money(e.amount, 'Expense')) fail('Expense: check the date and amount');
        if (!(await query('select 1 from funds where id = $1', [e.fundId])).length) fail('Unknown fund');
        // a recorded expense is never rewritten
        await query(`insert into expenses (id, date, category, amount, fund_id, method, note, created_by) values ($1,$2,$3,$4,$5,$6,$7,$8) on conflict (id) do nothing`,
          [e.id, e.date, e.category, e.amount, e.fundId, e.method ?? null, e.note ?? null, user.username]);
      }
      for (const [key, value] of saved.documents) await query('insert into documents values ($1, $2) on conflict (key) do update set data = excluded.data', [key, JSON.stringify(value)]);

      const changes = [
        ...families.map(f => `donor ${f.name}`), ...events.map(e => `event ${e.title}`), ...removed.map(id => `event removed ${id}`),
        ...funds.map(f => `fund ${f.nameEn}`), ...expenses.map(e => `expense ₹${e.amount} ${e.category}`), ...documents.map(([key]) => key),
      ];
      if (changes.length) await audit(query, user.username, 'save', changes.join(', ').slice(0, 500));
    });
    return { ok: true };
  }

  /** A new donor may not repeat one already saved: same mobile number, or same donor and head names. */
  private async refuseDuplicate(query: Query, f: Row) {
    if ((await query('select 1 from families where id = $1', [f.id])).length) return;
    const mobile = (v: unknown) => String(v ?? '').replace(/\D/g, '').slice(-10);
    const names = (r: Row) => [r.name, r.member || r.name].map(n => String(n ?? '').replace(/\s+/g, ' ').trim().toLowerCase()).join('|');
    const twin = (await query('select data from families') as { data: Row }[])
      .find(({ data }) => (mobile(f.mobile) && mobile(f.mobile) === mobile(data.mobile)) || names(data) === names(f));
    if (twin) fail(`Already a donor: ${twin.data.name}`);
  }

  private upsert(query: Query, table: 'families' | 'events', record: Row) {
    return query(`insert into ${table} (id, data) values ($1, $2) on conflict (id) do update set data = excluded.data`, [record.id, JSON.stringify(record)]);
  }
}

@Module({ controllers: [StateController] })
export class StateModule {}
