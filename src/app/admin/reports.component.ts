import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { FinanceService } from '../core/finance.service';
import { Donation, EVENT_FUND_ID, Expense, POOJA_FUND_ID } from '../core/models';
import { StoreService } from '../core/store.service';
import { sumBy, todayIso } from '../core/utils';
import { InrPipe, ShortDatePipe } from '../shared/format.pipes';

type Period = 'month' | 'last' | 'year' | 'all' | 'custom';
const PAGE = 10;
const iso = (y: number, m: number, d: number) => new Date(Date.UTC(y, m, d)).toISOString().slice(0, 10);

/** First and last day of a ready-made period; an empty string means no limit. The year runs April to March. */
function rangeOf(period: Period): [string, string] {
  const [y, m] = todayIso().split('-').map(Number);
  const month = m - 1, fy = month >= 3 ? y : y - 1;
  if (period === 'month') return [iso(y, month, 1), iso(y, month + 1, 0)];
  if (period === 'last') return [iso(y, month - 1, 1), iso(y, month, 0)];
  if (period === 'year') return [iso(fy, 3, 1), iso(fy + 1, 2, 31)];
  return ['', ''];
}

@Component({
  selector: 'app-reports',
  imports: [InrPipe, ShortDatePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="pagebar">
      <h2>Reports <span class="ta">அறிக்கைகள்</span></h2>
      <button type="button" class="btn btn-maroon btn-sm" [disabled]="!count()" (click)="exportCsv()">Export {{ tab() === 'in' ? 'receipts' : 'expenses' }} (CSV)</button>
    </div>

    <div class="panel rp-filters">
      <div class="rp-seg" role="group" aria-label="Period">
        @for (p of periods; track p.id) { <button type="button" [class.on]="period() === p.id" [attr.aria-pressed]="period() === p.id" (click)="pick(p.id)">{{ p.label }}</button> }
      </div>
      <label>From <input type="date" [value]="start()" [max]="end()" (input)="custom('start', $any($event.target).value)" /></label>
      <label>To <input type="date" [value]="end()" [min]="start()" (input)="custom('end', $any($event.target).value)" /></label>
      <label>Fund
        <select (change)="fundId.set($any($event.target).value); page.set(0)">
          <option value="" [selected]="!fundId()">All funds</option>
          @for (s of finance.fundSummaries(); track s.fund.id) { <option [value]="s.fund.id" [selected]="fundId() === s.fund.id">{{ s.fund.nameEn }}</option> }
        </select>
      </label>
    </div>

    <div class="rp-tiles">
      <div class="panel"><small>Collected</small><b>{{ collected() | inr }}</b><span>{{ receipts().length }} receipts · Cash {{ cash() | inr }} · UPI {{ collected() - cash() | inr }}</span></div>
      <div class="panel"><small>Spent</small><b>{{ spent() | inr }}</b><span>{{ expenses().length }} expenses</span></div>
      <div class="panel"><small>Net for this period</small><b [class.minus]="collected() < spent()">{{ collected() - spent() | inr }}</b><span>Collected less spent, without opening balances</span></div>
    </div>

    <div class="rp-split">
      <section class="panel">
        <h3>By fund</h3>
        <table class="rp-funds">
          <thead><tr><th>Fund</th><th class="num">Collected</th><th class="num">Spent</th><th class="num">Net</th></tr></thead>
          <tbody>
            @for (f of byFund(); track f.id) {
              <tr><td>{{ f.name }}</td><td class="num">{{ f.in | inr }}</td><td class="num">{{ f.out | inr }}</td><td class="num net" [class.minus]="f.in < f.out">{{ f.in - f.out | inr }}</td></tr>
            } @empty { <tr><td colspan="4" class="muted">Nothing in this period.</td></tr> }
          </tbody>
        </table>
      </section>
      <section class="panel">
        <h3>Where it came from</h3>
        <ul class="rp-bars">
          @for (k of byKind(); track k.label) {
            <li><div><span>{{ k.label }} <small>{{ k.count }}</small></span><b>{{ k.total | inr }}</b></div>
              <i aria-hidden="true"><i [style.width.%]="k.share"></i></i></li>
          }
        </ul>
      </section>
    </div>

    <section class="panel">
      <div class="rp-head">
        <div class="rp-seg" role="group" aria-label="List">
          <button type="button" [class.on]="tab() === 'in'" [attr.aria-pressed]="tab() === 'in'" (click)="show('in')">Receipts {{ receipts().length }}</button>
          <button type="button" [class.on]="tab() === 'out'" [attr.aria-pressed]="tab() === 'out'" (click)="show('out')">Expenses {{ expenses().length }}</button>
        </div>
        <span>Total <b>{{ (tab() === 'in' ? collected() : spent()) | inr }}</b></span>
      </div>
      <div class="tw">
        <table class="rp-list">
          @if (tab() === 'in') {
            <thead><tr><th>Date</th><th>Receipt</th><th>Family / donor</th><th>Fund</th><th>Mode</th><th class="num">Amount</th></tr></thead>
            <tbody>
              @for (d of receiptPage(); track d.id) {
                <tr><td>{{ d.date | shortDate }}</td><td>{{ d.receiptNo }}</td><td><b>{{ finance.donorLabel(d) }}</b></td><td>{{ finance.fundName(d.fundId) }}</td><td>{{ d.method }}</td><td class="num">{{ d.amount | inr }}</td></tr>
              } @empty { <tr><td colspan="6" class="muted">No receipts for these filters.</td></tr> }
            </tbody>
          } @else {
            <thead><tr><th>Date</th><th>Category</th><th>Fund</th><th>Mode</th><th class="num">Amount</th></tr></thead>
            <tbody>
              @for (e of expensePage(); track e.id) {
                <tr><td>{{ e.date | shortDate }}</td><td><b>{{ e.category }}</b></td><td>{{ finance.fundName(e.fundId) }}</td><td>{{ e.method || '—' }}</td><td class="num">{{ e.amount | inr }}</td></tr>
              } @empty { <tr><td colspan="5" class="muted">No expenses for these filters.</td></tr> }
            </tbody>
          }
        </table>
      </div>
      @if (pages() > 1) {
        <div class="rp-pages">
          <span>{{ page() * size + 1 }}–{{ last() }} of {{ count() }}</span>
          <button type="button" [disabled]="page() === 0" (click)="page.set(page() - 1)">Previous</button>
          <button type="button" [disabled]="page() >= pages() - 1" (click)="page.set(page() + 1)">Next</button>
        </div>
      }
    </section>`,
})
export class ReportsComponent {
  protected readonly finance = inject(FinanceService);
  private readonly store = inject(StoreService);

  protected readonly periods: { id: Period; label: string }[] = [
    { id: 'month', label: 'This month' }, { id: 'last', label: 'Last month' }, { id: 'year', label: 'This financial year' }, { id: 'all', label: 'All time' },
  ];
  protected readonly size = PAGE;
  protected readonly period = signal<Period>('year');
  protected readonly start = signal(rangeOf('year')[0]);
  protected readonly end = signal(rangeOf('year')[1]);
  protected readonly fundId = signal('');
  protected readonly tab = signal<'in' | 'out'>('in');
  protected readonly page = signal(0);

  private inRange = (date: string, fundId: string) =>
    (!this.fundId() || fundId === this.fundId()) && (!this.start() || date >= this.start()) && (!this.end() || date <= this.end());

  /** Newest first. */
  protected readonly receipts = computed<Donation[]>(() =>
    this.finance.registered().filter(d => this.inRange(d.date, d.fundId)).sort((a, b) => b.date.localeCompare(a.date) || b.receiptNo.localeCompare(a.receiptNo)));
  protected readonly expenses = computed<Expense[]>(() =>
    this.finance.expenses().filter(e => e.status !== 'Rejected' && this.inRange(e.date, e.fundId)).sort((a, b) => b.date.localeCompare(a.date)));

  protected readonly collected = computed(() => sumBy(this.receipts(), d => d.amount));
  protected readonly cash = computed(() => sumBy(this.receipts().filter(d => d.method === 'Cash'), d => d.amount));
  protected readonly spent = computed(() => sumBy(this.expenses(), e => e.amount));

  protected readonly byFund = computed(() => this.finance.fundSummaries()
    .map(({ fund }) => ({
      id: fund.id, name: fund.nameEn,
      in: sumBy(this.receipts().filter(d => d.fundId === fund.id), d => d.amount),
      out: sumBy(this.expenses().filter(e => e.fundId === fund.id), e => e.amount),
    }))
    .filter(f => f.in || f.out));

  protected readonly byKind = computed(() => {
    const kind = (d: Donation) => d.fundId === EVENT_FUND_ID ? 'Event bookings' : d.fundId === POOJA_FUND_ID ? 'Pooja bookings' : 'Donations';
    return ['Donations', 'Event bookings', 'Pooja bookings'].map(label => {
      const list = this.receipts().filter(d => kind(d) === label), total = sumBy(list, d => d.amount);
      return { label, total, count: list.length, share: this.collected() ? (total / this.collected()) * 100 : 0 };
    });
  });

  protected readonly count = computed(() => this.tab() === 'in' ? this.receipts().length : this.expenses().length);
  protected readonly pages = computed(() => Math.max(1, Math.ceil(this.count() / PAGE)));
  protected readonly last = computed(() => Math.min(this.count(), (this.page() + 1) * PAGE));
  protected readonly receiptPage = computed(() => this.receipts().slice(this.page() * PAGE, (this.page() + 1) * PAGE));
  protected readonly expensePage = computed(() => this.expenses().slice(this.page() * PAGE, (this.page() + 1) * PAGE));

  protected pick(period: Period): void {
    const [from, to] = rangeOf(period);
    this.period.set(period);
    this.start.set(from);
    this.end.set(to);
    this.page.set(0);
  }

  protected custom(side: 'start' | 'end', value: string): void {
    (side === 'start' ? this.start : this.end).set(value);
    this.period.set('custom');
    this.page.set(0);
  }

  protected show(tab: 'in' | 'out'): void {
    this.tab.set(tab);
    this.page.set(0);
  }

  protected exportCsv(): void {
    const cell = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const rows = this.tab() === 'in'
      ? [['Receipt', 'Date', 'Family/Donor', 'Fund', 'Mode', 'Amount'], ...this.receipts().map(d => [d.receiptNo, d.date, this.finance.donorLabel(d), this.finance.fundName(d.fundId), d.method, d.amount])]
      : [['Date', 'Category', 'Fund', 'Mode', 'Amount'], ...this.expenses().map(e => [e.date, e.category, this.finance.fundName(e.fundId), e.method ?? '', e.amount])];
    const link = document.createElement('a');
    link.href = URL.createObjectURL(new Blob(['\ufeff' + rows.map(r => r.map(cell).join(',')).join('\r\n')], { type: 'text/csv' }));
    link.download = this.tab() === 'in' ? 'receipts.csv' : 'expenses.csv';
    link.click();
    URL.revokeObjectURL(link.href);
    this.store.log('export-csv', `${rows.length - 1} rows`);
  }
}
