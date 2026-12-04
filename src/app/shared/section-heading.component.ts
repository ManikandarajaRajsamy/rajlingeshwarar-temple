import { ChangeDetectionStrategy, Component, input } from '@angular/core';

@Component({
  selector: 'app-section-heading',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <span class="kick">{{ kickerTa() }}@if (kickerTa()) { · }{{ kicker() }}</span>
    <h2 class="h2">
      @if (titleTa()) { <span class="ta">{{ titleTa() }}</span> }
      {{ title() }}
    </h2>`,
})
export class SectionHeadingComponent {
  readonly kicker = input.required<string>();
  readonly kickerTa = input('');
  readonly title = input.required<string>();
  readonly titleTa = input('');
}
