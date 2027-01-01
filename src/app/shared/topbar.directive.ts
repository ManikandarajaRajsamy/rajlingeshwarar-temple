import { Directive, ElementRef, OnDestroy, OnInit, inject } from '@angular/core';

/** Shows this element among the actions in the admin's top bar, while its screen is open. */
@Directive({ selector: '[appTopbar]' })
export class TopbarDirective implements OnInit, OnDestroy {
  private readonly el = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  ngOnInit(): void { document.getElementById('page-actions')?.append(this.el); }
  ngOnDestroy(): void { this.el.remove(); }
}
