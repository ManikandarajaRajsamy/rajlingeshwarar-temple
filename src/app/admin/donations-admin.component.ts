import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { FinanceService } from '../core/finance.service';
import { Donation, DonationStatus } from '../core/models';
import { ToastService } from '../core/ui.service';
import { FieldComponent } from '../shared/field.component';
import { InrPipe, ShortDatePipe } from '../shared/format.pipes';

type SortKey = 'dateDesc' | 'dateAsc' | 'amountDesc' | 'amountAsc';

@Component({
  selector: 'app-donations-admin',
  imports: [ReactiveFormsModule, FieldComponent, InrPipe, ShortDatePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <h2>Donations</h2>
    @if (registering(); as d) {
      <div class="edit-panel">
        <h3>Register donation</h3>
        <p class="hint">Ref {{ d.reference }} · {{ d.date | shortDate }}</p>
        <form [formGroup]="form" (ngSubmit)="register(d)" novalidate class="narrow">
          <app-field label="Donor name" [control]="form.controls.donorName" [errors]="{ required: 'Required.' }"><input formControlName="donorName" /></app-field>
          <app-field label="Family or member name (required – உறுப்பினர் பெயர்)" [control]="form.controls.family" [errors]="{ required: 'Family or member name is required.' }"><input formControlName="family" /></app-field>
          <div class="row2">
            <app-field label="Fund" [control]="form.controls.fundId">
              <select formControlName="fundId">@for (s of finance.fundSummaries(); track s.fund.id) { <option [value]="s.fund.id">{{ s.fund.nameEn }}</option> }</select>
            </app-field>
            <app-field label="Amount (₹)" [control]="form.controls.amount" [errors]="{ required: 'Required.', min: 'Must be ₹1 or more.' }"><input type="number" min="1" formControlName="amount" /></app-field>
          </div>
          <div class="row-actions"><button class="btn btn-red btn-sm">Register &amp; issue receipt</button><button type="button" class="btn btn-line btn-sm" (click)="registering.set(null)">Cancel</button></div>
        </form>
      </div>
    }
    <div class="panel">
      <div class="tools">
        <div class="f"><label for="don-q">Search</label><input id="don-q" placeholder="Name, mobile, ref…" (input)="query.set(q.value)" #q /></div>
        <div class="f"><label for="don-st">Status</label>
          <select id="don-st" #st (change)="status.set($any(st.value))"><option value="">All</option><option>Pending</option><option>Registered</option><option>Cancelled</option></select></div>
        <div class="f"><label for="don-so">Sort</label>
          <select id="don-so" #so (change)="sort.set($any(so.value))">
            <option value="dateDesc">Date (newest)</option><option value="dateAsc">Date (oldest)</option><option value="amountDesc">Amount (high)</option><option value="amountAsc">Amount (low)</option>
          </select></div>
      </div>
      <div class="tw"><table>
        <thead><tr><th>Date</th><th>Donor</th><th>Mobile</th><th>Fund</th><th>Amount</th><th>Mode</th><th>Ref / Receipt</th><th>Status</th><th>Actions</th></tr></thead>
        <tbody>
          @for (d of rows(); track d.id) {
            <tr>
              <td>{{ d.date | shortDate }}</td>
              <td>{{ d.donorName }}@if (d.family) { <br><small class="muted">{{ d.family }}</small> }</td>
              <td>{{ d.mobile }}</td><td>{{ finance.fundName(d.fundId) }}</td><td class="num">{{ d.amount | inr }}</td><td>{{ d.method }}</td>
              <td><small>{{ d.reference }}<br>{{ d.receiptNo || '—' }}</small></td>
              <td><span class="bd" [class]="'bd ' + d.status">{{ d.status }}</span></td>
              <td>@if (d.status === 'Pending') {
                <div class="mini"><button type="button" class="btn btn-red btn-sm" (click)="startRegister(d)">Register</button><button type="button" class="btn btn-line btn-sm" (click)="cancel(d)">Cancel</button></div>
              } @else { — }</td>
            </tr>
          } @empty { <tr><td colspan="9" class="muted">No matching donations.</td></tr> }
        </tbody>
      </table></div>
    </div>`,
})
export class DonationsAdminComponent {
  protected readonly finance = inject(FinanceService);
  private readonly toast = inject(ToastService);
  private readonly fb = inject(NonNullableFormBuilder);

  protected readonly query = signal('');
  protected readonly status = signal<DonationStatus | ''>('');
  protected readonly sort = signal<SortKey>('dateDesc');
  protected readonly registering = signal<Donation | null>(null);

  protected readonly form = this.fb.group({
    donorName: ['', Validators.required], family: ['', [Validators.required, Validators.pattern(/\S/)]],
    fundId: [''], amount: [1, [Validators.required, Validators.min(1)]],
  });

  protected readonly rows = computed(() => {
    const q = this.query().trim().toLowerCase(), st = this.status();
    const list = this.finance.donations().filter(d => (!st || d.status === st)
      && (!q || [d.donorName, d.family, d.mobile, d.reference, d.receiptNo].join(' ').toLowerCase().includes(q)));
    const by: Record<SortKey, (a: Donation, b: Donation) => number> = {
      dateDesc: (a, b) => b.date.localeCompare(a.date), dateAsc: (a, b) => a.date.localeCompare(b.date),
      amountDesc: (a, b) => b.amount - a.amount, amountAsc: (a, b) => a.amount - b.amount,
    };
    return [...list].sort(by[this.sort()]);
  });

  protected startRegister(d: Donation): void {
    this.form.reset({ donorName: d.donorName, family: d.family, fundId: d.fundId, amount: d.amount });
    this.registering.set(d);
  }

  protected register(d: Donation): void {
    if (this.form.invalid) { this.form.markAllAsTouched(); return; }
    const v = this.form.getRawValue();
    const receiptNo = this.finance.register(d.id, { donorName: v.donorName.trim(), family: v.family.trim(), fundId: v.fundId, amount: v.amount });
    this.registering.set(null);
    this.toast.show(`Registered – receipt ${receiptNo}`);
  }

  protected cancel(d: Donation): void {
    if (confirm('Cancel this pending donation?')) this.finance.cancel(d.id);
  }
}
