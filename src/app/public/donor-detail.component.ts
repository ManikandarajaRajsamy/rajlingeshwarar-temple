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
        <header class="dd-hero">
          <div class="dd-photo">
            @if (f.photo) { <img [src]="f.photo" [alt]="f.name" /> } @else { <span aria-hidden="true">{{ initials(f.name) }}</span> }
          </div>
          <div class="dd-intro">
            <span class="dd-kick"><span class="ta">நன்கொடையாளர்</span> · Our donor</span>
            <h1>{{ f.name }}</h1>
            @if (f.place) { <p class="dd-place">{{ f.place }}</p> }
            <ul class="dd-chips">
              <li>{{ f.kind ?? 'Family' }}</li>
              @if (fundName()) { <li>Supports {{ fundName() }}</li> }
              @if (people().length > 1) { <li>{{ people().length }} in the family</li> }
            </ul>
            @if (f.dedication) { <blockquote>{{ f.dedication }}</blockquote> }
            <p class="dd-thanks ta">தங்கள் அன்பான ஆதரவிற்கு ஆலயத்தின் மனமார்ந்த நன்றி.</p>
          </div>
        </header>

        <div class="dd-main">

        @if (people().length) {
          <section class="dd-sec">
            <h2>Our family <span class="ta">குடும்பம்</span></h2>
            <ul class="dd-people">
              @for (p of people(); track $index) {
                <li [class.head]="p.head">
                  <app-avatar [name]="p.name" [photo]="p.photo" />
                  <span><b>{{ p.name }}</b>@if (p.head) { <em>Head of family</em> } @else if (p.relation) { <small>{{ p.relation }}</small> }</span>
                </li>
              }
            </ul>
          </section>
        }

        @if (sponsored().length) {
          <section class="dd-sec">
            <h2>Upcoming poojas booked <span class="ta">முன்பதிவு</span></h2>
            <ul class="dd-poojas">
              @for (e of sponsored(); track e.id) { <li><time [attr.datetime]="e.date">{{ e.date.slice(8, 10) }}<i>{{ month(e.date) }}</i></time><span><b>{{ e.title }}</b><small>{{ e.type }}</small></span></li> }
            </ul>
          </section>
        }

        <p class="dd-note">Shown with the donor's permission. Amounts are never shown.</p>
        </div>
      </article>
    }`,
})
export class DonorDetailComponent {
  readonly family = input<Family | null>(null);
  private readonly finance = inject(FinanceService);
  private readonly content = inject(ContentService);
  protected readonly sponsored = computed(() => { const id = this.family()?.id; return id ? this.content.sponsoredBy(id).slice(0, 6) : []; });
  /** The head first, then the members; a member entered with the head's name is not listed twice. */
  protected readonly people = computed(() => {
    const f = this.family();
    if (!f || f.kind === 'Individual') return [];
    const members = f.people ?? [];
    const headName = (f.member ?? '').trim();
    const same = members.find(p => p.name.trim() === headName);
    const head = headName && headName !== f.name ? [{ name: headName, relation: '', photo: f.headPhoto || same?.photo, head: true }] : [];
    return [...head, ...members.filter(p => !head.length || p !== same).map(p => ({ name: p.name, relation: p.relation, photo: p.photo, head: false }))];
  });
  protected month = (iso: string) => new Date(iso + 'T00:00:00').toLocaleDateString('en-GB', { month: 'short' });
  protected fundName = () => { const id = this.family()?.fundId; return id ? this.finance.fundName(id) : ''; };
  protected initials = (name: string) =>
    name.replace(/\(.*?\)/g, '').split(/\s+/).filter(Boolean).slice(-2).map(w => w[0]).join('').toUpperCase();
}
