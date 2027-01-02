import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import credits from '../core/credits.json';
import { ScrollService } from '../core/ui.service';
import { SiteFooterComponent } from './site-footer.component';
import { SiteHeaderComponent } from './site-header.component';

/** Who took each picture the website uses, and under which licence: a page of its own, each picture beside its credit. */
@Component({
  selector: 'app-credits-page',
  imports: [RouterLink, SiteFooterComponent, SiteHeaderComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-site-header [solid]="true" />
    <main id="main" class="news-page pv-page">
      <div class="pv-hero">
        <div class="wrap">
          <nav class="crumbs" aria-label="வழித்தடம்">
            <a href="/" (click)="scroll.to('home', $event)">முகப்பு</a><span>/</span><b>பட உரிமை</b>
          </nav>
          <h1>பட உரிமை</h1>
          <p>இணையதளத்தில் உள்ள இப்படங்கள் Wikimedia Commons-இன் திறந்த உரிமப் படங்கள். மூலத்தையும் உரிமத்தையும் காணப் படத்தைத் தொடவும். கருத்துப் பகுதியில் தெய்வப் படங்களுக்கு மலர், தீப அசைவு சேர்த்துள்ளோம்; அவையும் மூலப் படத்தின் உரிமத்திலேயே உள்ளன.</p>
          <span class="pv-when">{{ list.length }} படங்கள்</span>
        </div>
      </div>
      <div class="wrap">
        @for (group of groups; track group.name) {
          <section class="cr-sec" [class.tall]="group.tall">
            <h2>{{ group.name }} <span>{{ group.list.length }}</span></h2>
            <ul class="cr-grid">
              @for (c of group.list; track c.file) {
                <li>
                  <a [href]="c.source" target="_blank" rel="noopener" [title]="c.name">
                    <img [src]="'images/' + c.file" [alt]="c.name" loading="lazy" />
                    <span class="cr-text"><b>{{ c.name }}</b><span>{{ c.author || 'தெரியவில்லை' }}</span></span>
                    <em>{{ c.license }}</em>
                  </a>
                </li>
              }
            </ul>
          </section>
        }
        <p class="cr-back"><a class="btn btn-line" routerLink="/">← முகப்புக்குத் திரும்ப</a></p>
      </div>
    </main>
    <app-site-footer />`,
})
export class CreditsPageComponent {
  protected readonly scroll = inject(ScrollService);
  protected readonly list = Object.entries(credits as Record<string, { title: string; author: string; license: string; source: string }>)
    .map(([file, c]) => ({ file, ...c, name: c.title.replace(/\.(jpe?g|png)$/i, '') }));
  /** Photographs are wide and the deity paintings tall, so each kind has its own shelf. */
  protected readonly groups = [
    { name: 'ஆலயப் படங்கள்', tall: false, list: this.list.filter(c => !c.file.startsWith('gods/')) },
    { name: 'தெய்வப் படங்கள்', tall: true, list: this.list.filter(c => c.file.startsWith('gods/')) },
  ];
}
