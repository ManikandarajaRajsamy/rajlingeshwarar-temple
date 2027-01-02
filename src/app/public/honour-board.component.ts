import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { ContentService } from '../core/content.service';
import { FinanceService } from '../core/finance.service';
import { Family } from '../core/models';
import { ta, initialsOf } from '../core/tamil';
import { foldSpelling, familySize, focusStyle } from '../core/utils';
import { ParallaxDirective } from '../shared/parallax.directive';
import { RevealDirective } from '../shared/reveal.directive';
import { SectionHeadingComponent } from '../shared/section-heading.component';
import { RouterLink } from '@angular/router';

const PAGE_SIZE = 10;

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
          <label class="sr-only" for="donor-q">நன்கொடையாளர் தேடல்</label>
          <div class="dsearch-box">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/></svg>
            <input id="donor-q" type="search" autocomplete="off" [placeholder]="'பெயர் அல்லது ஊர் தேடுக'" [value]="q()" (input)="q.set($any($event.target).value); page.set(0)" />
          </div>
        </div>

        <div aria-live="polite">
          <div class="hw-thanks">
            <p><span class="ta">நன்றியுடன்</span>  <b>{{ matches().length }}</b> {{ matches().length === 1 ? 'நன்கொடையாளர்' : 'நன்கொடையாளர்கள்' }}</p>
          </div>
          <!-- all pages sit side by side and slide, so turning a page never moves the screen -->
          <div class="dt-view">
            <div class="dt-track" [style.transform]="'translateX(' + page() * -100 + '%)'">
              @for (list of sheets(); track $index; let i = $index) {
                <ul class="dt-grid" [attr.inert]="i === page() ? null : ''">
                  @for (f of list; track f.id) {
                    <li>
                      <a class="dt-tile" [routerLink]="['/donor', f.id]">
                        @if (f.photo) { <img [src]="f.photo" [alt]="f.name" [style]="at(f.focus, 10)" [attr.loading]="near(i) ? 'eager' : 'lazy'" decoding="async" /> } @else { <span class="dt-ini" aria-hidden="true">{{ initials(f.name) }}</span> }
                        <span class="dt-chip">{{ ta(f.kind) }}</span>
                        <span class="dt-info">
                          <b>{{ f.name }}</b>
                          <small>{{ f.place }}@if (f.place) { · }{{ memberCount(f) }}</small>
                        </span>
                        <span class="dt-go" aria-hidden="true">&#8250;</span>
                      </a>
                    </li>
                  } @empty { <li class="dt-empty">தேடலுக்குப் பொருந்தும் நன்கொடையாளர் இல்லை.</li> }
                </ul>
              }
            </div>
          </div>
          @if (pages() > 1) {
            <nav class="hw-pager" aria-label="நன்கொடையாளர் பக்கங்கள்">
              <button type="button" class="round" aria-label="முந்தைய பக்கம்" [disabled]="page() === 0" (click)="goPage(page() - 1)">&#10094;</button>
              <span class="hw-dots">
                @for (n of pageNumbers(); track n) {
                  <button type="button" [attr.aria-label]="'Page ' + (n + 1)" [attr.aria-current]="n === page()" (click)="goPage(n)"></button>
                }
              </span>
              <span class="hw-pg">Page {{ page() + 1 }} of {{ pages() }}</span>
              <button type="button" class="round" aria-label="அடுத்த பக்கம்" [disabled]="page() === pages() - 1" (click)="goPage(page() + 1)">&#10095;</button>
            </nav>
          }
        </div>
      </div>
    </section>`,
})
export class HonourBoardComponent {
  protected readonly ta = ta;
  private readonly content = inject(ContentService);
  private readonly finance = inject(FinanceService);

  protected readonly v = computed(() => this.content.site().donors);
  protected readonly total = computed(() => this.content.honourFamilies().length);
  protected readonly q = signal('');
  protected readonly page = signal(0);
  protected goPage(n: number): void {
    this.page.set(Math.min(Math.max(n, 0), this.pages() - 1));
  }
  /** Photos of this page and its neighbours are loaded ahead, so a page never arrives blank. */
  protected near = (i: number) => Math.abs(i - this.page()) <= 1;
  protected readonly matches = computed(() => {
    const q = foldSpelling(this.q().trim());
    if (!q) return this.families();
    return this.families().filter(f => foldSpelling(`${f.name} ${f.place ?? ''} ${f.member} ${(f.people ?? []).map(p => p.name).join(' ')}`).includes(q));
  });
  protected readonly pages = computed(() => Math.max(1, Math.ceil(this.matches().length / PAGE_SIZE)));
  protected readonly pageNumbers = computed(() => Array.from({ length: this.pages() }, (_, i) => i));
  protected readonly sheets = computed(() => Array.from({ length: this.pages() }, (_, i) => this.matches().slice(i * PAGE_SIZE, (i + 1) * PAGE_SIZE)));

  protected readonly families = computed(() =>
    // newest first: donors are stored in the order they were added
    [...this.content.honourFamilies()].reverse());

  protected initials = (name: string) =>
    initialsOf(name.replace(/\(.*?\)/g, '').split(/\s+/).filter(Boolean).slice(-2));
  protected readonly at = focusStyle;
  protected memberCount = (f: Family) => {
    const n = familySize(f);
    if (f.kind === 'Individual') return 'தனிநபர்';
    return n ? `குடும்பம் · ${n} பேர்` : 'குடும்பம்';
  };
  protected fundName = (f: Family) => (f.fundId ? this.finance.fundNameTa(f.fundId) : '');
}
