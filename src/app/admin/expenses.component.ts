import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { AbstractControl, NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ChoiceList, FinanceService, FundSummary } from '../core/finance.service';
import { Expense, SALARY_CATEGORY } from '../core/models';
import { ToastService } from '../core/ui.service';
import { sumBy, todayIso } from '../core/utils';
import { MonthPickerComponent } from '../shared/month-picker.component';
import { FieldComponent } from '../shared/field.component';
import { InrPipe, ShortDatePipe } from '../shared/format.pipes';

@Component({
  selector: 'app-expenses',
  imports: [ReactiveFormsModule, FieldComponent, MonthPickerComponent, InrPipe, ShortDatePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="pagebar">
      <h2>Expenses <span class="ta">செலவுகள்</span></h2>
      <div class="pacts">
        <app-month-picker [value]="month()" (changed)="month.set($event)" />
        <button type="button" class="btn btn-line btn-sm" (click)="exportCsv()">Download CSV</button>
        <button type="button" class="btn btn-maroon btn-sm" (click)="adding.set(!adding())">{{ adding() ? 'Close' : '+ Add expense' }}</button>
      </div>
    </div>

    @if (adding()) {
      <div class="edit-panel">
        <h3>Add expense</h3>
        <form [formGroup]="form" (ngSubmit)="add()" novalidate class="xform">
          <app-field label="Date" [control]="form.controls.date" [errors]="{ required: 'Required.', future: 'Date cannot be in the future.' }"><input type="date" [max]="today" formControlName="date" /></app-field>
          <app-field label="Category" [control]="form.controls.category" [errors]="{ required: 'Required.' }"><select formControlName="category" (change)="categoryPicked()"><option value="" disabled>Select a category</option>@for (c of finance.expenseCategories(); track c) { <option [value]="c">{{ c }}</option> }</select></app-field>
          <app-field label="Amount (₹)" [control]="form.controls.amount" [errors]="{ required: 'Required.', min: 'Enter an amount above 0.' }"><input type="number" min="1" formControlName="amount" /></app-field>
          <app-field label="Paid by" [control]="form.controls.method"><select formControlName="method">@for (m of methods; track m) { <option [value]="m">{{ m }}</option> }</select></app-field>
          <app-field label="Fund" [control]="form.controls.fundId"><select formControlName="fundId">@for (s of finance.openFunds(); track s.fund.id) { <option [value]="s.fund.id">{{ s.fund.nameEn }}</option> }</select></app-field>
          @if (fundNow(); as f) {
            <p class="fundnote" [class.short]="form.controls.amount.value > f.balance" role="status">
              {{ f.fund.nameEn }} has <b>{{ f.balance | inr }}</b> left.
              @if (form.controls.amount.value > f.balance) { This expense is <b>{{ form.controls.amount.value - f.balance | inr }}</b> more than the fund holds. }
              @else if (form.controls.amount.value > 0) { After this expense: <b>{{ f.balance - form.controls.amount.value | inr }}</b>. }
            </p>
          }
          <div class="row-actions"><button class="btn btn-maroon btn-sm" [disabled]="form.invalid">Save expense</button></div>
        </form>
      </div>
    }

    <div class="dash-page">
      <div class="kpis">
        @for (k of kpis(); track k.label) {
          <div class="kpi still"><span class="khead"><small>{{ k.label }}</small></span><b>{{ k.value }}</b><span class="kfoot">{{ k.note }}</span></div>
        }
      </div>
    </div>

    <div class="exp-layout">
    <div class="panel grid-panel">
      <div class="gbar">
        <input class="gsearch" type="search" aria-label="Search expenses" placeholder="Search category…" (input)="query.set(q.value)" #q />
        <select aria-label="Filter by category" #cat (change)="category.set(cat.value)"><option value="">All categories</option>@for (c of usedCategories(); track c) { <option [value]="c" [selected]="c === category()">{{ c }}</option> }</select>
        <button type="button" class="btn btn-line btn-sm" (click)="setAll(!allOpen())">{{ allOpen() ? 'Collapse all' : 'Expand all' }}</button>
      </div>
      <div class="ledger">
        @for (g of days(); track g.date) {
          <section>
            <h3>
              <button type="button" class="lday" [attr.aria-expanded]="g.open" (click)="toggle(g.date, !g.open)">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg>
                <b>{{ g.label }}</b><span>{{ g.items.length }} {{ g.items.length === 1 ? 'entry' : 'entries' }}</span><strong>{{ g.total | inr }}</strong>
              </button>
            </h3>
            @if (g.open) {
              <ul>
                @for (e of g.items; track e.id) {
                  <li [class.on]="detail() === e.id">
                    <button type="button" class="lrow" [attr.aria-expanded]="detail() === e.id" (click)="detail.set(detail() === e.id ? '' : e.id)">
                      <i class="ltile" aria-hidden="true">{{ e.category.charAt(0) }}</i>
                      <span class="lmain"><b>{{ e.category }}</b></span>
                      <span class="ltags"><em class="fundtag">{{ finance.fundName(e.fundId) }}</em>@if (e.method) { <em>{{ e.method }}</em> }</span>
                      <strong>{{ e.amount | inr }}</strong>
                      <svg class="chev" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg>
                    </button>
                    @if (detail() === e.id) {
                      <dl>
                        <div><dt>Date</dt><dd>{{ e.date | shortDate }}</dd></div>
                        <div><dt>Fund</dt><dd>{{ finance.fundName(e.fundId) }}</dd></div>
                        <div><dt>Paid by</dt><dd>{{ e.method || 'Not recorded' }}</dd></div>
                        <div><dt>Entered by</dt><dd>{{ e.createdBy }}</dd></div>
                      </dl>
                    }
                  </li>
                }
              </ul>
            }
          </section>
        } @empty { <p class="lempty">No expenses for this selection.</p> }
      </div>
      <div class="gfoot"><span>{{ rows().length }} {{ rows().length === 1 ? 'entry' : 'entries' }}</span><span>Total <b>{{ spent(rows()) | inr }}</b></span></div>
    </div>
    <aside class="exp-side">
      <div class="panel salary">
        <header class="side-head"><h3>Iyer salary</h3>
          @if (salary().count) { <span class="st ok">Paid</span> } @else { <span class="st due">Due</span> }
        </header>
        <p class="muted small">{{ salaryMonthLabel() }} · from the General fund</p>
        @if (salary().count) {
          <p class="sal-amt"><b>{{ salary().total | inr }}</b> <small>paid on {{ salary().date | shortDate }}</small></p>
        } @else {
          <button type="button" class="btn btn-line btn-sm" (click)="paySalary()">Record salary</button>
        }
      </div>
      <div class="panel">
        <header class="side-head"><h3>Money left in funds</h3></header>
        @for (f of finance.openFunds(); track f.fund.id) {
          <div class="fundpos">
            <div class="row"><b>{{ f.fund.nameEn }}</b><span class="st" [class]="fundStatus(f).tone">{{ fundStatus(f).label }}</span></div>
            <p class="left" [class.neg]="f.balance < 0">{{ f.balance | inr }} <small>left</small></p>
            @if (f.fund.goal) {
              <div class="bar" [class.done]="!f.toCollect" role="img" [attr.aria-label]="f.percent + '% of the goal collected'"><i [style.width.%]="f.percent > 100 ? 100 : f.percent"></i></div>
              <small>{{ f.toCollect ? (f.toCollect | inr) + ' more to reach the goal of ' + (f.fund.goal | inr) : 'Goal of ' + (f.fund.goal | inr) + ' collected' }}</small>
            }
            <small>Collected {{ f.collections | inr }} · Spent {{ f.spent | inr }}</small>
          </div>
        }
      </div>
      <div class="panel">
        <h3>Where the money went</h3>
        <p class="muted small">{{ periodLabel() }} · choose a category to see its records</p>
        @for (c of byCategory(); track c.name) {
          <button type="button" class="cat" [attr.aria-pressed]="category() === c.name" (click)="category.set(category() === c.name ? '' : c.name)">
            <span class="row"><b>{{ c.name }}</b><em>{{ c.total | inr }}</em></span><span class="bar"><i [style.width.%]="c.percent"></i></span>
          </button>
        } @empty { <p class="muted small">Nothing spent in this period.</p> }
      </div>
    <div class="panel choices">
      <button type="button" class="choices-head" [attr.aria-expanded]="setup()" (click)="setup.set(!setup())">
        <b>Configure dropdown lists</b><span>Categories used on the expense form</span><em aria-hidden="true">{{ setup() ? '−' : '+' }}</em>
      </button>
      @if (setup()) {
        <div class="choices-body">
          @for (l of lists(); track l.key) {
            <section>
              <h4>{{ l.title }}</h4>
              <ul>
                @for (item of l.items; track item) {
                  <li>{{ item }}<button type="button" [attr.aria-label]="'Remove ' + item" (click)="finance.removeChoice(l.key, item)">×</button></li>
                } @empty { <li class="muted">Nothing yet.</li> }
              </ul>
              <form (submit)="addChoice($event, l.key, box)">
                <input #box [attr.aria-label]="'New ' + l.one" [placeholder]="'New ' + l.one" />
                <button class="btn btn-line btn-sm">Add</button>
              </form>
            </section>
          }
          <p class="hint">Funds are managed on the Funds page. Removing a name here does not change past expenses.</p>
        </div>
      }
    </div>
    </aside>
    </div>`,
})
export class ExpensesComponent {
  protected readonly finance = inject(FinanceService);
  private readonly toast = inject(ToastService);
  private readonly fb = inject(NonNullableFormBuilder);

  protected readonly methods = ['Cash', 'UPI', 'Bank transfer'];
  protected readonly today = todayIso();
  protected readonly adding = signal(false);
  protected readonly month = signal(todayIso().slice(0, 7));
  protected readonly category = signal('');
  protected readonly query = signal('');

  protected readonly form = this.fb.group({
    date: [todayIso(), [Validators.required, (c: AbstractControl<string>) => c.value > todayIso() ? { future: true } : null]],
    category: ['', Validators.required], amount: [0, [Validators.required, Validators.min(1)]], method: ['Cash'],
    fundId: [this.finance.openFunds()[0]?.fund.id ?? ''],
  });

  protected spent = (list: Expense[]) => sumBy(list, e => e.amount);
  protected fundNow(): FundSummary | undefined { return this.finance.openFunds().find(f => f.fund.id === this.form.controls.fundId.value); }

  private readonly paid = computed(() => this.finance.expenses().filter(e => e.status !== 'Rejected'));
  private readonly inMonth = computed(() => this.paid().filter(e => this.month() === 'all' || e.date.startsWith(this.month())));
  protected readonly rows = computed(() => {
    const q = this.query().trim().toLowerCase(), cat = this.category();
    return this.inMonth()
      .filter(e => (!cat || e.category === cat)
        && (!q || [e.category].join(' ').toLowerCase().includes(q)))
      .sort((a, b) => b.date.localeCompare(a.date));
  });
  protected readonly usedCategories = computed(() => [...new Set(this.paid().map(e => e.category))].sort());
  protected readonly periodLabel = computed(() => this.month() === 'all' ? 'All months'
    : new Date(`${this.month()}-01T00:00:00`).toLocaleDateString('en-IN', { month: 'long', year: 'numeric' }));

  protected readonly kpis = computed(() => {
    const inr = new InrPipe(), period = this.inMonth();
    const count = (n: number) => `${n} ${n === 1 ? 'entry' : 'entries'}`;
    const today = this.paid().filter(e => e.date === todayIso());
    const weekStart = new Date(`${todayIso()}T00:00:00`);
    weekStart.setDate(weekStart.getDate() - 6);
    const from = `${weekStart.getFullYear()}-${String(weekStart.getMonth() + 1).padStart(2, '0')}-${String(weekStart.getDate()).padStart(2, '0')}`;
    const week = this.paid().filter(e => e.date >= from && e.date <= todayIso());
    const top = this.byCategory()[0];
    return [
      { label: 'Spent today', value: inr.transform(this.spent(today)), note: count(today.length) },
      { label: 'Spent in the last 7 days', value: inr.transform(this.spent(week)), note: count(week.length) },
      { label: `Spent · ${this.periodLabel()}`, value: inr.transform(this.spent(period)), note: count(period.length) },
      { label: 'Biggest spend', value: inr.transform(top?.total ?? 0), note: top?.name ?? 'Nothing spent' },
    ];
  });
  protected readonly byCategory = computed(() => {
    const names = [...new Set(this.inMonth().map(e => e.category))];
    const rows = names.map(name => ({ name, total: this.spent(this.inMonth().filter(e => e.category === name)) }))
      .filter(r => r.total > 0).sort((a, b) => b.total - a.total);
    return rows.map(r => ({ ...r, percent: (r.total / rows[0].total) * 100 }));
  });

  /** Days the user opened or closed by hand; every day starts open. */
  private readonly toggled = signal<Record<string, boolean>>({});
  protected toggle(date: string, open: boolean): void { this.toggled.update(t => ({ ...t, [date]: open })); }
  protected readonly days = computed(() => {
    const toggled = this.toggled();
    return [...new Set(this.rows().map(e => e.date))].map(date => {
      const items = this.rows().filter(e => e.date === date);
      return { date, label: this.dayLabel(date), items, total: this.spent(items), open: toggled[date] ?? true };
    });
  });

  /** "Today · Thu, 31 Dec 2026" */
  private dayLabel(date: string): string {
    const d = new Date(`${date}T00:00:00`), yesterday = new Date(`${todayIso()}T00:00:00`);
    yesterday.setDate(yesterday.getDate() - 1);
    const text = d.toLocaleDateString('en-IN', { weekday: 'short', day: '2-digit', month: 'short', year: 'numeric' });
    return date === todayIso() ? `Today · ${text}` : d.getTime() === yesterday.getTime() ? `Yesterday · ${text}` : text;
  }
  protected readonly detail = signal('');
  protected readonly allOpen = computed(() => this.days().every(d => d.open));
  protected setAll(open: boolean): void { this.toggled.set(Object.fromEntries(this.days().map(d => [d.date, open]))); }

  protected exportCsv(): void {
    // a leading = + - @ would be run as a formula by spreadsheet programs
    const cell = (v: unknown) => `"${String(v ?? '').replace(/^([=+\-@])/, "'$1").replace(/"/g, '""')}"`;
    const lines = [['Date', 'Category', 'Fund', 'Paid by', 'Amount'],
      ...this.rows().map(e => [e.date, e.category, this.finance.fundName(e.fundId), e.method, e.amount])]
      .map(r => r.map(cell).join(','));
    const link = document.createElement('a');
    link.href = URL.createObjectURL(new Blob(['\ufeff' + lines.join('\r\n')], { type: 'text/csv' }));
    link.download = `expenses-${this.month()}.csv`;
    link.click();
    URL.revokeObjectURL(link.href);
  }

  protected readonly setup = signal(false);
  protected readonly lists = computed(() => [
    { key: 'expenseCategories' as const, title: 'Categories', one: 'category', items: this.finance.expenseCategories() },
  ]);

  protected addChoice(e: Event, list: ChoiceList, box: HTMLInputElement): void {
    e.preventDefault();
    if (this.finance.addChoice(list, box.value)) box.value = '';
    else this.toast.show('Enter a new name that is not already listed.');
  }

  private readonly generalFund = () => this.finance.openFunds().find(f => f.fund.nameEn === 'General')?.fund.id;

  /** Salary is always paid out of the General fund; the choice can still be changed by hand. */
  protected categoryPicked(): void {
    const fund = this.generalFund();
    if (this.form.controls.category.value === SALARY_CATEGORY && fund) this.form.controls.fundId.setValue(fund);
  }

  /** The month shown by the salary card: the chosen one, or the current month for "All months". */
  private readonly salaryMonth = computed(() => this.month() === 'all' ? todayIso().slice(0, 7) : this.month());
  protected readonly salaryMonthLabel = computed(() =>
    new Date(`${this.salaryMonth()}-01T00:00:00`).toLocaleDateString('en-IN', { month: 'long', year: 'numeric' }));
  protected readonly salary = computed(() => {
    const list = this.paid().filter(e => e.category === SALARY_CATEGORY && e.date.startsWith(this.salaryMonth()));
    return { count: list.length, total: sumBy(list, e => e.amount), date: list.map(e => e.date).sort().pop() ?? '' };
  });

  /** Money problems come first, then progress towards the goal. */
  protected fundStatus(f: FundSummary): { label: string; tone: 'ok' | 'due' | 'bad' } {
    if (f.balance < 0) return { label: 'Overspent', tone: 'bad' };
    if (f.balance === 0) return { label: 'No money left', tone: 'bad' };
    if (!f.fund.goal) return { label: 'Available', tone: 'ok' };
    return f.toCollect ? { label: `${f.percent}% of goal`, tone: 'due' } : { label: 'Goal reached', tone: 'ok' };
  }

  protected paySalary(): void {
    if (this.finance.expenseCategories().includes(SALARY_CATEGORY)) this.form.controls.category.setValue(SALARY_CATEGORY);
    this.categoryPicked();
    this.adding.set(true);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  protected add(): void {
    // a choice removed from the list after it was selected must be picked again
    const { category } = this.form.controls;
    if (!this.finance.expenseCategories().includes(category.value)) category.setValue('');
    if (this.form.invalid) { this.form.markAllAsTouched(); return; }
    const v = this.form.getRawValue();
    this.finance.addExpense(v);
    this.month.set(v.date.slice(0, 7));
    this.form.reset({ ...v, category: '', amount: 0 });
    this.toast.show('Expense saved');
  }
}
