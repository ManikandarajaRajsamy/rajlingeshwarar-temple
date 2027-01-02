import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { onWebsite } from './core/tamil';
import { SeoService } from './core/seo';
import { VisitsService } from './core/visits';
import { GreetingComponent } from './shared/greeting.component';
import { ModalHostComponent } from './shared/modal-host.component';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, ModalHostComponent, GreetingComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<a class="skip" href="#main" (click)="skip($event)">{{ skipText }}</a><router-outlet /><app-modal-host /><app-greeting />`,
})
export class App {
  constructor() { inject(VisitsService).record(); inject(SeoService); }

  protected readonly skipText = onWebsite() ? 'உள்ளடக்கத்திற்குச் செல்' : 'Skip to content';
  /** A bare #main would count from the site's root and leave the page, so the jump is made here. */
  protected skip(event: Event): void {
    event.preventDefault();
    const main = document.getElementById('main');
    main?.setAttribute('tabindex', '-1');
    main?.focus();
  }
}
