import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { FinanceService } from '../core/finance.service';
import { sumBy, todayIso } from '../core/utils';
import { InrPipe, ShortDatePipe } from '../shared/format.pipes';
import { ContentService } from '../core/content.service';


@Component({
  selector: 'app-dashboard',
  imports: [InrPipe, ShortDatePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <h2><span class="ta">முகப்பு</span>Dashboard</h2>
    <div class="cards">
      <div class="card stat"><small>Collections today</small><b>{{ stats().today | inr }}</b><span>{{ stats().todayCount }} registered</span></div>
      <div class="card stat"><small>Collections this month</small><b>{{ stats().month | inr }}</b><span>{{ stats().monthCount }} registered</span></div>
      <div class="card stat"><small>Pending donations</small><b>{{ stats().pendingDonations }}</b><span>{{ stats().pendingDonationValue | inr }} awaiting registration</span></div>
      <div class="card stat"><small>Pending expenses</small><b>{{ stats().pendingExpenses }}</b><span>{{ stats().pendingExpenseValue | inr }} awaiting approval</span></div>
    </div>
    <div class="split dash">
    <div class="stack">
    <div class="panel">
      <h3>Fund balances</h3>
      <div class="tw"><table>
        <thead><tr><th>Fund</th><th>Balance</th><th>Collected</th><th>Goal progress</th></tr></thead>
        <tbody>
          @for (s of finance.fundSummaries(); track s.fund.id) {
            <tr>
              <td>{{ s.fund.nameEn }} · <span class="ta">{{ s.fund.nameTa }}</span></td>
              <td class="num"><b>{{ s.balance | inr }}</b></td><td class="num">{{ s.collections | inr }}</td>
              <td><div class="bar"><i [style.width.%]="s.percent"></i></div><small>{{ s.percent }}% of {{ s.fund.goal | inr }}</small></td>
            </tr>
          }
        </tbody>
      </table></div>
    </div>
    <div class="panel">
      <h3>Special days needing a sponsor</h3>
      <ul class="feed">
        @for (e of needSponsor(); track e.id) {
          <li><span><b>{{ e.title }}</b><small>{{ e.date | shortDate }} · {{ e.type }}</small></span><span class="bd Pending">No sponsor</span></li>
        } @empty { <li class="muted">Every upcoming special day has a sponsor.</li> }
      </ul>
    </div>
    </div>
    <div class="stack">
      <div class="panel">
        <h3>Recent donations</h3>
        <ul class="feed">
          @for (d of recent(); track d.id) {
            <li><span><b>{{ d.family || d.donorName }}</b><small>{{ d.date | shortDate }} · {{ finance.fundName(d.fundId) }} · {{ d.method }}</small></span><b class="amt">{{ d.amount | inr }}</b></li>
          } @empty { <li class="muted">No donations yet.</li> }
        </ul>
      </div>
    </div>
    </div>
    <p class="hint">All numbers are computed from the data in this browser (DEMO).</p>`,
})
export class DashboardComponent {
  protected readonly finance = inject(FinanceService);
  private readonly content = inject(ContentService);
  protected readonly recent = computed(() => [...this.finance.donations()].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 5));
  protected readonly needSponsor = computed(() => this.content.events()
    .filter(e => e.special && !e.sponsorIds?.length && e.date >= todayIso()).sort((a, b) => a.date.localeCompare(b.date)).slice(0, 5));
  protected readonly stats = computed(() => {
    const today = todayIso(), month = today.slice(0, 7);
    const registered = this.finance.registered();
    const todays = registered.filter(d => d.date === today);
    const monthly = registered.filter(d => d.date.startsWith(month));
    const pendingDonations = this.finance.donations().filter(d => d.status === 'Pending');
    const pendingExpenses = this.finance.expenses().filter(e => e.status === 'Pending');
    return {
      today: sumBy(todays, d => d.amount), todayCount: todays.length,
      month: sumBy(monthly, d => d.amount), monthCount: monthly.length,
      pendingDonations: pendingDonations.length, pendingDonationValue: sumBy(pendingDonations, d => d.amount),
      pendingExpenses: pendingExpenses.length, pendingExpenseValue: sumBy(pendingExpenses, e => e.amount),
    };
  });
}
