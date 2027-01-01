import { Injectable, computed, signal } from '@angular/core';
import { ApiError, api, serverMode, sendVideo } from './api';

export type Role = 'founder' | 'admin';
export interface Session { username: string; role: Role; /** Which password the session was opened with. */ stamp: string; last: number; /** The server's proof of sign-in. */ token?: string; }
export interface LoginResult { ok: boolean; message?: string; /** Time the account unlocks again. */ lockedUntil?: number; }

interface Credential { salt: string; hash: string; }
interface Attempts { count: number; lockedUntil: number; }

const SESSION_KEY = 'templeUiSession';
const PASSWORD_KEY = 'templePasswords';
const ATTEMPT_KEY = 'templeLoginAttempts';
const ROLES: Record<string, Role> = { founder: 'founder', admin: 'admin' };
/** Password of an account until its owner changes it. */
export const STARTING_PASSWORD = 'demo123';
export const IDLE_MINUTES = 30;
export const MAX_ATTEMPTS = 5;
const LOCK_MINUTES = 5;

/**
 * Sign-in for the admin portal. With a temple server, the server checks the password and guards the records.
 * Without one, this keeps other people out of the screens but cannot protect the data from someone with
 * developer tools on this computer; passwords are then stored only as salted PBKDF2 hashes.
 */
@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly _session = signal<Session | null>(this.restore());
  readonly session = this._session.asReadonly();
  readonly isFounder = computed(() => this._session()?.role === 'founder');
  readonly username = computed(() => this._session()?.username ?? 'public');
  /** Why the last session ended, shown on the sign-in screen. */
  readonly notice = signal('');
  private readonly changes = signal(0);
  /** True while the signed-in user has not replaced the starting password. */
  readonly usingStartingPassword = computed(() => { this.changes(); const s = this._session(); return !serverMode() && !!s && !this.passwords()[s.username]; });
  readonly minPassword = serverMode() ? 6 : 8;
  /** Set by the store: brings in the records that go with the new sign-in, or with signing out. */
  onSessionChange: () => Promise<void> = async () => {};

  constructor() {
    for (const type of ['pointerdown', 'keydown']) window.addEventListener(type, () => this.touch(), { capture: true, passive: true });
    setInterval(() => this.check(), 15_000);
    // a password changed or a sign-out in another tab applies here too
    window.addEventListener('storage', () => { this.changes.update(n => n + 1); this.check(); });
  }

  /** A request to the server as the signed-in user. */
  async request<T = any>(method: string, path: string, body?: unknown): Promise<T> {
    try { return await api<T>(method, path, body, this._session()?.token); }
    catch (error) {
      if (error instanceof ApiError && error.status === 401 && this._session()) this.logout('Your sign-in has ended. Sign in again.');
      throw error;
    }
  }

  /** Sends a video to the server as the signed-in user, and gives back its address. */
  async uploadVideo(file: File, progress: (percent: number) => void, stop: AbortSignal): Promise<string> {
    try { return await sendVideo(file, this._session()?.token, progress, stop); }
    catch (error) {
      if (error instanceof ApiError && error.status === 401 && this._session()) this.logout('Your sign-in has ended. Sign in again.');
      throw error;
    }
  }

  private async serverLogin(username: string, password: string): Promise<LoginResult> {
    try {
      const s = await api<{ token: string; username: string; role: Role }>('POST', '/auth/login', { username, password });
      this.notice.set('');
      this.open({ username: s.username, role: s.role, token: s.token, stamp: '', last: Date.now() });
      await this.onSessionChange();
      return { ok: true };
    } catch (error) {
      const e = error as ApiError;
      return { ok: false, message: e.message, ...(e.status === 429 ? { lockedUntil: Date.now() + LOCK_MINUTES * 60_000 } : {}) };
    }
  }

  async login(username: string, password: string): Promise<LoginResult> {
    if (serverMode()) return this.serverLogin(username, password);
    const key = username.trim().toLowerCase();
    const attempts = this.attempts();
    const seen = attempts[key] ?? { count: 0, lockedUntil: 0 };
    if (seen.lockedUntil > Date.now()) return { ok: false, lockedUntil: seen.lockedUntil, message: 'Too many wrong attempts.' };
    if (!crypto.subtle && this.passwords()[key]) return { ok: false, message: 'Sign-in needs a secure address (https or localhost).' };

    if (ROLES[key] && await this.matches(key, password)) {
      delete attempts[key];
      localStorage.setItem(ATTEMPT_KEY, JSON.stringify(attempts));
      this.notice.set('');
      this.open({ username: key, role: ROLES[key], stamp: this.stamp(key), last: Date.now() });
      return { ok: true };
    }
    const count = seen.count + 1;
    const lockedUntil = count >= MAX_ATTEMPTS ? Date.now() + LOCK_MINUTES * 60_000 : 0;
    attempts[key] = { count: lockedUntil ? 0 : count, lockedUntil };
    localStorage.setItem(ATTEMPT_KEY, JSON.stringify(attempts));
    // the same words for an unknown name and a wrong password, so names cannot be guessed
    if (lockedUntil) return { ok: false, lockedUntil, message: 'Too many wrong attempts.' };
    const left = MAX_ATTEMPTS - count;
    return { ok: false, message: `Wrong username or password. ${left} ${left === 1 ? 'try' : 'tries'} left.` };
  }

  logout(notice = ''): void {
    sessionStorage.removeItem(SESSION_KEY);
    this.notice.set(notice);
    this._session.set(null);
    void this.onSessionChange();
  }

  /** Changes the signed-in user's own password. Returns an error message, or '' when done. */
  async changePassword(current: string, next: string): Promise<string> {
    const s = this._session();
    if (!s) return 'Please sign in again.';
    if (serverMode()) {
      const weak = this.weakness(s.username, next) || (next === current ? 'Choose a password different from the current one.' : '');
      if (weak) return weak;
      try {
        const fresh = await this.request<{ token: string }>('POST', '/auth/password', { current, next });
        this.open({ ...s, token: fresh.token });
        return '';
      } catch (error) { return (error as Error).message; }
    }
    if (!await this.matches(s.username, current)) return 'The current password is not correct.';
    const problem = this.weakness(s.username, next) || (next === current ? 'Choose a password different from the current one.' : '');
    if (problem) return problem;
    await this.store(s.username, next);
    this.open({ ...s, stamp: this.stamp(s.username) });
    return '';
  }

  /** The founder can give the admin a new password if it is forgotten. */
  async resetAdminPassword(founderPassword: string, next: string): Promise<string> {
    if (!this.isFounder()) return 'Only the founder can do this.';
    if (serverMode()) {
      const weak = this.weakness('admin', next);
      if (weak) return weak;
      try { await this.request('POST', '/auth/reset-admin', { password: founderPassword, next }); return ''; }
      catch (error) { return (error as Error).message; }
    }
    if (!await this.matches('founder', founderPassword)) return 'Your password is not correct.';
    const problem = this.weakness('admin', next);
    if (problem) return problem;
    await this.store('admin', next);
    return '';
  }

  weakness(username: string, password: string): string {
    if (password.length < this.minPassword) return `Use at least ${this.minPassword} characters.`;
    // with a server, a number is enough: it locks the account after five wrong tries
    if (serverMode()) return /^(.)\1*$/.test(password) || '01234567890'.includes(password) || '09876543210'.includes(password) || username.includes(password)
      ? 'This password is too easy to guess.' : '';
    if (!/[A-Za-z]/.test(password) || !/\d/.test(password)) return 'Use both letters and numbers.';
    if (password.toLowerCase().includes(username) || password === STARTING_PASSWORD) return 'This password is too easy to guess.';
    return '';
  }

  private open(session: Session): void {
    sessionStorage.setItem(SESSION_KEY, JSON.stringify(session));
    this._session.set(session);
    this.changes.update(n => n + 1);
  }

  private touch(): void {
    const s = this._session();
    if (!s || Date.now() - s.last < 10_000) return;
    this.check();
    const still = this._session();
    if (still) this.open({ ...still, last: Date.now() });
  }

  private check(): void {
    const s = this._session();
    if (!s) return;
    if (Date.now() - s.last > IDLE_MINUTES * 60_000) this.logout(`Signed out after ${IDLE_MINUTES} minutes without activity.`);
    else if (!serverMode() && s.stamp !== this.stamp(s.username)) this.logout('The password was changed. Sign in with the new one.');
  }

  private restore(): Session | null {
    try {
      const s = JSON.parse(sessionStorage.getItem(SESSION_KEY) ?? 'null') as Session | null;
      if (!s || (!serverMode() && ROLES[s.username] !== s.role) || (serverMode() ? !s.token : s.stamp !== this.stamp(s.username)) || !(Date.now() - s.last <= IDLE_MINUTES * 60_000)) return null;
      return s;
    } catch { return null; }
  }

  private read<T>(key: string): Record<string, T> {
    try { return JSON.parse(localStorage.getItem(key) ?? '{}') as Record<string, T>; } catch { return {}; }
  }
  private passwords(): Record<string, Credential> { return this.read<Credential>(PASSWORD_KEY); }
  private attempts(): Record<string, Attempts> { return this.read<Attempts>(ATTEMPT_KEY); }
  private stamp(username: string): string { return this.passwords()[username]?.salt ?? 'start'; }

  private async matches(username: string, password: string): Promise<boolean> {
    const saved = this.passwords()[username];
    return saved ? await this.hash(password, saved.salt) === saved.hash : password === STARTING_PASSWORD;
  }
  private async store(username: string, password: string): Promise<void> {
    const salt = hex(crypto.getRandomValues(new Uint8Array(16)));
    const hash = await this.hash(password, salt);
    localStorage.setItem(PASSWORD_KEY, JSON.stringify({ ...this.passwords(), [username]: { salt, hash } }));
    this.changes.update(n => n + 1);
  }
  private async hash(password: string, salt: string): Promise<string> {
    const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveBits']);
    return hex(new Uint8Array(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: new TextEncoder().encode(salt), iterations: 150_000 }, key, 256)));
  }
}

const hex = (bytes: Uint8Array) => Array.from(bytes, b => b.toString(16).padStart(2, '0')).join('');
