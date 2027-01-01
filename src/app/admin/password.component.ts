import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { AuthService, IDLE_MINUTES } from '../core/auth.service';
import { StoreService } from '../core/store.service';
import { ToastService } from '../core/ui.service';

/** Change your own password; the founder can also set a new one for the admin. */
import { serverMode } from '../core/api';

@Component({
  selector: 'app-password-admin',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="pagebar"><h2>Password <span class="ta">கடவுச்சொல்</span></h2></div>

    <div class="pwd">
      <aside class="panel pwd-side">
        <span class="pwd-av" aria-hidden="true">{{ auth.username().charAt(0) }}</span>
        <b>{{ auth.username() }}</b>
        <small>{{ auth.isFounder() ? 'Founder · full access' : 'Admin' }}</small>
        @if (auth.usingStartingPassword()) { <em class="warn">Starting password</em> } @else { <em>Own password set</em> }
        @if (auth.isFounder()) {
          <nav aria-label="Whose password">
            <button type="button" [class.on]="!forAdmin()" [attr.aria-current]="!forAdmin() ? 'page' : null" (click)="forAdmin.set(false)">My password</button>
            <button type="button" [class.on]="forAdmin()" [attr.aria-current]="forAdmin() ? 'page' : null" (click)="forAdmin.set(true)">Admin’s password</button>
          </nav>
        }
        <p>You are signed out after {{ idle }} minutes without activity.</p>
      </aside>

      @if (!forAdmin()) {
        <form class="panel pwd-main" (submit)="change($event)" novalidate>
          <header><h3>Change your password</h3><p>You stay signed in here; other tabs are signed out.</p></header>
          <input type="text" autocomplete="username" [value]="auth.username()" hidden readonly />
          <label class="wide">Current password<input [type]="type()" autocomplete="current-password" [value]="current()" (input)="current.set(val($event))" /></label>
          <label>New password<input [type]="type()" autocomplete="new-password" [value]="next()" (input)="next.set(val($event))" /></label>
          <label>Repeat new password<input [type]="type()" autocomplete="new-password" [value]="again()" (input)="again.set(val($event))" />
            @if (again()) { <small [class.ok]="again() === next()" [class.no]="again() !== next()">{{ again() === next() ? '✓ Passwords match' : 'Does not match yet' }}</small> }
          </label>
          <ul class="wide pwd-rules" aria-label="Password rules">
            @for (r of rules(); track r.text) { <li [class.ok]="r.ok">{{ r.text }}</li> }
          </ul>
          @if (error()) { <p class="wide si-err" role="alert">{{ error() }}</p> }
          <footer class="wide">
            <label class="pwd-show"><input type="checkbox" [checked]="show()" (change)="show.set($any($event.target).checked)" /> Show passwords</label>
            <button type="submit" class="btn btn-maroon" [disabled]="busy() || !ready()">Change password</button>
          </footer>
        </form>
      } @else {
        <form class="panel pwd-main" (submit)="reset($event)" novalidate>
          <header><h3>Set a new password for the admin</h3><p>For when the admin has forgotten it. The admin is signed out and must use the new one.</p></header>
          <label>Your (founder) password<input [type]="type()" autocomplete="off" [value]="mine()" (input)="mine.set(val($event))" /></label>
          <label>New admin password<input [type]="type()" autocomplete="new-password" [value]="theirs()" (input)="theirs.set(val($event))" /><small>At least {{ auth.minPassword }} characters.</small></label>
          @if (resetError()) { <p class="wide si-err" role="alert">{{ resetError() }}</p> }
          <footer class="wide">
            <label class="pwd-show"><input type="checkbox" [checked]="show()" (change)="show.set($any($event.target).checked)" /> Show passwords</label>
            <button type="submit" class="btn btn-maroon" [disabled]="busy() || !mine() || !theirs()">Set admin password</button>
          </footer>
        </form>
      }
    </div>`,
})
export class PasswordAdminComponent {
  protected readonly auth = inject(AuthService);
  private readonly store = inject(StoreService);
  private readonly toast = inject(ToastService);
  protected readonly idle = IDLE_MINUTES;
  protected readonly current = signal('');
  protected readonly next = signal('');
  protected readonly again = signal('');
  protected readonly mine = signal('');
  protected readonly theirs = signal('');
  protected readonly show = signal(false);
  protected readonly forAdmin = signal(false);
  protected readonly busy = signal(false);
  protected readonly error = signal('');
  protected readonly resetError = signal('');
  protected readonly type = computed(() => this.show() ? 'text' : 'password');
  protected val = (e: Event) => (e.target as HTMLInputElement).value;
  protected readonly rules = computed(() => {
    const p = this.next();
    return [
      { text: `At least ${this.auth.minPassword} characters`, ok: p.length >= this.auth.minPassword },
      serverMode() ? { text: 'Not an obvious number such as 123456', ok: !!p && !this.auth.weakness(this.auth.username(), p) }
        : { text: 'Letters and numbers', ok: /[A-Za-z]/.test(p) && /\d/.test(p) },
      { text: serverMode() ? 'Not part of your mobile number' : 'Does not contain your username', ok: !!p && !p.toLowerCase().includes(this.auth.username()) },
    ];
  });
  protected readonly ready = computed(() => !!this.current() && this.rules().every(r => r.ok) && this.next() === this.again());

  protected async change(e: Event): Promise<void> {
    e.preventDefault();
    if (this.busy() || !this.ready()) return;
    this.busy.set(true);
    const problem = await this.auth.changePassword(this.current(), this.next());
    this.busy.set(false);
    this.error.set(problem);
    if (problem) return;
    this.current.set(''); this.next.set(''); this.again.set('');
    this.store.log('password-change', 'own password');
    this.toast.show('Password changed');
  }

  protected async reset(e: Event): Promise<void> {
    e.preventDefault();
    if (this.busy()) return;
    this.busy.set(true);
    const problem = await this.auth.resetAdminPassword(this.mine(), this.theirs());
    this.busy.set(false);
    this.resetError.set(problem);
    if (problem) return;
    this.mine.set(''); this.theirs.set('');
    this.store.log('password-reset', 'admin password set by founder');
    this.toast.show('New admin password saved');
  }
}
