import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { ModalHostComponent } from './shared/modal-host.component';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, ModalHostComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<a class="skip" href="#main">Skip to content</a><router-outlet /><app-modal-host />`,
})
export class App {}
