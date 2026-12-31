import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { ContentService } from '../core/content.service';
import { PoojaEvent } from '../core/models';
import { AvatarComponent } from '../shared/avatar.component';

/** Shows who sponsors (உபயம்) a pooja – one or more donors with profile picture, name and place. Only donors who gave permission are shown. */
@Component({
  selector: 'app-sponsor-line',
  imports: [AvatarComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (sponsors().length) {
      <p class="sponsor-label"><span class="ta">முன்பதிவு</span> · Booked by</p>
      <div class="sponsor-rows">
        @for (f of sponsors(); track f.id) {
          <div class="sponsor-row">
            <app-avatar [name]="f.name" [photo]="f.photo" />
            <span class="sp-text">
              <b>{{ f.name }}</b>
              <em>@if (f.familyName) { {{ f.familyName }} } @else { {{ f.kind }} }@if (f.place) { · {{ f.place }} }</em>
            </span>
          </div>
        }
      </div>
    } @else if (event().special && !event().sponsorIds?.length) {
      <p class="sponsor open"><span class="ta">முன்பதிவு</span> · Open for booking</p>
    }`,
})
export class SponsorLineComponent {
  readonly event = input.required<PoojaEvent>();
  private readonly content = inject(ContentService);
  protected readonly sponsors = computed(() => this.content.sponsorsOf(this.event()));
}
