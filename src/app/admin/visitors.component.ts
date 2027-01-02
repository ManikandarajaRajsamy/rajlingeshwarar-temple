import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { serverMode } from '../core/api';
import { AuthService } from '../core/auth.service';
import { ContentService } from '../core/content.service';
import { ReadersService } from '../core/readers';
import { indiaDay } from '../core/visits';
import { ShortDatePipe } from '../shared/format.pipes';

interface Day { day: string; visitors: number; visits: number; readers: number; reads: number; }

/** How many people use the website, day by day. */
@Component({
  selector: 'app-visitors',
  imports: [ShortDatePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="pagebar">
      <h2>Visitors <span class="ta">பார்வையாளர்கள்</span></h2>
    </div>
    @if (!onServer) {
      <p class="vs-note">Visitors are counted only when the temple server is in use.</p>
    } @else {
      @if (failed()) { <p class="vs-note" role="alert">{{ failed() }}</p> }
      <div class="vs-tiles">
        @for (t of tiles(); track t.label) {
          <div class="panel"><small>{{ t.label }}</small><b>{{ t.users }}</b><span>{{ t.visits }} visits · {{ t.reads }} article views</span></div>
        }
      </div>
      <div class="panel vs-panel">
        <div class="vs-head">
          <h3>Users per day</h3>
          <div class="rp-seg" role="group" aria-label="Period">
            @for (r of ranges; track r) { <button type="button" [class.on]="range() === r" [attr.aria-pressed]="range() === r" (click)="range.set(r)">{{ r }} days</button> }
          </div>
        </div>
        <div class="vs-chart" role="img" [attr.aria-label]="'Users per day for the last ' + range() + ' days; the same figures are in the table below'">
          <span class="vs-max">{{ max() }}</span>
          @for (d of days(); track d.day) {
            <i [title]="(d.day | shortDate) + ': ' + d.visitors + ' users, ' + d.visits + ' visits'"><s [style.height.%]="d.visitors / max() * 100"></s></i>
          }
        </div>
        <div class="vs-axis"><span>{{ days()[0].day | shortDate }}</span><span>Today</span></div>
      </div>
      <div class="panel vs-panel">
        <div class="vs-head"><h3>Article readers</h3><span class="vs-sum">{{ articleTotal().readers }} unique readers · {{ articleTotal().repeats }} repeat views</span></div>
        <table class="vs-table">
          <thead><tr><th>Article</th><th>Unique readers</th><th>Repeat views</th></tr></thead>
          <tbody>
            @for (a of articles(); track a.id) { <tr><td><a [href]="'/news/' + a.id" target="_blank" rel="noopener">{{ a.title }}</a></td><td>{{ a.readers }}</td><td>{{ a.repeats }}</td></tr> }
            @empty { <tr><td colspan="3">No articles yet.</td></tr> }
          </tbody>
        </table>
      </div>
      <div class="panel vs-panel">
        <div class="vs-head"><h3>Day by day</h3></div>
        <table class="vs-table">
          <thead><tr><th>Date</th><th>Users</th><th>Visits</th><th>New article readers</th><th>Article views</th></tr></thead>
          <tbody>
            @for (d of newestFirst(); track d.day) { <tr><td>{{ d.day | shortDate }}</td><td>{{ d.visitors }}</td><td>{{ d.visits }}</td><td>{{ d.readers }}</td><td>{{ d.reads }}</td></tr> }
          </tbody>
        </table>
        <p class="vs-note">A user is one phone or browser, counted once a day. A visit is each time the website is opened. A new article reader is the first time a browser opens that article. Signed-in temple staff are not counted, and nothing about a visitor is stored.</p>
      </div>
    }`,
})
export class VisitorsComponent {
  protected readonly onServer = serverMode();
  protected readonly ranges = [7, 30, 90];
  protected readonly range = signal(30);
  protected readonly failed = signal('');
  private readonly rows = signal<Day[]>([]);

  private readonly content = inject(ContentService);
  private readonly readers = inject(ReadersService);
  /** Most read first. */
  protected readonly articles = computed(() => this.content.news().map(n => ({ id: n.id, title: n.title, ...this.readers.counts(n.id) })).sort((a, b) => b.readers - a.readers || b.repeats - a.repeats));
  protected readonly articleTotal = computed(() => this.articles().reduce((t, a) => ({ readers: t.readers + a.readers, repeats: t.repeats + a.repeats }), { readers: 0, repeats: 0 }));

  constructor() {
    const auth = inject(AuthService);
    void this.readers.loadCounts();
    if (this.onServer) auth.request<Day[]>('GET', '/visits').then(r => this.rows.set(r), (e: Error) => this.failed.set(e.message));
  }

  /** The last `count` days up to today, oldest first; a day nobody came is a zero. */
  private last(count: number): Day[] {
    const found = new Map(this.rows().map(r => [r.day, r]));
    const today = Date.parse(indiaDay());
    return Array.from({ length: count }, (_, i) => {
      const day = new Date(today - (count - 1 - i) * 86_400_000).toISOString().slice(0, 10);
      return found.get(day) ?? { day, visitors: 0, visits: 0, readers: 0, reads: 0 };
    });
  }

  protected readonly days = computed(() => this.last(this.range()));
  protected readonly newestFirst = computed(() => [...this.days()].reverse());
  protected readonly max = computed(() => Math.max(1, ...this.days().map(d => d.visitors)));
  protected readonly tiles = computed(() => {
    const total = (label: string, list: Day[]) => ({ label, users: list.reduce((n, d) => n + d.visitors, 0), visits: list.reduce((n, d) => n + d.visits, 0), reads: list.reduce((n, d) => n + d.reads, 0) });
    const two = this.last(2);
    // over several days these add up each day's users, so someone who came on two days counts twice
    return [total('Users today', two.slice(1)), total('Yesterday', two.slice(0, 1)), total('Last 7 days (daily users added)', this.last(7)), total('Last 30 days (daily users added)', this.last(30))];
  });
}
