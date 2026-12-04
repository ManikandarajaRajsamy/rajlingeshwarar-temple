import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { ContentService } from '../core/content.service';
import { ScrollService } from '../core/ui.service';
import { PhotoComponent } from '../shared/photo.component';
import { RevealDirective } from '../shared/reveal.directive';
import { SectionHeadingComponent } from '../shared/section-heading.component';

@Component({
  selector: 'app-about',
  imports: [PhotoComponent, RevealDirective, SectionHeadingComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section id="about">
      <div class="wrap about">
        <div class="collage" appReveal>
          <app-photo class="c1" [src]="a().images[0]" alt="Temple" />
          <app-photo class="c2" [src]="a().images[1]" alt="Temple" />
          <app-photo class="c3" [src]="a().images[2]" alt="Temple" />
        </div>
        <div appReveal>
          <app-section-heading [kickerTa]="a().kickerTa" [kicker]="a().kicker" [titleTa]="a().titleTa" [title]="a().title" />
          <ul class="checks">
            @for (c of a().checks; track $index) {
              <li><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="12" cy="12" r="10"/><path d="M7 12.5l3.2 3L17 9"/></svg>{{ c }}</li>
            }
          </ul>
          <p class="quote">
            <span class="ta">{{ temple().nameTa }}</span><br>{{ temple().nameEn }}<br>{{ temple().location }}
            @if (a().text) { — {{ a().text }} }
          </p>
          <a class="btn btn-line" href="#/" (click)="scroll.to('services', $event)">{{ a().button }}</a>
        </div>
      </div>
    </section>`,
})
export class AboutComponent {
  private readonly content = inject(ContentService);
  protected readonly temple = this.content.temple;
  protected readonly a = computed(() => this.content.site().about);
  protected readonly scroll = inject(ScrollService);
}
