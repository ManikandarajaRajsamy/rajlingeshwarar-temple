import { focusStyle } from '../core/utils';
import { ta, initialsOf } from '../core/tamil';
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
      <article class="donor-detail" id="donor-detail" aria-label="நன்கொடையாளர் விவரம்">
        <header class="dd-hero">
          <div class="dd-photo">
            @if (f.photo) { <img [src]="f.photo" [alt]="f.name" [style]="at(f.focus, '50%')" /> } @else { <span aria-hidden="true">{{ initials(f.name) }}</span> }
          </div>
          <div class="dd-intro">
            <span class="dd-kick"><span class="ta">எங்கள் நன்கொடையாளர்</span></span>
            <h1>{{ f.name }}</h1>
            @if (f.place) { <p class="dd-place">{{ f.place }}</p> }
            <ul class="dd-chips">
              <li>{{ label(f.kind ?? 'Family') }}</li>
              @if (fundName()) { <li>{{ fundName() }}</li> }
              @if (people().length > 1) { <li>குடும்பத்தில் {{ people().length }} பேர்</li> }
            </ul>
            @if (f.dedication) { <blockquote>{{ f.dedication }}</blockquote> }
            <p class="dd-thanks ta">தங்கள் அன்பான ஆதரவிற்கு ஆலயத்தின் மனமார்ந்த நன்றி.</p>
          </div>
        </header>

        <div class="dd-main">

        @if (people().length) {
          <section class="dd-sec">
            <h2>எங்கள் குடும்பம்</h2>
            <ul class="dd-people">
              @for (p of people(); track $index) {
                <li [class.head]="p.head">
                  <app-avatar [name]="p.name" [photo]="p.photo" [focus]="p.focus" />
                  <span><b>{{ p.name }}</b>@if (p.head) { <em>குடும்பத் தலைவர்</em> } @else if (p.relation) { <small>{{ label(p.relation) }}</small> }</span>
                </li>
              }
            </ul>
          </section>
        }

        @if (sponsored().length) {
          <section class="dd-sec">
            <h2>முன்பதிவு செய்த பூஜைகள்</h2>
            <ul class="dd-poojas">
              @for (e of sponsored(); track e.id) { <li><time [attr.datetime]="e.date">{{ e.date.slice(8, 10) }}<i>{{ month(e.date) }}</i></time><span><b>{{ e.titleTa || e.title }}</b><small>{{ label(e.type) }}</small></span></li> }
            </ul>
          </section>
        }

        <p class="dd-note">நன்கொடையாளரின் அனுமதியுடன் காட்டப்படுகிறது. தொகை காட்டப்படாது.</p>
        </div>
      </article>
    }`,
})
export class DonorDetailComponent {
  protected readonly label = ta;
  readonly family = input<Family | null>(null);
  private readonly finance = inject(FinanceService);
  private readonly content = inject(ContentService);
  protected readonly sponsored = computed(() => { const id = this.family()?.id; return id ? this.content.sponsoredBy(id).slice(0, 6) : []; });
  /** The head first, then the members; a member entered with the head's name is not listed twice. */
  protected readonly at = focusStyle;
  protected readonly people = computed(() => {
    const f = this.family();
    if (!f || f.kind === 'Individual') return [];
    const members = f.people ?? [];
    const headName = (f.member ?? '').trim();
    const same = members.find(p => p.name.trim() === headName);
    const head = headName && headName !== f.name ? [{ name: headName, relation: '', photo: f.headPhoto || same?.photo, focus: f.headPhoto ? f.headFocus : same?.focus, head: true }] : [];
    return [...head, ...members.filter(p => !head.length || p !== same).map(p => ({ name: p.name, relation: p.relation, photo: p.photo, focus: p.focus, head: false }))];
  });
  protected month = (iso: string) => new Date(iso + 'T00:00:00').toLocaleDateString('ta-IN', { month: 'short' });
  protected fundName = () => { const id = this.family()?.fundId; return id ? this.finance.fundNameTa(id) : ''; };
  protected initials = (name: string) =>
    initialsOf(name.replace(/\(.*?\)/g, '').split(/\s+/).filter(Boolean).slice(-2));
}
