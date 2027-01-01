import { ChangeDetectionStrategy, Component, computed, ElementRef, inject, input } from '@angular/core';
import { ContentService } from '../core/content.service';
import { FinanceService } from '../core/finance.service';
import { Donation } from '../core/models';
import { rupeesInWords, sumBy } from '../core/utils';
import { jpegToPdf } from './pdf';
import { FOUNDER_SIGNATURE } from './signature';
import { ToastService } from '../core/ui.service';

/** Temple receipt for one receipt number; download() saves this sheet as a PDF. */
@Component({
  selector: 'app-receipt',
  imports: [],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (first(); as r) {
      @let t = temple();
      <article class="rc">
        <header class="rc-head">
          <span class="rc-om" aria-hidden="true">ॐ</span>
          <div>
            <h2>{{ t.nameEn }}</h2>
            <p class="rc-addr">{{ t.address }} · Phone: {{ t.phone }}</p>
          </div>
        </header>

        <div class="rc-title">
          <dl><dt>Receipt No.</dt><dd>{{ r.receiptNo }}</dd></dl>
          <h3>{{ r.tax ? 'Donation Receipt (80G)' : 'Donation Receipt' }}</h3>
          <dl><dt>Date</dt><dd>{{ date(r.date) }}</dd></dl>
        </div>

        @if (r.tax && (t.pan || t.reg12a || t.approval80g)) {
          <dl class="rc-reg">
            @if (t.pan) { <div><dt>Trust PAN</dt><dd>{{ t.pan }}</dd></div> }
            @if (t.reg12a) { <div><dt>12A / 12AB Registration</dt><dd>{{ t.reg12a }}</dd></div> }
            @if (t.approval80g) {
              <div><dt>80G Approval</dt><dd>{{ t.approval80g }}</dd>
                @if (t.valid80gFrom && t.valid80gTo) { <dd class="rc-valid">Valid {{ date(t.valid80gFrom) }} to {{ date(t.valid80gTo) }}</dd> }
              </div>
            }
          </dl>
        }

        <dl class="rc-from">
          <div><dt>Received with thanks from</dt><dd class="rc-name">{{ from(r) }}</dd></div>
          @if (r.family && r.family !== from(r)) { <div><dt>Family</dt><dd>{{ r.family }}</dd></div> }
          @if (r.mobile) { <div><dt>Mobile</dt><dd>{{ r.mobile }}</dd></div> }
          @if (r.tax) { <div><dt>PAN</dt><dd>{{ r.tax.pan }}</dd></div> }
          @if (r.tax?.address || address(); as a) { <div><dt>Address</dt><dd>{{ a }}</dd></div> }
          @if (dateHead(); as head) { <div><dt>{{ head }}</dt><dd class="rc-held">{{ heldDays() }}</dd></div> }
        </dl>

        <table>
          <thead><tr><th>Particulars</th><th>Fund / Purpose</th><th>Amount (₹)</th></tr></thead>
          <tbody>
            @for (l of lines(); track l.id) {
              <tr><td>{{ l.pooja || 'Donation to the temple' }}</td><td>{{ purpose(l) }}</td><td>{{ money(l.amount) }}</td></tr>
            }
          </tbody>
          <tfoot><tr><td colspan="2">Total</td><td>₹ {{ money(total()) }}</td></tr></tfoot>
        </table>
        <p class="rc-words"><span>Amount in words:</span> {{ words() }}</p>

        <section class="rc-pay">
          <h4>Payment details</h4>
          <dl>
            <div><dt>Payment mode</dt><dd>{{ r.method }}</dd></div>
            @if (r.method !== 'Cash' && r.reference !== '—') { <div><dt>{{ r.method === 'UPI' ? 'UPI transaction ID (UTR)' : 'Transaction / cheque no.' }}</dt><dd>{{ r.reference }}</dd></div> }
            <div><dt>{{ r.method === 'Cash' ? 'Date cash received' : 'Date of payment' }}</dt><dd>{{ date(r.date) }}</dd></div>
            <div><dt>Received by</dt><dd>{{ t.receivedBy || 'Temple Office' }}</dd></div>
            @if (t.bankAccount) { <div><dt>Trust account</dt><dd>{{ t.bankAccount }}</dd></div> }
            @if (checker(); as name) { <div><dt>Checked by (trustee)</dt><dd>{{ name }}</dd></div> }
          </dl>
        </section>
        @if (r.tax && t.approval80g) {
          <p class="rc-tax">This donation is eligible for deduction under section 80G of the Income-tax Act.</p>
        }

        <p class="rc-thanks">Thank you for your generous contribution.</p>

        <div class="rc-sign">
          <div>
            @if (founder()) { <img [src]="signature" alt="Signature of the founder" /> }
            <span>@if (founder(); as f) { <b>{{ f.nameEn || f.name }}</b> }Authorised Signatory, for the Trust</span>
          </div>
        </div>

        <footer>
          @if (trustees().length) {
            <h4>Office bearers</h4>
            <ul>
              @for (b of trustees(); track b.id) { <li><b>{{ b.nameEn || b.name }}</b><span>{{ role(b.designation) }}</span></li> }
            </ul>
          }
          <small>Payments are made only to the trust's own bank account or UPI ID. @if (r.tax) { Keep this receipt for your tax records. } Donor details are kept under the trust's Privacy Notice. Not valid without the authorised signature and seal.</small>
        </footer>
      </article>
    }`,
})
export class ReceiptComponent {
  readonly lines = input.required<Donation[]>();
  protected readonly finance = inject(FinanceService);
  private readonly content = inject(ContentService);
  private readonly toast = inject(ToastService);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

  protected readonly signature = FOUNDER_SIGNATURE;
  protected readonly temple = this.content.temple;
  protected readonly trustees = this.content.approvedTrustees;
  /** The signature belongs to the founder president, so it is printed only while that trustee is listed. */
  protected readonly founder = computed(() => this.trustees().find(t => t.designation.startsWith('Founder')));
  /** As chosen under Temple & timings, else the treasurer. */
  protected readonly checker = computed(() => {
    const chosen = this.temple().checkedBy;
    const trustee = this.trustees().find(t => chosen ? t.name === chosen : t.designation.startsWith('Treasurer'));
    return trustee?.nameEn || trustee?.name || chosen || '';
  });
  protected readonly first = computed(() => this.lines()[0]);
  protected readonly total = computed(() => sumBy(this.lines(), l => l.amount));
  protected readonly words = computed(() => {
    const text = rupeesInWords(this.total()).replace(/ rupees?$/, '');
    return text ? `Rupees ${text.replace(/\b[a-z]/g, c => c.toUpperCase())} Only` : '';
  });
  /** Known only to signed-in staff: a donor's public link does not carry the address. */
  protected readonly address = computed(() => {
    const family = this.first()?.family?.trim().toLowerCase();
    return family ? this.content.families().find(f => f.name.trim().toLowerCase() === family)?.address ?? '' : '';
  });

  /** The person, not the family: older payments saved in the family's name show its head. */
  protected from(d: Donation): string { return d.tax?.name || this.finance.payerName(d.family || d.donorName, d.donorName); }
  /** The day of the event or pooja paid for, which can differ from the day of payment. */
  protected heldOn(l: Donation): string {
    const day = l.poojaDate || (l.eventId ? this.content.events().find(e => e.id === l.eventId)?.date : '');
    return day ? this.date(day) : '';
  }

  /** Several poojas booked together can be on different days. */
  protected heldDays(): string { return [...new Set(this.lines().map(l => this.heldOn(l)).filter(Boolean))].join(', '); }

  /** The date row is there only for receipts that paid for an event or a pooja. */
  protected dateHead(): string {
    const line = this.lines().find(l => this.heldOn(l));
    return line ? (line.eventId ? 'Event date' : 'Pooja date') : '';
  }

  protected purpose(l: Donation): string {
    if (l.source === 'pooja') return 'Pooja booking';
    return l.eventId ? 'Event booking' : l.fundName ?? this.finance.fundName(l.fundId);
  }
  protected date(iso: string): string {
    if (!/^\d{4}-\d{2}-\d{2}/.test(iso)) return iso;
    return new Date(iso).toLocaleDateString('en-GB', { day: '2-digit', month: 'long', year: 'numeric', timeZone: 'UTC' });
  }
  protected money(n: number): string { return n.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }
  /** Designations are stored as "English · தமிழ்": the receipt prints the English. */
  protected role(designation: string): string { return designation.split(' · ')[0]; }

  /** Saves this receipt as a PDF file. */
  async download(lock?: Uint8Array): Promise<void> {
    const file = await this.pdfFile(lock);
    if (file) this.save(file);
  }

  save(file: File): void {
    const link = document.createElement('a');
    link.href = URL.createObjectURL(file);
    link.download = file.name;
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 10000);
  }

  /** The receipt as a PDF. The sheet is drawn by the browser itself, so Tamil text stays correct. */
  async pdfFile(lock?: Uint8Array): Promise<File | null> {
    const sheet = this.host.nativeElement.querySelector<HTMLElement>('.rc');
    if (!sheet) return null;
    const no = this.first()?.receiptNo ?? 'receipt';
    // draw a fixed-width copy off screen, so the file looks the same on every device
    const holder = document.createElement('div');
    holder.className = 'rc-export';
    const copy = sheet.cloneNode(true) as HTMLElement;
    holder.appendChild(copy);
    document.body.appendChild(holder);
    try {
      const { toCanvas } = await import('html-to-image');
      await document.fonts.ready;
      await Promise.all([...copy.querySelectorAll('img')].map(img => img.decode()));
      const canvas = await toCanvas(copy, { pixelRatio: 2, backgroundColor: '#ffffff' });
      const jpeg = Uint8Array.from(atob(canvas.toDataURL('image/jpeg', 0.92).split(',')[1]), ch => ch.charCodeAt(0));
      return new File([await jpegToPdf(jpeg, canvas.width, canvas.height, lock)], `Receipt-${no}.pdf`, { type: 'application/pdf' });
    } catch {
      this.toast.show('The PDF could not be created. Please try again.');
      return null;
    } finally {
      holder.remove();
    }
  }
}
