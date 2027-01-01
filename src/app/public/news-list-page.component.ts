import { ChangeDetectionStrategy, Component, afterNextRender, inject } from '@angular/core';
import { ScrollService } from '../core/ui.service';
import { NewsComponent } from './news.component';
import { SiteFooterComponent } from './site-footer.component';
import { SiteHeaderComponent } from './site-header.component';

/** Every news article, newest first. */
@Component({
  selector: 'app-news-list-page',
  imports: [NewsComponent, SiteFooterComponent, SiteHeaderComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-site-header [solid]="true" />
    <main id="main" class="nf-page">
      <div class="wrap">
        <nav class="crumbs" aria-label="வழித்தடம்"><a href="/" (click)="scroll.to('home', $event)">முகப்பு</a><span>/</span><b>செய்திகள்</b></nav>
      </div>
      <app-news [all]="true" />
    </main>
    <app-site-footer />`,
})
export class NewsListPageComponent {
  protected readonly scroll = inject(ScrollService);
  constructor() { afterNextRender(() => scrollTo({ top: 0, behavior: 'instant' })); }
}
