import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { ModalHostComponent } from './shared/modal-host.component';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, ModalHostComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<a class="skip" href="#main" (click)="skip($event)">Skip to content</a><router-outlet /><app-modal-host />`,
})
export class App {
  /** A bare #main would count from the site's root and leave the page, so the jump is made here. */
  protected skip(event: Event): void {
    event.preventDefault();
    const main = document.getElementById('main');
    main?.setAttribute('tabindex', '-1');
    main?.focus();
  }
}
