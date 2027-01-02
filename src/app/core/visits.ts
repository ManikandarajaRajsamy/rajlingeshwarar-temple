import { Injectable, inject, signal } from '@angular/core';
import { api, serverMode } from './api';
import { AuthService } from './auth.service';
import { askName, isReadyName, keepName, readerId, storedName } from './reader';

/** Today's date where the temple is, as YYYY-MM-DD. */
export const indiaDay = (date = new Date()): string => date.toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });

/** Tells the temple server that the website was opened. Only a random id kept in the browser is sent. */
@Injectable({ providedIn: 'root' })
export class VisitsService {
  private readonly auth = inject(AuthService);

  /** The name to greet with, once known. Staff have one only if this browser was given or typed it before. */
  readonly name = signal('');

  record(): void {
    if (!serverMode() || /\/admin(\/|$)/.test(location.pathname)) return;
    // staff looking at their own website are greeted, but not counted as visitors
    if (this.auth.session()) { this.name.set(storedName()); return; }
    const key = 'temple-visit-day', today = indiaDay();
    let first = false;
    try {
      first = localStorage.getItem(key) !== today;
      if (first) localStorage.setItem(key, today);
    } catch { first = false; /* storage blocked: counted as a visit, never as a new visitor */ }
    void api('POST', '/public/visit', { first }).catch(() => { if (first) localStorage.removeItem(key); });
    // each browser has a numbered record; one that cannot be remembered would make a new record every time
    const { id, kept } = readerId();
    if (kept) void askName(id, true).then(name => {
      if (!storedName() || isReadyName(storedName())) keepName(name);
      this.name.set(storedName() || name);
    }).catch(() => {});
  }
}
