import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { FinanceService } from '../core/finance.service';
import { Fund } from '../core/models';
import { FieldComponent } from '../shared/field.component';
import { InrPipe } from '../shared/format.pipes';

@Component({
  selector: 'app-funds',
  imports: [ReactiveFormsModule, FieldComponent, InrPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <h2><span class="ta">நிதித் திட்டங்கள்</span>Funds</h2>
    <div class="split side">
    @if (editing() !== null) {
      <div class="edit-panel">
        <h3>{{ editingId() ? 'Edit' : 'Add' }} fund</h3>
        <form [formGroup]="form" (ngSubmit)="save()" novalidate class="narrow">
          <app-field label="Name (English)" [control]="form.controls.nameEn" [errors]="{ required: 'Required.' }"><input formControlName="nameEn" /></app-field>
          <app-field label="பெயர் (Tamil)" [control]="form.controls.nameTa"><input formControlName="nameTa" /></app-field>
          <app-field class="wide" label="Short description" [control]="form.controls.description"><input formControlName="description" /></app-field>
          <div class="row2">
            <app-field label="Goal (₹)" [control]="form.controls.goal" [errors]="{ required: 'Required.', min: 'Must be 0 or more.' }"><input type="number" formControlName="goal" /></app-field>
            <app-field label="Opening balance" [control]="form.controls.opening" [errors]="{ required: 'Required.' }"><input type="number" formControlName="opening" /></app-field>
          </div>
          <div class="row2">
            <app-field label="Transfers in" [control]="form.controls.transfersIn" [errors]="{ required: 'Required.' }"><input type="number" formControlName="transfersIn" /></app-field>
            <app-field label="Transfers out" [control]="form.controls.transfersOut" [errors]="{ required: 'Required.' }"><input type="number" formControlName="transfersOut" /></app-field>
          </div>
          <div class="row-actions"><button class="btn btn-red btn-sm">Save</button><button type="button" class="btn btn-line btn-sm" (click)="editing.set(null)">Cancel</button></div>
        </form>
      </div>
    }
    <div class="panel">
      <div class="tools"><button type="button" class="btn btn-red btn-sm" (click)="edit(undefined)">+ Add fund</button></div>
      <div class="tw"><table>
        <thead><tr><th>Fund</th><th>Opening</th><th>Collections</th><th>Transfers in</th><th>Expenses</th><th>Transfers out</th><th>Balance</th><th>Goal</th><th>Still to collect</th><th></th></tr></thead>
        <tbody>
          @for (s of finance.fundSummaries(); track s.fund.id) {
            <tr>
              <td>{{ s.fund.nameEn }}<br><small class="ta">{{ s.fund.nameTa }}</small></td>
              <td class="num">{{ s.fund.opening | inr }}</td><td class="num">{{ s.collections | inr }}</td><td class="num">{{ s.fund.transfersIn | inr }}</td>
              <td class="num">{{ s.spent | inr }}</td><td class="num">{{ s.fund.transfersOut | inr }}</td><td class="num"><b>{{ s.balance | inr }}</b></td>
              <td class="num">{{ s.fund.goal | inr }}</td><td class="num">{{ s.toCollect | inr }}</td><td><button type="button" class="btn btn-line btn-sm" (click)="edit(s.fund)">Edit</button></td>
            </tr>
          }
        </tbody>
      </table></div>
      <p class="hint">Balance = opening + collections + transfers in − expenses − transfers out.</p>
    </div>
    </div>`,
})
export class FundsComponent {
  protected readonly finance = inject(FinanceService);
  private readonly fb = inject(NonNullableFormBuilder);
  /** null = closed, undefined-id fund = adding. */
  protected readonly editing = signal<Partial<Fund> | null>(null);
  protected editingId = () => this.editing()?.id;

  protected readonly form = this.fb.group({
    nameEn: ['', Validators.required], nameTa: [''], description: [''],
    goal: [0, [Validators.required, Validators.min(0)]], opening: [0, Validators.required],
    transfersIn: [0, Validators.required], transfersOut: [0, Validators.required],
  });


  protected edit(fund?: Fund): void {
    this.form.reset(fund ?? { nameEn: '', nameTa: '', description: '', goal: 100000, opening: 0, transfersIn: 0, transfersOut: 0 });
    this.editing.set(fund ?? {});
  }

  protected save(): void {
    if (this.form.invalid) { this.form.markAllAsTouched(); return; }
    this.finance.saveFund({ ...this.form.getRawValue(), id: this.editingId() });
    this.editing.set(null);
  }
}
