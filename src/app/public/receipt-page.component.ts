import { ChangeDetectionStrategy, Component, computed, effect, inject, signal, viewChild } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { map } from 'rxjs';
import { api, serverMode } from '../core/api';
import { Donation } from '../core/models';
import { readReceipt } from '../core/receipt-link';
import { FinanceService } from '../core/finance.service';
import { userLock } from '../shared/pdf-lock';
import { ReceiptComponent } from '../shared/receipt.component';
import { InrPipe } from '../shared/format.pipes';
import { tamilDate } from '../core/tamil';
import { sumBy } from '../core/utils';

/** The page behind the receipt link sent to a donor: the receipt, with its PDF to download. */
@Component({
  selector: 'app-receipt-page',
  imports: [ReceiptComponent, RouterLink, InrPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <main id="main" class="rcp">
      @if (cancelled()) {
        <p class="rcp-none ta">இந்த ரசீது ரத்து செய்யப்பட்டது. புதிய ரசீதுக்கு ஆலயத்தைத் தொடர்பு கொள்ளவும்.<br /><a routerLink="/">ஆலய இணையதளம்</a></p>
      } @else if (receipt().lines.length) {
        @let first = receipt().lines[0];
        <section class="rcp-side">
          <header>
            <span class="om" aria-hidden="true">ॐ</span>
            <h1 class="ta">நன்றி<small>தங்கள் காணிக்கை பெறப்பட்டது</small></h1>
          </header>
          <div class="sum">
            <b>{{ total() | inr }}</b>
            <span>{{ first.donorName.replace(' Family', ' குடும்பம்') }}</span>
            <small class="ta">ரசீது எண் {{ first.receiptNo }} · {{ taDate(first.date) }}</small>
          </div>
          <button type="button" class="ta" [disabled]="busy() || !canDownload()" (click)="download()">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 4v11M7 11l5 5 5-5M5 20h14"/></svg>
            {{ busy() ? 'தயாராகிறது…' : 'ரசீதைப் பதிவிறக்க' }}
          </button>
          <div class="key">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M6 11h12v10H6zM9 11V8a3 3 0 0 1 6 0v3"/></svg>
            <p class="ta">கோப்பு பூட்டப்பட்டுள்ளது. திறக்க, பதிவு செய்த கைபேசி எண்ணை நாட்டுக் குறியீடு இல்லாமல் உள்ளிடவும்.</p>
          </div>
          <a class="ta" routerLink="/">ஆலய இணையதளம் →</a>
        </section>
        <div hidden><app-receipt [lines]="receipt().lines" /></div>
      } @else if (loading()) {
        <p class="rcp-none ta">ரசீது தயாராகிறது…</p>
      } @else {
        <p class="rcp-none">இந்த ரசீது இணைப்பு முழுமையாக இல்லை. மீண்டும் அனுப்புமாறு ஆலயத்தைக் கேட்கவும்.<br /><a routerLink="/">ஆலய இணையதளம்</a></p>
      }
    </main>`,
})
export class ReceiptPageComponent {
  private readonly params = toSignal(inject(ActivatedRoute).paramMap.pipe(map(p => ({ data: p.get('data') ?? '', token: p.get('token') ?? '' }))), { initialValue: { data: '', token: '' } });
  /** The receipt as the server holds it, for a link that carries its signed code. */
  private readonly served = signal<{ cancelled: boolean; lock?: string; lines: Donation[] } | null>(null);
  protected readonly loading = signal(false);
  // with a server, a receipt written into the link itself is not trusted: anyone could have typed it
  protected readonly receipt = computed(() => serverMode()
    ? { lines: this.served()?.lines ?? [], password: '' }
    : readReceipt(this.params().data));
  protected readonly canDownload = computed(() => !serverMode() || !!this.served()?.lock);
  protected readonly sheet = viewChild(ReceiptComponent);
  private readonly finance = inject(FinanceService);
  /** Known only where the temple's records are: without a server, another phone cannot tell. */
  protected readonly cancelled = computed(() => {
    if (serverMode()) return !!this.served()?.cancelled;
    const r = this.receipt().lines[0];
    return !!r && this.finance.donations().some(d => d.status === 'Cancelled' && d.receiptNo === r.receiptNo && d.date === r.date && d.donorName === r.donorName);
  });

  constructor() {
    effect(() => {
      const { token } = this.params();
      this.served.set(null);
      if (!serverMode() || !token) return;
      this.loading.set(true);
      api('GET', `/public/receipts/${encodeURIComponent(token)}`)
        .then(found => this.served.set(found), () => {})
        .finally(() => this.loading.set(false));
    });
  }

  protected readonly total = computed(() => sumBy(this.receipt().lines, l => l.amount));
  protected readonly busy = signal(false);
  protected readonly taDate = tamilDate;

  protected async download(): Promise<void> {
    this.busy.set(true);
    const sent = this.served()?.lock;
    try { await this.sheet()?.download(sent ? Uint8Array.from(atob(sent), c => c.charCodeAt(0)) : await userLock(this.receipt().password)); }
    finally { this.busy.set(false); }
  }
}
