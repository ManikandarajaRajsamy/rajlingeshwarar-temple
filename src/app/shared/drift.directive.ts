import { Directive, ElementRef, NgZone, OnDestroy, OnInit, inject } from '@angular/core';

/** Everything that drifts as the page is scrolled on a phone (the CSS that moves it is in _public.scss). */
const TARGETS = 'app-section-heading, .sec-sub, .fd-text,'
  // boxes whose words come in from the side (the boxes themselves stay where they are)
  + ' .av-card, .av-feature, .nf li, .cal-list li, .plist li, .wh-grid li, .gl-card, .dt-view li, .contact form > *, .cside > *,'
  // pictures, moving inside their frames
  + ' .av .ph img, .gl-card img, .dt-tile img, .nf img, .wh-ph img, .hx-news img';

/**
 * Phone scroll effect for the whole page: gives each target on screen its own --q,
 * about +1 near the bottom of the screen, 0 in the middle and -1 near the top.
 */
@Directive({ selector: '[appDrift]' })
export class DriftDirective implements OnInit, OnDestroy {
  private readonly el = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly zone = inject(NgZone);
  private frame = 0;
  /** Where each target is drawn now; it eases towards where the scroll says it should be. */
  private readonly shown = new WeakMap<HTMLElement, number>();
  private timers: ReturnType<typeof setTimeout>[] = [];
  private readonly onScroll = () => { this.frame ||= requestAnimationFrame(() => this.update()); };

  ngOnInit(): void {
    if (typeof window === 'undefined' || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    this.zone.runOutsideAngular(() => {
      window.addEventListener('scroll', this.onScroll, { passive: true });
      window.addEventListener('resize', this.onScroll, { passive: true });
      // once more after the content and pictures have arrived
      this.timers = [100, 800, 2000].map(wait => setTimeout(this.onScroll, wait));
    });
  }

  ngOnDestroy(): void {
    window.removeEventListener('scroll', this.onScroll);
    window.removeEventListener('resize', this.onScroll);
    this.timers.forEach(clearTimeout);
    if (this.frame) cancelAnimationFrame(this.frame);
  }

  private update(): void {
    this.frame = 0;
    if (!window.matchMedia('(max-width: 760px)').matches) return;
    const vh = window.innerHeight || 1;
    // measure everything first, then write, so the browser lays the page out only once
    const moves: [HTMLElement, number][] = [];
    this.el.querySelectorAll<HTMLElement>(TARGETS).forEach(e => {
      const r = e.getBoundingClientRect();
      if (r.bottom < -80 || r.top > vh + 80) return;
      moves.push([e, Math.max(-1, Math.min(1, (r.top + r.height / 2 - vh / 2) / (vh / 2)))]);
    });
    let settling = false;
    for (const [e, target] of moves) {
      const from = this.shown.get(e) ?? target;
      let q = from + (target - from) * 0.045;
      if (Math.abs(target - q) < 0.002) q = target; else settling = true;
      this.shown.set(e, q);
      e.style.setProperty('--q', q.toFixed(3));
    }
    if (settling) this.onScroll();
    // the banner follows how far the page has been scrolled, so that it starts at rest
    this.el.querySelector<HTMLElement>('.hx')?.style.setProperty('--s', String(Math.round(Math.max(0, Math.min(900, window.scrollY)))));
  }
}
