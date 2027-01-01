import { ChangeDetectionStrategy, ChangeDetectorRef, Component, inject, input, signal, viewChild } from '@angular/core';
import { Router } from '@angular/router';
import { FinanceService } from '../core/finance.service';
import { Donation } from '../core/models';
import { ModalService, ToastService } from '../core/ui.service';
import { ReceiptComponent } from '../shared/receipt.component';
import { TaxDialogComponent } from './tax-dialog.component';

/** The two downloads of a paid receipt: plain, and 80G. The PAN details are asked the first time the 80G one is wanted. */
@Component({
  selector: 'app-receipt-downloads',
  imports: [ReceiptComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @let d = donation();
    <div class="rdl-pair" role="group" [attr.aria-label]="'Download receipt ' + d.receiptNo">
      <button type="button" class="rdl" [disabled]="busy()" [attr.aria-label]="'Download plain receipt ' + d.receiptNo" title="Download plain receipt" (click)="download(false)"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 4v11m-5-5 5 5 5-5M5 20h14"/></svg>{{ long() ? 'Plain receipt' : 'Plain' }}</button>
      <button type="button" class="rdl tax" [disabled]="busy()" [attr.aria-label]="'Download tax receipt ' + d.receiptNo" [title]="d.tax ? 'Download tax receipt' : 'Enter PAN details, then download the tax receipt'" (click)="download(true)">{{ long() ? 'Tax receipt (80G)' : '80G' }}</button>
    </div>
    <button type="button" class="rdl pen" [attr.aria-label]="'Edit receipt details of ' + d.receiptNo" title="Edit receipt" (click)="edit()"><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 20h4L19 9l-4-4L4 16zM13.500 6.500l4 4"/></svg></button>
    @if (removable()) { <button type="button" class="rdl pen bin" [attr.aria-label]="'Delete receipt ' + d.receiptNo" title="Delete receipt" (click)="remove()"><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v5M14 11v5"/></svg></button> }
    @if (lines().length) { <div hidden><app-receipt [lines]="lines()" /></div> }`,
})
export class ReceiptDownloadsComponent {
  readonly donation = input.required<Donation>();
  readonly long = input(false);
  readonly removable = input(false);
  private readonly toast = inject(ToastService);
  private readonly finance = inject(FinanceService);
  private readonly modal = inject(ModalService);
  private readonly router = inject(Router);
  private readonly cdr = inject(ChangeDetectorRef);
  private readonly sheet = viewChild(ReceiptComponent);
  protected readonly lines = signal<Donation[]>([]);
  protected readonly busy = signal(false);

  protected edit(): void { void this.router.navigate(['/admin/donations/edit', this.donation().receiptNo]); window.scrollTo({ top: 0 }); }

  protected remove(): void {
    const no = this.donation().receiptNo;
    const total = this.finance.donations().filter(x => x.receiptNo === no && x.status === 'Registered').reduce((sum, x) => sum + x.amount, 0);
    this.toast.ask(`Delete receipt ${no} of ₹${total.toLocaleString('en-IN')}? It leaves the totals and cannot be restored.`, 'Delete', () => {
      this.finance.deleteReceipt(no).then(
        () => this.toast.show(`Receipt ${no} deleted`),
        (error: Error) => this.toast.show(`Not deleted: ${error.message}`));
    });
  }

  protected details(then?: () => void): void {
    this.modal.open(TaxDialogComponent, { receiptNo: this.donation().receiptNo, ...(then ? { then } : {}) });
  }

  protected async download(tax: boolean): Promise<void> {
    const d = this.donation();
    // a receipt covers every entry sharing its number, e.g. several poojas booked at once
    const all = d.receiptNo ? this.finance.donations().filter(x => x.receiptNo === d.receiptNo && x.status === 'Registered') : [d];
    if (tax && !all[0]?.tax) { this.details(() => void this.download(true)); return; }
    this.busy.set(true);
    this.lines.set(tax ? all : all.map(({ tax: _, ...line }) => line));
    this.cdr.detectChanges();
    try { await this.sheet()?.download(); }
    finally { this.busy.set(false); this.lines.set([]); }
  }
}
