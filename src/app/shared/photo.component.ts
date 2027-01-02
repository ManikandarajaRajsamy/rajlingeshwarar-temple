import { Focus } from '../core/models';
import { focusStyle } from '../core/utils';
import { ChangeDetectionStrategy, Component, computed, input, output, signal } from '@angular/core';

/** Photo frame: shows the image, or a labelled placeholder if the file is missing. */
@Component({
  selector: 'app-photo',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'ph' },
  template: `
    <span class="phl">{{ alt() }}<small>{{ src() }}</small></span>
    @if (failedSrc() !== src()) {
      <img [src]="src()" [alt]="alt()" loading="lazy" [style]="at()" (error)="failedSrc.set(src())" (load)="measure($event)" />
    }`,
})
export class PhotoComponent {
  readonly src = input.required<string>();
  readonly alt = input('Temple photo');
  readonly focus = input<Focus | undefined>(undefined);
  protected readonly at = computed(() => focusStyle(this.focus()));
  protected readonly failedSrc = signal('');
  /** Width over height of the loaded picture. */
  readonly shape = output<number>();
  protected measure(event: Event): void {
    const img = event.target as HTMLImageElement;
    if (img.naturalHeight) this.shape.emit(img.naturalWidth / img.naturalHeight);
  }
}
