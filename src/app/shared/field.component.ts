import { AfterContentInit, AfterViewChecked, ChangeDetectionStrategy, Component, ElementRef, inject, input } from '@angular/core';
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
    <div class="f">
      <label [attr.for]="id">{{ label() }}</label>
      <ng-content />
      <small class="err" [id]="id + '-err'" role="alert">{{ errorText() }}</small>
    </div>`,
})
export class FieldComponent implements AfterContentInit, AfterViewChecked {
  readonly label = input.required<string>();
  readonly control = input.required<AbstractControl>();
  readonly errors = input<Record<string, string>>({});

  protected readonly id = `field-${++nextFieldId}`;
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

  ngAfterContentInit(): void {
    const el = this.target();
    if (!el) return;
    el.id = this.id;
    el.setAttribute('aria-describedby', `${this.id}-err`);
  }

  ngAfterViewChecked(): void {
    this.target()?.setAttribute('aria-invalid', String(this.showError()));
  }

  protected errorText(): string {
    if (!this.showError()) return '';
    const key = Object.keys(this.control().errors ?? {})[0];
    return this.errors()[key] ?? 'Invalid value.';
  }

  private showError = () => this.control().invalid && this.control().touched;
  private target = () => this.host.nativeElement.querySelector<HTMLElement>('input,select,textarea');
}
