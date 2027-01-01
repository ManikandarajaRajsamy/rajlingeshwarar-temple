import { ChangeDetectionStrategy, Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { AuthService } from '../core/auth.service';
import { ContentService } from '../core/content.service';
import { StoreService } from '../core/store.service';
import { FieldComponent } from '../shared/field.component';

/** Route /admin/login. */
import { serverMode } from '../core/api';

@Component({
  selector: 'app-login',
  imports: [ReactiveFormsModule, FieldComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="admin-page signin" id="main">
      <div class="si-card">
        <div class="si-brand">
          <span class="om" aria-hidden="true">ॐ</span>
          <b class="ta">{{ temple().shortTa || temple().nameTa }}</b>
          <span>{{ temple().shortEn || temple().nameEn }}</span>
          <small>{{ temple().location }}</small>
        </div>
        <div class="si-form">
          <h1>Sign in</h1>
          <p class="si-sub">Temple administration, for the founder and admin only.</p>
          @if (auth.notice()) { <p class="si-note" role="status">{{ auth.notice() }}</p> }
          <form [formGroup]="form" (ngSubmit)="submit()" novalidate>
            <app-field [label]="nameLabel" [control]="form.controls.username" [errors]="{ required: nameLabel + ' is required.' }"><input formControlName="username" autocomplete="username" autocapitalize="none" spellcheck="false" /></app-field>
            <app-field label="Password" [control]="form.controls.password" [errors]="{ required: 'Password is required.' }"><input [type]="show() ? 'text' : 'password'" formControlName="password" autocomplete="current-password" (keyup)="caps.set($event.getModifierState('CapsLock'))" /></app-field>
            <label class="si-show"><input type="checkbox" (change)="show.set($any($event.target).checked)" /> Show password</label>
            @if (caps()) { <p class="si-note" role="status">Caps Lock is on.</p> }
            @if (error()) { <p class="si-err" role="alert">{{ error() }}@if (wait()) { Try again in {{ wait() }}. }</p> }
            <button type="submit" class="btn btn-maroon" [disabled]="busy() || !!wait()">{{ busy() ? 'Signing in…' : 'Sign in' }}</button>
          </form>
          <p class="si-help">Forgot the admin password? The founder can set a new one.</p>
        </div>
      </div>
    </div>`,
})
export class LoginComponent {
  protected readonly auth = inject(AuthService);
  private readonly store = inject(StoreService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly fb = inject(NonNullableFormBuilder);
  protected readonly temple = inject(ContentService).temple;
  /** With the temple server, people sign in with their mobile number. */
  protected readonly nameLabel = serverMode() ? 'Mobile number' : 'Username';
  protected readonly form = this.fb.group({ username: ['', Validators.required], password: ['', Validators.required] });
  protected readonly show = signal(false);
  protected readonly caps = signal(false);
  protected readonly busy = signal(false);
  protected readonly error = signal('');
  private readonly lockedUntil = signal(0);
  private readonly now = signal(Date.now());
  /** "4:59" while locked, otherwise empty. */
  protected readonly wait = computed(() => {
    const s = Math.ceil((this.lockedUntil() - this.now()) / 1000);
    return s > 0 ? `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}` : '';
  });

  constructor() {
    const timer = setInterval(() => {
      this.now.set(Date.now());
      if (this.lockedUntil() && !this.wait()) { this.lockedUntil.set(0); this.error.set(''); }
    }, 1000);
    inject(DestroyRef).onDestroy(() => clearInterval(timer));
  }

  protected async submit(): Promise<void> {
    if (this.busy()) return;
    if (this.form.invalid) { this.form.markAllAsTouched(); return; }
    const { username, password } = this.form.getRawValue();
    this.busy.set(true);
    const result = await this.auth.login(username, password);
    this.busy.set(false);
    if (!result.ok) {
      this.error.set(result.message ?? '');
      this.now.set(Date.now());
      this.lockedUntil.set(result.lockedUntil ?? 0);
      this.form.controls.password.reset('');
      return;
    }
    this.store.log('login', 'signed in');
    // only ever return to an admin address
    const next = this.route.snapshot.queryParamMap.get('next') ?? '';
    this.router.navigateByUrl(/^\/admin(\/|$)/.test(next) ? next : '/admin', { replaceUrl: true });
  }
}
