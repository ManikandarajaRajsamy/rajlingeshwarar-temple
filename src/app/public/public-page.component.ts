import { ChangeDetectionStrategy, Component } from '@angular/core';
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
    </main>
    <app-site-footer />`,
})
export class PublicPageComponent {}
