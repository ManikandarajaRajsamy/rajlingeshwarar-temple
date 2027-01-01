import { BadRequestException, Body, Controller, Get, HttpCode, Module, NotFoundException, Param, Post, Query as Qs } from '@nestjs/common';
import { Type } from 'class-transformer';
import { ArrayMaxSize, ArrayMinSize, IsArray, IsIn, IsInt, IsNumber, IsOptional, IsString, Matches, Max, MaxLength, Min, MinLength, ValidateNested } from 'class-validator';
import { CurrentUser, User, audit, newId } from '../common/common';
import { Db, Query } from '../db/db.service';
import { linkToken } from '../receipts/link';

const DAY = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;
export const POOJA_FUND = 'f-pooja', EVENT_FUND = 'f-event';

class Line {
  @Matches(DAY) date: string;
  @IsString() @MaxLength(60) fundId: string;
  @IsNumber({ maxDecimalPlaces: 2 }) @Min(1) @Max(100_000_000) amount: number;
  @IsOptional() @IsString() @MaxLength(60) eventId?: string;
  @IsOptional() @IsString() @MaxLength(200) pooja?: string;
  @IsOptional() @Matches(DAY) poojaDate?: string;
}
class Tax {
  @IsString() @MinLength(1) @MaxLength(120) name: string;
  @Matches(/^[A-Z]{5}\d{4}[A-Z]$/, { message: 'Check the PAN' }) pan: string;
  @IsString() @MinLength(5) @MaxLength(300) address: string;
}
/** One receipt: who paid, how, and what for. Several poojas booked together are several lines. */
class ReceiptDto {
  @IsString() @MinLength(1) @MaxLength(120) donorName: string;
  @IsOptional() @IsString() @MaxLength(120) family?: string;
  @IsOptional() @IsString() @MaxLength(20) mobile?: string;
  @IsIn(['Cash', 'UPI']) method: 'Cash' | 'UPI';
  @IsOptional() @IsString() @MaxLength(80) reference?: string;
  @IsOptional() @ValidateNested() @Type(() => Tax) tax?: Tax;
  @IsArray() @ArrayMinSize(1) @ArrayMaxSize(30) @ValidateNested({ each: true }) @Type(() => Line) lines: Line[];
}
class FixedLine {
  @IsString() @MaxLength(60) id: string;
  @Matches(DAY) date: string;
  @IsString() @MaxLength(60) fundId: string;
  @IsNumber({ maxDecimalPlaces: 2 }) @Min(1) @Max(100_000_000) amount: number;
  @IsOptional() @Matches(DAY) poojaDate?: string;
}
/** Every detail of a saved receipt as it should read. */
class CorrectDto {
  @IsString() @MinLength(1) @MaxLength(120) donorName: string;
  @IsString() @MinLength(1) @MaxLength(120) family: string;
  @IsOptional() @IsString() @MaxLength(20) mobile?: string;
  @IsIn(['Cash', 'UPI']) method: 'Cash' | 'UPI';
  @IsOptional() @IsString() @MaxLength(80) reference?: string;
  @IsOptional() @ValidateNested() @Type(() => Tax) tax?: Tax;
  @IsArray() @ArrayMinSize(1) @ArrayMaxSize(30) @ValidateNested({ each: true }) @Type(() => FixedLine) lines: FixedLine[];
}
class ListDto {
  @IsOptional() @Matches(DAY) from?: string;
  @IsOptional() @Matches(DAY) to?: string;
  @IsOptional() @IsString() fundId?: string;
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) page?: number;
}
class ExpenseDto {
  @Matches(DAY) date: string;
  @IsString() @MinLength(1) @MaxLength(80) category: string;
  @IsNumber({ maxDecimalPlaces: 2 }) @Min(1) @Max(100_000_000) amount: number;
  @IsString() fundId: string;
  @IsOptional() @IsString() @MaxLength(30) method?: string;
  @IsOptional() @IsString() @MaxLength(300) note?: string;
}

export const DONATION = `id, receipt_no as "receiptNo", date, fund_id as "fundId", donor_name as "donorName", family, mobile, amount, method, status, reference, source,
  event_id as "eventId", pooja, pooja_date as "poojaDate", void_kind as "voidKind", voided_on as "voidedOn", replaced_by as "replacedBy", tax`;
const PAGE = 100;

/** A payment as the web app knows it: no empty columns, with the code for its receipt link. */
export const donationRow = (row: Record<string, any>) => ({
  ...Object.fromEntries(Object.entries(row).filter(([, v]) => v !== null)),
  reference: row.reference || '—', linkToken: row.receiptNo ? linkToken(row.receiptNo) : undefined,
});

/** The next number of this year; the row lock makes two people saving at once get different numbers, with no gaps. */
async function nextReceiptNo(query: Query): Promise<string> {
  const year = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' }).slice(0, 4);
  const [row] = await query<{ value: number }>(
    'insert into counters values ($1, 1) on conflict (name) do update set value = counters.value + 1 returning value', [`receipt-${year}`]);
  return `RC-${year}-${String(row.value).padStart(4, '0')}`;
}

class MoveDto {
  @IsString() @Matches(/^[\w.-]{1,80}$/) eventId: string;
}

@Controller()
export class FinanceController {
  constructor(private readonly db: Db) {}

  @Get('funds')
  funds() {
    return this.db.query(`select f.id, f.name_en as "nameEn", f.name_ta as "nameTa", f.description, f.goal, f.opening, f.image,
        coalesce(d.total, 0) as collections, coalesce(e.total, 0) as spent,
        f.opening + coalesce(d.total, 0) + f.transfers_in - coalesce(e.total, 0) - f.transfers_out as balance
      from funds f
      left join (select fund_id, sum(amount) total from donations where status = 'Registered' group by fund_id) d on d.fund_id = f.id
      left join (select fund_id, sum(amount) total from expenses where status <> 'Rejected' group by fund_id) e on e.fund_id = f.id
      order by f.position`);
  }

  @Get('donations')
  async donations(@Qs() q: ListDto) {
    const params = [q.from ?? null, q.to ?? null, q.fundId ?? null];
    const where = 'where ($1::date is null or date >= $1) and ($2::date is null or date <= $2) and ($3::text is null or fund_id = $3)';
    const [sum] = await this.db.query<{ count: number; total: number }>(`select count(*)::int as count, coalesce(sum(amount) filter (where status = 'Registered'), 0) as total from donations ${where}`, params);
    const items = await this.db.query(`select ${DONATION} from donations ${where} order by date desc, created_at desc limit ${PAGE} offset $4`, [...params, ((q.page ?? 1) - 1) * PAGE]);
    return { ...sum, pageSize: PAGE, items };
  }

  /** Records money received. There is deliberately no way to edit or delete it afterwards. */
  @Post('receipts')
  receipt(@CurrentUser() user: User, @Body() body: ReceiptDto) {
    return this.db.tx(async query => {
      const funds = new Set((await query<{ id: string }>('select id from funds')).map(f => f.id));
      if (body.lines.some(l => !funds.has(l.fundId))) throw new BadRequestException('Unknown fund');
      const receiptNo = await nextReceiptNo(query);
      const items = [];
      for (const l of body.lines) {
        const [row] = await query(
          `insert into donations (id, receipt_no, date, fund_id, donor_name, family, mobile, amount, method, status, reference, source, event_id, pooja, pooja_date, created_by, tax)
           values ($1,$2,$3,$4,$5,$6,$7,$8,$9,'Registered',$10,$11,$12,$13,$14,$15,$16) returning ${DONATION}`,
          [newId('d'), receiptNo, l.date, l.fundId, body.donorName.trim(), body.family?.trim() || body.donorName.trim(), body.mobile ?? '', l.amount, body.method,
            body.reference ?? '', l.fundId === POOJA_FUND ? 'pooja' : 'manual', l.eventId ?? null, l.pooja ?? null, l.poojaDate ?? null, user.username, body.tax ? JSON.stringify(body.tax) : null]);
        items.push(donationRow(row));
      }
      await audit(query, user.username, 'receipt', `${receiptNo} ₹${body.lines.reduce((s, l) => s + l.amount, 0)}`);
      return { receiptNo, items };
    });
  }

  /** A paid receipt becomes a tax receipt, or its PAN details are corrected. The money itself cannot change. */
  @Post('receipts/:receiptNo/tax') @HttpCode(200)
  async tax(@CurrentUser() user: User, @Param('receiptNo') receiptNo: string, @Body() body: Tax) {
    const rows = await this.db.query(`update donations set tax = $2 where receipt_no = $1 and status = 'Registered' returning ${DONATION}`,
      [receiptNo, JSON.stringify({ name: body.name.trim(), pan: body.pan, address: body.address.trim() })]);
    if (!rows.length) throw new NotFoundException('No such receipt');
    await audit(this.db.query, user.username, 'tax-receipt', receiptNo);
    return { items: rows.map(donationRow) };
  }

  /**
   * Corrects a saved receipt. Mobile, UPI ID, pooja date and PAN details are changed where they are. A different name,
   * amount, date, fund or payment mode is never written over: the old receipt is marked Replaced and a new one issued.
   */
  @Post('receipts/:receiptNo/correct') @HttpCode(200)
  correct(@CurrentUser() user: User, @Param('receiptNo') receiptNo: string, @Body() body: CorrectDto) {
    return this.db.tx(async query => {
      const old = await query(`select ${DONATION} from donations where receipt_no = $1 and status = 'Registered' order by created_at, id for update`, [receiptNo]);
      if (!old.length) throw new NotFoundException('No such receipt');
      const next = new Map(body.lines.map(l => [l.id, l]));
      if (next.size !== old.length || old.some(o => !next.has(o.id))) throw new BadRequestException('The receipt has changed. Reload and try again.');
      const funds = new Set((await query<{ id: string }>('select id from funds')).map(f => f.id));
      for (const o of old) {
        const l = next.get(o.id)!;
        if (!funds.has(l.fundId)) throw new BadRequestException('Unknown fund');
        if ((o.source === 'pooja' || o.eventId) && l.fundId !== o.fundId) throw new BadRequestException('A booking stays in its booking fund');
        if (o.eventId && body.family.trim() !== o.family) throw new BadRequestException('An event booking stays with its family');
      }
      const donor = body.donorName.trim(), family = body.family.trim(), reference = body.method === 'UPI' ? body.reference?.trim() ?? '' : '';
      const tax = body.tax ? JSON.stringify({ name: body.tax.name.trim(), pan: body.tax.pan, address: body.tax.address.trim() }) : null;
      const replace = old.some(o => {
        const l = next.get(o.id)!;
        return donor !== o.donorName || family !== o.family || body.method !== o.method || l.date !== o.date || l.fundId !== o.fundId || Number(l.amount) !== Number(o.amount);
      });
      const number = replace ? await nextReceiptNo(query) : receiptNo;
      const items = [];
      for (const o of old) {
        const l = next.get(o.id)!, poojaDate = (o.source === 'pooja' && l.poojaDate) || o.poojaDate || null;
        if (replace) {
          const [gone] = await query(`update donations set status = 'Cancelled', void_kind = 'Replaced', voided_on = current_date, replaced_by = $2 where id = $1 returning ${DONATION}`, [o.id, number]);
          items.push(donationRow(gone));
          const [row] = await query(
            `insert into donations (id, receipt_no, date, fund_id, donor_name, family, mobile, amount, method, status, reference, source, event_id, pooja, pooja_date, created_by, tax)
             values ($1,$2,$3,$4,$5,$6,$7,$8,$9,'Registered',$10,$11,$12,$13,$14,$15,$16) returning ${DONATION}`,
            [newId('d'), number, l.date, l.fundId, donor, family, body.mobile ?? '', l.amount, body.method, reference, o.source, o.eventId ?? null, o.pooja ?? null, poojaDate, user.username, tax]);
          items.push(donationRow(row));
        } else {
          const [row] = await query(`update donations set mobile = $2, reference = $3, pooja_date = $4, tax = $5 where id = $1 returning ${DONATION}`,
            [o.id, body.mobile ?? '', reference, poojaDate, tax]);
          items.push(donationRow(row));
        }
      }
      const total = (list: { amount: number }[]) => list.reduce((sum, l) => sum + Number(l.amount), 0);
      await audit(query, user.username, 'correct-receipt', replace
        ? `${receiptNo} (${old[0].donorName}, ₹${total(old)}) replaced by ${number} (${donor}, ₹${total(body.lines)})`
        : `${receiptNo} details updated`);
      return { receiptNo: number, items };
    });
  }

  /** A receipt entered by mistake leaves the totals. It is never erased: every line of it stays, marked deleted. */
  @Post('receipts/:receiptNo/delete') @HttpCode(200)
  remove(@CurrentUser() user: User, @Param('receiptNo') receiptNo: string) {
    return this.db.tx(async query => {
      const rows = await query(`update donations set status = 'Cancelled', void_kind = 'Deleted', voided_on = current_date
        where receipt_no = $1 and status = 'Registered' returning ${DONATION}`, [receiptNo]);
      if (!rows.length) throw new NotFoundException('No active receipt with this number');
      await audit(query, user.username, 'delete-receipt', `${receiptNo} ₹${rows.reduce((sum, r) => sum + Number(r.amount), 0)}`);
      return { items: rows.map(donationRow) };
    });
  }

  /** A pooja booking can be cancelled, and an event payment entered by mistake deleted; both stay in the records, marked. */
  @Post('donations/:id/cancel') @HttpCode(200)
  cancel(@CurrentUser() user: User, @Param('id') id: string) {
    return this.db.tx(async query => {
      const [row] = await query(`update donations set status = 'Cancelled', voided_on = current_date,
        void_kind = case when event_id is null then void_kind else 'Deleted' end
        where id = $1 and (source = 'pooja' or event_id is not null) and status = 'Registered' returning ${DONATION}`, [id]);
      if (!row) throw new NotFoundException('No active pooja booking or event payment with this id');
      await audit(query, user.username, row.eventId ? 'delete-payment' : 'cancel-booking', `${row.receiptNo} ₹${row.amount}`);
      return donationRow(row);
    });
  }

  /**
   * An event payment entered on the wrong pooja is moved to the right one, with the booking. Only which pooja it is
   * for changes: the money, donor, date and receipt number stay as recorded.
   */
  @Post('donations/:id/move') @HttpCode(200)
  move(@CurrentUser() user: User, @Param('id') id: string, @Body() body: MoveDto) {
    return this.db.tx(async query => {
      const [paid] = await query(`select event_id, family, receipt_no, pooja from donations where id = $1 and event_id is not null and status = 'Registered' for update`, [id]);
      if (!paid) throw new NotFoundException('No active event payment with this id');
      if (paid.event_id === body.eventId) throw new BadRequestException('The payment is already on this pooja');
      const load = async (eventId: string) => (await query('select data from events where id = $1 for update', [eventId]))[0]?.data;
      const save = (event: any) => query('update events set data = $2 where id = $1', [event.id, JSON.stringify(event)]);
      const to = await load(body.eventId), from = await load(paid.event_id);
      if (!to) throw new BadRequestException('That pooja no longer exists');

      const [family] = await query(`select id from families where data->>'name' = $1 limit 1`, [paid.family]);
      if (family) {
        const theirs = (s: string) => s.split('#')[0] === family.id;
        const booked: string[] = (from?.sponsorIds ?? []).filter(theirs);
        const already = (to.sponsorIds ?? []).some(theirs);
        // a booked family is shown on the website, which lists published poojas only
        await save({ ...to, status: 'Published', sponsorIds: already ? to.sponsorIds : [...(to.sponsorIds ?? []), ...(booked.length ? booked : [family.id])] });
        // the booking leaves the old pooja unless the family has another payment on it
        const more = await query(`select 1 from donations where event_id = $1 and family = $2 and status = 'Registered' and id <> $3 limit 1`, [paid.event_id, paid.family, id]);
        if (from && !more.length) await save({ ...from, sponsorIds: (from.sponsorIds ?? []).filter((s: string) => !theirs(s)) });
      }
      const [row] = await query(`update donations set event_id = $2, pooja = $3, pooja_date = $4 where id = $1 returning ${DONATION}`, [id, to.id, to.title, to.date]);
      await audit(query, user.username, 'move-payment', `${paid.receipt_no}: ${paid.pooja ?? paid.event_id} to ${to.title} ${to.date}`);
      return donationRow(row);
    });
  }

  @Get('expenses')
  expenses() {
    return this.db.query(`select id, date, category, amount, fund_id as "fundId", method, note, status, created_by as "createdBy" from expenses order by date desc`);
  }

  @Post('expenses')
  expense(@CurrentUser() user: User, @Body() e: ExpenseDto) {
    if (e.fundId === POOJA_FUND || e.fundId === EVENT_FUND) throw new BadRequestException('Booking money is not spent from the expense form');
    return this.db.tx(async query => {
      if (!(await query('select 1 from funds where id = $1', [e.fundId])).length) throw new BadRequestException('Unknown fund');
      const id = newId('x');
      await query('insert into expenses (id, date, category, amount, fund_id, method, note, created_by) values ($1,$2,$3,$4,$5,$6,$7,$8)',
        [id, e.date, e.category, e.amount, e.fundId, e.method ?? null, e.note ?? null, user.username]);
      await audit(query, user.username, 'expense', `₹${e.amount} ${e.category}`);
      return { id };
    });
  }
}

@Module({ controllers: [FinanceController] })
export class FinanceModule {}
