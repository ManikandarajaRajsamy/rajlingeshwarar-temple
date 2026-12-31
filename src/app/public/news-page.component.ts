import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { map } from 'rxjs';
import { ContentService } from '../core/content.service';
import { ScrollService } from '../core/ui.service';
import { ShortDatePipe } from '../shared/format.pipes';
import { PhotoComponent } from '../shared/photo.component';
import { SiteFooterComponent } from './site-footer.component';
import { SiteHeaderComponent } from './site-header.component';

/** Separate page for one news article. */
@Component({
  selector: 'app-news-page',
  imports: [PhotoComponent, ShortDatePipe, RouterLink, SiteFooterComponent, SiteHeaderComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-site-header [solid]="true" />
    <main id="main" class="news-page">
      <div class="wrap">
        <nav class="crumbs" aria-label="Breadcrumb">
          <a href="#/" (click)="scroll.to('home', $event)">Home</a><span>/</span>
          <a href="#/" (click)="scroll.to('news', $event)">News</a><span>/</span>
          <b>{{ article()?.title ?? 'Not found' }}</b>
        </nav>
        @if (article(); as n) {
          <article class="np-article">
            <div class="np-meta"><span class="tag">{{ n.category }}</span><span>{{ n.date | shortDate }} · by {{ n.author }}</span></div>
            <h1>{{ n.title }}</h1>
            <app-photo class="np-photo" [src]="n.image" [alt]="n.title" />
            <p class="np-body">{{ n.body }}</p>
          </article>
          @if (others().length) {
            <h2 class="np-more-h">More news</h2>
            <div class="np-more">
              @for (o of others(); track o.id) {
                <a class="np-card" [routerLink]="['/news', o.id]">
                  <app-photo [src]="o.image" [alt]="o.title" />
                  <span><small>{{ o.category }} · {{ o.date | shortDate }}</small><b>{{ o.title }}</b></span>
                </a>
              }
            </div>
          }
        } @else {
          <p class="muted">This article is not available.</p>
        }
        <p class="mt"><a class="btn btn-line" href="#/" (click)="scroll.to('news', $event)">Back to all news</a></p>
      </div>
    </main>
    <app-site-footer />`,
})
export class NewsPageComponent {
  protected readonly scroll = inject(ScrollService);
  private readonly content = inject(ContentService);
  private readonly id = toSignal(inject(ActivatedRoute).paramMap.pipe(map(p => p.get('id'))), { initialValue: null });
  protected readonly article = computed(() => this.content.news().find(n => n.id === this.id()) ?? null);
  protected readonly others = computed(() => this.content.news().filter(n => n.id !== this.id()).slice(0, 3));
}
