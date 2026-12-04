import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { FinanceService } from '../core/finance.service';
import { StoreService } from '../core/store.service';
import { sumBy } from '../core/utils';
import { InrPipe, ShortDatePipe } from '../shared/format.pipes';

@Component({
  selector: 'app-reports',
  imports: [InrPipe, ShortDatePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <h2>Reports</h2>
    <div class="panel">
      <div class="tools">
        <div class="f"><label for="rep-fund">Fund</label>
          <select id="rep-fund" #fund (change)="fundId.set(fund.value)"><option value="">All funds</option>@for (s of finance.fundSummaries(); track s.fund.id) { <option [value]="s.fund.id">{{ s.fund.nameEn }}</option> }</select></div>
        <div class="f"><label for="rep-from">From</label><input id="rep-from" type="date" #from (input)="start.set(from.value)" /></div>
        <div class="f"><label for="rep-to">To</label><input id="rep-to" type="date" #to (input)="end.set(to.value)" /></div>
        <button type="button" class="btn btn-gold btn-sm" (click)="exportCsv()">Export CSV</button>
      </div>
      <div class="cards">
        <div class="card stat"><small>Total collected</small><b>{{ totals().collected | inr }}</b><span>{{ rows().length }} receipts</span></div>
        <div class="card stat"><small>Approved expenses</small><b>{{ totals().expenses | inr }}</b><span>same filters</span></div>
        <div class="card stat"><small>Net</small><b>{{ totals().collected - totals().expenses | inr }}</b></div>
      </div>
      <div class="tw"><table>
        <thead><tr><th>Receipt</th><th>Date</th><th>Family / donor</th><th>Fund</th><th>Mode</th><th>Amount</th></tr></thead>
        <tbody>
          @for (d of rows(); track d.id) {
            <tr><td>{{ d.receiptNo }}</td><td>{{ d.date | shortDate }}</td><td>{{ d.family || d.donorName }}</td><td>{{ finance.fundName(d.fundId) }}</td><td>{{ d.method }}</td><td class="num">{{ d.amount | inr }}</td></tr>
          } @empty { <tr><td colspan="6" class="muted">No records for these filters.</td></tr> }
        </tbody>
      </table></div>
    </div>`,
})
export class ReportsComponent {
  protected readonly finance = inject(FinanceService);
  private readonly store = inject(StoreService);
  protected readonly fundId = signal('');
  protected readonly start = signal('');
  protected readonly end = signal('');

  private inRange = (date: string, fundId: string) =>
    (!this.fundId() || fundId === this.fundId()) && (!this.start() || date >= this.start()) && (!this.end() || date <= this.end());

  protected readonly rows = computed(() =>
    this.finance.registered().filter(d => this.inRange(d.date, d.fundId)).sort((a, b) => a.date.localeCompare(b.date)));

  protected readonly totals = computed(() => ({
    collected: sumBy(this.rows(), d => d.amount),
    expenses: sumBy(this.finance.expenses().filter(e => e.status === 'Approved' && this.inRange(e.date, e.fundId)), e => e.amount),
  }));

  protected exportCsv(): void {
    const cell = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const lines = ['Receipt,Date,Family/Donor,Fund,Mode,Amount', ...this.rows().map(d =>
      [d.receiptNo, d.date, d.family || d.donorName, this.finance.fundName(d.fundId), d.method, d.amount].map(cell).join(','))];
    const link = document.createElement('a');
    link.href = URL.createObjectURL(new Blob(['\ufeff' + lines.join('\r\n')], { type: 'text/csv' }));
    link.download = 'collections-demo.csv';
    link.click();
    URL.revokeObjectURL(link.href);
    this.store.log('export-csv', `${this.rows().length} rows`);
  }
}
