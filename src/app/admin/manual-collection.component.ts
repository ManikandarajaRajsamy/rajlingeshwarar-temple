import { PhoneInputComponent, phoneRequired } from '../shared/phone-input.component';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { ChangeDetectionStrategy, Component, computed, effect, inject, input, linkedSignal, signal, untracked } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ContentService } from '../core/content.service';
import { FinanceService } from '../core/finance.service';
import { Donation, EVENT_FUND_ID, Family, PaymentMethod } from '../core/models';
import { ToastService } from '../core/ui.service';
import { foldSpelling, rupeesInWords, sumBy, todayIso } from '../core/utils';
import { DonorPickerComponent } from '../shared/donor-picker.component';
import { NO_TAX, TaxDetailsComponent, taxComplete, taxOf } from '../shared/tax-details.component';
import { ReceiptNameComponent, membersOf } from '../shared/receipt-name.component';
import { ReceiptTabsComponent } from './receipt-tabs.component';
import { ReceiptDownloadsComponent } from './receipt-downloads.component';
import { FieldComponent } from '../shared/field.component';
import { Router } from '@angular/router';
import { InrPipe, ShortDatePipe } from '../shared/format.pipes';

@Component({
  selector: 'app-manual-collection',
  imports: [ReceiptTabsComponent, ReceiptNameComponent, TaxDetailsComponent, ReceiptDownloadsComponent, PhoneInputComponent, ReactiveFormsModule, DonorPickerComponent, FieldComponent, InrPipe, ShortDatePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="pagebar">
      <h2>New receipt</h2>
      <app-receipt-tabs [active]="booking() ? 'event' : 'donation'" />
      @if (!booking()) {
        <div class="pb-tabs" role="group" aria-label="View">
          <button type="button" [class.on]="view() === 'new'" [attr.aria-pressed]="view() === 'new'" (click)="view.set('new')">New</button>
          <button type="button" [class.on]="view() === 'list'" [attr.aria-pressed]="view() === 'list'" (click)="view.set('list')">History <em>{{ recent().length }}</em></button>
        </div>
        <div class="todaybar">
          <span>Today <b>{{ today().total | inr }}</b></span><span>Cash <b>{{ today().cash | inr }}</b></span><span>UPI <b>{{ today().upi | inr }}</b></span>
        </div>
      }
      @if (eventId()) { <button type="button" class="mc-back" aria-label="Back to event" title="Back to event" (click)="backToEvent()"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M19 12H5m6-6-6 6 6 6"/></svg></button> }
    </div>

    <form class="dn-layout" [hidden]="view() !== 'new'" [formGroup]="form" (ngSubmit)="save()" novalidate>
      <div class="panel dn-steps mc-form">
        <section class="dn-step">
          <h3><i>1</i>{{ booking() ? 'Who is booking?' : 'Who is donating?' }}</h3>
          <div class="dn-two">
            @if (familyId()) { <label class="mc-fixed">Family<input [value]="form.controls.family.value" disabled /></label> }
            @else {
            <app-field label="Family / member name (குடும்பம்)" [control]="form.controls.family" [errors]="{ required: 'Select or type a name.' }">
              <app-donor-picker [control]="form.controls.family" (member)="pickName($event || payer())" (picked)="pickDonor($event)" />
            </app-field>
            }
          <app-receipt-name [value]="form.controls.person.value" [members]="members()" (typed)="form.controls.person.setValue($event)" (picked)="pickName($event)" />
            <app-phone label="Mobile number *" formControlName="mobile" [showError]="form.controls.mobile.touched" />
          </div>
        </section>

        @if (booking()) {
          <section class="dn-step">
            <h3><i>2</i>Which event?</h3>
            @if (event(); as e) {
              <div class="mc-event">
                <time [attr.datetime]="e.date"><b>{{ e.date.slice(8) }}</b><small>{{ monthName(e.date) }}</small></time>
                <span><b>{{ e.title }}</b><small><span class="ta">{{ e.titleTa }}</span>@if (e.titleTa) { · }{{ weekday(e.date) }} · {{ e.type }}</small></span>
                @if (!eventId()) { <button type="button" (click)="chosen.set('')">Change</button> }
              </div>
            } @else {
              <div class="ev-pick">
                <input type="search" class="ev-search" placeholder="Search event name" aria-label="Search events" autocomplete="off" [value]="eventQuery()" (input)="eventQuery.set($any($event.target).value)" (keydown.enter)="$event.preventDefault()" />
                <div class="ev-months" role="group" aria-label="Month">
                  <button type="button" [class.on]="!eventMonth()" [attr.aria-pressed]="!eventMonth()" (click)="eventMonth.set('')">All</button>
                  @for (m of eventMonths(); track m) { <button type="button" [class.on]="eventMonth() === m" [attr.aria-pressed]="eventMonth() === m" (click)="eventMonth.set(m)">{{ monthName(m + '-01') }} {{ m.slice(0, 4) }}</button> }
                </div>
                <ul>
                  @for (e of eventList(); track e.id) {
                    <li><button type="button" (click)="chosen.set(e.id)">
                      <time [attr.datetime]="e.date"><b>{{ e.date.slice(8) }}</b><small>{{ weekday(e.date) }}</small></time>
                      <span><b>{{ e.title }}</b><small>{{ monthName(e.date) }} {{ e.date.slice(0, 4) }} · {{ e.type }}</small></span>
                      @if (e.sponsorIds?.length) { <em>Booked</em> } @else if (e.special) { <em class="need">Needs booking</em> }
                    </button></li>
                  } @empty { <li class="none">{{ content.upcomingEvents().length ? 'No event matches.' : 'No upcoming events. Add one under Events.' }}</li> }
                </ul>
              </div>
            }
          </section>
        } @else {
        <section class="dn-step">
          <h3><i>2</i>Which fund?</h3>
          <fieldset class="dn-funds">
            <legend class="sr-only">Fund</legend>
            @for (s of finance.openFunds(); track s.fund.id) {
              <label>
                <input type="radio" formControlName="fundId" [value]="s.fund.id" />
                <span>
                  <b>{{ s.fund.nameEn }}</b><small class="ta">{{ s.fund.nameTa }}</small>
                  @if (s.fund.goal) { <em class="bar"><u [style.width.%]="s.percent < 100 ? s.percent : 100"></u></em> }
                  <small>{{ !s.fund.goal ? (s.balance | inr) + ' in fund' : s.toCollect ? (s.toCollect | inr) + ' still needed' : 'Goal reached' }}</small>
                </span>
              </label>
            }
          </fieldset>
        </section>
        }

        <section class="dn-step">
          <h3><i>3</i>How much?</h3>
          <div class="dn-amount">
            <app-field label="Amount (₹)" [control]="form.controls.amount" [errors]="{ required: 'Enter the amount.', min: 'Must be ₹1 or more.' }">
              <input class="bigamt" type="number" min="1" inputmode="numeric" placeholder="0" formControlName="amount" />
            </app-field>
            <p class="dn-words" aria-live="polite">{{ words(form.controls.amount.value) }}</p>
            <div class="quick" role="group" aria-label="Common amounts">
              @for (a of amounts; track a) { <button type="button" [attr.aria-pressed]="form.controls.amount.value === a" (click)="form.controls.amount.setValue(a)">{{ a | inr }}</button> }
            </div>
          </div>
        </section>

        <section class="dn-step">
          <h3><i>4</i>Tax details <small>optional</small></h3>
          <app-tax-details [(value)]="tax" [person]="payer()" [who]="familyName()" [address]="donor()?.family?.address ?? ''" [cash]="form.controls.method.value === 'Cash' ? form.controls.amount.value || 0 : 0" />
        </section>
      </div>

      <div class="panel dn-summary mc-form">
        <header><h3>{{ booking() ? 'Booking summary' : 'Donation summary' }}</h3></header>
        <dl>
          <dt>Donor</dt><dd>{{ form.controls.person.value || form.controls.family.value || '—' }}</dd>
          @if (form.controls.person.value && form.controls.person.value !== form.controls.family.value) { <dt>Family</dt><dd>{{ form.controls.family.value }}</dd> }
          @if (booking()) { <dt>Event</dt><dd>{{ event()?.title || '—' }}</dd> }
          @else { <dt>Fund</dt><dd>{{ finance.fundName(form.controls.fundId.value) }}</dd> }
        </dl>
        <fieldset class="opts">
          <legend>Payment mode</legend>
          @for (m of methods; track m) { <label><input type="radio" formControlName="method" [value]="m" /><span>{{ m }}</span></label> }
        </fieldset>
        @if (form.controls.method.value === 'UPI') {
          <app-field label="UPI transaction ID (optional)" [control]="form.controls.reference"><input formControlName="reference" /></app-field>
        }
        <app-field label="Date" [control]="form.controls.date" [errors]="{ required: 'Required.' }"><input type="date" formControlName="date" /></app-field>
        <p class="dn-total"><span>Amount</span><b>{{ (form.controls.amount.value || 0) | inr }}</b></p>
        <button class="btn btn-maroon mc-save" [disabled]="form.invalid || !taxComplete(tax()) || (booking() && !event())">Save &amp; create receipt</button>
        @if (booking() && !familyId()) { <button type="button" class="mc-book" [disabled]="!donor() || !event()" (click)="bookOnly()">Book without payment</button> }
        @if (form.invalid) {
          <ul class="dn-need" aria-label="Needed before saving">
            <li [class.done]="form.controls.family.valid">Donor name</li>
            <li [class.done]="form.controls.amount.valid">Amount</li>
          </ul>
        }
      </div>
    </form>

    <div class="panel recent" [hidden]="view() !== 'list'">
      <h3>Donation history</h3>
      <p class="hint">A saved payment keeps its amount, date, fund and receipt number. Download it as a plain receipt or as a tax receipt (80G).</p>
      <ul>
        @for (d of recent().slice(0, 15); track d.id) {
          <li>
            <i aria-hidden="true">{{ d.donorName.charAt(0) }}</i>
            <span><b>{{ d.tax?.name || finance.donorLabel(d) }}</b><small>{{ d.date | shortDate }} · {{ finance.fundName(d.fundId) }} · {{ d.method }} · {{ d.receiptNo }}</small></span>
            <div class="rdl-set"><app-receipt-downloads [donation]="d" [long]="true" [removable]="true" /></div>
            <strong>{{ d.amount | inr }}</strong>
          </li>
        } @empty { <li class="muted">No donations yet.</li> }
      </ul>
      @if (recent().length > 15) { <p class="hint">Showing the latest 15. The Donations screen has all {{ recent().length }}.</p> }
    </div>`,
})
export class ManualCollectionComponent {
  protected readonly finance = inject(FinanceService);
  private readonly toast = inject(ToastService);
  private readonly router = inject(Router);
  protected readonly content = inject(ContentService);
  private readonly fb = inject(NonNullableFormBuilder);

  /** Set when the money is for an event booking: /admin/add-donation/event/<event>/<family>. */
  readonly booking = input(false);
  readonly eventId = input('');
  readonly familyId = input('');
  protected readonly eventQuery = signal('');
  protected readonly eventMonth = signal('');
  protected readonly eventMonths = computed(() => [...new Set(this.content.upcomingEvents().map(e => e.date.slice(0, 7)))].slice(0, 6));
  protected readonly eventList = computed(() => {
    const q = foldSpelling(this.eventQuery().trim()), month = this.eventMonth();
    return this.content.upcomingEvents().filter(e => (!month || e.date.startsWith(month)) && (!q || foldSpelling(`${e.title} ${e.titleTa}`).includes(q)));
  });
  protected monthName(iso: string): string { return new Date(iso + 'T00:00').toLocaleDateString('en-GB', { month: 'short' }); }
  protected weekday(iso: string): string { return new Date(iso + 'T00:00').toLocaleDateString('en-GB', { weekday: 'short' }); }
  /** The event of the address, else the one picked on this screen. */
  protected readonly chosen = linkedSignal(() => this.eventId());
  protected readonly event = computed(() => this.booking() ? this.content.events().find(e => e.id === this.chosen()) : undefined);

  protected backToEvent(): void { void this.router.navigate(['/admin/events', this.eventId()], { state: { step: 'sponsors' } }); }

  /** The event's fund, and the family with, when only one of them booked, that person. */
  private fillBooking(): boolean {
    const event = this.event(), family = this.content.families().find(f => f.id === this.familyId());
    if (this.familyId() && (!event || !family)) return false;
    this.form.controls.fundId.setValue(EVENT_FUND_ID);
    if (!family || !event) return true;
    this.form.controls.family.setValue(family.name);
    const booked = (event.sponsorIds ?? []).filter(s => s.split('#')[0] === family.id);
    const who = booked.length === 1 ? booked[0].split('#')[1] : undefined;
    const person = who === 'head' ? family.member : who === undefined ? '' : family.people?.[+who]?.name;
    if (person?.trim()) this.form.controls.person.setValue(person.trim());
    return true;
  }

  /** Puts the family on the event, which then shows on the website. */
  private book(name: string): void {
    const event = this.event(), family = this.content.families().find(f => f.name.toLowerCase() === name.toLowerCase());
    if (!event || !family || (event.sponsorIds ?? []).some(s => s.split('#')[0] === family.id)) return;
    this.content.saveEvent({ ...event, status: 'Published', sponsorIds: [...(event.sponsorIds ?? []), family.id] });
  }
  protected bookOnly(): void {
    const family = this.donor()?.family;
    if (!family) return;
    this.book(family.name);
    this.toast.show(`${family.name} booked`);
    if (this.eventId()) this.backToEvent();
    else this.form.controls.family.setValue('');
  }

  protected readonly tax = signal(NO_TAX);
  protected readonly taxComplete = taxComplete;
  protected members(): string[] { return membersOf(this.donor()?.family); }
  /** Another member chosen: a PAN typed for the last one is not theirs. */
  protected pickName(name: string): void {
    if (name !== this.form.controls.person.value) this.tax.update(t => ({ ...t, pan: '' }));
    this.form.controls.person.setValue(name);
  }
  protected payer(): string {
    const { family, person } = this.form.controls;
    return family.value.trim() ? this.finance.payerName(family.value.trim(), person.value.trim() || family.value.trim()) : '';
  }
  protected readonly amounts = [101, 501, 1001, 2001, 5001];
  protected readonly words = rupeesInWords;
  protected readonly methods: PaymentMethod[] = ['Cash', 'UPI'];
  protected readonly view = signal<'new' | 'list'>('new');

  protected readonly form = this.fb.group({
    family: ['', [Validators.required, Validators.pattern(/\S/)]],
    person: [''],
    mobile: ['', phoneRequired],
    fundId: [this.finance.openFunds()[0]?.fund.id ?? ''],
    amount: this.fb.control<number>(null as unknown as number, [Validators.required, Validators.min(1)]),
    method: this.fb.control<PaymentMethod>('Cash'),
    date: [todayIso(), Validators.required],
    reference: [''],
  });

  protected readonly familyName = toSignal(this.form.controls.family.valueChanges, { initialValue: '' });

  /** The registered donor matching the chosen name, with what they have given before. */
  protected readonly donor = computed(() => {
    const name = (this.familyName() ?? '').trim().toLowerCase();
    const family = name ? this.content.families().find(f => f.name.toLowerCase() === name) : undefined;
    if (!family) return null;
    const past = this.finance.gifts().filter(d => d.status === 'Registered' && d.family.toLowerCase() === name);
    const about = [family.kind ?? 'Family', family.place].filter(Boolean).join(' · ');
    return { family, about, count: past.length, total: sumBy(past, d => d.amount), last: past.map(d => d.date).sort().at(-1) ?? '' };
  });

  constructor() {
    const { family, person, mobile } = this.form.controls;
    // a member chosen for one family does not carry over to the next
    // the receipt starts with the family's head, or the name as typed
    family.valueChanges.pipe(takeUntilDestroyed()).subscribe(name => person.setValue(name.trim() ? this.finance.payerName(name.trim()) : ''));
    // fill the donor's saved number, without overwriting one typed by hand
    let filled = '';
    person.valueChanges.pipe(takeUntilDestroyed()).subscribe(name => {
      if (mobile.value && mobile.value !== filled) return;
      filled = this.finance.mobileFor(family.value, name);
      mobile.setValue(filled);
    });
    // filled once, when the event and family records are there
    let filled_ = false;
    effect(() => {
      this.event();
      this.content.families();
      if (this.booking()) untracked(() => { filled_ ||= this.fillBooking(); });
    });
  }

  protected readonly recent = computed(() => this.finance.gifts().filter(d => d.status === 'Registered').reverse().sort((a, b) => b.date.localeCompare(a.date)));
  protected readonly today = computed(() => {
    const list = this.finance.gifts().filter(d => d.status === 'Registered' && d.date === todayIso());
    const by = (m: PaymentMethod) => sumBy(list.filter(d => d.method === m), d => d.amount);
    return { total: sumBy(list, d => d.amount), cash: by('Cash'), upi: by('UPI') };
  });

  protected pickDonor(f: Family): void {
    if (!this.booking() && f.fundId && this.finance.openFunds().some(s => s.fund.id === f.fundId)) this.form.controls.fundId.setValue(f.fundId);
  }

  /** A payment is on its way to the server: a second press must not record it again. */
  private saving = false;
  protected async save(): Promise<void> {
    if (this.form.invalid) { this.form.markAllAsTouched(); return; }
    if (this.saving || !taxComplete(this.tax())) return;
    this.saving = true;
    const v = this.form.getRawValue();
    // a transaction ID typed before switching to Cash does not belong to this payment
    const event = this.event();
    let receiptNo: string;
    try {
      receiptNo = await this.finance.recordManual({ ...v, family: v.family.trim(), person: v.person.trim(), mobile: v.mobile.trim(), reference: v.method === 'UPI' ? v.reference.trim() : '', tax: taxOf(this.tax()),
        ...(event ? { eventId: event.id, pooja: event.title, poojaDate: event.date } : {}) });
    } catch (error) { this.toast.show(`Not saved: ${(error as Error).message}`); return; }
    finally { this.saving = false; }
    if (event) this.book(v.family.trim());
    this.toast.show(`Saved – receipt ${receiptNo}`);
    void this.router.navigateByUrl('/admin/donations').then(() => window.scrollTo({ top: 0 }));
  }

}
