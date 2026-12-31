import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { ContentService } from '../core/content.service';
import { ScrollService } from '../core/ui.service';
import { PhotoComponent } from '../shared/photo.component';
import { RevealDirective } from '../shared/reveal.directive';
import { SectionHeadingComponent } from '../shared/section-heading.component';
import { TrusteesComponent } from './trustees.component';

/** Founder President ("about us" block) followed by the temple highlights as a featured card + small cards. */
@Component({
  selector: 'app-about',
  imports: [TrusteesComponent, PhotoComponent, RevealDirective, SectionHeadingComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section id="about">
      <app-trustees />
      <div class="av">
        <div class="wrap">
          <div class="center" appReveal>
            <app-section-heading [kickerTa]="a().kickerTa" [kicker]="a().kicker" [titleTa]="a().titleTa" [title]="a().title" />
            @if (a().text) { <p class="sec-sub">{{ a().text }}</p> }
          </div>
          <div class="av-grid">
            <article class="av-feature" appReveal>
              <app-photo [src]="a().images[0]" alt="Temple" />
              <div class="av-fbody">
                <b class="ta">{{ temple().nameTa }}</b>
                <b>{{ temple().nameEn }}</b>
                <p>{{ temple().location }}</p>
                <a class="btn btn-gold btn-sm" href="#/" (click)="scroll.to('puja', $event)">{{ a().button }}</a>
              </div>
            </article>
            @for (c of a().checks; track $index) {
              <article class="av-card" appReveal>
                <app-photo [src]="img($index)" alt="Temple" />
                <b>{{ c }}</b>
              </article>
            }
          </div>
        </div>
      </div>
    </section>`,
})
export class AboutComponent {
  private readonly content = inject(ContentService);
  protected readonly temple = this.content.temple;
  protected readonly a = computed(() => this.content.site().about);
  protected readonly scroll = inject(ScrollService);
  protected img(i: number): string { const imgs = this.a().images; return imgs[(i + 1) % imgs.length]; }
}
