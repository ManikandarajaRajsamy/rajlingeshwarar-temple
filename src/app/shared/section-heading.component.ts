import { ChangeDetectionStrategy, Component, input } from '@angular/core';

@Component({
  selector: 'app-section-heading',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <span class="kick">{{ kickerTa() || kicker() }}</span>
    <h2 class="h2">
      {{ titleTa() || title() }}
    </h2>`,
})
export class SectionHeadingComponent {
  readonly kicker = input.required<string>();
  readonly kickerTa = input('');
  readonly title = input.required<string>();
  readonly titleTa = input('');
}
