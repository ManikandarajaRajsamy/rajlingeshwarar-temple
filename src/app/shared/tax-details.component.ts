import { ChangeDetectionStrategy, Component, computed, effect, inject, input, model, untracked } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ContentService } from '../core/content.service';
import { TaxDetails } from '../core/models';
import { ModalService } from '../core/ui.service';

/** What the form holds. All of it is optional: without a PAN nothing is saved. */
export type TaxEntry = TaxDetails;
export const NO_TAX: TaxEntry = { name: '', pan: '', address: '' };
const PAN = /^[A-Z]{5}\d{4}[A-Z]$/;

/** False only when a PAN has been typed and it, or what goes with it, is not right. */
export const taxComplete = (t: TaxEntry): boolean => !t.pan || (!!t.name.trim() && PAN.test(t.pan) && t.address.trim().length >= 5);
export const taxOf = (t: TaxEntry): TaxDetails | undefined => t.pan ? { name: t.name.trim(), pan: t.pan, address: t.address.trim() } : undefined;

/** The donor's details an 80G receipt must carry. */
@Component({
  selector: 'app-tax-details',
  imports: [RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @let t = value();
    <div class="taxbox">
      <p class="tax-head"><b>Tax details (80G)</b><span>Optional · enter the PAN to save them</span></p>
      <div class="tax-fields">
        <label>PAN<input class="tax-pan" [value]="t.pan" maxlength="10" placeholder="ABCDE1234F" autocomplete="off" [attr.aria-invalid]="badPan()" (input)="set('pan', $any($event.target).value.toUpperCase().trim())" />
          @if (badPan()) { <small class="err">5 letters, 4 digits, 1 letter.</small> }</label>
        <label>Name as on PAN<input [value]="t.name" maxlength="120" autocomplete="off" (input)="set('name', $any($event.target).value)" /></label>
        <label class="tax-wide">Address<textarea rows="2" maxlength="300" [value]="t.address" (input)="set('address', $any($event.target).value)"></textarea></label>
      </div>
      @if (t.pan) {
        @if (!t.name.trim() || t.address.trim().length < 5) { <p class="tax-warn">With a PAN, the name and address are needed too.</p> }
        @if (cash() > 2000) { <p class="tax-warn">Cash above ₹2,000 does not qualify for an 80G deduction. Take it by UPI or bank.</p> }
        @if (!temple().pan || !temple().approval80g) { <p class="tax-note">The trust’s PAN or 80G number is not filled in yet, so the receipt leaves it out. <a routerLink="/admin/temple" (click)="modal.close()">Add it</a></p> }
      }
    </div>`,
})
export class TaxDetailsComponent {
  protected readonly temple = inject(ContentService).temple;
  readonly value = model<TaxEntry>(NO_TAX);
  protected readonly modal = inject(ModalService);
  /** Filled in beforehand, for the staff to correct. */
  readonly person = input('');
  readonly address = input('');
  /** What marks the donor as another one. Without it, any change of name does. */
  readonly who = input<string>();
  /** The amount being paid in cash, 0 otherwise. */
  readonly cash = input(0);
  protected readonly badPan = computed(() => this.value().pan.length >= 10 && !PAN.test(this.value().pan));

  constructor() {
    let lastKey: string | undefined, lastPerson = '';
    effect(() => {
      const person = this.person(), key = this.who() ?? person, address = this.address(), t = this.value();
      untracked(() => {
        // another donor chosen: the last one's name, PAN and address must not stay
        const changed = lastKey !== undefined && key !== lastKey;
        const renamed = person !== lastPerson && t.name === lastPerson;
        lastKey = key;
        lastPerson = person;
        const empty = !t.name && !t.pan && !t.address;
        if (changed || (empty && (person || address))) this.value.set({ name: person, pan: '', address });
        else if (renamed && t.name !== person) this.value.set({ ...t, name: person });
      });
    });
  }

  protected set(key: keyof TaxDetails, text: string): void { this.value.update(t => ({ ...t, [key]: text })); }
}
