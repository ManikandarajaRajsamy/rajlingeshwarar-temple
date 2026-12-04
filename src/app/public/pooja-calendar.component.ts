import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { ContentService } from '../core/content.service';
import { POOJA_TYPES, PoojaEvent } from '../core/models';
import { toIsoDate } from '../core/utils';
import { RevealDirective } from '../shared/reveal.directive';
import { SponsorLineComponent } from './sponsor-line.component';

interface Cell { iso: string; day: number; inMonth: boolean; today: boolean; events: PoojaEvent[]; }

/** Month calendar listing every published pooja and event; tap a day to read its details. */
@Component({
  selector: 'app-pooja-calendar',
  imports: [RevealDirective, SponsorLineComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="card pcal" id="pooja-calendar" appReveal>
      <div class="pcal-head">
        <h3><span class="ta">{{ cfg().titleTa }}</span> · {{ cfg().title }}</h3>
        <div class="pcal-nav">
          <button type="button" class="ibtn" aria-label="Previous month" (click)="move(-1)"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg></button>
          <b class="pcal-title" aria-live="polite">{{ title() }}</b>
          <button type="button" class="ibtn" aria-label="Next month" (click)="move(1)"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg></button>
          <button type="button" class="btn btn-sm btn-maroon" (click)="goToday()">Today</button>
        </div>
      </div>
      <ul class="pcal-legend" aria-label="Legend">
        @for (t of types; track t) { <li><i class="dot" [attr.data-type]="t"></i>{{ t }}</li> }
        <li><i class="sp-key"></i>Sponsored (உபயம்)</li>
      </ul>

      <div class="pcal-grid" role="grid" [attr.aria-label]="title()">
        @for (w of weekdays; track w) { <div class="pcal-dow" role="columnheader">{{ w }}</div> }
        @for (c of cells(); track c.iso) {
          <button type="button" class="pcal-cell" role="gridcell" [class.fest]="isFest(c)" [class.out]="!c.inMonth" [class.today]="c.today" [class.sel]="c.iso === selected()"
                  [attr.aria-label]="label(c)" (click)="selected.set(selected() === c.iso ? null : c.iso)">
            <span class="pcal-day">{{ c.day }}</span>
            @for (e of c.events.slice(0, 2); track e.id) { <span class="pcal-chip" [attr.data-type]="e.type" [class.sp]="sponsor(e)" [class.routine]="!e.special">{{ e.title }}</span> }
            @if (c.events.length > 2) { <span class="pcal-more">+{{ c.events.length - 2 }} more</span> }
            <span class="pcal-dots" aria-hidden="true">@for (e of c.events.slice(0, 4); track e.id) { <i class="dot" [attr.data-type]="e.type"></i> }</span>
          </button>
        }
      </div>

      <div class="pcal-detail" aria-live="polite">
        <div class="pcal-dhead">
          <h4>{{ heading() }}</h4>
          @if (selected()) { <button type="button" class="btn btn-line btn-sm" (click)="selected.set(null)">Close</button> }
        </div>
        <div class="pcal-items">
        @for (e of listed(); track e.id) {
          <div class="pcal-item" [attr.data-type]="e.type">
            <span class="pdate"><b>{{ e.date.slice(8, 10) }}</b><small>{{ weekday(e.date) }}</small></span>
            <div class="pbody">
              <div class="ptop"><span class="tag">{{ e.type }}</span>@if (e.time) { <span class="ptime">{{ e.time }}</span> }</div>
              <b class="ptitle ta">{{ e.titleTa }}</b>
              <span class="psub">{{ e.title }}</span>
              @if (e.panchang) { <p class="ppanch">{{ e.panchang }}</p> }
              <app-sponsor-line [event]="e" />
            </div>
          </div>
        } @empty { <p class="muted">{{ selected() ? 'No pooja listed for this day.' : 'Tap a date to see its pooja details.' }}</p> }
        </div>
        @if (cfg().dailyNote) { <p class="pcal-daily"><b>Every day:</b> {{ cfg().dailyNote }}</p> }
      </div>
    </div>`,
})
export class PoojaCalendarComponent {
  private readonly content = inject(ContentService);
  protected readonly cfg = computed(() => this.content.site().calendar);
  protected readonly types = POOJA_TYPES;
  protected readonly weekdays = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

  private readonly now = new Date();
  private readonly todayIso = toIsoDate(this.now);
  protected readonly cursor = signal(new Date(this.now.getFullYear(), this.now.getMonth(), 1));
  protected readonly selected = signal<string | null>(null);

  private readonly byDate = computed(() => {
    const map = new Map<string, PoojaEvent[]>();
    for (const e of this.content.events().filter(x => x.status === 'Published')) (map.get(e.date) ?? map.set(e.date, []).get(e.date)!).push(e);
    return map;
  });

  protected readonly title = computed(() => this.cursor().toLocaleDateString('en-IN', { month: 'long', year: 'numeric' }));

  protected readonly cells = computed<Cell[]>(() => {
    const c = this.cursor();
    const start = new Date(c.getFullYear(), c.getMonth(), 1 - c.getDay());
    const weeks = Math.ceil((c.getDay() + new Date(c.getFullYear(), c.getMonth() + 1, 0).getDate()) / 7);
    return Array.from({ length: weeks * 7 }, (_, i) => {
      const d = new Date(start.getFullYear(), start.getMonth(), start.getDate() + i);
      const iso = toIsoDate(d);
      return { iso, day: d.getDate(), inMonth: d.getMonth() === c.getMonth(), today: iso === this.todayIso, events: this.byDate().get(iso) ?? [] };
    });
  });

  /** Details of the chosen day only (the upcoming poojas are already listed above the calendar). */
  protected readonly listed = computed(() => {
    const sel = this.selected();
    return sel ? this.byDate().get(sel) ?? [] : [];
  });
  protected readonly heading = computed(() => {
    const sel = this.selected();
    if (!sel) return 'Pooja details';
    return new Date(`${sel}T00:00:00`).toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  });
  protected weekday(iso: string): string { return new Date(`${iso}T00:00:00`).toLocaleDateString('en-IN', { weekday: 'short' }); }

  protected isFest(c: Cell): boolean { return c.events.some(e => e.type === 'Festival Pooja'); }
  protected sponsor(e: PoojaEvent): string { return this.content.sponsorName(e); }
  protected label(c: Cell): string { return `${c.iso}, ${c.events.length} pooja${c.events.length === 1 ? '' : 's'}`; }

  protected move(step: number): void {
    const c = this.cursor();
    const next = new Date(c.getFullYear(), c.getMonth() + step, 1);
    this.cursor.set(next);
    this.selected.set(null);
  }
  protected goToday(): void {
    this.cursor.set(new Date(this.now.getFullYear(), this.now.getMonth(), 1));
    this.selected.set(null);
  }
}
