import { Controller, Get, Module, NotFoundException, Param } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { Public } from '../common/common';
import { Db } from '../db/db.service';
import { readLinkToken } from './link';
import { userLock } from './pdf-lock';

/** Dial codes, longest first, so the donor's password is the number without its country code. */
const DIAL = ['971', '974', '965', '968', '973', '966', '60', '65', '94', '91', '44', '61', '64', '49', '33', '1'];

export function pdfPassword(mobile: string): string {
  const digits = mobile.replace(/\D/g, '');
  if (!mobile.trim().startsWith('+')) return digits;
  const code = DIAL.find(d => digits.startsWith(d));
  return code ? digits.slice(code.length) : digits;
}

/** What the link sent to a donor opens. The link is signed by the server, so it cannot be made up or altered. */
@Controller('public/receipts')
export class ReceiptsController {
  constructor(private readonly db: Db) {}

  @Public() @Throttle({ default: { limit: 30, ttl: 60_000 } }) @Get(':token')
  async receipt(@Param('token') token: string) {
    const receiptNo = readLinkToken(token);
    if (!receiptNo) throw new NotFoundException();
    const rows = await this.db.query(
      `select d.date, d.donor_name as "donorName", d.family, d.mobile, d.amount, d.method, d.reference, d.status, d.source,
         d.event_id as "eventId", d.pooja, d.pooja_date as "poojaDate", d.tax, f.name_en as "fundName"
       from donations d join funds f on f.id = d.fund_id where d.receipt_no = $1 order by d.created_at, d.id`, [receiptNo]);
    if (!rows.length) throw new NotFoundException();
    const lines = rows.filter(r => r.status === 'Registered');
    if (!lines.length) return { cancelled: true, lines: [] };
    // the donor's own number: the person's record first, then the one saved with the payment, then the family's
    const [family] = await this.db.query<{ data: any }>(`select data from families where lower(data->>'name') = lower($1) limit 1`, [lines[0].family]);
    const person = family?.data.people?.find((p: any) => p.name?.trim() === lines[0].donorName);
    const mobile: string = person?.mobile || lines.find(l => l.mobile)?.mobile || family?.data.mobile || '';
    const password = pdfPassword(mobile);
    const head: string = family?.data.member?.trim() ?? '';
    return {
      cancelled: false,
      lock: password ? await userLock(password) : '',
      lines: lines.map(({ mobile: _, ...l }, n) => ({
        ...Object.fromEntries(Object.entries(l).filter(([, v]) => v !== null)),
        ...(head && l.donorName === l.family ? { donorName: head } : {}),
        // anyone holding the link reads this, so only the end of the PAN is shown
        ...(l.tax ? { tax: { ...l.tax, pan: `XXXXX${l.tax.pan.slice(5)}` } } : {}),
        id: `l${n}`, receiptNo, mobile: '', fundId: '', reference: l.reference || '—', eventId: l.eventId ? 'link' : undefined,
      })),
    };
  }
}

@Module({ controllers: [ReceiptsController] })
export class ReceiptsModule {}
