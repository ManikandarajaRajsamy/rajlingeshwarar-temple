import { Directive, ElementRef, NgZone, OnDestroy, afterNextRender, inject, input } from '@angular/core';

/**
 * Slowly scrolls a row sideways forever. The content must be two identical halves so the loop has no gap.
 * `direction` is 1 (forward) or -1 (reverse); `paused` stops it. Hovering, touching or dragging pauses it,
 * and the row can always be scrolled by hand (swipe, trackpad, shift+wheel or mouse drag).
 */
@Directive({ selector: '[appAutoScroll]' })
export class AutoScrollDirective implements OnDestroy {
  /** 1 = this row moves forward, -1 = it moves the other way (rows can run in opposite directions). */
  readonly appAutoScroll = input(1);
  readonly direction = input(1);
  readonly paused = input(false);
  readonly speed = input(55); // pixels per second

  private readonly el = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly zone = inject(NgZone);
  private raf = 0;
  private last = 0;
  private hold = false;
  private resumeTimer = 0;
  private dragging = false;
  private startX = 0;
  private startLeft = 0;
  private exact = 0;
  private readonly reduced = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

  constructor() {
    afterNextRender(() => {
      this.exact = this.el.scrollLeft;
      this.zone.runOutsideAngular(() => {
        const on = (t: string, f: (e: any) => void) => this.el.addEventListener(t, f, { passive: true });
        on('pointerenter', (e: PointerEvent) => { if (e.pointerType === 'mouse') this.hold = true; });
        on('pointerleave', (e: PointerEvent) => { if (e.pointerType === 'mouse') { this.hold = false; this.dragging = false; } });
        on('touchstart', () => this.touch());
        on('wheel', () => this.touch());
        on('pointerdown', (e: PointerEvent) => {
          if (e.pointerType !== 'mouse') return;
          this.dragging = true; this.startX = e.clientX; this.startLeft = this.el.scrollLeft;
        });
        on('pointermove', (e: PointerEvent) => {
          if (!this.dragging) return;
          this.el.scrollLeft = this.startLeft - (e.clientX - this.startX);
          this.exact = this.el.scrollLeft;
        });
        on('pointerup', () => { this.dragging = false; });
        on('scroll', () => { if (this.hold || this.dragging) this.exact = this.el.scrollLeft; });
        this.raf = requestAnimationFrame(t => this.tick(t));
      });
    });
  }

  private touch(): void {
    this.hold = true;
    clearTimeout(this.resumeTimer);
    this.resumeTimer = window.setTimeout(() => { this.hold = false; this.exact = this.el.scrollLeft; }, 2500);
  }

  private tick(now: number): void {
    const dt = this.last ? Math.min(now - this.last, 100) / 1000 : 0;
    this.last = now;
    if (!this.reduced && !this.paused() && !this.hold && !this.dragging && this.el.scrollWidth > this.el.clientWidth) {
      const half = this.el.scrollWidth / 2;
      this.exact += this.speed() * dt * this.direction() * this.appAutoScroll();
      if (this.exact >= half) this.exact -= half;
      if (this.exact < 0) this.exact += half;
      this.el.scrollLeft = this.exact;
    }
    this.raf = requestAnimationFrame(t => this.tick(t));
  }

  ngOnDestroy(): void { cancelAnimationFrame(this.raf); clearTimeout(this.resumeTimer); }
}
