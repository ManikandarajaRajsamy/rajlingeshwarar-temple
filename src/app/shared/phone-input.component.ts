import { onWebsite } from '../core/tamil';
import { ChangeDetectionStrategy, Component, computed, forwardRef, input, model, signal } from '@angular/core';
import { AbstractControl, ControlValueAccessor, NG_VALUE_ACCESSOR, ValidationErrors } from '@angular/forms';
import { COUNTRIES, Country, formatPhone, isPhone, parsePhone } from '../core/phone';

/** Required phone number for reactive forms. */
export const phoneRequired = (c: AbstractControl): ValidationErrors | null => isPhone(c.value) ? null : { phone: true };

let nextId = 0;

/** Country code and number in one box. Works with formControlName or [(value)]. */
@Component({
  selector: 'app-phone',
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [{ provide: NG_VALUE_ACCESSOR, useExisting: forwardRef(() => PhoneInputComponent), multi: true }],
  template: `
    <div class="ph-top"><label [attr.for]="id">{{ label() }}</label><ng-content /></div>
    <div class="ph-box" [class.bad]="message()" [class.off]="disabled()">
      <span class="ph-cc"><span aria-hidden="true">{{ country().dial === '+' ? (web ? 'பிற' : 'Other') : country().dial }} ▾</span>
        <select [attr.aria-label]="web ? 'நாட்டுக் குறியீடு' : 'Country code'" [disabled]="disabled()" (change)="pick($any($event.target).value)">
          @for (c of countries; track c.code) { <option [value]="c.code" [selected]="c.code === country().code">{{ c.name }}{{ c.dial === '+' ? '' : ' (' + c.dial + ')' }}</option> }
        </select></span>
      <input [id]="id" type="tel" inputmode="tel" autocomplete="off" [disabled]="disabled()" [value]="number()" [attr.aria-invalid]="!!message()"
        [placeholder]="country().code === 'IN' ? '98765 43210' : web ? 'கைபேசி எண்' : 'Mobile number'" (input)="type($any($event.target).value)" (blur)="leave()" />
    </div>
    @if (message()) { <small class="err" role="alert">{{ message() }}</small> }`,
})
export class PhoneInputComponent implements ControlValueAccessor {
  protected readonly web = onWebsite();
  readonly label = input('Mobile number');
  readonly value = model<string>('');
  readonly disabled = input(false);
  /** Set after Save is pressed, so an empty box is reported too. */
  readonly showError = input(false);

  protected readonly id = `phone-${++nextId}`;
  protected readonly countries = COUNTRIES;
  private readonly chosen = signal<Country | null>(null);
  private readonly left = signal(false);
  protected readonly country = computed(() => this.value() ? parsePhone(this.value()).country : this.chosen() ?? COUNTRIES[0]);
  protected readonly number = computed(() => parsePhone(this.value()).number);
  protected readonly message = computed(() => {
    if (this.disabled() || isPhone(this.value())) return '';
    if (!this.value()) return this.showError() ? (this.web ? 'தேவை.' : 'Required.') : '';
    return this.showError() || this.left() ? this.web ? 'எண்ணைச் சரிபார்க்கவும்.' : `Check the number${this.country().dial === '+' ? ' (start with the country code)' : ''}.` : '';
  });

  protected pick(code: string): void {
    const country = COUNTRIES.find(c => c.code === code)!;
    this.chosen.set(country);
    this.set(formatPhone(country, this.number()));
  }
  protected type(text: string): void {
    // a pasted "+60 12…" switches the country by itself
    const typed = text.trim();
    this.set(typed.startsWith('+') && this.country().code !== 'XX' && typed.length > 4 ? formatPhone(parsePhone(typed).country, parsePhone(typed).number) : formatPhone(this.country(), typed));
  }
  private set(value: string): void { this.value.set(value); this.onChange(value); }
  protected leave(): void { this.left.set(true); this.onTouched(); }

  private onChange: (v: string) => void = () => {};
  private onTouched: () => void = () => {};
  writeValue(v: string | null): void { this.value.set(v ?? ''); if (!v) { this.left.set(false); this.chosen.set(null); } }
  registerOnChange(fn: (v: string) => void): void { this.onChange = fn; }
  registerOnTouched(fn: () => void): void { this.onTouched = fn; }
}
