import { PhoneInputComponent, phoneRequired } from '../shared/phone-input.component';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ContentService } from '../core/content.service';
import { FinanceService } from '../core/finance.service';
import { Donation, Family, PaymentMethod } from '../core/models';
import { ToastService } from '../core/ui.service';
import { rupeesInWords, sumBy, todayIso } from '../core/utils';
import { ContributorComponent } from '../shared/contributor.component';
import { DonorPickerComponent } from '../shared/donor-picker.component';
import { FieldComponent } from '../shared/field.component';
import { AvatarComponent } from '../shared/avatar.component';
import { RouterLink } from '@angular/router';
import { InrPipe, ShortDatePipe } from '../shared/format.pipes';

@Component({
  selector: 'app-manual-collection',
  imports: [PhoneInputComponent, AvatarComponent, RouterLink, ReactiveFormsModule, ContributorComponent, DonorPickerComponent, FieldComponent, InrPipe, ShortDatePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="pagebar">
      <h2>Add donation <span class="ta">நன்கொடை</span></h2>
      <div class="pb-tabs" role="group" aria-label="View">
        <button type="button" [class.on]="view() === 'new'" [attr.aria-pressed]="view() === 'new'" (click)="view.set('new')">New donation</button>
        <button type="button" [class.on]="view() === 'list'" [attr.aria-pressed]="view() === 'list'" (click)="view.set('list')">History <em>{{ recent().length }}</em></button>
      </div>
      <div class="todaybar">
        <span>Today <b>{{ today().total | inr }}</b></span><span>Cash <b>{{ today().cash | inr }}</b></span><span>UPI <b>{{ today().upi | inr }}</b></span>
      </div>
    </div>

    @if (receipt(); as r) {
      <div class="panel rc-done" role="status">
        <i aria-hidden="true">✓</i>
        <span><b>Receipt {{ r.receiptNo }} saved</b><small>{{ finance.donorLabel(r) }} · {{ r.amount | inr }}</small></span>
        <a class="btn btn-maroon btn-sm" routerLink="/admin/donations">Receipt in Donations</a>
        <button type="button" class="btn btn-line btn-sm" (click)="receipt.set(null)">Close</button>
      </div>
    }

    <form class="dn-layout" [hidden]="view() !== 'new'" [formGroup]="form" (ngSubmit)="save()" novalidate>
      <div class="panel dn-steps mc-form">
        <section class="dn-step">
          <h3><i>1</i>Who is donating?</h3>
          <div class="dn-two">
            <app-field label="Family / member name (குடும்பம்)" [control]="form.controls.family" [errors]="{ required: 'Select or type a name.' }">
              <app-donor-picker [control]="form.controls.family" (member)="form.controls.person.setValue($event)" (picked)="pickDonor($event)" />
            </app-field>
            <app-phone label="Mobile number *" formControlName="mobile" [showError]="form.controls.mobile.touched" />
          </div>
          @if (donor(); as d) {
            <div class="dn-donor">
              <app-avatar [name]="d.family.name" [photo]="d.family.photo" />
              <span><b>{{ d.family.name }}</b><small>{{ d.about }}</small></span>
              <span class="dn-past">@if (d.count) { <b>{{ d.total | inr }}</b><small>{{ d.count }} donation{{ d.count > 1 ? 's' : '' }} · last {{ d.last | shortDate }}</small> } @else { <small>First donation</small> }</span>
              <button type="button" (click)="form.controls.family.setValue('')">Change</button>
            </div>
          }
          @if (familyName()) { <app-contributor [family]="familyName()" [control]="form.controls.person" /> }
          @else { <p class="dn-note">After choosing a family you can pick one member, or give for the whole family.</p> }
        </section>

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

        <section class="dn-step">
          <h3><i>3</i>How much?</h3>
          <div class="dn-amount">
            <app-field label="Amount (₹)" [control]="form.controls.amount" [errors]="{ required: 'Enter the amount.', min: 'Must be ₹1 or more.' }">
              <input class="bigamt" type="number" min="1" inputmode="numeric" placeholder="0" formControlName="amount" />
            </app-field>
            <p class="dn-words" aria-live="polite">{{ words(form.controls.amount.value) || 'Type an amount or tap one' }}</p>
            <div class="quick" role="group" aria-label="Common amounts">
              @for (a of amounts; track a) { <button type="button" [attr.aria-pressed]="form.controls.amount.value === a" (click)="form.controls.amount.setValue(a)">{{ a | inr }}</button> }
            </div>
          </div>
        </section>
      </div>

      <div class="panel dn-summary mc-form">
        <header><h3>Donation summary</h3></header>
        <dl>
          <dt>Donor</dt><dd>{{ form.controls.person.value || form.controls.family.value || '—' }}</dd>
          @if (form.controls.person.value && form.controls.person.value !== form.controls.family.value) { <dt>Family</dt><dd>{{ form.controls.family.value }}</dd> }
          <dt>Fund</dt><dd>{{ finance.fundName(form.controls.fundId.value) }}</dd>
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
        <button class="btn btn-maroon mc-save" [disabled]="form.invalid">Save &amp; create receipt</button>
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
      <ul>
        @for (d of recent().slice(0, 15); track d.id) {
          <li>
            <i aria-hidden="true">{{ d.donorName.charAt(0) }}</i>
            <span><b>{{ finance.donorLabel(d) }}</b><small>{{ d.date | shortDate }} · {{ finance.fundName(d.fundId) }} · {{ d.method }} · {{ d.receiptNo }}</small></span>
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
  private readonly content = inject(ContentService);
  private readonly fb = inject(NonNullableFormBuilder);

  protected readonly amounts = [101, 501, 1001, 2001, 5001];
  protected readonly words = rupeesInWords;
  protected readonly methods: PaymentMethod[] = ['Cash', 'UPI'];
  protected readonly receipt = signal<Donation | null>(null);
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
    family.valueChanges.pipe(takeUntilDestroyed()).subscribe(() => person.setValue(''));
    // fill the donor's saved number, without overwriting one typed by hand
    let filled = '';
    person.valueChanges.pipe(takeUntilDestroyed()).subscribe(name => {
      if (mobile.value && mobile.value !== filled) return;
      filled = this.finance.mobileFor(family.value, name);
      mobile.setValue(filled);
    });
  }

  protected readonly recent = computed(() => this.finance.gifts().filter(d => d.status === 'Registered').reverse().sort((a, b) => b.date.localeCompare(a.date)));
  protected readonly today = computed(() => {
    const list = this.finance.gifts().filter(d => d.status === 'Registered' && d.date === todayIso());
    const by = (m: PaymentMethod) => sumBy(list.filter(d => d.method === m), d => d.amount);
    return { total: sumBy(list, d => d.amount), cash: by('Cash'), upi: by('UPI') };
  });

  protected pickDonor(f: Family): void {
    if (f.fundId && this.finance.openFunds().some(s => s.fund.id === f.fundId)) this.form.controls.fundId.setValue(f.fundId);
  }

  /** A payment is on its way to the server: a second press must not record it again. */
  private saving = false;
  protected async save(): Promise<void> {
    if (this.form.invalid) { this.form.markAllAsTouched(); return; }
    if (this.saving) return;
    this.saving = true;
    const v = this.form.getRawValue();
    // a transaction ID typed before switching to Cash does not belong to this payment
    let receiptNo: string;
    try {
      receiptNo = await this.finance.recordManual({ ...v, family: v.family.trim(), person: v.person.trim(), mobile: v.mobile.trim(), reference: v.method === 'UPI' ? v.reference.trim() : '' });
    } catch (error) { this.toast.show(`Not saved: ${(error as Error).message}`); return; }
    finally { this.saving = false; }
    this.receipt.set(this.finance.donations().find(d => d.receiptNo === receiptNo) ?? null);
    this.form.reset({ ...v, family: '', person: '', mobile: '', amount: null as unknown as number, reference: '' });
    this.toast.show(`Saved – receipt ${receiptNo}`);
  }

}
