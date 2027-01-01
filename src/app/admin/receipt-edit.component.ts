import { Location } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, effect, inject, input, signal, untracked } from '@angular/core';
import { Router } from '@angular/router';
import { ContentService } from '../core/content.service';
import { Correction, FinanceService } from '../core/finance.service';
import { Donation, PaymentMethod } from '../core/models';
import { ToastService } from '../core/ui.service';
import { sumBy, todayIso } from '../core/utils';
import { InrPipe } from '../shared/format.pipes';
import { NO_TAX, TaxDetailsComponent, taxComplete, taxOf } from '../shared/tax-details.component';

interface Line { id: string; label: string; date: string; fundId: string; amount: number | null; poojaDate?: string; booking: boolean; pooja: boolean; }

/** Edits every detail of a saved receipt. */
@Component({
  selector: 'app-receipt-edit',
  imports: [TaxDetailsComponent, InrPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="pagebar">
      <button type="button" class="re-back" aria-label="Back" title="Back" (click)="back()"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M19 12H5m6-6-6 6 6 6"/></svg></button>
      <h2>Edit receipt <span>{{ receiptNo() }}</span></h2>
    </div>

    @if (lines().length) {
      <form class="dn-layout" (submit)="$event.preventDefault(); save()" novalidate>
        <div class="panel dn-steps mc-form rc-edit">
          <section class="dn-step">
            <h3><i>1</i>Who gave?</h3>
            <div class="re-grid">
              <label>Family / donor name<input [value]="family()" maxlength="120" [disabled]="event()" (input)="family.set($any($event.target).value)" /></label>
              <label>Name on receipt<input [value]="donor()" maxlength="120" (input)="setDonor($any($event.target).value)" /></label>
              @if (members().length) {
                <div class="re-wide re-chips" role="group" aria-label="Family members">
                  @for (m of members(); track m) { <button type="button" [class.on]="donor() === m" [attr.aria-pressed]="donor() === m" (click)="setDonor(m)">{{ m }}</button> }
                </div>
              }
              <label>Mobile<input type="tel" [value]="mobile()" maxlength="20" (input)="mobile.set($any($event.target).value)" /></label>
            </div>
          </section>

          <section class="dn-step">
            <h3><i>2</i>Payment</h3>
            @for (l of lines(); track l.id) {
              <div class="re-grid re-line">
                @if (l.booking) { <p class="re-wide re-what">{{ l.label }}</p> }
                @else {
                  <label>Fund
                    <select (change)="patch(l.id, { fundId: $any($event.target).value })">
                      @for (f of finance.openFunds(); track f.fund.id) { <option [value]="f.fund.id" [selected]="f.fund.id === l.fundId">{{ f.fund.nameEn }}</option> }
                    </select></label>
                }
                <label>Amount (₹)<input type="number" min="1" [value]="l.amount ?? ''" (input)="patch(l.id, { amount: $any($event.target).valueAsNumber || null })" /></label>
                <label>Date received<input type="date" [max]="today" [value]="l.date" (input)="patch(l.id, { date: $any($event.target).value })" /></label>
                @if (l.pooja) { <label>Pooja date<input type="date" [value]="l.poojaDate ?? ''" (input)="patch(l.id, { poojaDate: $any($event.target).value })" /></label> }
              </div>
            }
            <div class="re-grid re-pay">
              <div class="re-field"><span>Payment mode</span>
                <div class="re-seg" role="group" aria-label="Payment mode">@for (m of methods; track m) { <button type="button" [class.on]="method() === m" [attr.aria-pressed]="method() === m" (click)="method.set(m)">{{ m }}</button> }</div>
              </div>
              @if (method() === 'UPI') { <label>UPI transaction ID (optional)<input [value]="reference()" maxlength="80" (input)="reference.set($any($event.target).value)" /></label> }
            </div>
          </section>

          <section class="dn-step">
            <h3><i>3</i>Tax details <small>optional</small></h3>
            <app-tax-details [(value)]="tax" [who]="receiptNo()" [person]="person" [address]="address" [cash]="method() === 'Cash' ? total() : 0" />
          </section>
        </div>

        <div class="panel dn-summary mc-form">
          <header><h3>Receipt summary</h3></header>
          <dl>
            <dt>Name</dt><dd>{{ donor() || '—' }}</dd>
            <dt>Family</dt><dd>{{ family() || '—' }}</dd>
            <dt>Mode</dt><dd>{{ method() }}</dd>
          </dl>
          <p class="dn-total"><span>Amount</span><b>{{ total() | inr }}</b></p>
          <p class="re-note" [class.warn]="replacing()" aria-live="polite">
            @if (replacing()) { {{ receiptNo() }} stays in history as Replaced, and a <b>new receipt number</b> is issued. }
            @else { The receipt number stays {{ receiptNo() }}. }
          </p>
          <button class="btn btn-maroon mc-save" [disabled]="!ready() || saving()">{{ replacing() ? 'Save as new receipt' : 'Save changes' }}</button>
          <button type="button" class="re-cancel" (click)="back()">Cancel</button>
        </div>
      </form>
    } @else { <div class="panel"><p class="muted">No saved receipt with this number.</p></div> }`,
})
export class ReceiptEditComponent {
  readonly receiptNo = input.required<string>();
  private readonly router = inject(Router);
  private readonly location = inject(Location);
  protected readonly finance = inject(FinanceService);
  private readonly content = inject(ContentService);
  private readonly toast = inject(ToastService);

  protected readonly methods: PaymentMethod[] = ['Cash', 'UPI'];
  protected readonly today = todayIso();
  protected readonly family = signal('');
  protected readonly donor = signal('');
  protected readonly mobile = signal('');
  protected readonly method = signal<PaymentMethod>('Cash');
  protected readonly reference = signal('');
  protected readonly lines = signal<Line[]>([]);
  protected readonly tax = signal(NO_TAX);
  protected readonly event = signal(false);
  protected readonly saving = signal(false);
  /** What the tax fields start from. Fixed, so that retyping the name does not clear the PAN. */
  protected person = '';
  protected address = '';

  protected readonly total = computed(() => sumBy(this.lines(), l => l.amount ?? 0));
  protected readonly members = computed(() => {
    const name = this.family().trim().toLowerCase();
    const f = this.content.families().find(x => x.name.trim().toLowerCase() === name);
    return f ? [...new Set([f.member, ...(f.people ?? []).map(p => p.name)].map(n => n?.trim()).filter((n): n is string => !!n))] : [];
  });

  constructor() {
    // filled once, when the records are there (they may still be loading if the page was opened by its address)
    let loaded = '';
    effect(() => {
      const no = this.receiptNo();
      this.finance.donations();
      untracked(() => { if (loaded !== no && this.load()) loaded = no; });
    });
  }

  protected back(): void {
    if ((history.state?.navigationId ?? 1) > 1) this.location.back();
    else void this.router.navigateByUrl('/admin/donations');
  }

  private load(): boolean {
    const all: Donation[] = this.finance.donations().filter(d => d.receiptNo === this.receiptNo() && d.status === 'Registered');
    const d = all[0];
    if (!d) return false;
    this.family.set(d.family || d.donorName);
    this.donor.set(d.donorName);
    this.mobile.set(d.mobile ?? '');
    this.method.set(d.method);
    this.reference.set(d.reference === '—' ? '' : d.reference);
    this.event.set(!!d.eventId);
    this.lines.set(all.map(l => ({
      id: l.id, label: l.pooja || this.finance.fundName(l.fundId), date: l.date, fundId: l.fundId, amount: l.amount, poojaDate: l.poojaDate,
      booking: l.source === 'pooja' || !!l.eventId, pooja: l.source === 'pooja',
    })));
    this.person = d.tax?.name || this.finance.payerName(d.family || d.donorName, d.donorName);
    this.address = d.tax?.address || this.content.families().find(f => f.name === d.family)?.address || '';
    this.tax.set({ name: this.person, pan: d.tax?.pan ?? '', address: this.address });
    return true;
  }

  /** The name on the PAN follows, unless it was typed differently. */
  protected setDonor(name: string): void {
    const before = this.donor();
    this.donor.set(name);
    this.tax.update(t => t.name === before ? { ...t, name } : t);
  }

  protected patch(id: string, change: Partial<Line>): void { this.lines.update(list => list.map(l => l.id === id ? { ...l, ...change } : l)); }

  private correction(): Correction {
    return {
      donorName: this.donor().trim(), family: this.family().trim(), mobile: this.mobile().trim(), method: this.method(),
      reference: this.method() === 'UPI' ? this.reference().trim() : '', tax: taxOf(this.tax()),
      lines: this.lines().map(l => ({ id: l.id, date: l.date, fundId: l.fundId, amount: l.amount ?? 0, ...(l.poojaDate ? { poojaDate: l.poojaDate } : {}) })),
    };
  }

  protected replacing(): boolean { return !this.saving() && this.lines().length > 0 && this.finance.replaces(this.receiptNo(), this.correction()); }

  protected ready(): boolean {
    return !!this.donor().trim() && !!this.family().trim() && this.lines().length > 0 && this.lines().every(l => (l.amount ?? 0) >= 1 && !!l.date) && taxComplete(this.tax());
  }

  protected async save(): Promise<void> {
    if (!this.ready() || this.saving()) return;
    const next = this.correction();
    this.saving.set(true);
    try {
      const number = await this.finance.correct(this.receiptNo(), next);
      this.back();
      this.toast.show(number === this.receiptNo() ? `Receipt ${number} updated` : `Saved as new receipt ${number}`);
    } catch (error) { this.toast.show(`Not saved: ${(error as Error).message}`); }
    finally { this.saving.set(false); }
  }
}
