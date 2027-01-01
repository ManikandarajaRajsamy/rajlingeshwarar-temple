import { TA_MONTHS, onWebsite } from '../core/tamil';
import { ChangeDetectionStrategy, Component, computed, effect, forwardRef, input, output, signal, untracked } from '@angular/core';
import { ControlValueAccessor, NG_VALUE_ACCESSOR } from '@angular/forms';

const TAMIL = TA_MONTHS;
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const two = (n: string) => n.padStart(2, '0');

/**
 * A date picked as day, month and typed year: a birth date decades ago takes no scrolling through a calendar.
 * The value is "YYYY-MM-DD" ("MM-DD" without a year), and empty until every part is filled.
 */
@Component({
  selector: 'app-date-parts',
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [{ provide: NG_VALUE_ACCESSOR, multi: true, useExisting: forwardRef(() => DatePartsComponent) }],
  template: `
    @if (label()) { <span class="cap">{{ label() }}</span> }
    <div class="box" role="group" [attr.aria-label]="label() || (web ? 'தேதி' : 'Date')" [class.bad]="problem()" (focusout)="touched()">
      <select class="d" [attr.aria-label]="web ? 'நாள்' : 'Day'" [class.empty]="!day()" (change)="pick(day, $event)"><option value="">{{ web ? 'நாள்' : 'Day' }}</option>@for (d of days; track d) { <option [value]="d" [selected]="day() === d">{{ +d }}</option> }</select>
      <select class="m" [attr.aria-label]="web ? 'மாதம்' : 'Month'" [class.empty]="!month()" (change)="pick(month, $event)"><option value="">{{ web ? 'மாதம்' : 'Month' }}</option>@for (m of months; track m.value) { <option [value]="m.value" [selected]="month() === m.value">{{ m.name }}</option> }</select>
      @if (!noYear()) { <input class="y" [attr.aria-label]="web ? 'ஆண்டு' : 'Year'" inputmode="numeric" maxlength="4" autocomplete="off" [placeholder]="web ? 'ஆண்டு' : 'Year'" [value]="year()" (input)="pick(year, $event)" /> }
      <button type="button" class="x" [attr.aria-label]="web ? 'தேதியை அழி' : 'Clear date'" [class.off]="!day() && !month() && !year()" (click)="clear()">×</button>
    </div>
    @if (problem()) { <small class="bad" role="alert">{{ problem() }}</small> } @else if (summary()) { <small>{{ summary() }}</small> }`,
  // one field with three parts; !important because the forms style every select and input on their own
  styles: `
    :host { display: block; min-width: 0; }
    .cap { display: block; margin-bottom: 4px; font-size: .78rem; font-weight: 600; color: var(--muted); }
    .box { display: flex; align-items: stretch; height: 42px; border: 1px solid #d9ccc6; border-radius: 10px; background: #fff; overflow: hidden; transition: border-color .15s, box-shadow .15s; }
    .box:focus-within { border-color: var(--maroon); box-shadow: 0 0 0 3px rgba(110, 31, 43, .12); }
    .box.bad { border-color: var(--red, #c9393f); }
    .box select, .box input { height: 100% !important; min-height: 0 !important; margin: 0 !important; border: 0 !important; border-radius: 0 !important; box-shadow: none !important; background-color: transparent !important; font: inherit; font-size: .9rem !important; font-weight: 500; color: var(--ink); outline: 0; min-width: 0; cursor: pointer; }
    .box select:focus-visible, .box input:focus-visible { background-color: #fbf3ee !important; }
    .box .empty { color: var(--muted); font-weight: 400; }
    .box .d { flex: 1 1 0; width: auto !important; padding-left: 12px !important; }
    .box .m { flex: 1.15 1 0; width: auto !important; padding-left: 10px !important; border-left: 1px solid #eee3de !important; }
    .box .y { flex: 1 1 0; width: auto !important; padding: 0 10px !important; border-left: 1px solid #eee3de !important; cursor: text; }
    .x { flex: none; width: 30px; border: 0; background: none; color: var(--muted); font-size: 1.1rem; line-height: 1; cursor: pointer; }
    .x:hover, .x:focus-visible { color: var(--maroon); }
    .x.off { visibility: hidden; }
    small { display: block; margin-top: 4px; font-size: .74rem; font-weight: 500; color: var(--muted); }
    small.bad { color: var(--red, #c9393f); }`,
})
export class DatePartsComponent implements ControlValueAccessor {
  protected readonly web = onWebsite();
  readonly label = input('');
  readonly value = input<string | undefined>(undefined);
  readonly noYear = input(false);
  readonly valueChange = output<string>();

  protected readonly days = Array.from({ length: 31 }, (_, i) => two(String(i + 1)));
  protected readonly months = (onWebsite() ? TAMIL : MONTHS).map((name, i) => ({ name, value: two(String(i + 1)) }));
  protected readonly day = signal('');
  protected readonly month = signal('');
  protected readonly year = signal('');
  /** The value last read or sent, so that hearing it back does not wipe a half-typed date. */
  private known = '';
  private onChange: (v: string) => void = () => {};
  protected touched: () => void = () => {};

  protected readonly problem = computed(() => {
    const d = this.day(), m = this.month(), y = this.noYear() ? '2000' : this.year();
    if (!d && !m && (this.noYear() || !y)) return '';
    if (!d || !m || y.length < 4) return this.web ? 'நாள், மாதம்' + (this.noYear() ? '' : ', ஆண்டு') + ' தேர்வு செய்யவும்.' : this.noYear() ? 'Choose day and month.' : 'Fill day, month and year.';
    return this.build() ? '' : this.web ? 'இப்படி ஒரு தேதி இல்லை.' : 'There is no such date.';
  });

  /** The date read back in words, with the age, so a slip in the year shows at once. */
  protected readonly summary = computed(() => {
    if (this.noYear() || !this.day() || !this.month() || !this.build()) return '';
    const date = new Date(+this.year(), +this.month() - 1, +this.day()), now = new Date();
    const age = now.getFullYear() - date.getFullYear() - (now < new Date(now.getFullYear(), date.getMonth(), date.getDate()) ? 1 : 0);
    const words = date.toLocaleDateString(this.web ? 'ta-IN' : 'en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
    return age > 0 ? this.web ? `${words} · ${age} ஆண்டுகளுக்கு முன்` : `${words} · ${age} year${age > 1 ? 's' : ''} ago` : words;
  });

  protected clear(): void {
    this.day.set(''); this.month.set(''); this.year.set('');
    if (!this.known) return;
    this.known = '';
    this.onChange('');
    this.valueChange.emit('');
  }

  constructor() {
    effect(() => {
      const v = this.value();
      if (v !== undefined) untracked(() => this.read(v));
    });
  }

  private read(v: string): void {
    if (v === this.known) return;
    this.known = v;
    const match = /^(?:(\d{4})-)?(\d{2})-(\d{2})$/.exec(v);
    this.year.set(match?.[1] ?? '');
    this.month.set(match?.[2] ?? '');
    this.day.set(match?.[3] ?? '');
  }

  protected pick(part: { set(v: string): void }, event: Event): void {
    const field = event.target as HTMLInputElement | HTMLSelectElement;
    if (field instanceof HTMLInputElement) field.value = field.value.replace(/\D/g, '');
    part.set(field.value);
    const next = this.build();
    if (next === this.known) return;
    this.known = next;
    this.onChange(next);
    this.valueChange.emit(next);
  }

  private build(): string {
    const d = this.day(), m = this.month(), y = this.noYear() ? '2000' : this.year();
    if (!d || !m || y.length !== 4) return '';
    const year = +y;
    if (!this.noYear() && (year < 1900 || year > new Date().getFullYear())) return '';
    if (new Date(year, +m - 1, +d).getDate() !== +d) return '';
    return this.noYear() ? `${m}-${d}` : `${y}-${m}-${d}`;
  }

  writeValue(v: string | null): void { this.known = '\u0000'; this.read(v ?? ''); }
  registerOnChange(fn: (v: string) => void): void { this.onChange = fn; }
  registerOnTouched(fn: () => void): void { this.touched = fn; }
}
