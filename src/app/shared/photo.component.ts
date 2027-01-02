import { Focus } from '../core/models';
import { focusStyle } from '../core/utils';
import { ChangeDetectionStrategy, Component, computed, input, signal } from '@angular/core';

/** Photo frame: shows the image, or a labelled placeholder if the file is missing. */
@Component({
  selector: 'app-photo',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'ph' },
  template: `
    <span class="phl">{{ alt() }}<small>{{ src() }}</small></span>
    @if (failedSrc() !== src()) {
      <img [src]="src()" [alt]="alt()" loading="lazy" [style]="at()" (error)="failedSrc.set(src())" />
    }`,
})
export class PhotoComponent {
  readonly src = input.required<string>();
  readonly alt = input('Temple photo');
  readonly focus = input<Focus | undefined>(undefined);
  protected readonly at = computed(() => focusStyle(this.focus()));
  protected readonly failedSrc = signal('');
}
