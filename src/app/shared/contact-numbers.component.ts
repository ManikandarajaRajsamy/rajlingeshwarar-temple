import { onWebsite } from '../core/tamil';
import { ChangeDetectionStrategy, Component, input, model } from '@angular/core';
import { PhoneInputComponent } from './phone-input.component';

/** A person's mobile and WhatsApp numbers. `whatsapp` is undefined while it is the same as the mobile. */
@Component({
  selector: 'app-contact-numbers',
  imports: [PhoneInputComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-phone [label]="web ? 'கைபேசி எண் *' : 'Mobile number (செல் நம்பர்) *'" [value]="mobile()" (valueChange)="mobile.set($event)" [showError]="showError()" />
    <app-phone [label]="web ? 'WhatsApp எண் *' : 'WhatsApp number *'" [value]="whatsapp() ?? mobile()" (valueChange)="whatsapp.set($event)" [disabled]="whatsapp() === undefined" [showError]="showError()">
      <label class="ph-same"><input type="checkbox" [checked]="whatsapp() === undefined" (change)="whatsapp.set($any($event.target).checked ? undefined : '')" /> {{ web ? 'கைபேசி எண்ணே' : 'Same as mobile' }}</label>
    </app-phone>`,
})
export class ContactNumbersComponent {
  protected readonly web = onWebsite();
  readonly mobile = model('');
  readonly whatsapp = model<string | undefined>(undefined);
  readonly showError = input(false);
}
