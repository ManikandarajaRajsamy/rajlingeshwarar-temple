import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { ContentService } from '../core/content.service';
import { AboutComponent } from './about.component';
import { ContactComponent } from './contact.component';
import { EventsComponent } from './events.component';
import { HeroComponent } from './hero.component';
import { HonourBoardComponent } from './honour-board.component';
import { NewsComponent } from './news.component';
import { PujaComponent } from './puja.component';
import { WishesComponent } from './wishes.component';
import { SiteFooterComponent } from './site-footer.component';
import { SiteHeaderComponent } from './site-header.component';

/** Public website – sections follow the reference layout, top to bottom. */
@Component({
  selector: 'app-public-page',
  imports: [
    SiteHeaderComponent, HeroComponent, AboutComponent,
    HonourBoardComponent, WishesComponent, EventsComponent, PujaComponent,
    ContactComponent, NewsComponent, SiteFooterComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-site-header />
    <main id="main" class="stage">
      <app-hero /><app-about />
      <app-puja /><app-honour-board /><app-wishes /><app-events />
      <app-news /><app-contact />
      <section class="cta-band">
        <div class="wrap cta-in">
          <p>Book your pooja with the temple office <b>right now</b></p>
          <a class="btn btn-gold" [href]="'tel:' + phone()">Call {{ temple().phone }} &rarr;</a>
        </div>
      </section>
    </main>
    <app-site-footer />`,
})
export class PublicPageComponent {
  protected readonly temple = inject(ContentService).temple;
  protected phone = () => this.temple().phone.replace(/[^\d+]/g, '');
}
