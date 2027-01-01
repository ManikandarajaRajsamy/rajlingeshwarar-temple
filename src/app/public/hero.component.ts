import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { interval } from 'rxjs';
import { todayIso } from '../core/utils';
import { ContentService } from '../core/content.service';
import { ScrollService } from '../core/ui.service';
import { ShortDatePipe } from '../shared/format.pipes';
import { ParallaxDirective } from '../shared/parallax.directive';
import { PhotoComponent } from '../shared/photo.component';

const AUTO_ADVANCE_MS = 6000;

/** Landing hero: text and quick figures on the left, picture with an offset colour block on the right. */
@Component({
  selector: 'app-hero',
  imports: [RouterLink, PhotoComponent, ParallaxDirective, ShortDatePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section id="home" class="hx" [class.has-news]="latest().length" aria-roledescription="carousel" aria-label="Temple highlights"
      (mouseenter)="paused.set(true)" (mouseleave)="paused.set(false)" (focusin)="paused.set(true)" (focusout)="paused.set(false)">
      <div class="wrap hx-in">
        <div class="hx-text">
          <div class="hx-slide">
            @for (s of slides(); track $index; let i = $index) {
              @if (i === index()) {
                <div class="hx-copy" role="group" aria-roledescription="slide" [attr.aria-label]="'Slide ' + (i + 1) + ' of ' + slides().length">
                  <span class="hx-ta">{{ s.titleTa }}</span>
                  <h1>{{ s.titleEn }}</h1>
                  <p>{{ s.text }}</p>
                </div>
              }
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
              <app-photo class="hx-photo" [class.on]="i === index()" [src]="s.image" [alt]="s.titleEn" [style.--x.%]="s.x ?? 50" [style.--y.%]="s.y ?? 50" [style.--zoom]="s.zoom ?? 1" />
            }
          </div>
        </div>
      </div>
      @if (latest().length) {
        <nav class="wrap hx-news" aria-label="Latest news">
          <div class="hx-news-head">
            <b><i aria-hidden="true"></i>Latest news</b>
            <a href="/" (click)="scroll.to('news', $event)">View all</a>
          </div>
          @for (n of latest(); track n.id) {
            <a class="hx-news-item" [routerLink]="['/news', n.id]">
              <span class="hx-news-pic">@if (!n.image && n.video) { <video [src]="n.video + '#t=1'" muted playsinline preload="metadata" tabindex="-1" aria-hidden="true"></video> } @else { <app-photo [src]="n.image" alt="" /> }</span>
              <span class="hx-news-txt"><small>{{ n.date | shortDate }}</small><span>{{ n.title }}</span></span>
            </a>
          }
        </nav>
      }
    </section>`,
})
export class HeroComponent {
  private readonly content = inject(ContentService);
  protected readonly slides = this.content.hero;
  protected readonly temple = this.content.temple;
  protected readonly scroll = inject(ScrollService);
  protected readonly index = signal(0);
  protected readonly paused = signal(false);
  protected readonly latest = computed(() => [...this.content.news()].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 3));
  protected readonly stats = computed(() => ({
    donors: this.content.honourFamilies().length,
    poojas: this.content.upcomingEvents().filter(e => e.date.startsWith(todayIso().slice(0, 7))).length,
    services: this.content.site().rates.items.length,
  }));
  protected phone = () => this.temple().phone.replace(/[^\d+]/g, '');
  protected pad = (n: number) => String(n).padStart(2, '0');

  constructor() {
    interval(AUTO_ADVANCE_MS).pipe(takeUntilDestroyed()).subscribe(() => {
      if (!this.paused() && !document.hidden) this.go(this.index() + 1);
    });
  }

  protected go(i: number): void {
    const n = this.slides().length;
    this.index.set(((i % n) + n) % n);
  }
}
