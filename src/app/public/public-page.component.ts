import { ChangeDetectionStrategy, Component } from '@angular/core';
import { AboutComponent } from './about.component';
import { ContactComponent } from './contact.component';
import { EventsComponent } from './events.component';
import { HelpBandComponent } from './help-band.component';
import { HeroComponent } from './hero.component';
import { HonourBoardComponent } from './honour-board.component';
import { NewsComponent } from './news.component';
import { PujaComponent } from './puja.component';
import { ServicesComponent } from './services.component';
import { SiteFooterComponent } from './site-footer.component';
import { SiteHeaderComponent } from './site-header.component';
import { TrusteesComponent } from './trustees.component';

/** Public website – sections follow the reference layout, top to bottom. */
@Component({
  selector: 'app-public-page',
  imports: [
    SiteHeaderComponent, HeroComponent, AboutComponent, ServicesComponent,
    TrusteesComponent, HonourBoardComponent, EventsComponent, PujaComponent,
    HelpBandComponent, ContactComponent, NewsComponent, SiteFooterComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-site-header />
    <main id="main">
      <app-hero /><app-about /><app-services /><app-honour-board />
      <app-trustees /><app-events /><app-puja />
      <app-help-band /><app-contact /><app-news />
    </main>
    <app-site-footer />`,
})
export class PublicPageComponent {}
