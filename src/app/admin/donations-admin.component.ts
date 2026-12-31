import { ChangeDetectionStrategy, Component, ChangeDetectorRef, computed, inject, signal, viewChild } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ContentService } from '../core/content.service';
import { FinanceService } from '../core/finance.service';
import { waDigits } from '../core/phone';
import { receiptLink } from '../core/receipt-link';
import { receiptMessage } from '../core/receipt-message';
import { StoreService } from '../core/store.service';
import { ToastService } from '../core/ui.service';
import { Donation } from '../core/models';
import { todayIso } from '../core/utils';
import { ReceiptComponent } from '../shared/receipt.component';
import { InrPipe, ShortDatePipe } from '../shared/format.pipes';

const counted = (list: Donation[]) => list.filter(d => d.status === 'Registered');
type SortKey = 'dateDesc' | 'dateAsc' | 'amountDesc' | 'amountAsc';
type Kind = 'donation' | 'event' | 'pooja';
const KINDS: { id: Kind; label: string }[] = [{ id: 'donation', label: 'Donations' }, { id: 'event', label: 'Event bookings' }, { id: 'pooja', label: 'Pooja bookings' }];
const kindOf = (d: Donation): Kind => d.eventId ? 'event' : d.source === 'pooja' ? 'pooja' : 'donation';

@Component({
  selector: 'app-donations-admin',
  imports: [ReceiptComponent, InrPipe, ShortDatePipe, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="pagebar">
      <h2>Donations <span class="ta">நன்கொடைகள்</span></h2>
      <div class="pacts">
        <button type="button" class="btn btn-line btn-sm" [disabled]="!rows().length" (click)="exportCsv()">Download CSV</button>
        <a class="btn btn-maroon btn-sm" routerLink="/admin/add-donation">+ Add donation</a>
      </div>
    </div>

    <div class="dn-stats">
      @for (c of stats(); track c.label) { <div class="panel"><small>{{ c.label }}</small><b>{{ c.total | inr }}</b><span>{{ c.count }} {{ c.count === 1 ? 'entry' : 'entries' }}</span></div> }
    </div>

    <div class="panel dn">
      <div class="dn-cats" role="group" aria-label="Type of money">
        @for (c of categories(); track c.id) { <button type="button" [class.on]="kind() === c.id" [attr.aria-pressed]="kind() === c.id" (click)="kind.set(c.id)"><span>{{ c.label }}<i>{{ c.count }}</i></span><b>{{ c.total | inr }}</b></button> }
      </div>
      <div class="dn-bar">
        <label class="dn-search">
          <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/></svg>
          <input type="search" aria-label="Search transactions" placeholder="Search name, mobile or receipt" (input)="query.set(q.value)" #q />
        </label>
        <select aria-label="Fund" #f (change)="fund.set(f.value)"><option value="">All funds</option>@for (x of finance.fundSummaries(); track x.fund.id) { <option [value]="x.fund.id" [selected]="x.fund.id === fund()">{{ x.fund.nameEn }}</option> }</select>
        <div class="pb-tabs" role="group" aria-label="Payment">
          @for (m of methods; track m.id) { <button type="button" [class.on]="method() === m.id" [attr.aria-pressed]="method() === m.id" (click)="method.set(m.id)">{{ m.label }}</button> }
        </div>
        @if (hidden()) { <button type="button" class="dn-history" [class.on]="history()" [attr.aria-pressed]="history()" (click)="history.set(!history())">{{ history() ? 'Hide' : 'Show' }} deleted and edited <i>{{ hidden() }}</i></button> }
        <select aria-label="Sort transactions" #so (change)="sort.set($any(so.value))">
          <option value="dateDesc">Newest first</option><option value="dateAsc">Oldest first</option><option value="amountDesc">Highest amount</option><option value="amountAsc">Lowest amount</option>
        </select>
      </div>

      @for (g of groups(); track g.key) {
        <section>
          <h3><button type="button" class="dn-month" [attr.aria-expanded]="g.open" (click)="toggle(g.key, !g.open)">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg>
            <b>{{ g.label }}</b><span>{{ g.items.length }} {{ g.items.length === 1 ? 'entry' : 'entries' }}</span><strong>{{ g.total | inr }}</strong>
          </button></h3>
          @if (g.open) {
            @for (part of g.parts; track part.id) {
              <h4 class="dn-sub">{{ part.label }}<span>{{ part.items.length }}</span><strong>{{ part.total | inr }}</strong></h4>
              <ul>
                @for (d of part.items; track d.id) {
                  <li [class.void]="d.status !== 'Registered'">
                    <time [attr.datetime]="d.date"><b>{{ d.date.slice(8) }}</b><small>{{ weekday(d.date) }}</small></time>
                    <div class="dn-who"><b>{{ d.donorName }}</b><small>@if (d.family && d.family !== d.donorName) { {{ d.family }} · }{{ contactOf(d) || 'No mobile' }}</small></div>
                    <div class="dn-fund">@if (d.pooja) { <span [title]="d.pooja">{{ d.pooja }}</span><small>{{ d.poojaDate! | shortDate }}</small> } @else { <span>{{ finance.fundName(d.fundId) }}</span> }</div>
                    <div class="dn-pay"><b>{{ d.method }}@if (d.reference && d.reference !== '—') { · {{ d.reference }} }</b><small>{{ d.receiptNo || 'No receipt' }}</small></div>
                    <div class="dn-state"><span [attr.data-s]="statusOf(d)">{{ statusOf(d) }}</span>@if (d.voidedOn) { <small>{{ d.voidedOn | shortDate }}@if (d.replacedBy) { · now {{ d.replacedBy }} }</small> }</div>
                    <strong>{{ d.amount | inr }}</strong>
                    <div class="dn-acts">
                      @if (d.status === 'Registered') {
                        <button type="button" class="dn-get wa" [attr.aria-label]="'Send receipt ' + d.receiptNo + ' to ' + d.donorName + ' on WhatsApp'" title="Send receipt link on WhatsApp" (click)="share(d)"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 3 10 14M21 3l-7 18-4-7-7-4z"/></svg></button>
                        <button type="button" class="dn-get" [attr.aria-label]="'Download receipt ' + d.receiptNo" title="Download receipt" (click)="download(d)"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 4v11M7 11l5 5 5-5M5 20h14"/></svg></button>
                      }
                    </div>
                  </li>
                }
              </ul>
            }
          }
        </section>
      } @empty { <p class="dn-none">No matching entries.</p> }

      <footer><span>{{ rows().length }} {{ rows().length === 1 ? 'entry' : 'entries' }} shown</span><span>Total <b>{{ shownTotal() | inr }}</b></span></footer>
    </div>
    <div hidden><app-receipt [lines]="receiptLines()" /></div>`,
})
export class DonationsAdminComponent {
  protected readonly finance = inject(FinanceService);
  private readonly content = inject(ContentService);
  private readonly store = inject(StoreService);
  private readonly toast = inject(ToastService);

  private readonly cdr = inject(ChangeDetectorRef);
  private readonly receipt = viewChild.required(ReceiptComponent);
  protected readonly receiptLines = signal<Donation[]>([]);

  /** A receipt covers every entry sharing its number, e.g. several poojas booked at once. */
  private prepare(d: Donation): Donation[] {
    const lines = d.receiptNo ? this.received().filter(x => x.receiptNo === d.receiptNo) : [d];
    this.receiptLines.set(lines);
    this.cdr.detectChanges();
    return lines;
  }

  /** Saves this entry's receipt as a PDF file. */
  protected download(d: Donation): void {
    this.prepare(d);
    void this.receipt().download();
  }

  /** WhatsApp cannot be handed a file, so the contributor gets a link, opened with their mobile number. */
  protected share(d: Donation): void {
    const lines = d.receiptNo ? this.received().filter(x => x.receiptNo === d.receiptNo) : [d];
    const chat = this.numberOf(d);
    if (!chat) { this.toast.show('Add a mobile number under Donors first. It is the password for the receipt.'); return; }
    const mobile = this.contactOf(d) || chat;
    const link = receiptLink(lines, id => this.finance.fundName(id), mobile);
    const text = receiptMessage(d, lines.reduce((sum, x) => sum + x.amount, 0), this.content.temple(), link, mobile);
    window.open(this.content.whatsappUrl(text, waDigits(chat)), '_blank', 'noopener');
    if (['localhost', '127.0.0.1'].includes(location.hostname)) this.toast.show('The link will open on the donor’s phone only after the website is online.');
  }

  /** The person's own number, else the one on the entry. */
  protected contactOf(d: Donation): string { return this.personOf(d).person?.mobile || d.mobile; }

  private personOf(d: Donation) {
    const family = this.store.state().families.find(f => f.name.toLowerCase() === d.family.toLowerCase());
    return { family, person: family?.people?.find(p => p.name.trim() === d.donorName) };
  }

  /** The person's own WhatsApp number, else the family's, else the number on the entry. */
  private numberOf(d: Donation): string {
    const { family, person } = this.personOf(d);
    return person?.whatsapp || person?.mobile || family?.whatsapp || d.mobile || family?.mobile || '';
  }

  protected readonly query = signal('');
  protected readonly sort = signal<SortKey>('dateDesc');
  protected readonly fund = signal('');
  protected readonly method = signal('');
  protected readonly methods = [{ id: '', label: 'All' }, { id: 'Cash', label: 'Cash' }, { id: 'UPI', label: 'UPI' }];
  private readonly received = computed(() => this.finance.registered());
  /** Every transaction, including edited and deleted ones: they are shown but never counted. */
  private readonly all = computed(() => this.finance.donations().filter(d => d.status !== 'Pending'));
  /** Deleted and edited entries stay on record, out of the way until asked for. */
  protected readonly history = signal(false);
  protected readonly hidden = computed(() => this.all().filter(d => d.status !== 'Registered' && (!this.kind() || kindOf(d) === this.kind())).length);
  protected statusOf(d: Donation): string { return d.status === 'Registered' ? 'Received' : d.voidKind ?? 'Cancelled'; }
  protected readonly kind = signal<Kind | ''>('');
  private readonly inKind = computed(() => this.received().filter(d => !this.kind() || kindOf(d) === this.kind()));
  protected readonly categories = computed(() => [{ id: '' as const, label: 'All' }, ...KINDS].map(k => {
    const list = this.received().filter(d => !k.id || kindOf(d) === k.id);
    return { id: k.id, label: k.label, count: list.length, total: list.reduce((sum, d) => sum + d.amount, 0) };
  }));
  protected readonly stats = computed(() => {
    const all = this.inKind(), today = todayIso();
    const card = (label: string, list: Donation[]) => ({ label, count: list.length, total: list.reduce((sum, d) => sum + d.amount, 0) });
    return [card('Today', all.filter(d => d.date === today)), card('This month', all.filter(d => d.date.startsWith(today.slice(0, 7)))), card('All time', all)];
  });
  protected readonly rows = computed(() => {
    const q = this.query().trim().toLowerCase();
    const list = this.all().filter(d => (!this.kind() || kindOf(d) === this.kind()) && (this.history() || d.status === 'Registered') && (!this.fund() || d.fundId === this.fund()) && (!this.method() || d.method === this.method())
      && (!q || [d.donorName, d.family, d.mobile, d.reference, d.receiptNo, d.pooja].join(' ').toLowerCase().includes(q)));
    const by: Record<SortKey, (a: Donation, b: Donation) => number> = {
      dateDesc: (a, b) => b.date.localeCompare(a.date), dateAsc: (a, b) => a.date.localeCompare(b.date),
      amountDesc: (a, b) => b.amount - a.amount, amountAsc: (a, b) => a.amount - b.amount,
    };
    return [...list].sort(by[this.sort()]);
  });

  protected readonly shownTotal = computed(() => counted(this.rows()).reduce((sum, d) => sum + d.amount, 0));

  protected weekday = (iso: string) => new Date(`${iso}T00:00:00`).toLocaleDateString('en-GB', { weekday: 'short' });

  protected exportCsv(): void {
    // a leading = + - @ would be run as a formula by spreadsheet programs
    const cell = (v: unknown) => `"${String(v ?? '').replace(/^([=+\-@])/, "'$1").replace(/"/g, '""')}"`;
    const lines = [['Date', 'Status', 'Replaced by', 'Type', 'Donor', 'Family', 'Mobile', 'Event or pooja', 'Fund', 'Paid by', 'Reference', 'Receipt', 'Amount'],
      ...this.rows().map(d => [d.date, this.statusOf(d), d.replacedBy, KINDS.find(k => k.id === kindOf(d))!.label, d.donorName, d.family, d.mobile, d.pooja, this.finance.fundName(d.fundId), d.method, d.reference, d.receiptNo, d.amount])]
      .map(r => r.map(cell).join(','));
    const link = document.createElement('a');
    link.href = URL.createObjectURL(new Blob(['\ufeff' + lines.join('\r\n')], { type: 'text/csv' }));
    link.download = 'transactions.csv';
    link.click();
    URL.revokeObjectURL(link.href);
  }

  /** Months the user has opened or closed by hand. */
  private readonly toggled = signal<Record<string, boolean>>({});
  protected toggle(key: string, open: boolean): void { this.toggled.update(t => ({ ...t, [key]: open })); }

  /** One accordion section per month. The latest month starts open; a search opens every match. */
  protected readonly groups = computed(() => {
    const byMonth = new Map<string, Donation[]>();
    for (const d of this.rows()) {
      const key = d.date.slice(0, 7);
      byMonth.set(key, [...(byMonth.get(key) ?? []), d]);
    }
    const keys = [...byMonth.keys()].sort((a, b) => this.sort() === 'dateAsc' ? a.localeCompare(b) : b.localeCompare(a));
    const searching = !!this.query().trim(), toggled = this.toggled();
    return keys.map((key, i) => {
      const items = byMonth.get(key)!;
      return {
        key, items,
        parts: KINDS.map(k => {
          const list = items.filter(d => kindOf(d) === k.id);
          return { id: k.id, label: k.label, items: list, total: counted(list).reduce((sum, d) => sum + d.amount, 0) };
        }).filter(part => part.items.length),
        label: new Date(`${key}-01T00:00:00`).toLocaleDateString('en-IN', { month: 'long', year: 'numeric' }),
        total: counted(items).reduce((sum, d) => sum + d.amount, 0),
        open: toggled[key] ?? (searching || i === 0),
      };
    });
  });

}
