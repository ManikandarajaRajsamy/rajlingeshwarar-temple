import { Injectable, Type, inject, signal } from '@angular/core';
import { NavigationStart, Router } from '@angular/router';

export interface ModalConfig { component: Type<unknown>; inputs: Record<string, unknown>; wide: boolean; }

@Injectable({ providedIn: 'root' })
export class ModalService {
  readonly current = signal<ModalConfig | null>(null);
  open(component: Type<unknown>, inputs: Record<string, unknown> = {}, wide = false): void {
    this.current.set({ component, inputs, wide });
  }
  close(): void { this.current.set(null); }
}

@Injectable({ providedIn: 'root' })
export class ToastService {
  readonly message = signal('');
  /** A yes/no question waiting for an answer; used instead of the browser's own pop-up. */
  readonly question = signal<{ text: string; yes: string; run: () => void } | null>(null);
  private timer?: ReturnType<typeof setTimeout>;
  show(message: string): void {
    this.message.set(message);
    clearTimeout(this.timer);
    this.timer = setTimeout(() => this.message.set(''), 3200);
  }
  ask(text: string, yes: string, run: () => void): void {
    this.message.set('');
    this.question.set({ text, yes, run });
  }
  answer(ok: boolean): void {
    const q = this.question();
    this.question.set(null);
    if (ok) q?.run();
  }
  constructor() {
    // a question belongs to the screen that asked it
    inject(Router).events.subscribe(e => { if (e instanceof NavigationStart) this.question.set(null); });
  }
}

@Injectable({ providedIn: 'root' })
export class ScrollService {
  private readonly router = inject(Router);

  /** Scrolls to a home-page section; from another page it goes home first. */
  to(id: string, event?: Event): void {
    event?.preventDefault();
    const go = () => document.getElementById(id)?.scrollIntoView();
    if (this.router.url.split('?')[0] === '/') go();
    else void this.router.navigateByUrl('/').then(() => setTimeout(go, 80));
  }
}
