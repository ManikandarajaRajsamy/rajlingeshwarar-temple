import { ChangeDetectionStrategy, Component, ElementRef, HostListener, computed, inject, input, output, signal } from '@angular/core';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const FULL = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

/** Month chooser for any month and year: previous / next arrows, a themed month grid, and an "All months" option. Value is "YYYY-MM" or "all". */
@Component({
  selector: 'app-month-picker',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="mp" [class.open]="open()">
      <button type="button" class="mp-step" aria-label="Previous month" [disabled]="value() === 'all'" (click)="step(-1)">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M15 6l-6 6 6 6"/></svg>
      </button>
      <button type="button" class="mp-label" aria-haspopup="dialog" [attr.aria-expanded]="open()" (click)="toggle()">
        {{ label() }}
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg>
      </button>
      <button type="button" class="mp-step" aria-label="Next month" [disabled]="value() === 'all'" (click)="step(1)">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg>
      </button>
      @if (open()) {
        <div class="mp-pop" role="dialog" aria-label="Choose month">
          <div class="mp-year">
            <button type="button" aria-label="Previous year" (click)="year.set(year() - 1)">‹</button>
            <b>{{ year() }}</b>
            <button type="button" aria-label="Next year" (click)="year.set(year() + 1)">›</button>
          </div>
          <div class="mp-grid">
            @for (m of months; track m; let i = $index) {
              <button type="button" [class.sel]="isSelected(i)" [class.now]="isNow(i)" (click)="pick(i)">{{ m }}</button>
            }
          </div>
          <div class="mp-foot">
            <button type="button" (click)="today()">This month</button>
            <button type="button" (click)="all()">All months</button>
          </div>
        </div>
      }
    </div>`,
})
export class MonthPickerComponent {
  readonly value = input('all');
  readonly changed = output<string>();
  protected readonly months = MONTHS;
  protected readonly open = signal(false);
  protected readonly year = signal(new Date().getFullYear());
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

  protected readonly label = computed(() => {
    const v = this.value();
    return v === 'all' ? 'All months' : `${FULL[+v.slice(5, 7) - 1]} ${v.slice(0, 4)}`;
  });

  protected toggle(): void {
    if (!this.open() && this.value() !== 'all') this.year.set(+this.value().slice(0, 4));
    this.open.update(v => !v);
  }
  protected isSelected = (i: number) => this.value() === this.key(this.year(), i);
  protected isNow = (i: number) => this.key(this.year(), i) === this.nowKey();
  protected pick(i: number): void { this.changed.emit(this.key(this.year(), i)); this.open.set(false); }
  protected today(): void { this.changed.emit(this.nowKey()); this.open.set(false); }
  protected all(): void { this.changed.emit('all'); this.open.set(false); }

  protected step(delta: number): void {
    const v = this.value();
    if (v === 'all') return;
    const d = new Date(+v.slice(0, 4), +v.slice(5, 7) - 1 + delta, 1);
    this.changed.emit(this.key(d.getFullYear(), d.getMonth()));
  }

  private key = (y: number, m: number) => `${y}-${String(m + 1).padStart(2, '0')}`;
  private nowKey = () => { const n = new Date(); return this.key(n.getFullYear(), n.getMonth()); };

  @HostListener('document:click', ['$event']) protected outside(e: Event): void {
    if (this.open() && !this.host.nativeElement.contains(e.target as Node)) this.open.set(false);
  }
  @HostListener('document:keydown.escape') protected esc(): void { this.open.set(false); }
}
