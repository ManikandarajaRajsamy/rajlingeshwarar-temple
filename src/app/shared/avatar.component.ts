import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

/** Round portrait: the uploaded photo, or the initials on a maroon badge when there is none. */
@Component({
  selector: 'app-avatar',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'avatar-ring', '[attr.role]': '"img"', '[attr.aria-label]': 'name()' },
  template: `
    @if (photo()) {
      <img [src]="photo()" [alt]="name()" />
    } @else {
      <span aria-hidden="true">{{ initials() }}</span>
    }`,
})
export class AvatarComponent {
  readonly name = input.required<string>();
  readonly photo = input<string | undefined>('');
  protected readonly initials = computed(() =>
    this.name().replace(/\(.*?\)/g, '').split(/\s+/).filter(Boolean).slice(-2).map(w => w[0]).join('').toUpperCase());
}
