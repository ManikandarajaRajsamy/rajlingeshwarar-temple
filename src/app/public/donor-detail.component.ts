import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { ContentService } from '../core/content.service';
import { FinanceService } from '../core/finance.service';
import { Family } from '../core/models';
import { AvatarComponent } from '../shared/avatar.component';

/** Donor details block shown on the donor page. */
@Component({
  selector: 'app-donor-detail',
  imports: [AvatarComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (family(); as f) {
      <article class="donor-detail" id="donor-detail" aria-label="Donor details">
        <div class="dd-photo">
          @if (f.photo) { <img [src]="f.photo" [alt]="f.name" /> } @else { <span aria-hidden="true">{{ initials(f.name) }}</span> }
        </div>
        <div class="dd-body">
          <span class="tag">{{ f.tier }}</span>
          <h3>{{ f.name }}</h3>
          <p class="muted small">{{ f.kind ?? 'Family' }}@if (f.place) { · {{ f.place }} }</p>
          @if (f.dedication) { <blockquote class="dquote big">{{ f.dedication }}</blockquote> }
          <dl class="rcpt-list">
            @if (f.kind !== 'Individual') {
              <dt>Head of family</dt><dd>{{ f.member || '—' }}</dd>
            }
            <dt>Supports</dt><dd>{{ fundName() || '—' }}</dd>
            <dt>Honoured in</dt><dd>{{ f.year }}</dd>
          </dl>
          @if (f.kind !== 'Individual' && f.people?.length) {
            <h4 class="sponsor-h">Family members</h4>
            <ul class="people">
              @for (p of f.people; track $index) { <li><app-avatar [name]="p.name" [photo]="p.photo" /><span><b>{{ p.name }}</b>@if (p.relation) { <small>{{ p.relation }}</small> }</span></li> }
            </ul>
          }
          @if (sponsored().length) {
            <h4 class="sponsor-h"><span class="ta">உபயம்</span> · Sponsoring these upcoming poojas</h4>
            <ul class="sponsor-list">@for (e of sponsored(); track e.id) { <li><span class="chip">{{ e.date.slice(8, 10) }}/{{ e.date.slice(5, 7) }}</span> {{ e.title }} <small class="muted">· {{ e.type }}</small></li> }</ul>
          }
          <p class="hint">Shown with the donor's permission. Amounts are never shown.</p>
        </div>
      </article>
    }`,
})
export class DonorDetailComponent {
  readonly family = input<Family | null>(null);
  private readonly finance = inject(FinanceService);
  private readonly content = inject(ContentService);
  protected readonly sponsored = computed(() => { const id = this.family()?.id; return id ? this.content.sponsoredBy(id).slice(0, 6) : []; });
  protected fundName = () => { const id = this.family()?.fundId; return id ? this.finance.fundName(id) : ''; };
  protected initials = (name: string) =>
    name.replace(/\(.*?\)/g, '').split(/\s+/).filter(Boolean).slice(-2).map(w => w[0]).join('').toUpperCase();
}
