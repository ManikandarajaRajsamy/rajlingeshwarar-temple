import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { AuthService } from '../core/auth.service';
import { StoreService } from '../core/store.service';

@Component({
  selector: 'app-audit-log',
  imports: [DatePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <h2>Audit log (Founder only)</h2>
    @if (auth.isFounder()) {
      <div class="panel">
        <div class="tools">
          <div class="f"><label for="aud-q">Search</label><input id="aud-q" #q (input)="query.set(q.value)" /></div>
          <div class="f"><label for="aud-a">Action</label>
            <select id="aud-a" #a (change)="action.set(a.value)"><option value="">All</option>@for (x of actions(); track x) { <option>{{ x }}</option> }</select></div>
          <div class="f"><label for="aud-u">User</label>
            <select id="aud-u" #u (change)="user.set(u.value)"><option value="">All</option>@for (x of users(); track x) { <option>{{ x }}</option> }</select></div>
        </div>
        <div class="tw"><table>
          <thead><tr><th>Time</th><th>User</th><th>Action</th><th>Detail</th></tr></thead>
          <tbody>
            @for (e of rows(); track $index) { <tr><td>{{ e.time | date: 'medium' }}</td><td>{{ e.user }}</td><td>{{ e.action }}</td><td>{{ e.detail }}</td></tr> }
            @empty { <tr><td colspan="4" class="muted">No log entries.</td></tr> }
          </tbody>
        </table></div>
      </div>
    }`,
})
export class AuditLogComponent {
  protected readonly auth = inject(AuthService);
  private readonly entries = computed(() => this.store.state().audit);
  private readonly store = inject(StoreService);
  protected readonly query = signal('');
  protected readonly action = signal('');
  protected readonly user = signal('');
  protected readonly actions = computed(() => [...new Set(this.entries().map(e => e.action))]);
  protected readonly users = computed(() => [...new Set(this.entries().map(e => e.user))]);
  protected readonly rows = computed(() => {
    const q = this.query().toLowerCase();
    return this.entries().filter(e => (!this.action() || e.action === this.action()) && (!this.user() || e.user === this.user())
      && (!q || `${e.action} ${e.detail}`.toLowerCase().includes(q)));
  });
}
