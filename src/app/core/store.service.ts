import { previewDraft } from './preview';
import { Injectable, effect, inject, signal, untracked, computed } from '@angular/core';
import { api, serverMode } from './api';
import { AuthService } from './auth.service';
import { openDb, readState, writeState } from './idb';
import { AppState, EVENT_FUND, POOJA_FUND, STORAGE_VERSION } from './models';
import { ToastService } from './ui.service';
import { createSampleState, sampleCelebrations } from './sample-data';
import { createSiteContent } from './site-defaults';

/** Where earlier versions of the app kept everything (localStorage). Read once to move the data over. */
const LEGACY_KEY = 'templeUiPrototype';
const BACKUP_MARK = 'temple-backup';

/** Page content the server keeps as single documents. */
const DOCUMENTS = ['temple', 'site', 'hero', 'trustees', 'gallery', 'news', 'expenseCategories', 'timingsText', 'scheduleText', 'dayScheduleText'] as const;

interface StoredPayload { version: number; state: AppState; }

/**
 * Single source of truth, held as an immutable signal. With a temple server it is read from there and every
 * change is sent back; without one it is kept in IndexedDB in this browser.
 */
@Injectable({ providedIn: 'root' })
export class StoreService {
  private readonly auth = inject(AuthService);
  private readonly toast = inject(ToastService);
  private readonly _state = signal<AppState>(createSampleState());
  /** In the admin's preview frame the unsaved changes are laid over what was loaded, and are never saved. */
  private readonly draft = previewDraft()?.patch;
  readonly state = this.draft ? computed(() => ({ ...this._state(), ...this.draft })) : this._state.asReadonly();

  private db: IDBDatabase | null = null;
  private saved: AppState | null = null;

  /** Server mode: saves waiting to be sent, one after another. */
  private queue: Promise<unknown> = Promise.resolve();
  private pending = 0;
  /** Server mode: false until the signed-in user's records have arrived, so nothing is sent over them before that. */
  private loaded = false;

  /** Tells the other open tabs that the saved data changed, e.g. an enquiry sent from the website tab. */
  private readonly tabs = typeof BroadcastChannel === 'undefined' ? null : new BroadcastChannel('templeDB');

  constructor() {
    effect(() => { const state = this._state(); untracked(() => this.persist(state)); });
    this.tabs?.addEventListener('message', () => void this.reload());
    if (serverMode()) {
      this.auth.onSessionChange = () => this.load();
      // what others entered meanwhile shows when the screen is looked at again
      window.addEventListener('focus', () => { if (this.auth.session()) void this.refresh(); });
    }
  }

  /** Takes over what another tab saved. */
  private async reload(): Promise<void> {
    if (serverMode()) return this.auth.session() ? this.refresh() : undefined;
    if (!this.db) return;
    const stored = await readState(this.db).catch(() => null);
    if (!stored) return;
    this.saved = stored; // already in the database, so it is not written (or announced) again
    this._state.set(stored);
  }

  /** Loads the saved data. Runs before the app starts (see app.config.ts). */
  async init(): Promise<void> {
    if (serverMode()) return this.load();
    try {
      const db = await openDb();
      const stored = await readState(db);
      // only save once reading has worked, so a failed read can never overwrite saved data
      this.db = db;
      const current = stored?.version === STORAGE_VERSION ? stored : null;
      this._state.set(this.upgrade(current ?? (stored ? null : this.readLegacy()) ?? createSampleState()));
    } catch {
      this.toast.show('The browser database is not available, so changes will be lost on reload.');
    }
  }

  /** Server mode: the records for whoever is signed in now, or only the public website's content. */
  async load(): Promise<void> {
    this.loaded = false;
    // a visitor, or someone who has just signed out, holds nothing private
    if (!this.auth.session()) this.show(this.blank());
    await this.queue;
    try {
      this.show(await this.fetchState());
      this.loaded = true;
    } catch (error) {
      this.toast.show((error as Error).message);
    }
  }

  /** For a change the server answers with something of its own: sends what is waiting, then reads again. */
  async saveAndReload(): Promise<void> {
    await new Promise(done => setTimeout(done));
    await this.queue;
    await this.refresh();
  }

  /** Reads the records again, after a change the server made itself. */
  async refresh(): Promise<void> {
    if (this.pending || !this.loaded) return;
    const before = this._state();
    const fresh = await this.fetchState().catch(() => null);
    // something typed while this was on its way is kept
    if (fresh && !this.pending && this._state() === before) this.show(fresh);
  }

  private async fetchState(): Promise<AppState> {
    const blank = this.blank();
    if (this.auth.session()) return { ...blank, ...await this.auth.request<Partial<AppState>>('GET', '/state') };
    const site = await api<Partial<AppState>>('GET', '/public/site');
    return {
      ...blank, ...site,
      funds: (site.funds ?? []).map(f => ({ ...f, goal: 0, opening: 0, transfersIn: 0, transfersOut: 0 })),
      // the server lists only donors who agreed to it
      families: (site.families ?? []).map(f => ({ ...f, consent: true, year: 0 })),
    };
  }

  /** The default wording and pictures, with none of the sample records. */
  private blank(): AppState {
    return { ...createSampleState(), events: [], funds: [], donations: [], expenses: [], families: [], enquiries: [], newsletter: [], audit: [] };
  }

  /** Takes in what the server holds, without sending it back. */
  private show(state: AppState): void {
    this.saved = state;
    this._state.set(state);
  }

  /** Sends the server what differs from what it was last known to hold. Payments go their own way (FinanceService). */
  private send(state: AppState, previous: AppState): void {
    const changed = <T extends { id: string }>(now: T[], before: T[]): T[] => {
      if (now === before) return [];
      const known = new Map(before.map(item => [item.id, item]));
      return now.filter(item => { const old = known.get(item.id); return old !== item && JSON.stringify(old) !== JSON.stringify(item); });
    };
    const kept = new Set(state.events.map(e => e.id));
    const documents = Object.fromEntries(DOCUMENTS.filter(k => state[k] !== previous[k] && JSON.stringify(state[k]) !== JSON.stringify(previous[k])).map(k => [k, state[k]]));
    const body = {
      families: changed(state.families, previous.families), events: changed(state.events, previous.events),
      funds: changed(state.funds, previous.funds), expenses: changed(state.expenses, previous.expenses),
      removedEvents: previous.events.filter(e => !kept.has(e.id)).map(e => e.id), documents,
    };
    if (!Object.values(body).some(v => Object.keys(v).length)) return;
    this.pending++;
    this.queue = this.queue
      .then(() => this.auth.request('POST', '/sync', body))
      .then(() => this.tabs?.postMessage('saved'))
      .catch(async error => {
        this.toast.show(`Not saved: ${(error as Error).message}`);
        // show what the server really holds
        const real = await this.fetchState().catch(() => null);
        if (real) this.show(real);
      })
      .finally(() => this.pending--);
  }

  /** Server mode: removing a donor is asked for by name, never guessed from what a list no longer holds. */
  removeFamily(id: string): void {
    if (!serverMode() || !this.auth.session()) return; // in the browser database the saved list is the record
    this.pending++;
    this.queue = this.queue
      .then(() => this.auth.request('DELETE', `/families/${encodeURIComponent(id)}`))
      .then(() => this.tabs?.postMessage('saved'))
      .catch(async error => {
        this.toast.show(`Not removed: ${(error as Error).message}`);
        const real = await this.fetchState().catch(() => null);
        if (real) this.show(real);
      })
      .finally(() => this.pending--);
  }

  patch(changes: Partial<AppState>): void {
    this._state.update(s => ({ ...s, ...changes }));
  }

  nextId(prefix: string): string {
    // several people enter records at once on a server, so ids there are random rather than counted
    if (serverMode()) return `${prefix}-${Array.from(crypto.getRandomValues(new Uint8Array(8)), b => b.toString(16).padStart(2, '0')).join('')}`;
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
    if (serverMode()) return; // the server writes its own audit log
    const entry = { time: new Date().toISOString(), user: this.auth.username(), action, detail };
    this.patch({ audit: [entry, ...this._state().audit].slice(0, 500) });
  }

  resetToSample(): void {
    this._state.set(createSampleState());
  }

  /** Everything saved in this browser, as the text of a backup file. */
  backup(): string {
    return JSON.stringify({ app: BACKUP_MARK, saved: new Date().toISOString(), state: this._state() });
  }

  /** The data in a backup file, or null when the file is not a complete backup of this app. */
  readBackup(text: string): AppState | null {
    try {
      const file = JSON.parse(text);
      const state = file?.app === BACKUP_MARK ? file.state : null;
      if (state?.version !== STORAGE_VERSION) return null;
      // every list and section the app starts with must be there
      const complete = Object.entries(createSampleState()).every(([key, value]) =>
        Array.isArray(value) ? Array.isArray(state[key]) : typeof value !== 'object' || (!!state[key] && typeof state[key] === 'object'));
      return complete ? state : null;
    } catch { return null; }
  }

  /** Replaces what is saved in this browser. */
  restore(state: AppState): void {
    this._state.set(this.upgrade(state));
  }

  private readLegacy(): AppState | null {
    try {
      const stored: StoredPayload | null = JSON.parse(localStorage.getItem(LEGACY_KEY) ?? 'null');
      return stored?.version === STORAGE_VERSION && stored.state ? stored.state : null;
    } catch { return null; }
  }

  private upgrade(state: AppState): AppState {
    // Wording update: replace the old default heading in data saved by earlier visits (edited text is left alone).
    const st = state.site;
    const h = st?.help;
    if (h && (h.title === 'Ready to Help' || h.title === 'How can we help you?')) { h.title = 'Your support is our blessing'; h.titleTa = 'உங்கள் ஆதரவே எங்கள் பலம்'; }
    if (h && (h.phoneNote === 'Call the temple office' || h.phoneNote === 'Call to donate or sponsor a pooja')) h.phoneNote = 'Call to donate or book a pooja';
    if (st && !st.wishes) st.wishes = createSiteContent().wishes;
    if (!state.families.some(f => f.celebrations?.length)) {
      const demo = sampleCelebrations();
      state.families = state.families.map(f => demo[f.id] ? { ...f, celebrations: demo[f.id] } : f);
    }
    const c = st?.contact;
    if (c && c.title === 'Connect with us') { c.title = 'Donors, connect with us'; c.titleTa = 'நன்கொடையாளர்களே, எங்களுடன் இணையுங்கள்'; if (c.button === 'Connect with us') c.button = 'Send to the temple'; }
    // data saved before these lists existed: start from the defaults plus whatever past expenses used
    const unique = (list: string[]) => [...new Set(list)];
    state.expenseCategories ??= unique([...createSampleState().expenseCategories, ...state.expenses.map(e => e.category)]);
    if (!state.salaryChoicesAdded) {
      state.expenseCategories = unique(['Iyer salary', ...state.expenseCategories]);
      state.salaryChoicesAdded = true;
    }
    // expenses no longer need approval: ones still waiting now count as spent
    if (state.expenses.some(e => e.status === 'Pending')) state.expenses = state.expenses.map(e => e.status === 'Pending' ? { ...e, status: 'Approved' } : e);
    if (!state.funds.some(f => f.id === POOJA_FUND.id)) state.funds = [...state.funds, { ...POOJA_FUND }];
    if (!state.funds.some(f => f.id === EVENT_FUND.id)) state.funds = [...state.funds, { ...EVENT_FUND }];
    state.funds = state.funds.map(f => f.id === EVENT_FUND.id && f.description === 'Money received from event sponsors.' ? { ...f, description: EVENT_FUND.description } : f);
    // event sponsors' money belongs to Event bookings, including what was recorded under another fund before it existed
    state.donations = state.donations.map(d => d.eventId && d.fundId !== EVENT_FUND.id ? { ...d, fundId: EVENT_FUND.id, source: 'manual' } : d);
    // an event payment still in the family's name, where one person of the family is selected, is that person's
    state.donations = state.donations.map(d => {
      if (!d.eventId || d.payerSet || d.donorName !== d.family) return d;
      const family = state.families.find(f => f.name === d.family);
      const mine = family ? state.events.find(e => e.id === d.eventId)?.sponsorIds?.filter(id => id.startsWith(`${family.id}#`)) ?? [] : [];
      if (!family || mine.length !== 1) return d;
      const index = mine[0].split('#')[1];
      const person = index === 'head' ? { name: family.member, mobile: family.mobile } : family.people?.[+index];
      const name = person?.name.trim();
      return name ? { ...d, donorName: name, mobile: person!.mobile || d.mobile } : d;
    });
    // money received for an event keeps the booking on it, even if it was taken off before
    for (const d of state.donations) {
      const family = d.eventId && d.status === 'Registered' ? state.families.find(f => f.name === d.family) : undefined;
      if (!family) continue;
      state.events = state.events.map(e => {
        if (e.id !== d.eventId || e.sponsorIds?.some(id => id === family.id || id.startsWith(`${family.id}#`))) return e;
        const at = family.people?.findIndex(p => p.name.trim() === d.donorName) ?? -1;
        const id = at >= 0 ? `${family.id}#${at}` : d.donorName === family.member ? `${family.id}#head` : family.id;
        return { ...e, sponsorIds: [...(e.sponsorIds ?? []), id] };
      });
    }
    // the website takes no donations, so the old demo entries waiting to be registered are dropped
    state.donations = state.donations.filter(d => !(d.status === 'Pending' && d.reference.startsWith('DEMO-SEED')));
    // trustee names corrected by the temple; a name since edited in the admin is left alone
    const secretary = 'திரு. சதீஷ் குமார்', treasurer = 'திருமதி. மஞ்சுளா சதீஷ் குமார்';
    const renamed: Record<string, string> = {
      'Sri Sri K. Rajasamy': 'ஸ்ரீஸ்ரீ. கி. ராஜ்சாமி',
      'K. Vijayalakshmi': secretary, 'Sathish Kumar': secretary, 'Thiru Sathish Kumar': secretary,
      'S. Palaniappan': treasurer, 'Manjula': treasurer, 'Thirumathi Manjula Sathish Kumar': treasurer,
    };
    // M. Rajendran is not a trustee of this temple
    state.trustees = state.trustees.filter(t => t.name !== 'M. Rajendran').map(t => renamed[t.name] ? { ...t, name: renamed[t.name] } : t);
    // the founder has served since 2016: corrects the year in data saved earlier, leaving a year changed in the admin
    state.trustees = state.trustees.map(t => t.id === 't1' && t.year === 2024 ? { ...t, year: 2016 } : t);
    // number given by the temple, added once so a later change in the admin stays
    if (!state.maheswariNumberAdded) {
      const phone = '9363117418';
      state.families = state.families.map(f => f.id !== 'm11' ? f : {
        ...f, mobile: f.mobile || phone,
        celebrations: f.celebrations?.map(c => c.who === 'Maheswari Ammal' ? { ...c, phone: c.phone || phone } : c),
      });
      state.maheswariNumberAdded = true;
    }
    // donors are not tied to a year: the dated sponsorship sentence goes, the rest of the message stays
    state.families = state.families.map(f => f.dedication && DATED_SPONSOR.test(f.dedication) ? { ...f, dedication: f.dedication.replace(DATED_SPONSOR, '') } : f);
    return correctFounderName(state);
  }

  private persist(state: AppState): void {
    if (serverMode()) {
      const before = this.saved;
      if (state === before) return;
      this.saved = state;
      if (before && this.loaded && this.auth.session()) this.send(state, before);
      return;
    }
    if (!this.db || state === this.saved) return;
    const previous = this.saved;
    this.saved = state;
    writeState(this.db, state, previous).then(() => this.tabs?.postMessage('saved'), () => {
      this.saved = null; // write everything again with the next change
      this.toast.show('Could not save. Browser storage may be full; remove some images, otherwise the latest changes will be lost on reload.');
    });
  }
}

const DATED_SPONSOR = /^(One-year daily pooja sponsor \(5 Dec 2026 – 4 Dec 2027\)\.|Annadhanam sponsors for Pradosham on 18 Dec 2026\.) ?/;

/** The founder's name is spelt Rajsamy (ராஜ்சாமி): corrects the earlier spelling wherever saved data holds it. */
function correctFounderName<T>(value: T): T {
  if (typeof value === 'string') return value.replace(/ராஜசாமி/g, 'ராஜ்சாமி').replace(/Rajasamy/g, 'Rajsamy') as T;
  if (Array.isArray(value)) return value.map(correctFounderName) as T;
  if (value && typeof value === 'object') return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, correctFounderName(v)])) as T;
  return value;
}
