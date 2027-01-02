import { ChangeDetectionStrategy, Component, computed, inject, output } from '@angular/core';
import { serverMode } from '../core/api';
import { ContentService } from '../core/content.service';
import { NewsArticle } from '../core/models';
import { StoreService } from '../core/store.service';
import { offsetIso } from '../core/utils';
import { comingCelebrations } from '../core/wishes';
import { ShortDatePipe } from '../shared/format.pipes';

type Kind = 'welcome' | 'birthday' | 'wedding';

/** What the temple writes by itself: each kind can be switched off, and the coming greetings are listed. */
@Component({
  selector: 'app-auto-articles',
  imports: [ShortDatePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <details class="au panel">
      <summary><b>Automatic articles</b><span>{{ todays() ? todays() + ' greeting(s) today' : 'No greetings today' }}</span></summary>
      <div class="au-switches">
        @for (k of kinds; track k.id) {
          <label class="au-switch"><span><b>{{ k.label }}</b><small>{{ k.note }}</small></span>
            <input type="checkbox" role="switch" [checked]="on(k.id)" (change)="set(k.id, $any($event.target).checked)" /></label>
        }
      </div>
      <h4>Greetings in the next 30 days</h4>
      @if (!onServer) { <p class="au-none">Birthday and wedding articles are written by the temple server.</p> }
      <ul>
        @for (r of rows(); track r.key) {
          <li>
            <time>{{ r.date | shortDate }}</time>
            <span class="au-who"><b>{{ r.who }}</b><small>{{ r.kind }} · {{ r.family }}</small></span>
            @if (r.article; as a) { <button type="button" (click)="opened.emit(a)">Edit article and cover</button> }
            @else if (r.deleted) { <em>Deleted</em><button type="button" (click)="restore(r.prefix)">Write again</button> }
            @else { <em>{{ r.off ? 'Switched off' : r.today ? 'Being written' : 'Written on the day' }}</em> }
          </li>
        } @empty { <li class="au-none">No birthdays or wedding days of listed donors in the next 30 days.</li> }
      </ul>
    </details>`,
})
export class AutoArticlesComponent {
  readonly opened = output<NewsArticle>();
  private readonly content = inject(ContentService);
  private readonly store = inject(StoreService);
  protected readonly onServer = serverMode();
  protected readonly kinds: { id: Kind; label: string; note: string }[] = [
    { id: 'welcome', label: 'New family welcome', note: 'When a listed family is added' },
    { id: 'birthday', label: 'Birthday wishes', note: 'Written on the day' },
    { id: 'wedding', label: 'Wedding day wishes', note: 'Written on the day' },
  ];

  protected on(kind: Kind): boolean { return this.content.site().autoArticles?.[kind] !== false; }

  protected set(kind: Kind, on: boolean): void {
    this.content.saveSite({ ...this.content.site(), autoArticles: { ...this.content.site().autoArticles, [kind]: on } });
    if (on) void this.store.saveAndReload();
  }

  protected readonly rows = computed(() => {
    const today = offsetIso(0), news = this.content.news(), skipped = this.content.site().skippedArticles ?? [];
    return comingCelebrations(this.content.honourFamilies(), 30).map(c => {
      const kind: Kind = c.kind === 'Birthday' ? 'birthday' : 'wedding';
      const date = offsetIso(c.days), prefix = `${kind}-${c.family.id}-${date.slice(0, 4)}-`;
      const theirs = news.filter(n => n.id.startsWith(prefix) && n.date === date);
      return {
        key: c.key, date, who: c.who, kind: c.kind, family: c.family.name, prefix, today: date === today, off: !this.on(kind),
        article: theirs.find(n => n.title.startsWith(c.who)) ?? (theirs.length === 1 ? theirs[0] : undefined),
        deleted: skipped.some(id => id.startsWith(prefix)),
      };
    });
  });
  protected readonly todays = computed(() => this.rows().filter(r => r.today).length);

  protected restore(prefix: string): void {
    const site = this.content.site();
    this.content.saveSite({ ...site, skippedArticles: (site.skippedArticles ?? []).filter(id => !id.startsWith(prefix)) });
    void this.store.saveAndReload();
  }
}
