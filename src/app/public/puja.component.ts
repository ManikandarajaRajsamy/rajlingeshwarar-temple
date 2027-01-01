import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { ta } from '../core/tamil';
import { ContentService } from '../core/content.service';
import { GalleryItem, POOJA_TYPES, PoojaType } from '../core/models';
import { ParallaxDirective } from '../shared/parallax.directive';
import { RatesComponent } from './rates.component';
import { PhotoComponent } from '../shared/photo.component';
import { RevealDirective } from '../shared/reveal.directive';
import { SectionHeadingComponent } from '../shared/section-heading.component';

@Component({
  selector: 'app-puja',
  imports: [ParallaxDirective, RatesComponent, PhotoComponent, RevealDirective, SectionHeadingComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section id="puja" class="pj" appParallax>
      <div class="wrap">
        <app-section-heading [kickerTa]="v().kickerTa" [kicker]="v().kicker" [titleTa]="v().titleTa" [title]="v().title" />
        <app-rates />
        <h3 class="sub-h" id="gallery"><span class="ta">பூஜை படங்கள்</span></h3>
        <div class="tabs" role="group" aria-label="படத் தேர்வு">
          @for (c of categories; track c) { <button type="button" [attr.aria-pressed]="c === category()" (click)="category.set(c); limit.set(8)">{{ label(c) }}</button> }
        </div>
        <div class="grid g3">
          @for (g of shown(); track g.id) {
            <figure class="gl-card" appReveal>
              <app-photo [src]="g.image" [alt]="g.title" />
              <span class="gl-chip">{{ label(g.category) }}</span>
              <figcaption><b>{{ g.title }}</b></figcaption>
            </figure>
          } @empty { <p class="muted">படங்கள் இல்லை.</p> }
        </div>
        @if (items().length > shown().length) {
          <p class="center mt"><button type="button" class="btn btn-gold" (click)="more()">மேலும் காண</button></p>
        }
      </div>
    </section>`,
})
export class PujaComponent {
  protected readonly label = ta;
  private readonly content = inject(ContentService);
  private readonly gallery = this.content.gallery;
  protected readonly v = computed(() => this.content.site().puja);
  protected readonly categories: ('All' | PoojaType)[] = ['All', ...POOJA_TYPES];
  protected readonly category = signal<'All' | PoojaType>('All');
  protected readonly limit = signal(10);
  protected more(): void { this.limit.update(n => n + 10); }
  protected readonly shown = computed(() => this.items().slice(0, this.limit()));
  protected readonly items = computed<GalleryItem[]>(() => this.gallery().filter(g => this.category() === 'All' || g.category === this.category()));

}
