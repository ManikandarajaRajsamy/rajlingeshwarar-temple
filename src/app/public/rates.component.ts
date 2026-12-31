import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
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
        <ul class="rt-grid">
          @for (r of rates().items; track $index) {
            <li class="rt-card">
              <span class="rt-ta">{{ r.nameTa }}</span>
              <small class="rt-en">{{ plain(r.nameEn) }}@if (together(r.nameEn)) { <em class="combo">Together</em> }</small>
              <span class="rt-foot">
                @if (r.price === null) { <span class="rt-price ask">On request</span> } @else { <span class="rt-price">₹{{ r.price.toLocaleString('en-IN') }}</span> }
                <a class="rt-book" [href]="book(r)" target="_blank" rel="noopener" [attr.aria-label]="'Book ' + plain(r.nameEn) + ' on WhatsApp'">Book now</a>
              </span>
            </li>
          }
        </ul>
        @if (rates().note) { <p class="rt-note">{{ rates().note }}</p> }
      </div>
    }`,
})
export class RatesComponent {
  private readonly content = inject(ContentService);
  protected readonly rates = computed(() => this.content.site().rates);
  protected readonly temple = this.content.temple;
  protected phoneDigits = () => this.content.temple().phone.replace(/[^\d+]/g, '');
  protected book(r: { nameTa: string; nameEn: string; price: number | null }): string {
    const price = r.price === null ? '' : ` (₹${r.price.toLocaleString('en-IN')})`;
    return this.content.whatsappUrl(`வணக்கம் ஐயா / அம்மா\n\n${this.temple().nameTa}-இல் கீழ்க்கண்ட பூஜையை முன்பதிவு செய்ய விரும்புகிறேன்:\n\n${r.nameTa || this.plain(r.nameEn)}${price}\n\nதங்களுக்கு வசதியான நேரத்தில், பூஜைக்கு உரிய நாட்களையும் முன்பதிவு செய்யும் முறையையும் அன்புடன் தெரிவிக்குமாறு பணிவுடன் கேட்டுக்கொள்கிறேன்.\n\nமிக்க நன்றி`);
  }
  protected together = (n: string) => /\(together\)/i.test(n);
  protected plain = (n: string) => n.replace(/\s*\(together\)/i, '');
}
