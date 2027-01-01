import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { serverMode } from '../core/api';
import { ContentService } from '../core/content.service';
import { StoreService } from '../core/store.service';
import { ShortDatePipe } from '../shared/format.pipes';

@Component({
  selector: 'app-enquiries',
  imports: [ShortDatePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <h2><span class="ta">விசாரணைகள்</span>Enquiries</h2>
    <div class="panel">
      <div class="tw"><table>
        <thead><tr><th>Date</th><th>Name</th><th>Mobile</th><th>Subject</th><th>Message</th></tr></thead>
        <tbody>
          @for (q of content.enquiries(); track q.id) {
            <tr><td>{{ q.date | shortDate }}</td><td>{{ q.name }}</td><td><a [href]="'tel:' + q.mobile.replaceAll(' ', '')">{{ q.mobile }}</a>@if (q.email) { <br /><small>{{ q.email }}</small> }</td><td>{{ q.subject }}</td><td>{{ q.message }}</td></tr>
          } @empty { <tr><td colspan="5" class="muted">No enquiries yet.</td></tr> }
        </tbody>
      </table></div>
      <p class="hint">Messages sent from the website contact form.@if (!onServer) { Demo: stored in this browser only. }</p>
    </div>`,
})
export class EnquiriesComponent {
  protected readonly content = inject(ContentService);
  protected readonly onServer = serverMode();
  // messages sent since signing in are fetched when this screen opens
  constructor() { if (this.onServer) void inject(StoreService).refresh(); }
}
