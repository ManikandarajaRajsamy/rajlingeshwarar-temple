import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { ta } from '../core/tamil';
import { RouterLink } from '@angular/router';
import { ContentService } from '../core/content.service';
import { ReadersService } from '../core/readers';
import { TaDatePipe } from '../shared/format.pipes';
import { PhotoComponent } from '../shared/photo.component';
import { RevealDirective } from '../shared/reveal.directive';
import { SectionHeadingComponent } from '../shared/section-heading.component';

@Component({
  selector: 'app-news',
  imports: [RouterLink, PhotoComponent, RevealDirective, SectionHeadingComponent, TaDatePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section id="news">
      <div class="wrap">
        <div class="center" appReveal><app-section-heading [kickerTa]="v().kickerTa" [kicker]="v().kicker" [titleTa]="v().titleTa" [title]="v().title" /></div>
        <ul class="nf">
          @for (n of shown(); track n.id) {
            <li appReveal>
              <a [routerLink]="['/news', n.id]">
                <span class="nf-pic">@if (!n.image && n.video) { <video [src]="n.video + '#t=1'" muted playsinline preload="metadata" tabindex="-1" aria-hidden="true"></video> } @else { <app-photo [src]="n.image" [alt]="n.title" [focus]="n.focus" /> }@if (n.video) { <i aria-label="காணொளி உள்ளது">▶</i> }</span>
                <span class="nf-text">
                  <small><em>{{ label(n.category) }}</em> {{ n.date | taDate }}</small>
                  <b>{{ n.title }}</b>
                  <span class="nf-foot"><span class="nf-go">மேலும் படிக்க →</span>@if (readers.ready()) { <span class="nv-eye" title="வாசகர்கள்"><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7-10-7-10-7z"/><circle cx="12" cy="12" r="3"/></svg>{{ readers.of(n.id) }}<span class="sr-only"> வாசகர்கள்</span></span> }</span>
                </span>
              </a>
            </li>
          } @empty { <li class="nf-none">இன்னும் செய்தி இல்லை.</li> }
        </ul>
        @if (!all() && news().length) { <p class="nf-more"><a routerLink="/news">மேலும் அறிய</a></p> }
      </div>
    </section>`,
})
export class NewsComponent {
  protected readonly label = ta;
  protected readonly readers = inject(ReadersService);
  private readonly content = inject(ContentService);
  /** The home page shows the newest eight; the news page shows everything. */
  readonly all = input(false);
  protected readonly news = computed(() => [...this.content.news()].sort((a, b) => b.date.localeCompare(a.date)));
  protected readonly shown = computed(() => this.all() ? this.news() : this.news().slice(0, 8));
  protected readonly v = computed(() => this.content.site().news);
}
