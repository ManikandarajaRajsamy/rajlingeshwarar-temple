import { ChangeDetectionStrategy, Component, inject, input } from '@angular/core';
import { Router } from '@angular/router';

export type ReceiptType = 'donation' | 'event' | 'pooja';

/** What the receipt is for. Donations and both kinds of booking are one screen with these three tabs. */
@Component({
  selector: 'app-receipt-tabs',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="rt" role="group" aria-label="Receipt for">
      @for (t of types; track t.id) {
        <button type="button" [class.on]="active() === t.id" [attr.aria-pressed]="active() === t.id" (click)="open(t.path)"><b>{{ t.label }}</b><small class="ta">{{ t.ta }}</small></button>
      }
    </div>`,
})
export class ReceiptTabsComponent {
  readonly active = input.required<ReceiptType>();
  private readonly router = inject(Router);
  protected readonly types: { id: ReceiptType; label: string; ta: string; path: string }[] = [
    { id: 'donation', label: 'Donation', ta: 'நன்கொடை', path: '/admin/add-donation' },
    { id: 'event', label: 'Event booking', ta: 'நிகழ்ச்சி முன்பதிவு', path: '/admin/add-donation/event' },
    { id: 'pooja', label: 'Pooja booking', ta: 'பூஜை முன்பதிவு', path: '/admin/add-donation/pooja' },
  ];
  protected open(path: string): void { void this.router.navigateByUrl(path); }
}
