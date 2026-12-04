import { Injectable, computed, signal } from '@angular/core';

export type Role = 'founder' | 'admin';
export interface Session { username: string; role: Role; }

const SESSION_KEY = 'templeUiSession';
/** DEMO accounts only – a real system must authenticate on a server. */
const DEMO_ACCOUNTS: Record<string, { password: string; role: Role }> = {
  founder: { password: 'demo123', role: 'founder' },
  admin: { password: 'demo123', role: 'admin' },
};

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly _session = signal<Session | null>(this.restore());
  readonly session = this._session.asReadonly();
  readonly isFounder = computed(() => this._session()?.role === 'founder');
  readonly username = computed(() => this._session()?.username ?? 'public');

  login(username: string, password: string): boolean {
    const key = username.trim().toLowerCase();
    const account = DEMO_ACCOUNTS[key];
    if (!account || account.password !== password) return false;
    const session: Session = { username: key, role: account.role };
    sessionStorage.setItem(SESSION_KEY, JSON.stringify(session));
    this._session.set(session);
    return true;
  }

  logout(): void {
    sessionStorage.removeItem(SESSION_KEY);
    this._session.set(null);
  }

  private restore(): Session | null {
    try {
      const saved = JSON.parse(sessionStorage.getItem(SESSION_KEY) ?? 'null') as Session | null;
      const account = saved ? DEMO_ACCOUNTS[saved.username] : undefined;
      return saved && account && account.role === saved.role ? saved : null;
    } catch { return null; }
  }
}
