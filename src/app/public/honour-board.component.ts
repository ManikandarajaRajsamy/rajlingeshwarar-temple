import { ChangeDetectionStrategy, HostListener, Component, computed, inject, signal } from '@angular/core';
import { ContentService } from '../core/content.service';
import { FinanceService } from '../core/finance.service';
import { DONOR_TIERS, DonorTier, Family } from '../core/models';
import { RevealDirective } from '../shared/reveal.directive';
import { SectionHeadingComponent } from '../shared/section-heading.component';
import { RouterLink } from '@angular/router';

interface TierInfo { ta: string; meaning: string; }

const TIERS: Record<DonorTier, TierInfo> = {
  'Major Donor': { ta: 'பெரிய நன்கொடையாளர்', meaning: 'Families and individuals who have given large amounts to the temple.' },
  'Regular Donor': { ta: 'தொடர் நன்கொடையாளர்', meaning: 'Those who support the temple again and again.' },
  'Well-wisher': { ta: 'நலன் விரும்பி', meaning: 'Everyone who has given to the temple with love, big or small.' },
};

/**
 * Donor honour wall: a grid of portrait cards (photo on top). Only families that gave consent are shown,
 * and donation amounts are never displayed.
 */
@Component({
  selector: 'app-honour-board',
  imports: [RouterLink, RevealDirective, SectionHeadingComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section id="donors" class="band honour">
      <div class="wrap">
        <div class="center" appReveal>
          <app-section-heading [kickerTa]="v().kickerTa" [kicker]="v().kicker" [titleTa]="v().titleTa" [title]="v().title" />
          @if (v().text) { <p class="muted">{{ v().text }}</p> }
        </div>

        <div class="honour-bar" appReveal>
          <div class="tabs" role="group" aria-label="Filter by honour level">
            <button type="button" [attr.aria-pressed]="tier() === 'All'" (click)="tier.set('All')">All <span class="n">{{ total() }}</span></button>
            @for (t of tiers(); track t.name) {
              <button type="button" [attr.aria-pressed]="tier() === t.name" (click)="tier.set(t.name)">{{ t.name }} <span class="n">{{ t.count }}</span></button>
            }
          </div>
          <div class="honour-year">
            <div class="ydrop">
              <button type="button" class="ybtn" aria-haspopup="listbox" [attr.aria-expanded]="open_()" (click)="toggle($event)">
                <span class="small">Year</span> <b>{{ year() === 'all' ? 'All years' : year() }}</b> <span class="caret" aria-hidden="true"></span>
              </button>
              @if (open_()) {
                <ul class="ymenu" role="listbox" aria-label="Filter by year">
                  @for (y of yearOptions(); track y) {
                    <li role="option" tabindex="0" [attr.aria-selected]="y === year()" (click)="pick(y)" (keydown.enter)="pick(y)">{{ y === 'all' ? 'All years' : y }}</li>
                  }
                </ul>
              }
            </div>
          </div>
        </div>
        <p class="tier-note" aria-live="polite">{{ note() }}</p>

        <div class="donor-grid">
          @for (f of families(); track f.id) {
            <a class="card donor-card" [routerLink]="['/donor', f.id]" [attr.data-tier]="f.tier" appReveal [attr.aria-label]="'View ' + f.name + ' (' + (f.kind ?? 'Family') + ')'">
              <span class="dphoto">
                @if (f.photo) { <img [src]="f.photo" [alt]="f.name" /> }
                @else { <span class="dinit" aria-hidden="true">{{ initials(f.name) }}</span> }
                <span class="dbadge">{{ f.tier }}</span>
                <span class="dyear">{{ f.year }}</span>
              </span>
              <span class="dbody">
                <span class="dtext">
                  <b class="dname">{{ f.name }}</b>
                  <small class="dplace">@if (f.place) { {{ f.place }} · } {{ memberCount(f) }}</small>
                </span>
              </span>
            </a>
          } @empty { <p class="muted center">No listed donors for this filter.</p> }
        </div>
      </div>
    </section>`,
})
export class HonourBoardComponent {
  private readonly content = inject(ContentService);
  private readonly finance = inject(FinanceService);

  protected readonly v = computed(() => this.content.site().donors);
  protected readonly info = TIERS;
  protected readonly tier = signal<'All' | DonorTier>('All');
  protected readonly year = signal('all');
  protected readonly open_ = signal(false);
  protected readonly yearOptions = computed(() => ['all', ...this.years().map(String)]);

  protected toggle(e: Event): void { e.stopPropagation(); this.open_.update(v => !v); }
  protected pick(y: string): void { this.year.set(y); this.open_.set(false); }
  @HostListener('document:click') @HostListener('document:keydown.escape') closeMenu(): void { this.open_.set(false); }

  private readonly inYear = computed(() =>
    this.content.honourFamilies().filter(f => this.year() === 'all' || String(f.year) === this.year()));

  protected readonly years = computed(() => [...new Set(this.content.honourFamilies().map(f => f.year))].sort((a, b) => b - a));
  protected readonly total = computed(() => this.inYear().length);
  protected readonly tiers = computed(() => DONOR_TIERS.map(name => ({
    name, ...TIERS[name], count: this.inYear().filter(f => f.tier === name).length,
  })));
  protected readonly note = computed(() => {
    const t = this.tier();
    return t === 'All' ? 'Donors are grouped by the temple trust as Major Donor, Regular Donor and Well-wisher.' : `${TIERS[t].ta} · ${t}: ${TIERS[t].meaning}`;
  });

  protected readonly families = computed(() => {
    const rank = (f: Family) => DONOR_TIERS.indexOf(f.tier);
    return this.inYear()
      .filter(f => this.tier() === 'All' || f.tier === this.tier())
      .sort((a, b) => rank(a) - rank(b) || b.year - a.year || a.name.localeCompare(b.name));
  });

  protected initials = (name: string) =>
    name.replace(/\(.*?\)/g, '').split(/\s+/).filter(Boolean).slice(-2).map(w => w[0]).join('').toUpperCase();
  protected memberCount = (f: Family) => {
    const n = f.people?.length ?? 0;
    if (f.kind === 'Individual') return 'Individual';
    return n ? `Family · ${n} ${n === 1 ? 'member' : 'members'}` : 'Family';
  };
  protected fundName = (f: Family) => (f.fundId ? this.finance.fundName(f.fundId) : '');
}
