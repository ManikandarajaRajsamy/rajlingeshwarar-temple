import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { ContentService } from '../core/content.service';
import { POOJA_TYPES, PoojaType } from '../core/models';
import { toIsoDate } from '../core/utils';
import { PoojaCalendarComponent } from './pooja-calendar.component';
import { SponsorLineComponent } from './sponsor-line.component';
import { RevealDirective } from '../shared/reveal.directive';
import { SectionHeadingComponent } from '../shared/section-heading.component';
import { ScrollService } from '../core/ui.service';

@Component({
  selector: 'app-events',
  imports: [SponsorLineComponent, PoojaCalendarComponent, RevealDirective, SectionHeadingComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section id="events" class="band">
      <div class="wrap">
        <app-section-heading [kickerTa]="v().kickerTa" [kicker]="v().kicker" [titleTa]="v().titleTa" [title]="v().title" />
        <p class="monthline"><b>{{ monthLabel }}</b> · upcoming poojas from today</p>
        <div class="tabs" role="group" aria-label="Filter events by pooja type">
          @for (t of filters; track t) {
            <button type="button" [attr.aria-pressed]="t === type()" (click)="type.set(t)">{{ t }}</button>
          }
        </div>
        <div class="ev2">
          <div class="evlist" aria-live="polite" tabindex="0" aria-label="Upcoming poojas this month">
            @for (e of events(); track e.id) {
              <article class="card evc" appReveal>
                <div class="evd"><b>{{ day(e.date) }}</b><small>{{ month(e.date) }}</small></div>
                <div>
                  <span class="tag">{{ e.type }}</span>
                  <h4><span class="ta">{{ e.titleTa }}</span> · {{ e.title }}</h4>
                  <p>{{ e.description }}</p>
                  <app-sponsor-line [event]="e" />
                  <button type="button" class="linkbtn" (click)="scroll.to('pooja-calendar', $event)">View in calendar</button>
                </div>
              </article>
            } @empty { <p class="muted">No more poojas this month for this type.</p> }
          </div>
          <div class="ev-side">
            <aside class="card tim" appReveal>
            <h3><span class="ta">தரிசன நேரம்</span><br>Darshan Timings</h3>
            <ul>@for (t of timings(); track t[0]) { <li><span>{{ t[0] }}</span><b>{{ t[1] }}</b></li> }</ul>
          </aside>
          </div>
        </div>
        <app-pooja-calendar />
      </div>
    </section>`,
})
export class EventsComponent {
  protected readonly content = inject(ContentService);
  protected readonly scroll = inject(ScrollService);
  protected readonly timings = this.content.timings;
  protected readonly v = computed(() => this.content.site().events);
  protected readonly filters: ('All' | PoojaType)[] = ['All', ...POOJA_TYPES];
  protected readonly type = signal<'All' | PoojaType>('All');

  private readonly now = new Date();
  private readonly today = toIsoDate(this.now);
  protected readonly monthLabel = this.now.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' });
  /** Published events in the current month that are still ahead (or today). */
  protected readonly events = computed(() => this.content.upcomingEvents()
    .filter(e => e.date.startsWith(this.today.slice(0, 7)) && e.date >= this.today)
    .filter(e => this.type() === 'All' || e.type === this.type()));

  protected day = (iso: string) => iso.slice(8, 10);
  protected month = (iso: string) => new Date(`${iso}T00:00:00`).toLocaleDateString('en-IN', { month: 'short' });
}
