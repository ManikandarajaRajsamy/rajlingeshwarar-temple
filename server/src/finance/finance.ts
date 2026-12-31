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
/** One receipt: who paid, how, and what for. Several poojas booked together are several lines. */
class ReceiptDto {
  @IsString() @MinLength(1) @MaxLength(120) donorName: string;
  @IsOptional() @IsString() @MaxLength(120) family?: string;
  @IsOptional() @IsString() @MaxLength(20) mobile?: string;
  @IsIn(['Cash', 'UPI']) method: 'Cash' | 'UPI';
  @IsOptional() @IsString() @MaxLength(80) reference?: string;
  @IsArray() @ArrayMinSize(1) @ArrayMaxSize(30) @ValidateNested({ each: true }) @Type(() => Line) lines: Line[];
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
  event_id as "eventId", pooja, pooja_date as "poojaDate", void_kind as "voidKind", voided_on as "voidedOn", replaced_by as "replacedBy"`;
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
          `insert into donations (id, receipt_no, date, fund_id, donor_name, family, mobile, amount, method, status, reference, source, event_id, pooja, pooja_date, created_by)
           values ($1,$2,$3,$4,$5,$6,$7,$8,$9,'Registered',$10,$11,$12,$13,$14,$15) returning ${DONATION}`,
          [newId('d'), receiptNo, l.date, l.fundId, body.donorName.trim(), body.family?.trim() || body.donorName.trim(), body.mobile ?? '', l.amount, body.method,
            body.reference ?? '', l.fundId === POOJA_FUND ? 'pooja' : 'manual', l.eventId ?? null, l.pooja ?? null, l.poojaDate ?? null, user.username]);
        items.push(donationRow(row));
      }
      await audit(query, user.username, 'receipt', `${receiptNo} ₹${body.lines.reduce((s, l) => s + l.amount, 0)}`);
      return { receiptNo, items };
    });
  }

  /** Only a pooja booking can be cancelled; it stays in the records, marked. */
  @Post('donations/:id/cancel') @HttpCode(200)
  cancel(@CurrentUser() user: User, @Param('id') id: string) {
    return this.db.tx(async query => {
      const [row] = await query(`update donations set status = 'Cancelled', voided_on = current_date
        where id = $1 and source = 'pooja' and status = 'Registered' returning ${DONATION}`, [id]);
      if (!row) throw new NotFoundException('No active pooja booking with this id');
      await audit(query, user.username, 'cancel-booking', row.receiptNo);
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
