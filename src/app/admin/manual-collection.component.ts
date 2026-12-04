import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ContentService } from '../core/content.service';
import { Family } from '../core/models';
import { FinanceService } from '../core/finance.service';
import { PaymentMethod } from '../core/models';
import { ToastService } from '../core/ui.service';
import { todayIso } from '../core/utils';
import { AvatarComponent } from '../shared/avatar.component';
import { FieldComponent } from '../shared/field.component';
import { InrPipe, ShortDatePipe } from '../shared/format.pipes';

@Component({
  selector: 'app-manual-collection',
  imports: [ReactiveFormsModule, AvatarComponent, FieldComponent, InrPipe, ShortDatePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <h2><span class="ta">கைமுறை வசூல்</span>Manual collection</h2>
    <div class="split">
    <div class="panel">
      <h3>Record a cash / UPI collection</h3>
      <form [formGroup]="form" (ngSubmit)="save()" novalidate class="narrow">
        <app-field label="Family / member name (குடும்பம்)" [control]="form.controls.family" [errors]="{ required: 'Required.' }"><div class="ac">
            <input formControlName="family" autocomplete="off" placeholder="Type to search donors" role="combobox" aria-autocomplete="list" [attr.aria-expanded]="open() && matches().length > 0"
              (input)="query.set(val($event)); open.set(true); active.set(0)" (focus)="open.set(true)" (blur)="open.set(false)" (keydown)="key($event)" />
            @if (open() && matches().length) {
              <ul class="ac-list" role="listbox">
                @for (m of matches(); track m.id; let i = $index) {
                  <li role="option" [class.on]="i === active()" (mousedown)="$event.preventDefault(); pickDonor(m)">
                    <app-avatar [name]="m.name" [photo]="m.photo" />
                    <span><b>{{ m.name }}</b><small>{{ m.kind ?? 'Family' }}@if (m.place) { · {{ m.place }} } · {{ m.tier }}</small></span>
                  </li>
                }
              </ul>
            }
          </div>
        </app-field>
        <app-field label="Fund" [control]="form.controls.fundId">
          <select formControlName="fundId">@for (s of finance.fundSummaries(); track s.fund.id) { <option [value]="s.fund.id">{{ s.fund.nameEn }}</option> }</select>
        </app-field>
        <div class="row2">
          <app-field label="Amount (₹)" [control]="form.controls.amount" [errors]="{ required: 'Required.', min: 'Must be ₹1 or more.' }"><input type="number" min="1" formControlName="amount" /></app-field>
          <app-field label="Mode" [control]="form.controls.method"><select formControlName="method"><option>Cash</option><option>UPI</option></select></app-field>
        </div>
        <div class="row2">
          <app-field label="Date" [control]="form.controls.date" [errors]="{ required: 'Required.' }"><input type="date" formControlName="date" /></app-field>
          <app-field label="Reference (UPI transaction ID, optional)" [control]="form.controls.reference"><input formControlName="reference" /></app-field>
        </div>
        <div class="row-actions"><button class="btn btn-red btn-sm">Save &amp; create receipt</button></div>
      </form>
    </div>
    <div class="panel">
      <h3>Recent manual collections</h3>
      <div class="tw"><table>
        <thead><tr><th>Date</th><th>Donor</th><th>Fund</th><th>Amount</th><th>Mode</th><th>Receipt</th></tr></thead>
        <tbody>
          @for (d of recent(); track d.id) {
            <tr><td>{{ d.date | shortDate }}</td><td>{{ d.family || d.donorName }}</td><td>{{ finance.fundName(d.fundId) }}</td><td class="num">{{ d.amount | inr }}</td><td>{{ d.method }}</td><td>{{ d.receiptNo || 'Not issued' }}</td></tr>
          } @empty { <tr><td colspan="6" class="muted">None yet.</td></tr> }
        </tbody>
      </table></div>
    </div>
    </div>`,
})
export class ManualCollectionComponent {
  protected readonly finance = inject(FinanceService);
  private readonly toast = inject(ToastService);
  private readonly fb = inject(NonNullableFormBuilder);

  protected readonly form = this.fb.group({
    family: ['', [Validators.required, Validators.pattern(/\S/)]],
    fundId: [this.finance.fundSummaries()[0]?.fund.id ?? ''],
    amount: [0, [Validators.required, Validators.min(1)]],
    method: this.fb.control<PaymentMethod>('Cash'),
    date: [todayIso(), Validators.required],
    reference: [''],
  });
  private readonly content = inject(ContentService);
  protected readonly query = signal('');
  protected readonly open = signal(false);
  protected readonly active = signal(0);
  protected val = (e: Event) => (e.target as HTMLInputElement).value;
  /** Existing donors (families and individuals) matching what was typed. */
  protected readonly matches = computed(() => {
    const q = this.query().trim().toLowerCase();
    if (!q) return [];
    return this.content.families()
      .filter(f => `${f.name} ${f.member} ${f.place ?? ''}`.toLowerCase().includes(q))
      .slice(0, 6);
  });

  protected pickDonor(f: Family): void {
    this.form.controls.family.setValue(f.name);
    this.query.set('');
    this.open.set(false);
    if (f.fundId && this.finance.fundSummaries().some(s => s.fund.id === f.fundId)) this.form.controls.fundId.setValue(f.fundId);
  }

  protected key(e: KeyboardEvent): void {
    const n = this.matches().length;
    if (!this.open() || !n) return;
    if (e.key === 'ArrowDown') { e.preventDefault(); this.active.set((this.active() + 1) % n); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); this.active.set((this.active() + n - 1) % n); }
    else if (e.key === 'Enter') { e.preventDefault(); this.pickDonor(this.matches()[this.active()]); }
    else if (e.key === 'Escape') this.open.set(false);
  }

  protected readonly recent = computed(() => this.finance.donations().filter(d => d.source === 'manual').slice(-6).reverse());

  protected save(): void {
    if (this.form.invalid) { this.form.markAllAsTouched(); return; }
    const v = this.form.getRawValue();
    const receiptNo = this.finance.recordManual({ ...v, family: v.family.trim(), reference: v.reference.trim() });
    this.form.reset({ ...this.form.getRawValue(), family: '', amount: 0, reference: '' });
    this.toast.show(`Saved – receipt ${receiptNo}`);
  }
}
