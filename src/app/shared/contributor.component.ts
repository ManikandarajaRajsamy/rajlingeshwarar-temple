import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { ContentService } from '../core/content.service';
import { membersOf } from './donor-picker.component';

/** Which person of a family is giving: the whole family, a listed member, or a name typed in. */
@Component({
  selector: 'app-contributor',
  imports: [ReactiveFormsModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (show()) {
      <fieldset class="opts who">
        <legend>Who is contributing?</legend>
        <label><input type="radio" [formControl]="control()" value="" /><span>Whole family</span></label>
        @for (m of members(); track m) { <label><input type="radio" [formControl]="control()" [value]="m" /><span>{{ m }}</span></label> }
        <input class="who-other" [formControl]="control()" aria-label="Member name" placeholder="Or type a member's name" autocomplete="off" />
      </fieldset>
    }`,
})
export class ContributorComponent {
  readonly family = input.required<string>();
  readonly control = input.required<FormControl<string>>();
  private readonly content = inject(ContentService);

  private readonly record = computed(() => {
    const name = this.family().trim().toLowerCase();
    return this.content.families().find(f => f.name.toLowerCase() === name);
  });
  protected readonly show = computed(() => !!this.family().trim() && this.record()?.kind !== 'Individual');
  protected readonly members = computed(() => {
    const f = this.record();
    return f ? membersOf(f) : [];
  });
}
