import { Focus } from '../core/models';
import { focusStyle } from '../core/utils';
import { initialsOf } from '../core/tamil';
import { ChangeDetectionStrategy, Component, computed, input, linkedSignal } from '@angular/core';

/** Round portrait: the uploaded photo, or the initials on a maroon badge when there is none. */
@Component({
  selector: 'app-avatar',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'avatar-ring', '[attr.role]': '"img"', '[attr.aria-label]': 'name()' },
  template: `
    @if (photo() && !broken()) {
      <img [src]="photo()" [alt]="name()" [style]="at()" (error)="broken.set(true)" />
    } @else {
      <span aria-hidden="true">{{ initials() }}</span>
    }`,
})
export class AvatarComponent {
  readonly name = input.required<string>();
  readonly photo = input<string | undefined>('');
  readonly focus = input<Focus | undefined>(undefined);
  protected readonly at = computed(() => focusStyle(this.focus(), '50%'));
  /** A photo that cannot be loaded gives way to the initials; a new photo gets a new chance. */
  protected readonly broken = linkedSignal({ source: this.photo, computation: () => false });
  protected readonly initials = computed(() =>
    initialsOf(this.name().replace(/\(.*?\)/g, '').split(/\s+/).filter(Boolean).slice(-2)));
}
