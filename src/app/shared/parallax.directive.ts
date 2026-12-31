import { Directive, ElementRef, NgZone, OnDestroy, OnInit, inject } from '@angular/core';

/**
 * Parallax helper: sets the CSS variable --p on the element while it is near the screen.
 * --p is about -1 when the element has scrolled above the screen centre and +1 when it is below.
 * The value eases toward the real scroll position every frame, so movement stays smooth even with a
 * mouse wheel that jumps in steps. The CSS moves the layers with it, e.g. translateY(calc(var(--p) * -60px)).
 */
@Directive({ selector: '[appParallax]' })
export class ParallaxDirective implements OnInit, OnDestroy {
  private readonly el = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly zone = inject(NgZone);
  private target = 0;
  private current = 0;
  private ready = false;
  private frame = 0;
  private readonly onScroll = () => { this.measure(); this.run(); };

  ngOnInit(): void {
    if (typeof window === 'undefined' || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    this.zone.runOutsideAngular(() => {
      window.addEventListener('scroll', this.onScroll, { passive: true });
      window.addEventListener('resize', this.onScroll, { passive: true });
    });
    this.measure();
    this.current = this.target;
    this.ready = true;
    this.apply();
  }

  ngOnDestroy(): void {
    window.removeEventListener('scroll', this.onScroll);
    window.removeEventListener('resize', this.onScroll);
    if (this.frame) cancelAnimationFrame(this.frame);
  }

  private measure(): void {
    const r = this.el.getBoundingClientRect();
    const vh = window.innerHeight || 1;
    if (r.bottom < -vh * 0.6 || r.top > vh * 1.6) return;
    this.target = Math.max(-1.6, Math.min(1.6, ((r.top + r.height / 2) - vh / 2) / vh));
  }

  private run(): void {
    if (!this.ready || this.frame) return;
    const step = () => {
      this.current += (this.target - this.current) * 0.13;
      if (Math.abs(this.target - this.current) < 0.0006) { this.current = this.target; this.frame = 0; this.apply(); return; }
      this.apply();
      this.frame = requestAnimationFrame(step);
    };
    this.frame = requestAnimationFrame(step);
  }

  private apply(): void { this.el.style.setProperty('--p', this.current.toFixed(4)); }
}
