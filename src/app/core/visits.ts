import { Injectable, inject } from '@angular/core';
import { api, serverMode } from './api';
import { AuthService } from './auth.service';

/** Today's date where the temple is, as YYYY-MM-DD. */
export const indiaDay = (date = new Date()): string => date.toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });

/** Tells the temple server that the website was opened. Nothing about the visitor is sent. */
@Injectable({ providedIn: 'root' })
export class VisitsService {
  private readonly auth = inject(AuthService);

  record(): void {
    // the admin screens, and staff looking at their own website, are not visitors
    if (!serverMode() || this.auth.session() || /\/admin(\/|$)/.test(location.pathname)) return;
    const key = 'temple-visit-day', today = indiaDay();
    let first = false;
    try {
      first = localStorage.getItem(key) !== today;
      if (first) localStorage.setItem(key, today);
    } catch { first = false; /* storage blocked: counted as a visit, never as a new visitor */ }
    void api('POST', '/public/visit', { first }).catch(() => { if (first) localStorage.removeItem(key); });
  }
}
