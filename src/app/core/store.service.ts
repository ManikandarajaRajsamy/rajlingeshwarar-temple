import { Injectable, effect, inject, signal } from '@angular/core';
import { AuthService } from './auth.service';
import { AppState, STORAGE_VERSION } from './models';
import { ToastService } from './ui.service';
import { createSampleState } from './sample-data';

const STORAGE_KEY = 'templeUiPrototype';

interface StoredPayload { version: number; state: AppState; }

/**
 * Single source of truth. State is an immutable signal persisted to
 * localStorage under one versioned key. (STUB: a real app would call an API.)
 */
@Injectable({ providedIn: 'root' })
export class StoreService {
  private readonly auth = inject(AuthService);
  private readonly toast = inject(ToastService);
  private readonly _state = signal<AppState>(this.load());
  readonly state = this._state.asReadonly();

  constructor() {
    effect(() => this.persist(this._state()));
  }

  patch(changes: Partial<AppState>): void {
    this._state.update(s => ({ ...s, ...changes }));
  }

  nextId(prefix: string): string {
    const id = this._state().sequence.id + 1;
    this.patch({ sequence: { ...this._state().sequence, id } });
    return `${prefix}${id}`;
  }

  nextReceiptNo(): string {
    const receipt = this._state().sequence.receipt + 1;
    this.patch({ sequence: { ...this._state().sequence, receipt } });
    return `RC-${new Date().getFullYear()}-${String(receipt).padStart(4, '0')}`;
  }

  log(action: string, detail: string): void {
    const entry = { time: new Date().toISOString(), user: this.auth.username(), action, detail };
    this.patch({ audit: [entry, ...this._state().audit].slice(0, 500) });
  }

  resetToSample(): void {
    this._state.set(createSampleState());
  }

  private load(): AppState {
    try {
      const stored: StoredPayload | null = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? 'null');
      if (stored?.version === STORAGE_VERSION && stored.state) return stored.state;
    } catch { /* fall through to sample data */ }
    return createSampleState();
  }

  private persist(state: AppState): void {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ version: STORAGE_VERSION, state } satisfies StoredPayload));
    } catch { this.toast.show('Browser storage is full. Remove some images, otherwise the latest changes will be lost on reload.'); }
  }
}
