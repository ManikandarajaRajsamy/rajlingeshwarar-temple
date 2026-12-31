import { ChangeDetectionStrategy, Component, computed, ElementRef, inject, input } from '@angular/core';
import { ContentService } from '../core/content.service';
import { FinanceService } from '../core/finance.service';
import { Donation } from '../core/models';
import { sumBy } from '../core/utils';
import { rupeesInTamil, tamilDate } from '../core/tamil';
import { InrPipe } from './format.pipes';
import { jpegToPdf } from './pdf';
import { FOUNDER_SIGNATURE } from './signature';
import { ToastService } from '../core/ui.service';

const TAMIL_ADDRESS: Record<string, string> = { 'Alanganallur, Madurai District, Tamil Nadu 625 501': 'அலங்காநல்லூர், மதுரை மாவட்டம், தமிழ்நாடு 625 501' };

/** Temple receipt for one receipt number; download() saves this sheet as a PDF. */
@Component({
  selector: 'app-receipt',
  imports: [InrPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (first(); as r) {
      <article class="rc">
        <div class="rc-frame">
          <header>
            <p class="rc-invoke ta">சிவமயம்</p>
            <div class="rc-brand">
              <span class="rc-om" aria-hidden="true">ॐ</span>
              <div>
                <h2 class="ta">{{ temple().nameTa }}</h2>
                <p class="rc-addr ta">{{ address() }} · {{ temple().phone }}</p>
              </div>
            </div>
          </header>

          <div class="rc-body">
            <div class="rc-title">
              <h3 class="ta">{{ r.source === 'pooja' ? 'பூஜை ரசீது' : r.eventId ? 'நிகழ்ச்சி முன்பதிவு ரசீது' : 'நன்கொடை ரசீது' }}</h3>
              <dl><dt class="ta">ரசீது எண்</dt><dd>{{ r.receiptNo }}</dd><dt class="ta">தேதி</dt><dd class="ta">{{ taDate(r.date) }}</dd></dl>
            </div>

            <p class="rc-from"><small class="ta">பக்தியுடன் வழங்கியவர்</small><b>{{ from(r) }}</b>@if (r.mobile) { <span>{{ r.mobile }}</span> }</p>

            <table>
              <thead><tr class="ta"><th>விவரம்</th><th>{{ r.source === 'pooja' ? 'பூஜை தேதி' : 'நிதி' }}</th><th>தொகை</th></tr></thead>
              <tbody>
                @for (l of lines(); track l.id) {
                  <tr>
                    <td class="ta">{{ l.source === 'pooja' || l.eventId ? poojaTa(l.pooja ?? '') : 'ஆலய நன்கொடை' }}</td>
                    <td class="ta">{{ l.source === 'pooja' ? taDate(l.poojaDate!) : fundTa(l) }}</td>
                    <td>{{ l.amount | inr }}</td>
                  </tr>
                }
              </tbody>
              <tfoot><tr><td colspan="2" class="ta">மொத்தம் · {{ r.method === 'UPI' ? 'யு.பி.ஐ' : 'ரொக்கம்' }}@if (r.method === 'UPI' && r.reference !== '—') { ({{ r.reference }}) }</td><td>{{ total() | inr }}</td></tr></tfoot>
            </table>
            <p class="rc-words ta">{{ words() }}</p>

            <section class="rc-thanks">
              <p class="ta">தங்கள் அன்பான காணிக்கைக்கு மனமார்ந்த நன்றி. இறைவன் அருள் தங்கள் குடும்பத்திற்கு என்றும் நிறைந்திருக்கட்டும்.</p>
            </section>

            <div class="rc-sign">
              <p class="rc-bless ta">ஓம் நமசிவாய</p>
              <div>
                @if (founder(); as f) { <img [src]="signature" alt="நிறுவனத் தலைவரின் கையொப்பம்" /> }
                <span>@if (founder(); as f) { <b>{{ f.name }}</b> }<i class="ta">அங்கீகரிக்கப்பட்ட கையொப்பம்</i></span>
              </div>
            </div>
          </div>

          @if (trustees().length) {
            <footer>
              <h4 class="ta">அறங்காவலர்கள்</h4>
              <ul>
                @for (t of trustees(); track t.id) { <li><b>{{ t.name }}</b><small class="ta">{{ roleTa(t.designation) }}</small></li> }
              </ul>
            </footer>
          }
        </div>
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
  protected readonly first = computed(() => this.lines()[0]);
  protected readonly total = computed(() => sumBy(this.lines(), l => l.amount));
  protected readonly words = computed(() => rupeesInTamil(this.total()));
  protected readonly taDate = tamilDate;

  /** The stored address is in English; the usual one has its Tamil wording here. */
  protected readonly address = computed(() => TAMIL_ADDRESS[this.temple().address] ?? this.temple().address);
  protected from(d: Donation): string { return this.finance.donorLabel(d).replace(/ Family\b/g, ' குடும்பம்'); }
  protected poojaTa(name: string): string {
    return this.content.site().rates.items.find(r => r.nameEn === name)?.nameTa
      || this.content.events().find(e => e.title === name)?.titleTa || name;
  }
  protected fundTa(d: Donation): string {
    const name = d.fundName ?? this.finance.fundName(d.fundId);
    return this.finance.fundSummaries().find(s => s.fund.nameEn === name)?.fund.nameTa || name;
  }
  /** Designations are stored as "English · தமிழ்". */
  protected roleTa(designation: string): string { return designation.split(' · ').at(-1) ?? designation; }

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
