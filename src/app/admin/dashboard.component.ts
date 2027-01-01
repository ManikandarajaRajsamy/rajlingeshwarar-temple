import { ChangeDetectionStrategy, Component, computed, inject, output } from '@angular/core';
import { AuthService } from '../core/auth.service';
import { ContentService } from '../core/content.service';
import { FinanceService } from '../core/finance.service';
import { sumBy, todayIso } from '../core/utils';
import { serverMode } from '../core/api';
import { TodayWish, birthdayMessage, wishMessage, wishesFor } from '../core/wishes';
import { InrPipe, ShortDatePipe } from '../shared/format.pipes';

export type DashboardLink = 'book' | 'don' | 'man' | 'fund' | 'exp' | 'events' | 'rep';

@Component({
  selector: 'app-dashboard',
  imports: [InrPipe, ShortDatePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="dash-page">
      <header class="pagehead">
        <div>
          <h2>Dashboard <span class="ta">முகப்பு</span></h2>
          <p>Welcome back, {{ auth.session()?.username }} · {{ today | shortDate }}</p>
        </div>
        <div class="pacts">
          <button type="button" class="btn btn-line" (click)="go.emit('events')">Events</button>
          <button type="button" class="btn btn-line" (click)="go.emit('rep')">Reports</button>
          <button type="button" class="btn btn-maroon" (click)="go.emit('man')">+ Add donation</button>
        </div>
      </header>

      <div class="kpis">
        @for (k of kpis(); track k.label) {
          <button type="button" class="kpi" (click)="go.emit(k.link)">
            <span class="khead"><small>{{ k.label }}</small><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path [attr.d]="k.icon"/></svg></span>
            <b>{{ k.value }}</b>
            <span class="kfoot">@if (k.trend !== null) { <em [class.down]="k.trend < 0">{{ k.trend < 0 ? '▼' : '▲' }} {{ k.trend < 0 ? -k.trend : k.trend }}%</em> } {{ k.note }}</span>
          </button>
        }
      </div>

      @if (wishes().length) {
        <div class="panel dw">
          <div class="phead"><h3>Today’s wishes <span class="ta">இன்றைய வாழ்த்து</span></h3><span class="muted small">{{ wishes().length }} today</span></div>
          <ul>
            @for (w of wishes(); track w.who + w.kind + w.family) {
              <li><span><b>{{ content.tamilName(w.who, w.family) }}</b><small>{{ w.kind }} · {{ content.tamilName(w.family) }}@if (w.rasi) { · {{ w.rasi }} }@if (w.star) { · {{ w.star }} }</small></span>
                @if (w.phone) { <a class="btn btn-maroon btn-sm" [href]="wishUrl(w)" target="_blank" rel="noopener">Send on WhatsApp</a> } @else { <em>No number saved</em> }</li>
            }
          </ul>
        </div>
      }

      <div class="dgrid">
        <div class="panel">
          <div class="phead"><h3>Collections</h3><span class="muted small">Last 6 months</span></div>
          <div class="chart" aria-hidden="true">
            <div class="yaxis">@for (t of chart().ticks; track t) { <span>{{ t }}</span> }</div>
            @for (m of chart().months; track m.key) {
              <div class="col" tabindex="0">
                <div class="plot"><div class="colbar" [style.height.%]="m.height"><span class="tip">{{ m.label }}: {{ m.total | inr }}</span></div></div>
                <small>{{ m.label }}</small>
              </div>
            }
          </div>
          <table class="sr-only"><caption>Registered collections per month</caption>
            <tbody>@for (m of chart().months; track m.key) { <tr><th>{{ m.label }}</th><td>{{ m.total | inr }}</td></tr> }</tbody></table>
        </div>
        <div class="panel">
          <div class="phead"><h3>Fund goals</h3><button type="button" class="link" (click)="go.emit('fund')">Manage</button></div>
          @for (s of finance.fundSummaries(); track s.fund.id) {
            <div class="fund" [class.nogoal]="!s.fund.goal">
              <div class="row"><b>{{ s.fund.nameEn }}</b><em>{{ s.percent }}%</em></div>
              <div class="bar"><i [style.width.%]="s.percent"></i></div>
              <div class="row sub"><span>{{ s.collections | inr }} of {{ s.fund.goal | inr }}</span><span>Balance {{ s.balance | inr }}</span></div>
            </div>
          }
        </div>
      </div>

      <div class="dgrid">
        <div class="panel">
          <div class="phead"><h3>Recent donations</h3><button type="button" class="link" (click)="go.emit('don')">View all</button></div>
          <div class="tw"><table>
            <thead><tr><th>Donor</th><th class="opt">Fund</th><th class="opt">Date</th><th>Status</th><th class="num">Amount</th></tr></thead>
            <tbody>
              @for (d of recent(); track d.id) {
                <tr><td class="who-cell">{{ finance.donorLabel(d) }}</td><td class="opt">{{ finance.fundName(d.fundId) }}</td><td class="opt">{{ d.date | shortDate }}</td>
                  <td><span class="bd" [class]="d.status">{{ d.status }}</span></td><td class="num"><b>{{ d.amount | inr }}</b></td></tr>
              } @empty { <tr><td colspan="5" class="muted">No donations yet.</td></tr> }
            </tbody>
          </table></div>
        </div>
        <div class="panel">
          <div class="phead"><h3>Upcoming poojas</h3><button type="button" class="link" (click)="go.emit('events')">View all</button></div>
          <ul class="feed">
            @for (e of upcoming(); track e.id) {
              <li><i class="day" aria-hidden="true">{{ e.date.slice(8) }}</i>
                <span><b>{{ e.title }}</b><small>{{ e.date | shortDate }} · {{ e.type }}</small></span>
                @if (e.special && !e.sponsorIds?.length) { <span class="bd Pending">Not booked</span> }</li>
            } @empty { <li class="muted">No upcoming poojas.</li> }
          </ul>
        </div>
      </div>
      @if (!onServer) { <p class="hint">All numbers are computed from the data in this browser (DEMO).</p> }
    </div>`,
})
export class DashboardComponent {
  protected readonly onServer = serverMode();
  readonly go = output<DashboardLink>();
  protected readonly auth = inject(AuthService);
  protected readonly finance = inject(FinanceService);
  protected readonly content = inject(ContentService);
  protected readonly today = todayIso();
  protected readonly wishes = computed(() => wishesFor(this.content.families(), todayIso().slice(5)));
  protected wishUrl(w: TodayWish): string {
    const temple = this.content.temple();
    return this.content.whatsappUrl(w.kind === 'Birthday' ? birthdayMessage(w, temple) : wishMessage(w.who, w.kind, temple), w.phone);
  }
  protected readonly recent = computed(() => [...this.finance.donations()].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 5));
  protected readonly upcoming = computed(() => this.content.events()
    .filter(e => e.status === 'Published' && e.date >= todayIso()).sort((a, b) => a.date.localeCompare(b.date)).slice(0, 5));
  protected readonly chart = computed(() => {
    const [year, month] = todayIso().split('-').map(Number);
    const rows = Array.from({ length: 6 }, (_, i) => {
      const d = new Date(year, month - 6 + i, 1);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      return {
        key, label: d.toLocaleDateString('en-IN', { month: 'short' }),
        total: sumBy(this.finance.registered().filter(x => x.date.startsWith(key)), x => x.amount),
      };
    });
    // round the axis up to a tidy number
    const max = Math.max(1000, ...rows.map(r => r.total));
    const unit = 10 ** Math.floor(Math.log10(max));
    const top = Math.ceil((max / unit) * 2) / 2 * unit;
    const short = (v: number) => v >= 100000 ? `₹${v / 100000}L` : v >= 1000 ? `₹${v / 1000}K` : `₹${v}`;
    return { ticks: [short(top), short(top / 2), '₹0'], months: rows.map(r => ({ ...r, height: (r.total / top) * 100 })) };
  });
  protected readonly kpis = computed(() => {
    const s = this.stats(), inr = new InrPipe();
    const [prev, now] = this.chart().months.slice(-2);
    const trend = prev.total ? Math.round(((now.total - prev.total) / prev.total) * 100) : null;
    return [
      { label: 'Collections today', value: inr.transform(s.today), note: `${s.todayCount} registered`, trend: null, link: 'don' as const, icon: 'M7 5h10M7 9h10M7 5c7 0 7 8 0 8l7 7' },
      { label: 'Collections this month', value: inr.transform(s.month), note: trend === null ? `${s.monthCount} registered` : `vs ${prev.label}`, trend, link: 'don' as const, icon: 'M4 18l6-6 4 4 6-8M14 8h6v6' },
      { label: 'Upcoming poojas booked', value: String(s.booked), note: `${inr.transform(s.bookedValue)} received`, trend: null, link: 'book' as const, icon: 'M4 6h16v15H4zM4 10h16M8 3v5M16 3v5M9 15l2 2 4-4' },
      { label: 'Spent this month', value: inr.transform(s.spentMonth), note: `${inr.transform(s.balance)} left in funds`, trend: null, link: 'exp' as const, icon: 'M6 3h12v18l-3-2-3 2-3-2-3 2zM9 8h6M9 12h6' },
    ];
  });
  protected readonly stats = computed(() => {
    const today = todayIso(), month = today.slice(0, 7);
    const registered = this.finance.registered();
    const todays = registered.filter(d => d.date === today);
    const monthly = registered.filter(d => d.date.startsWith(month));
    const booked = registered.filter(d => d.source === 'pooja' && (d.poojaDate ?? '') >= today);
    const spent = this.finance.expenses().filter(e => e.status !== 'Rejected' && e.date.startsWith(month));
    return {
      today: sumBy(todays, d => d.amount), todayCount: todays.length,
      month: sumBy(monthly, d => d.amount), monthCount: monthly.length,
      booked: booked.length, bookedValue: sumBy(booked, d => d.amount),
      spentMonth: sumBy(spent, e => e.amount), balance: sumBy(this.finance.openFunds(), f => f.balance),
    };
  });
}
