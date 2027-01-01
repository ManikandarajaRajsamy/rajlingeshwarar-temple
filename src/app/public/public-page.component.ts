import { ChangeDetectionStrategy, Component, afterNextRender, computed, inject } from '@angular/core';
import { ContentService } from '../core/content.service';
import { previewDraft } from '../core/preview';
import { DriftDirective } from '../shared/drift.directive';
import { sectionOrder } from '../core/sections';
import { AboutComponent } from './about.component';
import { ContactComponent } from './contact.component';
import { EventsComponent } from './events.component';
import { HeroComponent } from './hero.component';
import { HonourBoardComponent } from './honour-board.component';
import { NewsComponent } from './news.component';
import { NoticesComponent } from './notices.component';
import { TrusteesComponent } from './trustees.component';
import { PujaComponent } from './puja.component';
import { WishesComponent } from './wishes.component';
import { SiteFooterComponent } from './site-footer.component';
import { SiteHeaderComponent } from './site-header.component';

/** Public website – sections follow the reference layout, top to bottom. */
@Component({
  selector: 'app-public-page',
  imports: [
    DriftDirective, SiteHeaderComponent, HeroComponent, NoticesComponent, TrusteesComponent, AboutComponent,
    HonourBoardComponent, WishesComponent, EventsComponent, PujaComponent,
    ContactComponent, NewsComponent, SiteFooterComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-site-header />
    <main id="main" class="stage" appDrift>
      <app-hero />
      @for (id of order(); track id; let first = $first) {
        @switch (id) {
          @case ('notices') { @if (!first) { <section id="notices" class="nws-sec"><app-notices class="wrap hx-news" /></section> } }
          @case ('trustees') { <section class="founder"><app-trustees /></section> }
          @case ('about') { <app-about /> }
          @case ('puja') { <app-puja /> }
          @case ('donors') { <app-honour-board /> }
          @case ('wishes') { <app-wishes /> }
          @case ('events') { <app-events /> }
          @case ('news') { <app-news /> }
          @case ('contact') { <app-contact /> }
        }
      }
    </main>
    <app-site-footer />`,
})
export class PublicPageComponent {
  private readonly content = inject(ContentService);
  protected readonly order = computed(() => sectionOrder(this.content.site().order));

  constructor() {
    // the admin's preview opens at the part being edited
    const section = previewDraft()?.section;
    if (section) afterNextRender(() => {
      let moved = false;
      for (const type of ['wheel', 'touchstart', 'pointerdown', 'keydown']) addEventListener(type, () => moved = true, { once: true, passive: true });
      // straight there, without sliding; once more after pictures and fonts have settled, unless the page is being used
      const show = () => {
        if (moved) return;
        if (section === 'footer') scrollTo({ top: document.body.scrollHeight, behavior: 'instant' });
        else document.getElementById(section)?.scrollIntoView({ behavior: 'instant' });
      };
      for (const wait of [100, 700, 1600]) setTimeout(show, wait);
    });
  }
}
