import { Injectable, Type, inject, signal } from '@angular/core';
import { Router } from '@angular/router';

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
  private timer?: ReturnType<typeof setTimeout>;
  show(message: string): void {
    this.message.set(message);
    clearTimeout(this.timer);
    this.timer = setTimeout(() => this.message.set(''), 3200);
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
