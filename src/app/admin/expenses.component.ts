import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { AuthService } from '../core/auth.service';
import { FinanceService } from '../core/finance.service';
import { ExpenseStatus } from '../core/models';
import { ToastService } from '../core/ui.service';
import { FieldComponent } from '../shared/field.component';
import { InrPipe, ShortDatePipe } from '../shared/format.pipes';

@Component({
  selector: 'app-expenses',
  imports: [ReactiveFormsModule, FieldComponent, InrPipe, ShortDatePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <h2>Expenses</h2>
    <div class="split">
    <div class="panel">
      <h3>Add expense</h3>
      <form [formGroup]="form" (ngSubmit)="add()" novalidate class="narrow cols">
        <div class="row2">
          <app-field label="Category" [control]="form.controls.category" [errors]="{ required: 'Required.' }"><input formControlName="category" /></app-field>
          <app-field label="Amount (₹)" [control]="form.controls.amount" [errors]="{ required: 'Required.', min: 'Enter an amount above 0.' }"><input type="number" min="1" formControlName="amount" /></app-field>
        </div>
        <div class="row2">
          <app-field label="Fund" [control]="form.controls.fundId"><select formControlName="fundId">@for (s of finance.fundSummaries(); track s.fund.id) { <option [value]="s.fund.id">{{ s.fund.nameEn }}</option> }</select></app-field>
          <app-field label="Vendor" [control]="form.controls.vendor" [errors]="{ required: 'Required.' }"><input formControlName="vendor" /></app-field>
        </div>
        <app-field class="wide" label="Bill reference" [control]="form.controls.billRef"><input formControlName="billRef" /></app-field>
        <div class="row-actions"><button class="btn btn-red btn-sm">Save as Pending</button></div>
      </form>
    </div>
    <div class="panel">
      <h3>All expenses</h3>
      @if (!auth.isFounder()) { <p class="hint"><b>Admin account:</b> you can add expenses, but only the Founder can approve or reject them.</p> }
      <div class="tw"><table>
        <thead><tr><th>Date</th><th>Category</th><th>Fund</th><th>Vendor</th><th>Bill</th><th>Amount</th><th>Status</th><th>Actions</th></tr></thead>
        <tbody>
          @for (e of rows(); track e.id) {
            <tr>
              <td>{{ e.date | shortDate }}</td><td>{{ e.category }}</td><td>{{ finance.fundName(e.fundId) }}</td><td>{{ e.vendor }}</td><td>{{ e.billRef }}</td>
              <td class="num">{{ e.amount | inr }}</td><td><span [class]="'bd ' + e.status">{{ e.status }}</span></td>
              <td>@if (e.status === 'Pending') {
                <div class="mini">
                  <button type="button" class="btn btn-red btn-sm" [attr.aria-disabled]="!auth.isFounder()" [attr.title]="auth.isFounder() ? null : 'Founder only'" (click)="decide(e.id, 'Approved')">Approve</button>
                  <button type="button" class="btn btn-line btn-sm" [attr.aria-disabled]="!auth.isFounder()" [attr.title]="auth.isFounder() ? null : 'Founder only'" (click)="decide(e.id, 'Rejected')">Reject</button>
                </div>
                @if (!auth.isFounder()) { <small class="hint">Founder only</small> }
              } @else { — }</td>
            </tr>
          }
        </tbody>
      </table></div>
    </div>
    </div>`,
})
export class ExpensesComponent {
  protected readonly finance = inject(FinanceService);
  protected readonly auth = inject(AuthService);
  private readonly toast = inject(ToastService);
  private readonly fb = inject(NonNullableFormBuilder);

  protected readonly rows = computed(() => [...this.finance.expenses()].reverse());
  protected readonly form = this.fb.group({
    category: ['', [Validators.required, Validators.pattern(/\S/)]], amount: [0, [Validators.required, Validators.min(1)]],
    fundId: [this.finance.fundSummaries()[0]?.fund.id ?? ''], vendor: ['', [Validators.required, Validators.pattern(/\S/)]], billRef: [''],
  });

  protected add(): void {
    if (this.form.invalid) { this.form.markAllAsTouched(); return; }
    const v = this.form.getRawValue();
    this.finance.addExpense({ ...v, category: v.category.trim(), vendor: v.vendor.trim(), billRef: v.billRef.trim() });
    this.form.reset({ ...v, category: '', amount: 0, vendor: '', billRef: '' });
    this.toast.show('Expense saved as Pending');
  }

  protected decide(id: string, status: Exclude<ExpenseStatus, 'Pending'>): void {
    this.toast.show(this.finance.decideExpense(id, status)
      ? `Expense ${status.toLowerCase()}` : 'Blocked: only the Founder can approve or reject expenses.');
  }
}
