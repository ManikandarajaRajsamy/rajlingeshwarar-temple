import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { AuthService } from '../core/auth.service';
import { StoreService } from '../core/store.service';
import { FieldComponent } from '../shared/field.component';

@Component({
  selector: 'app-login',
  imports: [ReactiveFormsModule, FieldComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="card login">
      <div class="brand-mark"><b>Temple Admin</b><small>Sri Raj Lingeshwarar Aalayam</small></div>
      <h2>Sign in</h2>
      <form [formGroup]="form" (ngSubmit)="submit()" novalidate>
        <app-field label="Username" [control]="form.controls.username" [errors]="{ required: 'Username is required.' }"><input formControlName="username" autocomplete="username" /></app-field>
        <app-field label="Password" [control]="form.controls.password" [errors]="{ required: 'Password is required.' }"><input type="password" formControlName="password" autocomplete="current-password" /></app-field>
        @if (failed()) { <small class="err" role="alert">Wrong username or password (DEMO: founder/demo123 or admin/demo123).</small> }
        <button class="btn btn-red">Sign in</button>
      </form>
      <p class="hint">Demo login, no real security. Accounts: <b>founder / demo123</b> (full access) and <b>admin / demo123</b> (cannot approve expenses).</p>
    </div>`,
})
export class LoginComponent {
  private readonly auth = inject(AuthService);
  private readonly store = inject(StoreService);
  private readonly fb = inject(NonNullableFormBuilder);
  protected readonly failed = signal(false);
  protected readonly form = this.fb.group({ username: ['', Validators.required], password: ['', Validators.required] });

  protected submit(): void {
    if (this.form.invalid) { this.form.markAllAsTouched(); return; }
    const { username, password } = this.form.getRawValue();
    const ok = this.auth.login(username, password);
    this.failed.set(!ok);
    if (ok) this.store.log('login', 'signed in');
  }
}
