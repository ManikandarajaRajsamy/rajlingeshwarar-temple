import { ChangeDetectionStrategy, Component, computed, inject, input, OnInit, signal } from '@angular/core';
import { ContentService } from '../core/content.service';
import { FinanceService } from '../core/finance.service';
import { ModalService, ToastService } from '../core/ui.service';
import { sumBy } from '../core/utils';
import { InrPipe } from '../shared/format.pipes';
import { NO_TAX, TaxDetailsComponent, taxComplete, taxOf } from '../shared/tax-details.component';

/** Turns a receipt already paid into a tax receipt, or corrects its PAN details. The money is not touched. */
@Component({
  selector: 'app-tax-dialog',
  imports: [TaxDetailsComponent, InrPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="tax-dialog">
      <h3>Tax receipt (80G)</h3>
      <p>{{ receiptNo() }} · {{ total() | inr }} · {{ lines()[0]?.method }}. Only the tax details and the name on the receipt change.</p>
      <app-tax-details [(value)]="tax" [person]="person()" [address]="address()" [cash]="lines()[0]?.method === 'Cash' ? total() : 0" />
      <div class="tax-acts">
        <button type="button" class="btn btn-line" (click)="modal.close()">Cancel</button>
        <button type="button" class="btn btn-maroon" [disabled]="!ready() || saving()" (click)="save()">Save tax details</button>
      </div>
    </div>`,
})
export class TaxDialogComponent implements OnInit {
  readonly receiptNo = input.required<string>();
  /** What to do once the details are saved, e.g. the download that asked for them. */
  readonly then = input<() => void>();
  protected readonly modal = inject(ModalService);
  private readonly finance = inject(FinanceService);
  private readonly content = inject(ContentService);
  private readonly toast = inject(ToastService);

  protected readonly lines = computed(() => this.finance.donations().filter(d => d.receiptNo === this.receiptNo() && d.status === 'Registered'));
  protected readonly total = computed(() => sumBy(this.lines(), l => l.amount));
  protected readonly person = computed(() => { const d = this.lines()[0]; return d ? d.tax?.name || this.finance.payerName(d.family || d.donorName, d.donorName) : ''; });
  protected readonly address = computed(() => {
    const d = this.lines()[0];
    return d?.tax?.address || this.content.families().find(f => f.name === d?.family)?.address || '';
  });
  protected readonly tax = signal(NO_TAX);
  protected readonly saving = signal(false);
  protected readonly ready = () => !!this.tax().pan && taxComplete(this.tax());

  ngOnInit(): void {
    this.tax.set({ name: this.person(), pan: this.lines()[0]?.tax?.pan ?? '', address: this.address() });
  }

  protected async save(): Promise<void> {
    if (!this.ready() || this.saving()) return;
    this.saving.set(true);
    try {
      await this.finance.setTax(this.receiptNo(), taxOf(this.tax())!);
      this.modal.close();
      this.toast.show(`Tax details saved for ${this.receiptNo()}`);
      this.then()?.();
    } catch (error) { this.toast.show(`Not saved: ${(error as Error).message}`); }
    finally { this.saving.set(false); }
  }
}
