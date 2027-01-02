import { ChangeDetectionStrategy, Component, effect, inject, signal, untracked } from '@angular/core';
import { VisitsService } from '../core/visits';

/** A small note, on arriving, of the name this browser goes by. It leaves on its own. */
@Component({
  selector: 'app-greeting',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (name(); as n) {
      <div class="greet" role="status">
        <span class="greet-om" aria-hidden="true">ॐ</span>
        <span><b>வணக்கம்!</b><small>உங்கள் பெயர்: <strong>{{ n }}</strong></small></span>
        <button type="button" aria-label="மூடு" (click)="close()">×</button>
        <i aria-hidden="true"></i>
      </div>
    }`,
})
export class GreetingComponent {
  /** How long it stays; the bar under it runs for the same time. */
  private static readonly SHOWN_MS = 6000;
  private readonly visits = inject(VisitsService);
  protected readonly name = signal('');
  private timer?: ReturnType<typeof setTimeout>;

  constructor() {
    effect(() => {
      const name = this.visits.name();
      if (name) untracked(() => this.show(name));
    });
  }

  /** Each time the website is opened or reloaded; moving between its pages does not bring it back. */
  private show(name: string): void {
    clearTimeout(this.timer);
    this.name.set(name);
    this.timer = setTimeout(() => this.close(), GreetingComponent.SHOWN_MS);
  }

  protected close(): void {
    clearTimeout(this.timer);
    this.name.set('');
  }
}
