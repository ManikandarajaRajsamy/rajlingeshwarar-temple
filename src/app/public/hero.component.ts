import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { interval } from 'rxjs';
import { todayIso } from '../core/utils';
import { previewDraft } from '../core/preview';
import { ContentService } from '../core/content.service';
import { ScrollService } from '../core/ui.service';
import { ParallaxDirective } from '../shared/parallax.directive';
import { PhotoComponent } from '../shared/photo.component';
import { sectionOrder } from '../core/sections';
import { NoticesComponent } from './notices.component';

const AUTO_ADVANCE_MS = 6000;

/** Landing hero: text and quick figures on the left, picture with an offset colour block on the right. */
@Component({
  selector: 'app-hero',
  imports: [PhotoComponent, ParallaxDirective, NoticesComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section id="home" class="hx" aria-roledescription="carousel" aria-label="Temple highlights"
      (mouseenter)="paused.set(true)" (mouseleave)="paused.set(false)" (focusin)="paused.set(true)" (focusout)="paused.set(false)">
      <div class="wrap hx-in">
        <div class="hx-text">
          <div class="hx-slide">
            <!-- every slide keeps its place, so the banner is as tall as the longest one and never jumps -->
            @for (s of slides(); track $index; let i = $index) {
              <div class="hx-copy" [class.on]="i === index()" role="group" aria-roledescription="slide" [attr.aria-label]="'Slide ' + (i + 1) + ' of ' + slides().length">
                <span class="hx-ta">{{ s.titleTa }}</span>
                <h1>{{ s.titleEn }}</h1>
                <p>{{ s.text }}</p>
              </div>
            }
          </div>
          <dl class="hx-stats">
            <div><dt>{{ stats().donors }}</dt><dd>Donor families</dd></div>
            <div><dt>{{ stats().poojas }}</dt><dd>Poojas this month</dd></div>
            <div><dt>{{ stats().services }}</dt><dd>Pooja services</dd></div>
          </dl>
          <div class="hx-acts">
            <a class="btn btn-red" href="/" (click)="scroll.to('events', $event)">View Poojas</a>
            <a class="btn btn-line" [href]="'tel:' + phone()">Call {{ temple().phone }}</a>
          </div>
          <div class="hx-ctl">
            <button type="button" class="hx-arr" aria-label="Previous slide" (click)="go(index() - 1)">&#10094;</button>
            <span class="hx-dots">
              @for (s of slides(); track $index; let i = $index) {
                <button type="button" [attr.aria-label]="'Go to slide ' + (i + 1)" [attr.aria-current]="i === index()" (click)="go(i)"></button>
              }
            </span>
            <button type="button" class="hx-arr" aria-label="Next slide" (click)="go(index() + 1)">&#10095;</button>
            <span class="hx-count"><b>{{ pad(index() + 1) }}</b> / {{ pad(slides().length) }}</span>
          </div>
        </div>
        <div class="hx-media" appParallax>
          <span class="hx-block" aria-hidden="true"></span>
          <div class="hx-frame">
            @for (s of slides(); track $index; let i = $index) {
              <app-photo class="hx-photo" [class.on]="i === index()" [src]="s.image" [alt]="s.titleEn" [style.--x.%]="s.x ?? 50" [style.--y.%]="s.y ?? 50" [style.--zoom]="s.zoom ?? 1" [style.--mx.%]="s.mx ?? s.x ?? 50" [style.--my.%]="s.my ?? s.y ?? 50" [style.--mzoom]="s.mzoom ?? s.zoom ?? 1" />
            }
          </div>
        </div>
      </div>
      @if (noticesHere()) { <app-notices class="wrap hx-news" /> }
    </section>`,
})
export class HeroComponent {
  private readonly content = inject(ContentService);
  protected readonly slides = this.content.hero;
  protected readonly temple = this.content.temple;
  /** News & Wishes sits inside the banner area while it is first in the section order. */
  protected readonly noticesHere = computed(() => sectionOrder(this.content.site().order)[0] === 'notices');
  protected readonly scroll = inject(ScrollService);
  protected readonly index = signal(0);
  protected readonly paused = signal(false);
  protected readonly stats = computed(() => ({
    donors: this.content.honourFamilies().length,
    poojas: this.content.upcomingEvents().filter(e => e.date.startsWith(todayIso().slice(0, 7))).length,
    services: this.content.site().rates.items.length,
  }));
  protected phone = () => this.temple().phone.replace(/[^\d+]/g, '');
  protected pad = (n: number) => String(n).padStart(2, '0');

  constructor() {
    // in the admin's preview the chosen slide stays on screen
    const preview = previewDraft();
    if (preview) { this.index.set(preview.slide ?? 0); this.paused.set(true); return; }
    interval(AUTO_ADVANCE_MS).pipe(takeUntilDestroyed()).subscribe(() => {
      if (!this.paused() && !document.hidden) this.go(this.index() + 1);
    });
  }

  protected go(i: number): void {
    const n = this.slides().length;
    this.index.set(((i % n) + n) % n);
  }
}
