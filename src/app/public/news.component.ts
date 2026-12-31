import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ContentService } from '../core/content.service';
import { ShortDatePipe } from '../shared/format.pipes';
import { PhotoComponent } from '../shared/photo.component';
import { RevealDirective } from '../shared/reveal.directive';
import { SectionHeadingComponent } from '../shared/section-heading.component';

@Component({
  selector: 'app-news',
  imports: [RouterLink, PhotoComponent, RevealDirective, SectionHeadingComponent, ShortDatePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section id="news">
      <div class="wrap">
        <div class="center" appReveal><app-section-heading [kickerTa]="v().kickerTa" [kicker]="v().kicker" [titleTa]="v().titleTa" [title]="v().title" /></div>
        <div class="grid g3">
          @for (n of news(); track n.id) {
            <a class="card nc" appReveal [routerLink]="['/news', n.id]">
              <app-photo [src]="n.image" [alt]="n.title" />
              <div class="b">
                <div class="meta"><span>{{ n.category }}</span><span>{{ n.date | shortDate }}</span></div>
                <h3>{{ n.title }}</h3><small>by {{ n.author }}</small>
                <span class="nc-go">Read more</span>
              </div>
            </a>
          }
        </div>
      </div>
    </section>`,
})
export class NewsComponent {
  private readonly content = inject(ContentService);
  protected readonly news = this.content.news;
  protected readonly v = computed(() => this.content.site().news);
}
