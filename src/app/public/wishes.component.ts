import { publicCelebrations, wishMessage } from '../core/wishes';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { RouterLink } from '@angular/router';
import { ContentService } from '../core/content.service';
import { CelebrationKind, Family } from '../core/models';
import { RevealDirective } from '../shared/reveal.directive';
import { SectionHeadingComponent } from '../shared/section-heading.component';

interface Wish { key: string; who: string; kind: CelebrationKind; family: Family; date: Date; days: number; phone: string; }

const WINDOW_DAYS = 30;
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** Birthday and wedding anniversary wishes for listed donors – the next 30 days, today first. */
@Component({
  selector: 'app-wishes',
  imports: [RouterLink, NgTemplateOutlet, RevealDirective, SectionHeadingComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section id="wishes" class="wh">
      <div class="wrap">
        <div class="center" appReveal><app-section-heading [kickerTa]="v().kickerTa" [kicker]="v().kicker" [titleTa]="v().titleTa" [title]="v().title" /></div>
        @if (v().text) { <p class="sec-sub">{{ v().text }}</p> }
        <div class="tabs" role="group" aria-label="Filter wishes">
          @for (t of tabs; track t.id) { <button type="button" [attr.aria-pressed]="tab() === t.id" (click)="tab.set(t.id)">{{ t.label }}</button> }
        </div>
        @if (today().length) {
          <div class="wh-today" [class.many]="today().length > 1">
            @for (w of today(); track w.key) {
              <div class="wh-herow">
              <a class="wh-hero" [routerLink]="['/donor', w.family.id]" appReveal>
                <span class="wh-ph big">
                  @if (photo(w); as src) { <img [src]="src" [alt]="w.who" /> } @else { <span class="wh-ini">{{ initials(w.who) }}</span> }
                </span>
                <span class="wh-htext">
                  <small class="wh-tag">Today · {{ w.date.getDate() }} {{ month(w.date) }}</small>
                  <i class="wh-script">{{ w.kind === 'Birthday' ? 'Happy Birthday' : 'Happy Wedding Anniversary' }}</i>
                  <b>{{ w.who }}</b>
                  <em>{{ w.family.name }}@if (w.family.place) { · {{ w.family.place }} }</em>
                  <span class="wh-bless">{{ w.kind === 'Birthday' ? 'Many happy returns of the day. May Lord Raj Lingeshwarar bless you with good health and joy.' : 'May you be blessed with love, harmony and happiness always.' }}</span>
                </span>
              </a>
              <div class="wh-acts"><a class="wh-send" [href]="wishUrl(w)" target="_blank" rel="noopener"><ng-container *ngTemplateOutlet="wa" />{{ w.phone ? 'Send wishes on WhatsApp' : 'Send wishes through the temple' }}</a>@if (w.phone) { <a class="wh-send call" [href]="'tel:+' + w.phone" [attr.aria-label]="'Call ' + w.who"><ng-container *ngTemplateOutlet="ph" />Call</a> }</div>
              </div>
            }
          </div>
        }
        @if (upcoming().length) {
          <h3 class="wh-sub">Coming up</h3>
          <ul class="wh-grid">
            @for (w of upcoming(); track w.key) {
              <li>
                <a class="wh-card" [routerLink]="['/donor', w.family.id]" appReveal>
                  <span class="wh-ph">
                    @if (photo(w); as src) { <img [src]="src" [alt]="w.who" loading="lazy" /> } @else { <span class="wh-ini">{{ initials(w.who) }}</span> }
                  </span>
                  <span class="wh-dt"><b>{{ w.date.getDate() }}</b>{{ month(w.date) }}</span>
                  <span class="wh-kind" [class.ann]="w.kind !== 'Birthday'">{{ w.kind === 'Birthday' ? 'Birthday' : 'Anniversary' }}</span>
                  <b class="wh-name">{{ w.who }}</b>
                  <small class="wh-fam">{{ w.family.name }}</small>
                  <span class="wh-in">{{ when(w.days) }}</span>
                </a>
              </li>
            }
          </ul>
        } @else if (!today().length) {
          <p class="wh-empty">No birthdays or anniversaries in the next {{ days }} days.</p>
        }
      </div>
    </section>
    <ng-template #ph><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M5 4h4l2 5-2.500 1.500a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2z"/></svg></ng-template>
    <ng-template #wa><svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2zm0 18.2a8.2 8.2 0 0 1-4.2-1.2l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.200zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8s-.4-.1-.6.1-.6.8-.8 1-.3.2-.6.1a6.700 6.700 0 0 1-3.300-2.900c-.2-.4.200-.4.700-1.300.1-.2 0-.3 0-.5s-.6-1.500-.8-2c-.2-.5-.4-.4-.6-.4h-.5a1 1 0 0 0-.7.3 3 3 0 0 0-.9 2.200 5.200 5.200 0 0 0 1.100 2.700 11.900 11.900 0 0 0 4.600 4.100c1.700.7 2.400.8 3.200.7a2.700 2.700 0 0 0 1.800-1.300 2.200 2.200 0 0 0 .2-1.300c-.1-.1-.2-.2-.5-.3z"/></svg></ng-template>`,
})
export class WishesComponent {
  private readonly content = inject(ContentService);
  protected readonly days = WINDOW_DAYS;
  protected readonly v = computed(() => this.content.site().wishes);
  protected readonly tabs = [
    { id: 'all', label: 'All' }, { id: 'Birthday', label: 'Birthdays' }, { id: 'Wedding Anniversary', label: 'Anniversaries' },
  ];
  protected readonly tab = signal('all');

  /** The person's own picture. A family's picture only stands for a couple; an individual's donor photo is their own. */
  protected photo(w: Wish): string {
    const f = w.family, who = w.who.trim();
    if (who.includes('&')) return f.photo ?? '';
    const own = f.people?.find(p => p.name.trim() === who)?.photo;
    const donor = who === (f.member || f.name).trim() || who === f.name.trim();
    if (f.kind === 'Individual' && donor) return f.photo || f.headPhoto || '';
    return (who === (f.member || f.name).trim() ? f.headPhoto || own : own) ?? '';
  }

  private readonly all = computed<Wish[]>(() => {
    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const out: Wish[] = [];
    for (const f of this.content.honourFamilies()) {
      publicCelebrations(f).forEach((c, i) => {
        const m = /^(\d{2})-(\d{2})$/.exec(c.md);
        if (!m || !c.who) return;
        let date = new Date(today.getFullYear(), +m[1] - 1, +m[2]);
        if (date < today) date = new Date(today.getFullYear() + 1, +m[1] - 1, +m[2]);
        const days = Math.round((date.getTime() - today.getTime()) / 86400000);
        if (days <= WINDOW_DAYS) out.push({ key: `${f.id}-${i}`, who: c.who, kind: c.kind, family: f, date, days, phone: this.digits(c.phone) });
      });
    }
    return out.sort((a, b) => a.days - b.days);
  });
  private readonly filtered = computed(() => this.all().filter(w => this.tab() === 'all' || w.kind === this.tab()));
  protected readonly today = computed(() => this.filtered().filter(w => w.days === 0));
  protected readonly upcoming = computed(() => this.filtered().filter(w => w.days > 0).slice(0, 8));

  private digits(raw?: string): string {
    if (!raw) return '';
    const d = raw.replace(/\D/g, '');
    return !raw.trim().startsWith('+') && d.length === 10 ? '91' + d : d;
  }
  protected wishUrl(w: Wish): string {
    // Tamil first, then the same in English. No emojis: WhatsApp links can show them as broken characters.
    const birthday = w.kind === 'Birthday';
    const occasion = birthday ? 'பிறந்தநாள்' : 'திருமண நாள்';
    const temple = this.content.temple();
    // without the devotee's number the wish goes to the temple office, which passes it on
    if (!w.phone) {
      const day = (locale: string) => w.date.toLocaleDateString(locale, { day: 'numeric', month: 'long' });
      const who = `${w.who} (${w.family.name})`;
      return this.content.whatsappUrl([
        `வணக்கம் ஐயா / அம்மா,\n${who} அவர்களின் ${occasion} (${day('ta-IN')}) வாழ்த்துகளை அன்புடன் அவர்களிடம் சேர்க்குமாறு பணிவுடன் கேட்டுக்கொள்கிறேன்.\n“இனிய ${occasion} நல்வாழ்த்துகள்! ஸ்ரீ ராஜ் லிங்கேஸ்வரர் அருளால் நலமும் மகிழ்ச்சியும் என்றும் நிறைக.”\nமிக்க நன்றி.`,
        `Dear Sir / Madam,\nI humbly request you to convey ${birthday ? 'birthday' : 'wedding anniversary'} wishes to ${who} (${day('en-GB')}).\n“${birthday ? 'Happy Birthday' : 'Happy Wedding Anniversary'}! May Lord Raj Lingeshwarar bless you with health and happiness always.”\nThank you.`,
      ].join('\n\n'));
    }
    return this.content.whatsappUrl(wishMessage(w.who, w.kind, temple), w.phone);
  }
  protected month = (d: Date) => MONTHS[d.getMonth()];
  protected when = (n: number) => n === 0 ? 'Today' : n === 1 ? 'Tomorrow' : `In ${n} days`;
  protected initials = (name: string) => name.replace(/\(.*?\)/g, '').split(/[\s&]+/).filter(Boolean).slice(0, 2).map(w => w[0]).join('').toUpperCase();
}
