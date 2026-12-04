import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { interval } from 'rxjs';
import { ContentService } from '../core/content.service';
import { ModalService, ScrollService } from '../core/ui.service';
import { PhotoComponent } from '../shared/photo.component';

const AUTO_ADVANCE_MS = 6000;

@Component({
  selector: 'app-hero',
  imports: [PhotoComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section id="home" class="hero" aria-roledescription="carousel" aria-label="Temple highlights"
      (mouseenter)="paused.set(true)" (mouseleave)="paused.set(false)" (focusin)="paused.set(true)" (focusout)="paused.set(false)">
      <div class="bg">
        @for (s of slides(); track s.image; let i = $index) {
          <app-photo class="hero-bg" [class.on]="i === index()" [src]="s.image" [alt]="s.titleEn" />
        }
      </div>
      <div class="slides wrap">
        @for (s of slides(); track s.image; let i = $index) {
          @if (i === index()) {
            <div class="slide" role="group" aria-roledescription="slide" [attr.aria-label]="'Slide ' + (i + 1) + ' of ' + slides().length">
              <h1><span class="ta">{{ s.titleTa }}</span>{{ s.titleEn }}</h1>
              <p>{{ s.text }}</p>
              <div class="acts">
                <a class="btn btn-white" href="#/" (click)="scroll.to('services', $event)">View Services</a>
              </div>
            </div>
          }
        }
      </div>
      <button type="button" class="round arr prev" aria-label="Previous slide" (click)="go(index() - 1)">&#10094;</button>
      <button type="button" class="round arr next" aria-label="Next slide" (click)="go(index() + 1)">&#10095;</button>
      <div class="dots">
        @for (s of slides(); track s.image; let i = $index) {
          <button type="button" [attr.aria-label]="'Go to slide ' + (i + 1)" [attr.aria-current]="i === index()" (click)="go(i)"></button>
        }
      </div>
    </section>`,
})
export class HeroComponent {
  protected readonly slides = inject(ContentService).hero;
  protected readonly scroll = inject(ScrollService);
  private readonly modal = inject(ModalService);
  protected readonly index = signal(0);
  protected readonly paused = signal(false);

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
