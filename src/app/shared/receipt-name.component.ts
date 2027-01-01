import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { Family } from '../core/models';

/** The head and members of a family, each once. */
export const membersOf = (f?: Family): string[] =>
  f ? [...new Set([f.member, ...(f.people ?? []).map(p => p.name)].map(n => n?.trim()).filter((n): n is string => !!n))] : [];

/** "Name on receipt", with the family's members to pick from. The same on every payment screen. */
@Component({
  selector: 'app-receipt-name',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <label>Name on receipt<input [value]="value()" maxlength="120" placeholder="Name printed on the receipt" autocomplete="off" (input)="typed.emit($any($event.target).value)" /></label>
    @if (members().length) {
      <div class="rn-chips" role="group" aria-label="Family members">
        @for (m of members(); track m) { <button type="button" [class.on]="value() === m" [attr.aria-pressed]="value() === m" (click)="picked.emit(m)">{{ m }}</button> }
      </div>
    }`,
})
export class ReceiptNameComponent {
  readonly value = input('');
  readonly members = input<string[]>([]);
  readonly typed = output<string>();
  readonly picked = output<string>();
}
