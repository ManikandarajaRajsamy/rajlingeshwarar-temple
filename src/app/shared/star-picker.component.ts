import { onWebsite } from '../core/tamil';
import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { starsOf } from '../core/models';

/** Nakshatram choice for a rasi: a rasi holds only three stars, so they are shown as buttons. Tapping the chosen one clears it. */
@Component({
  selector: 'app-star-picker',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <span class="sp-label" aria-hidden="true">{{ web ? 'நட்சத்திரம் · விருப்பம்' : 'Nakshatram (நட்சத்திரம்) · optional' }}</span>
    <div class="sp-box" role="group" [attr.aria-label]="web ? 'நட்சத்திரம்' : 'Nakshatram, optional'" [class.sp-empty]="!stars().length">
      @for (s of stars(); track s) {
        <button type="button" [class.on]="s === value()" [attr.aria-pressed]="s === value()" (click)="picked.emit(s === value() ? '' : s)">{{ s }}</button>
      }
    </div>`,
})
export class StarPickerComponent {
  protected readonly web = onWebsite();
  readonly rasi = input<string>();
  readonly value = input<string>();
  readonly picked = output<string>();
  /** A star already saved outside the rasi stays listed, so it is not lost unseen. */
  protected readonly stars = computed(() => {
    const list = starsOf(this.rasi());
    const current = this.value();
    return current && !list.includes(current) ? [...list, current] : list;
  });
}
