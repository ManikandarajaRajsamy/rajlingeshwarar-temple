import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { ContentService } from '../core/content.service';
import { RevealDirective } from '../shared/reveal.directive';

/** Pooja rates (editable in Admin → Page text). Shown inside the Puja section, above the gallery. */
@Component({
  selector: 'app-rates',
  imports: [RevealDirective],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (rates().items.length) {
      <div id="rates" class="rt" appReveal>
        <div class="rt-head">
          <h3><span class="ta">{{ rates().titleTa }}</span>{{ rates().title }}</h3>
          <a class="btn btn-gold btn-sm" [href]="'tel:' + phoneDigits()">Call to book · {{ temple().phone }}</a>
        </div>
        <p class="plist-hint">Tap a pooja to book it on WhatsApp</p>
        <ul class="plist">
          @for (r of shown(); track $index) {
            <li>
              <span class="plist-name">
                <b class="ta">{{ r.nameTa }}</b>
                <small><span>{{ plain(r.nameEn) }}</span>@if (together(r.nameEn)) { <em>Together</em> }</small>
              </span>
              @if (r.price === null) { <span class="plist-price ask">On request</span> } @else { <span class="plist-price">₹{{ r.price.toLocaleString('en-IN') }}</span> }
              <a class="plist-book" [href]="book(r)" target="_blank" rel="noopener" [attr.aria-label]="'Book ' + plain(r.nameEn) + ' on WhatsApp'">Book</a>
            </li>
          }
        </ul>
        @if (rates().items.length > shown().length || (all() && rates().items.length > first)) {
          <p class="cal-more"><button type="button" [attr.aria-expanded]="all()" (click)="all.set(!all())">{{ all() ? 'Show less' : 'Show all (' + rates().items.length + ')' }}</button></p>
        }
        @if (rates().note) { <p class="rt-note">{{ rates().note }}</p> }
      </div>
    }`,
})
export class RatesComponent {
  private readonly content = inject(ContentService);
  protected readonly rates = computed(() => this.content.site().rates);
  protected readonly temple = this.content.temple;
  /** A phone starts with the first few; a computer has room for the whole list. */
  protected readonly first = matchMedia('(max-width: 900px)').matches ? 6 : Infinity;
  protected readonly all = signal(false);
  protected readonly shown = computed(() => this.all() ? this.rates().items : this.rates().items.slice(0, this.first));
  protected phoneDigits = () => this.content.temple().phone.replace(/[^\d+]/g, '');
  protected book(r: { nameTa: string; nameEn: string; price: number | null }): string {
    const price = r.price === null ? '' : ` (₹${r.price.toLocaleString('en-IN')})`;
    return this.content.whatsappUrl(`வணக்கம் ஐயா / அம்மா\n\n${this.temple().nameTa}-இல் கீழ்க்கண்ட பூஜையை முன்பதிவு செய்ய விரும்புகிறேன்:\n\n${r.nameTa || this.plain(r.nameEn)}${price}\n\nதங்களுக்கு வசதியான நேரத்தில், பூஜைக்கு உரிய நாட்களையும் முன்பதிவு செய்யும் முறையையும் அன்புடன் தெரிவிக்குமாறு பணிவுடன் கேட்டுக்கொள்கிறேன்.\n\nமிக்க நன்றி`);
  }
  protected together = (n: string) => /\(together\)/i.test(n);
  protected plain = (n: string) => n.replace(/\s*\(together\)/i, '');
}
