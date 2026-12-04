import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AuthService } from '../core/auth.service';
import { AdminShellComponent } from './admin-shell.component';
import { LoginComponent } from './login.component';

/** Route /admin: login screen, then the admin shell. */
@Component({
  selector: 'app-admin-page',
  imports: [LoginComponent, AdminShellComponent, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="admin-page" id="main">
      @if (auth.session()) {
        <app-admin-shell />
      } @else {
        <app-login />
        <p class="login-back"><a routerLink="/">Back to website</a></p>
      }
    </div>`,
})
export class AdminPageComponent {
  protected readonly auth = inject(AuthService);
}

