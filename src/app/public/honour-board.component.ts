import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { ContentService } from '../core/content.service';
import { FinanceService } from '../core/finance.service';
import { Family } from '../core/models';
import { foldSpelling } from '../core/utils';
import { ParallaxDirective } from '../shared/parallax.directive';
import { RevealDirective } from '../shared/reveal.directive';
import { SectionHeadingComponent } from '../shared/section-heading.component';
import { RouterLink } from '@angular/router';

const PAGE_SIZE = 12;

/**
 * Donor honour wall: all donors as compact name plaques, with no categories. Only families that gave consent are shown,
 * and donation amounts are never displayed.
 */
@Component({
  selector: 'app-honour-board',
  imports: [ParallaxDirective, RouterLink, RevealDirective, SectionHeadingComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section id="donors" class="band honour" appParallax>
      <div class="wrap">
        <div class="center" appReveal>
          <app-section-heading [kickerTa]="v().kickerTa" [kicker]="v().kicker" [titleTa]="v().titleTa" [title]="v().title" />
          @if (v().text) { <p class="muted">{{ v().text }}</p> }
        </div>

        <div class="dsearch" appReveal>
          <label class="sr-only" for="donor-q">Search donors</label>
          <div class="dsearch-box">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/></svg>
            <input id="donor-q" type="search" autocomplete="off" [placeholder]="'Search ' + total() + ' donors by name or place'" [value]="q()" (input)="q.set($any($event.target).value); page.set(0)" />
          </div>
        </div>

        <div aria-live="polite">
          <div class="hw-thanks">
            <p><span class="ta">நன்றியுடன்</span> With heartfelt gratitude <b>{{ matches().length }}</b> {{ matches().length === 1 ? 'family' : 'families and individuals' }}</p>
          </div>
          <ul class="dt-grid">
            @for (f of visible(); track f.id) {
              <li>
                <a class="dt-tile" [routerLink]="['/donor', f.id]">
                  @if (f.photo) { <img [src]="f.photo" [alt]="f.name" loading="lazy" /> } @else { <span class="dt-ini" aria-hidden="true">{{ initials(f.name) }}</span> }
                  <span class="dt-chip">{{ f.kind }}</span>
                  <span class="dt-info">
                    <b>{{ f.name }}</b>
                    <small>{{ f.place }}@if (f.place) { · }{{ memberCount(f) }}</small>
                  </span>
                </a>
              </li>
            } @empty { <li class="dt-empty">No donors match your search.</li> }
            @for (n of fillers(); track n) { <li class="dt-fill" aria-hidden="true"></li> }
          </ul>
          @if (pages() > 1) {
            <nav class="hw-pager" aria-label="Donor pages">
              <button type="button" class="round" aria-label="Previous page" [disabled]="page() === 0" (click)="goPage(page() - 1)">&#10094;</button>
              <span class="hw-dots">
                @for (n of pageNumbers(); track n) {
                  <button type="button" [attr.aria-label]="'Page ' + (n + 1)" [attr.aria-current]="n === page()" (click)="goPage(n)"></button>
                }
              </span>
              <span class="hw-pg">Page {{ page() + 1 }} of {{ pages() }}</span>
              <button type="button" class="round" aria-label="Next page" [disabled]="page() === pages() - 1" (click)="goPage(page() + 1)">&#10095;</button>
            </nav>
          }
        </div>
      </div>
    </section>`,
})
export class HonourBoardComponent {
  private readonly content = inject(ContentService);
  private readonly finance = inject(FinanceService);

  protected readonly v = computed(() => this.content.site().donors);
  protected readonly total = computed(() => this.content.honourFamilies().length);
  protected readonly q = signal('');
  protected readonly pageSize = PAGE_SIZE;
  /** Empty slots on the last page so the grid keeps the same height on every page. */
  protected readonly fillers = computed(() => this.pages() > 1 ? Array.from({ length: Math.max(0, PAGE_SIZE - this.visible().length) }, (_, i) => i) : []);
  protected readonly page = signal(0);
  protected goPage(n: number): void {
    this.page.set(Math.min(Math.max(n, 0), this.pages() - 1));
    // keep the view at the top of the donors section, so a shorter page never drops the reader further down
    const el = document.getElementById('donors');
    if (el) {
      const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY - 84, behavior: reduce ? 'auto' : 'smooth' });
    }
  }
  protected readonly matches = computed(() => {
    const q = foldSpelling(this.q().trim());
    if (!q) return this.families();
    return this.families().filter(f => foldSpelling(`${f.name} ${f.place ?? ''} ${f.member} ${(f.people ?? []).map(p => p.name).join(' ')}`).includes(q));
  });
  protected readonly pages = computed(() => Math.max(1, Math.ceil(this.matches().length / PAGE_SIZE)));
  protected readonly pageNumbers = computed(() => Array.from({ length: this.pages() }, (_, i) => i));
  protected readonly visible = computed(() => this.matches().slice(this.page() * PAGE_SIZE, (this.page() + 1) * PAGE_SIZE));

  protected readonly families = computed(() =>
    // newest first: donors are stored in the order they were added
    [...this.content.honourFamilies()].reverse());

  protected initials = (name: string) =>
    name.replace(/\(.*?\)/g, '').split(/\s+/).filter(Boolean).slice(-2).map(w => w[0]).join('').toUpperCase();
  protected memberCount = (f: Family) => {
    const n = f.people?.length ?? 0;
    if (f.kind === 'Individual') return 'Individual';
    return n ? `Family · ${n} ${n === 1 ? 'member' : 'members'}` : 'Family';
  };
  protected fundName = (f: Family) => (f.fundId ? this.finance.fundName(f.fundId) : '');
}
