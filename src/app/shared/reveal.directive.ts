import { Directive, ElementRef, OnDestroy, OnInit, inject, output, signal } from '@angular/core';

import { isPreview } from '../core/preview';

/** Fades and raises an element into view once it scrolls on screen (CSS honours reduced motion). */
@Directive({
  selector: '[appReveal]',
  host: { class: 'rv', '[class.in]': 'visible()' },
})
export class RevealDirective implements OnInit, OnDestroy {
  /** Emits once, the first time the element becomes visible. */
  readonly shown = output<void>();
  protected readonly visible = signal(false);
  private readonly el = inject<ElementRef<HTMLElement>>(ElementRef);
  private observer?: IntersectionObserver;

  ngOnInit(): void {
    // the admin's preview shows the page as it ends up: nothing waits to be scrolled to
    if (isPreview() || typeof IntersectionObserver === 'undefined') {
      this.reveal();
      return;
    }
    this.observer = new IntersectionObserver(entries => {
      if (entries.some(e => e.isIntersecting)) this.reveal();
    }, { threshold: 0.12 });
    this.observer.observe(this.el.nativeElement);
  }

  ngOnDestroy(): void {
    this.observer?.disconnect();
  }

  private reveal(): void {
    this.visible.set(true);
    this.shown.emit();
    this.observer?.disconnect();
  }
}
