import { AfterViewChecked, ChangeDetectionStrategy, Component, ElementRef, inject, input } from '@angular/core';
import { AbstractControl } from '@angular/forms';

let nextFieldId = 0;

/**
 * Label + projected control + inline error. Links the label to the control
 * and exposes aria-invalid / aria-describedby for screen readers.
 */
@Component({
  selector: 'app-field',
  changeDetection: ChangeDetectionStrategy.Default,
  template: `
    <div class="f" (focusout)="leave()">
      <label [attr.for]="id">{{ label() }}</label>
      <ng-content />
      <small class="err" [id]="id + '-err'" role="alert">{{ errorText() }}</small>
    </div>`,
})
export class FieldComponent implements AfterViewChecked {
  readonly label = input.required<string>();
  readonly control = input.required<AbstractControl>();
  readonly errors = input<Record<string, string>>({});

  protected readonly id = `field-${++nextFieldId}`;
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

  ngAfterViewChecked(): void {
    const el = this.target();
    if (!el) return;
    el.id = this.id;
    el.setAttribute('aria-describedby', `${this.id}-err`);
    el.setAttribute('aria-invalid', String(this.showError()));
  }

  /** Passing through an empty field is not a mistake; errors for it appear only on Save. */
  protected leave(): void {
    const c = this.control();
    if (c.pristine && !c.value) c.markAsUntouched();
  }

  protected errorText(): string {
    if (!this.showError()) return '';
    const key = Object.keys(this.control().errors ?? {})[0];
    return this.errors()[key] ?? 'Invalid value.';
  }

  /** A dropdown with nothing chosen never shows a message; its form keeps Save disabled instead. */
  private showError = () => this.control().invalid && this.control().touched
    && !(!this.control().value && this.target()?.matches('select,[role=combobox]'));
  private target = () => this.host.nativeElement.querySelector<HTMLElement>('input,select,textarea');
}
