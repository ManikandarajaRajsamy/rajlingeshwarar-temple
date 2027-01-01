import { PhoneInputComponent, phoneRequired } from '../shared/phone-input.component';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ContentService } from '../core/content.service';
import { FinanceService } from '../core/finance.service';
import { Donation, PaymentMethod, POOJA_FUND_ID } from '../core/models';
import { ToastService } from '../core/ui.service';
import { sumBy, todayIso } from '../core/utils';
import { DonorPickerComponent } from '../shared/donor-picker.component';
import { NO_TAX, TaxDetailsComponent, taxComplete, taxOf } from '../shared/tax-details.component';
import { ReceiptNameComponent, membersOf } from '../shared/receipt-name.component';
import { ReceiptTabsComponent } from './receipt-tabs.component';
import { FieldComponent } from '../shared/field.component';
import { Router } from '@angular/router';
import { InrPipe, ShortDatePipe } from '../shared/format.pipes';


@Component({
  selector: 'app-pooja-booking',
  imports: [ReceiptTabsComponent, ReceiptNameComponent, TaxDetailsComponent, PhoneInputComponent, ReactiveFormsModule, DonorPickerComponent, FieldComponent, InrPipe, ShortDatePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="pagebar">
      <h2>New receipt</h2>
      <app-receipt-tabs active="pooja" />
      <div class="pb-tabs" role="group" aria-label="View">
        <button type="button" [class.on]="view() === 'new'" [attr.aria-pressed]="view() === 'new'" (click)="view.set('new')">New</button>
        <button type="button" [class.on]="view() === 'list'" [attr.aria-pressed]="view() === 'list'" (click)="view.set('list')">Bookings <em>{{ upcomingCount() }}</em></button>
      </div>
      <div class="todaybar"><span>Pooja fund <b>{{ fundBalance() | inr }}</b></span></div>
    </div>

    <form class="dn-layout" [hidden]="view() !== 'new'" [formGroup]="form" (ngSubmit)="save()" novalidate>
      <div class="panel dn-steps mc-form pb-form">
        <section class="dn-step">
          <h3><i>1</i>Who is booking?</h3>
          <div class="dn-two">
            <app-field label="Devotee / family name" [control]="form.controls.family"><app-donor-picker [control]="form.controls.family" (member)="pickName($event || payer())" /></app-field>
          <app-receipt-name [value]="form.controls.person.value" [members]="members()" (typed)="form.controls.person.setValue($event)" (picked)="pickName($event)" />
            <app-phone label="Mobile number *" formControlName="mobile" [showError]="form.controls.mobile.touched" />
          </div>
        </section>

        <section class="dn-step">
          <h3><i>2</i>Which pooja?</h3>
          <fieldset class="pb-poojas">
            <legend class="sr-only">Pooja</legend>
            <div class="pb-thead" aria-hidden="true"><span>Pooja</span><span class="ta">பூஜை</span><span>Amount</span></div>
            @for (r of rates(); track $index) {
              <label class="pb-line">
                <input type="checkbox" [checked]="isPicked(r.name)" (change)="toggle(r)" />
                <span class="pb-row">
                  <i aria-hidden="true"></i>
                  <span class="pb-name"><b>{{ r.title }}</b>@if (r.extras) { <small>with {{ r.extras }}</small> }</span>
                  <span class="ta pb-ta">{{ r.ta }}</span>
                  @if (r.price) { <strong>{{ r.price | inr }}</strong> } @else { <em>On request</em> }
                </span>
              </label>
            }
          </fieldset>
        </section>

        <section class="dn-step">
          <h3><i>3</i>Dates and amount</h3>
          <div class="pb-cart">
            @if (items().length) {
              <ul>
                @for (i of items(); track i.name) {
                  <li>
                    <b>{{ i.title }}</b>
                    <button type="button" [attr.aria-label]="'Remove ' + i.title" (click)="remove(i.name)">×</button>
                    <input type="date" [attr.aria-label]="'Date of ' + i.title" [min]="today" [value]="i.date" (input)="setDate(i.name, $event)" />
                    <span class="pb-amt">₹<input type="number" min="1" placeholder="Amount" [attr.aria-label]="'Amount for ' + i.title" [value]="i.amount ?? ''" (input)="setAmount(i.name, $event)" /></span>
                  </li>
                }
              </ul>
            } @else { <p class="pb-none">Tick one or more poojas above.</p> }
          </div>
        </section>

        <section class="dn-step">
          <h3><i>4</i>Tax details <small>optional</small></h3>
          <app-tax-details [(value)]="tax" [person]="payer()" [who]="familyName()" [address]="address()" [cash]="form.controls.method.value === 'Cash' ? total() : 0" />
        </section>
      </div>

      <div class="panel dn-summary mc-form">
        <header><h3>Booking summary</h3></header>
        <dl>
          <dt>Name</dt><dd>{{ form.controls.person.value || '—' }}</dd>
          <dt>Family</dt><dd>{{ form.controls.family.value || '—' }}</dd>
          <dt>Poojas</dt><dd>{{ items().length }}</dd>
        </dl>
        <fieldset class="opts">
          <legend>Payment mode</legend>
          @for (m of methods; track m) { <label><input type="radio" formControlName="method" [value]="m" /><span>{{ m }}</span></label> }
        </fieldset>
        <p class="dn-total"><span>Amount</span><b>{{ total() | inr }}</b></p>
        <button class="btn btn-maroon mc-save" [disabled]="!ready()">Book &amp; create receipt</button>
        @if (form.invalid || !items().length) { <p class="hint mc-hint">Choose a name and at least one pooja.</p> }
        @else if (!ready()) { <p class="hint mc-hint">Each pooja needs an amount and a date from today onwards, and a PAN if entered must be complete.</p> }
      </div>
    </form>

    <div class="panel recent pb-list" [hidden]="view() !== 'list'">
      <div class="phead">
        <h3>Bookings</h3>
        <div class="pb-toggle" role="group" aria-label="Which bookings to show">
          <button type="button" [class.on]="!past()" [attr.aria-pressed]="!past()" (click)="past.set(false)">Upcoming</button>
          <button type="button" [class.on]="past()" [attr.aria-pressed]="past()" (click)="past.set(true)">Past</button>
        </div>
      </div>
      <ul>
        @for (b of list(); track b.id) {
          <li>
            <i aria-hidden="true">{{ b.poojaDate!.slice(8) }}</i>
            <span><b>{{ b.pooja }}</b><small>{{ b.poojaDate === today ? 'Today' : (b.poojaDate | shortDate) }} · {{ finance.donorLabel(b) }}@if (b.mobile) { · {{ b.mobile }} } · {{ b.method }} · {{ b.receiptNo }}</small></span>
            <strong>{{ b.amount | inr }}</strong>
            @if (!past()) { <button type="button" class="btn btn-line btn-sm" (click)="cancel(b)">Cancel</button> }
          </li>
        } @empty { <li class="muted">{{ past() ? 'No past bookings.' : 'No upcoming bookings.' }}</li> }
      </ul>
    </div>`,
})
export class PoojaBookingComponent {
  protected readonly finance = inject(FinanceService);
  private readonly content = inject(ContentService);
  private readonly toast = inject(ToastService);
  private readonly router = inject(Router);
  private readonly fb = inject(NonNullableFormBuilder);

  protected readonly today = todayIso();
  protected readonly methods: PaymentMethod[] = ['Cash', 'UPI'];
  protected readonly past = signal(false);
  protected readonly view = signal<'new' | 'list'>('new');

  /** The pooja list and prices are the ones shown on the website. */
  protected readonly rates = computed(() => this.content.site().rates.items.map(r => {
    const name = r.nameEn || r.nameTa;
    const [title, ...rest] = name.replace(/\s*\(together\)/i, '').split(' · ');
    return { name, title, extras: rest.join(', '), ta: r.nameEn ? r.nameTa : '', price: r.price };
  }));

  protected readonly form = this.fb.group({
    family: ['', [Validators.required, Validators.pattern(/\S/)]], person: [''], mobile: ['', phoneRequired],
    method: this.fb.control<PaymentMethod>('Cash'),
  });

  protected readonly familyName = toSignal(this.form.controls.family.valueChanges, { initialValue: '' });

  constructor() {
    // the receipt starts with the family's head, or the name as typed
    this.form.controls.family.valueChanges.pipe(takeUntilDestroyed()).subscribe(name => this.form.controls.person.setValue(name.trim() ? this.finance.payerName(name.trim()) : ''));
    // fill the donor's saved number, without overwriting one typed by hand
    let filled = '';
    this.form.controls.person.valueChanges.pipe(takeUntilDestroyed()).subscribe(person => {
      const mobile = this.form.controls.mobile;
      if (mobile.value && mobile.value !== filled) return;
      filled = this.finance.mobileFor(this.form.controls.family.value, person);
      mobile.setValue(filled);
    });
  }

  private readonly bookings = computed(() => this.finance.registered().filter(d => d.source === 'pooja' && d.poojaDate));
  protected readonly upcomingCount = computed(() => this.bookings().filter(b => b.poojaDate! >= todayIso()).length);
  protected readonly list = computed(() => this.past()
    ? this.bookings().filter(b => b.poojaDate! < todayIso()).sort((a, b) => b.poojaDate!.localeCompare(a.poojaDate!))
    : this.bookings().filter(b => b.poojaDate! >= todayIso()).sort((a, b) => a.poojaDate!.localeCompare(b.poojaDate!)));
  protected readonly fundBalance = computed(() => sumBy(this.finance.fundSummaries().filter(s => s.fund.id === POOJA_FUND_ID), s => s.balance));

  /** Poojas ticked for this booking, each with its own date and amount. */
  protected readonly items = signal<{ name: string; title: string; date: string; amount: number | null }[]>([]);
  protected readonly total = computed(() => sumBy(this.items(), i => i.amount ?? 0));

  protected isPicked(name: string): boolean { return this.items().some(i => i.name === name); }

  protected toggle(r: { name: string; title: string; price: number | null }): void {
    if (this.isPicked(r.name)) this.remove(r.name);
    else this.items.update(list => [...list, { name: r.name, title: r.title, date: todayIso(), amount: r.price }]);
  }

  protected remove(name: string): void { this.items.update(list => list.filter(i => i.name !== name)); }

  protected setDate(name: string, e: Event): void { this.change(name, { date: (e.target as HTMLInputElement).value }); }

  protected setAmount(name: string, e: Event): void { this.change(name, { amount: Number((e.target as HTMLInputElement).value) || null }); }

  private change(name: string, patch: { date?: string; amount?: number | null }): void {
    this.items.update(list => list.map(i => i.name === name ? { ...i, ...patch } : i));
  }

  protected readonly tax = signal(NO_TAX);
  protected members(): string[] {
    const name = this.form.controls.family.value.trim().toLowerCase();
    return membersOf(this.content.families().find(f => f.name.toLowerCase() === name));
  }
  /** Another member chosen: a PAN typed for the last one is not theirs. */
  protected pickName(name: string): void {
    if (name !== this.form.controls.person.value) this.tax.update(t => ({ ...t, pan: '' }));
    this.form.controls.person.setValue(name);
  }
  protected payer(): string {
    const family = this.form.controls.family.value.trim();
    return family ? this.finance.payerName(family, this.form.controls.person.value.trim() || family) : '';
  }
  protected address(): string {
    const name = this.form.controls.family.value.trim().toLowerCase();
    return this.content.families().find(f => f.name.toLowerCase() === name)?.address ?? '';
  }

  /** Called from the template, so it sees the latest form state. */
  protected ready(): boolean {
    return this.form.valid && taxComplete(this.tax()) && this.items().length > 0 && this.items().every(i => (i.amount ?? 0) >= 1 && i.date >= this.today);
  }

  /** A booking is on its way to the server: a second press must not record it again. */
  private saving = false;
  protected async save(): Promise<void> {
    if (!this.ready() || this.saving) return;
    this.saving = true;
    const v = this.form.getRawValue();
    let receiptNo: string;
    try {
      receiptNo = await this.finance.bookPoojas(
        { family: v.family.trim(), person: v.person.trim(), mobile: v.mobile.trim(), method: v.method, tax: taxOf(this.tax()) },
        this.items().map(i => ({ pooja: i.name, poojaDate: i.date, amount: i.amount! })));
    } catch (error) { this.toast.show(`Not saved: ${(error as Error).message}`); return; }
    finally { this.saving = false; }
    this.toast.show(`Booked – receipt ${receiptNo}`);
    void this.router.navigateByUrl('/admin/donations').then(() => window.scrollTo({ top: 0 }));
  }


  protected cancel(b: Donation): void {
    this.toast.ask(`Cancel the booking of ${b.family} on ${b.poojaDate}? The amount leaves the Pooja fund.`, 'Cancel booking', async () => {
      try { await this.finance.cancel(b.id); }
      catch (error) { this.toast.show(`Not cancelled: ${(error as Error).message}`); return; }
      this.toast.show('Booking cancelled');
    });
  }

}
