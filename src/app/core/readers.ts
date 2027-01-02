import { Injectable, inject, signal } from '@angular/core';
import { api, serverMode } from './api';
import { AuthService } from './auth.service';

/** How many readers each news article has had. Needs the temple server; without it nothing is counted or shown. */
@Injectable({ providedIn: 'root' })
export class ReadersService {
  private readonly all = signal<Record<string, number>>({});
  /** False until the server has answered, so no article shows a 0 that is not true. */
  readonly ready = signal(false);

  constructor() { void this.load(); }

  private readonly auth = inject(AuthService);
  private readonly full = signal<Record<string, { views: number; opens: number }>>({});

  /** Admin screens: unique readers, and the views beyond each reader's first. */
  counts(id: string): { readers: number; repeats: number } {
    const c = this.full()[id];
    return { readers: c?.views ?? 0, repeats: c ? c.opens - c.views : 0 };
  }

  async loadCounts(): Promise<void> {
    if (!serverMode()) return;
    try { this.full.set(await this.auth.request('GET', '/news/reads')); } catch { /* shown as zero */ }
  }

  of(id: string): number { return this.all()[id] ?? 0; }

  async load(): Promise<void> {
    if (!serverMode()) return;
    try {
      const counts = await api<Record<string, number>>('GET', '/public/news/views');
      this.all.update(now => ({ ...now, ...counts }));
      this.ready.set(true);
    } catch { /* the article matters more than its count */ }
  }

  /** Every opening is counted; only the first from this browser makes a new reader. */
  async read(id: string): Promise<void> {
    if (!serverMode()) return;
    const key = `temple-read:${id}`;
    let first = false;
    try {
      first = !localStorage.getItem(key);
      if (first) localStorage.setItem(key, '1');
    } catch { first = false; /* storage blocked: a visitor we cannot remember is never a new reader */ }
    try {
      const { views } = await api<{ views: number }>('POST', `/public/news/${encodeURIComponent(id)}/view`, { first });
      this.all.update(now => ({ ...now, [id]: views }));
    } catch { if (first) localStorage.removeItem(key); }
  }
}
