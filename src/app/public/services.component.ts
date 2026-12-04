import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { ContentService } from '../core/content.service';
import { ScrollService } from '../core/ui.service';
import { RevealDirective } from '../shared/reveal.directive';
import { SectionHeadingComponent } from '../shared/section-heading.component';

@Component({
  selector: 'app-services',
  imports: [RevealDirective, SectionHeadingComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section id="services" class="dark">
      <div class="wrap">
        <app-section-heading [kickerTa]="v().kickerTa" [kicker]="v().kicker" [titleTa]="v().titleTa" [title]="v().title" />
        <div class="svc">
          @for (c of v().cards; track $index; let i = $index) {
            <article class="card sc" [class.hl]="c.highlight" appReveal>
              <div class="ic"><svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path [attr.d]="icon(i)"/></svg></div>
              <h3><span class="ta">{{ c.titleTa }}</span><br>{{ c.title }}</h3>
              <p>{{ c.text }}</p>
              <a class="link" href="#/" (click)="scroll.to(c.target, $event)">Learn More</a>
            </article>
          }
        </div>
      </div>
    </section>`,
})
export class ServicesComponent {
  protected readonly scroll = inject(ScrollService);
  private readonly content = inject(ContentService);
  protected readonly v = computed(() => this.content.site().services);
  private readonly icons = [
    'M3 21h18M5 21V11l7-6 7 6v10M9 21v-6h6v6M12 5V2',
    'M12 3.5a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7zM5 21c0-4 3-7 7-7s7 3 7 7',
    'M12 3c3 4 4 6 4 8a4 4 0 0 1-8 0c0-2 1-4 4-8zM6 20h12',
  ];
  protected icon = (i: number) => this.icons[i % this.icons.length];
}
