import { Focus } from '../core/models';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { TA_MONTHS } from '../core/tamil';
import { NgTemplateOutlet } from '@angular/common';
import { RouterLink } from '@angular/router';
import { ContentService } from '../core/content.service';
import { offsetIso, focusStyle } from '../core/utils';
import { celebrantPhoto, celebrantPicture, comingCelebrations } from '../core/wishes';
import { NOTICE_DEFAULTS } from '../core/site-defaults';
import { isCelebrationOf } from '../core/celebration';
import { isWelcome } from '../core/welcome';

type NoticeKind = 'news' | 'wish';
interface Notice {
  key: string; kind: NoticeKind; tag: string; title: string; detail: string;
  /** days until a wish; not used for news */
  days: number; when: string; date: Date; image?: string; focus?: Focus; video?: string; link: string[];
}

const MONTHS = TA_MONTHS;

/** The banner's notice list: recent news first, then the coming wishes. The admin sets how far back and ahead. */
@Component({
  selector: 'app-notices',
  imports: [RouterLink, NgTemplateOutlet],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (set().show && all().length) {
      <div class="hx-news-head">
        <b><i aria-hidden="true"></i>செய்திகள் &amp; வாழ்த்துகள்</b>
        <span class="hx-news-tabs" role="group" aria-label="செய்திகள், வாழ்த்துகள் தேர்வு">
          @for (t of tabs; track t.id) { <button type="button" [attr.aria-pressed]="tab() === t.id" (click)="tab.set(t.id); expanded.set(false)">{{ t.label }} <i>{{ count(t.id) }}</i></button> }
        </span>
      </div>
      <ul class="hx-news-list" [class.split]="split()" [style.--rows]="rowsPerColumn()">
        @for (n of shown(); track n.key) {
          <li [class.now]="n.kind === 'wish' && n.days === 0" [class.wish]="n.kind === 'wish'">
            <a class="hx-news-item" [routerLink]="n.link"><ng-container *ngTemplateOutlet="row; context: { $implicit: n }" /></a>
          </li>
        } @empty { <li class="hx-news-none">{{ tab() === 'news' ? 'கடந்த ' + set().newsDays + ' நாட்களில் செய்தி இல்லை.' : 'வரும் ' + set().wishDays + ' நாட்களில் வாழ்த்து இல்லை.' }}</li> }
      </ul>
      <div class="hx-news-foot">
        @if (hidden() || expanded()) { <button type="button" [attr.aria-expanded]="expanded()" (click)="expanded.set(!expanded())">{{ expanded() ? 'குறைவாகக் காட்டு' : 'அனைத்தும் (' + count(tab()) + ')' }}</button> }
        <a routerLink="/news">மேலும் செய்திகள் <span aria-hidden="true">→</span></a>
      </div>
    }
    <ng-template #row let-n>
      <span class="hx-news-pic">
        @if (n.image) { <img [src]="n.image" alt="" [style]="at(n.focus)" /> }
        @else if (n.video) { <video [src]="n.video + '#t=1'" muted playsinline preload="metadata" tabindex="-1" aria-hidden="true"></video> }
        @else { <span class="hx-news-day"><b>{{ n.date.getDate() }}</b>{{ month(n.date) }}</span> }
      </span>
      <span class="hx-news-txt">
        <span class="hx-news-title">{{ n.title }}</span>
        <small><em [class]="'k-' + n.kind">{{ n.tag }}</em>{{ n.detail }}</small>
      </span>
      <span class="hx-news-when">{{ n.when }}</span>
    </ng-template>`,
})
export class NoticesComponent {
  private readonly content = inject(ContentService);
  protected readonly tabs: { id: 'all' | NoticeKind; label: string }[] = [
    { id: 'all', label: 'அனைத்தும்' }, { id: 'news', label: 'செய்திகள்' }, { id: 'wish', label: 'வாழ்த்துகள்' },
  ];
  protected readonly tab = signal<'all' | NoticeKind>('all');

  protected readonly set = computed(() => ({ ...NOTICE_DEFAULTS, ...this.content.site().notices }));

  /** Upcoming days; today's is an article in the news column once it has been written. */
  private readonly wishes = computed<Notice[]>(() => comingCelebrations(this.content.honourFamilies(), this.set().wishDays)
    .filter(c => c.days > 0 || !this.greeting(c.family.id, c.kind, c.who)).map(c => {
    return {
      key: `w-${c.key}`, kind: 'wish' as const, days: c.days, date: c.date, when: this.when(c.days, c.date),
      tag: c.kind === 'Birthday' ? 'பிறந்தநாள்' : 'திருமண நாள்',
      // the greeting is for the day itself; before that it is only announced
      title: c.days === 0 ? `${c.kind === 'Birthday' ? 'இனிய பிறந்தநாள் வாழ்த்துகள்' : 'இனிய திருமண நாள் வாழ்த்துகள்'}, ${c.who}` : `வரவிருக்கும் ${c.kind === 'Birthday' ? 'பிறந்தநாள்' : 'திருமண நாள்'}: ${c.who}`,
      detail: [c.family.name, c.family.place].filter(Boolean).join(' · '),
      image: celebrantPhoto(c.family, c.who), focus: celebrantPicture(c.family, c.who).focus, link: ['/donor', c.family.id],
  };
  }));

  /** Today's automatic article for one family's birthday or anniversary, if it has been written. */
  private greeting(familyId: string, kind: string, who: string) {
    const today = offsetIso(0), theirs = this.content.news().filter(n => isCelebrationOf(n.id, familyId) && n.date === today && n.category === kind);
    return theirs.find(n => n.title.startsWith(who)) ?? (theirs.length === 1 ? theirs[0] : undefined);
  }

  private readonly news = computed<Notice[]>(() => this.content.news().filter(n => !isWelcome(n.id) && n.date >= offsetIso(-this.set().newsDays)).sort((a, b) => b.date.localeCompare(a.date)).map(n => {
    const date = new Date(`${n.date}T00:00:00`);
    return {
      key: `n-${n.id}`, kind: 'news' as const, days: 0, date, when: this.when(-1, date), tag: n.category === 'Birthday' ? 'பிறந்தநாள்' : n.category === 'Wedding Anniversary' ? 'திருமண நாள்' : 'செய்தி', title: n.title,
      detail: n.body.split('\n')[0], image: n.image, focus: n.focus, video: n.video, link: ['/news', n.id],
    };
  }));

  protected readonly all = computed(() => [...this.news(), ...this.wishes()]);
  /** Closed, the list shows only the first few; "Show all" opens the whole record. */
  protected readonly expanded = signal(false);
  protected readonly shown = computed(() => {
    const tab = this.tab(), open = this.expanded();
    const rows = this.set().rows;
    if (tab !== 'all') return this.all().filter(n => n.kind === tab).slice(0, open ? undefined : rows * 2);
    if (open) return this.all();
    // each kind has its own column; if one is empty the other may fill both
    const news = this.news().slice(0, this.wishes().length ? rows : rows * 2);
    return [...news, ...this.wishes().slice(0, news.length ? rows : rows * 2)];
  });
  protected count = (tab: 'all' | NoticeKind) => tab === 'all' ? this.all().length : tab === 'news' ? this.news().length : this.wishes().length;
  protected readonly hidden = computed(() => this.count(this.tab()) > this.shown().length);
  /** Under All, with both kinds to show: news on the left, wishes on the right. */
  protected readonly split = computed(() => this.tab() === 'all' && this.news().length > 0 && this.wishes().length > 0);
  /** Otherwise two columns, filled downwards. */
  protected readonly rowsPerColumn = computed(() => Math.max(1, Math.ceil(this.shown().length / 2)));

  protected readonly at = focusStyle;
  protected month = (d: Date) => MONTHS[d.getMonth()];
  private when(days: number, date: Date): string {
    return days === 0 ? 'இன்று' : days === 1 ? 'நாளை' : `${date.getDate()} ${MONTHS[date.getMonth()]}`;
  }
}
