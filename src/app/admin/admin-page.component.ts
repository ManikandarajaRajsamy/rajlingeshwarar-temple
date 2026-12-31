import { ChangeDetectionStrategy, Component, effect, inject, untracked } from '@angular/core';
import { Router } from '@angular/router';
import { AuthService } from '../core/auth.service';
import { AdminShellComponent } from './admin-shell.component';

/** Route /admin: the admin shell. The route guard lets only signed-in users in. */
@Component({
  selector: 'app-admin-page',
  imports: [AdminShellComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<div class="admin-page" id="main">@if (auth.session()) { <app-admin-shell /> }</div>`,
})
export class AdminPageComponent {
  protected readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  constructor() {
    // signing out, or a session ending while a screen is open, goes straight to the sign-in screen
    effect(() => {
      if (!this.auth.session()) untracked(() => this.router.navigateByUrl('/admin/login', { replaceUrl: true }));
    });
  }
}
