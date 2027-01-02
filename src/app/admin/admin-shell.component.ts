import { SitePreviewComponent } from '../shared/site-preview.component';
import { ChangeDetectionStrategy, Component, HostListener, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router } from '@angular/router';
import { filter, map } from 'rxjs';
import { serverMode } from '../core/api';
import { AuthService } from '../core/auth.service';
import { StoreService } from '../core/store.service';
import { ToastService } from '../core/ui.service';
import { todayIso } from '../core/utils';
import { AuditLogComponent } from './audit-log.component';
import { ContentAdminComponent } from './content-admin.component';
import { DashboardComponent } from './dashboard.component';
import { DonationsAdminComponent } from './donations-admin.component';
import { EnquiriesComponent } from './enquiries.component';
import { EventsAdminComponent } from './events-admin.component';
import { ExpensesComponent } from './expenses.component';
import { FamiliesComponent } from './families.component';
import { FundsComponent } from './funds.component';
import { GalleryAdminComponent, HeroAdminComponent } from './media-admin.component';
import { NewsAdminComponent } from './news-admin.component';
import { ManualCollectionComponent } from './manual-collection.component';
import { PasswordAdminComponent } from './password.component';
import { PoojaBookingComponent } from './pooja-booking.component';
import { ReportsComponent } from './reports.component';
import { SiteAdminComponent } from './site-admin.component';
import { TrusteesAdminComponent } from './trustees-admin.component';
import { VisitorsComponent } from './visitors.component';
import { ReceiptEditComponent } from './receipt-edit.component';

type TabId = 'dash' | 'don' | 'man' | 'book' | 'fund' | 'exp' | 'content' | 'site' | 'hero' | 'gallery' | 'news' | 'events' | 'fam' | 'trust' | 'enq' | 'visit' | 'rep' | 'audit' | 'pwd';

/** Address of each section under /admin. */
const PATHS: Record<TabId, string> = {
  dash: '', don: 'donations', man: 'add-donation', book: 'add-donation/pooja', fund: 'funds', exp: 'expenses', content: 'temple', site: 'page-text', hero: 'home-banner',
  gallery: 'gallery', news: 'news', events: 'events', fam: 'donors', trust: 'trustees', enq: 'enquiries', visit: 'visitors', rep: 'reports', audit: 'audit-log', pwd: 'password',
};

@Component({
  selector: 'app-admin-shell',
  imports: [VisitorsComponent, SitePreviewComponent, ReceiptEditComponent, SiteAdminComponent, GalleryAdminComponent, HeroAdminComponent, NewsAdminComponent, AuditLogComponent, ContentAdminComponent, DashboardComponent, DonationsAdminComponent, EnquiriesComponent, EventsAdminComponent,
    ExpensesComponent, FamiliesComponent, FundsComponent, ManualCollectionComponent, PoojaBookingComponent, ReportsComponent, TrusteesAdminComponent, PasswordAdminComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-site-preview />
    <div class="adm" [class.menu-open]="menu()">
      <aside class="aside" id="admin-nav">
        <a class="abrand" href="/admin" aria-label="Temple admin home" (click)="$event.preventDefault(); pick('dash')">
          <span class="om" aria-hidden="true">ॐ</span>
          <span><b class="ta">ஸ்ரீ ராஜ் லிங்கேஸ்வரர் ஆலயம்</b><small>Temple Admin</small></span>
        </a>
        <nav class="anav" aria-label="Admin sections">
          @for (g of menuGroups(); track g.title) {
            <span class="agt">{{ g.title }}</span>
            @for (t of g.tabs; track t.id) {
              <button type="button" class="alink" [class.on]="t.id === tab()" [attr.aria-current]="t.id === tab() ? 'page' : null" (click)="pick(t.id)"><svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path [attr.d]="icons[t.id]"/></svg>{{ t.label }}</button>
            }
          }
        </nav>
      </aside>
      @if (menu()) { <button type="button" class="ascrim" aria-label="Close menu" (click)="menu.set(false)"></button> }
      <div class="amain">
        <header class="ahdr">
          <button type="button" class="burger" aria-label="Menu" aria-controls="admin-nav" [attr.aria-expanded]="menu()" (click)="menu.set(!menu())"><svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16"/></svg></button>
          <div class="crumb">{{ currentGroup() }} <span aria-hidden="true">/</span> <b>{{ currentLabel() }}</b></div>
          <div id="page-actions"></div>
          <input class="goto" type="search" list="admin-sections" placeholder="Go to a section…" aria-label="Go to a section" (change)="goTo($any($event.target))" />
          <datalist id="admin-sections">@for (g of menuGroups(); track g.title) { @for (t of g.tabs; track t.id) { <option [value]="t.label"></option> } }</datalist>
          <button type="button" class="tbtn site" aria-label="View website" title="View website" (click)="router.navigateByUrl('/')"><svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 4h6v6M20 4l-9 9M18 14v6H4V6h6"/></svg></button>
          <div class="acct" [class.open]="acct()">
            <button type="button" class="acct-btn" [attr.aria-label]="'Account: ' + auth.session()?.username" [title]="auth.session()?.username ?? ''" aria-haspopup="menu" [attr.aria-expanded]="acct()" (click)="toggleAcct($event)">
              <span class="uav" aria-hidden="true">{{ auth.session()?.username?.charAt(0) }}</span>
              @if (auth.usingStartingPassword()) { <i class="acct-dot" aria-hidden="true"></i> }
            </button>
            <div class="acct-menu" role="menu">
              <div class="hd"><b>{{ auth.session()?.username }}</b><small>{{ auth.isFounder() ? 'Founder · full access' : 'Admin' }}</small></div>
              <button type="button" role="menuitem" (click)="pick('pwd')">Change password@if (auth.usingStartingPassword()) { <small class="acct-note">Still using the starting password</small> }</button>
              <button type="button" role="menuitem" (click)="auth.logout()">Logout</button>
            </div>
          </div>
        </header>
        <div class="wrap">
        <div class="acontent">
          @switch (tab()) {
            @case ('dash') { <app-dashboard (go)="pick($event)" /> }
            @case ('don') {
              @if (segments()[2] === 'edit' && segments()[3]) { <app-receipt-edit [receiptNo]="segments()[3]" /> }
              @else { <app-donations-admin /> }
            }
            @case ('man') {
              @if (segments()[2] === 'pooja') { <app-pooja-booking /> }
              @else if (segments()[2] === 'event') { <app-manual-collection [booking]="true" [eventId]="segments()[3] || ''" [familyId]="segments()[4] || ''" /> }
              @else { <app-manual-collection /> }
            }
            @case ('fund') { <app-funds /> }
            @case ('exp') { <app-expenses /> }
            @case ('content') { <app-content-admin /> }
            @case ('site') { <app-site-admin /> }
            @case ('hero') { <app-hero-admin /> }
            @case ('gallery') { <app-gallery-admin /> }
            @case ('news') { <app-news-admin /> }
            @case ('events') { <app-events-admin [page]="segments()[2] || ''" /> }
            @case ('fam') { <app-families [page]="segments()[2] || ''" /> }
            @case ('trust') { <app-trustees-admin /> }
            @case ('enq') { <app-enquiries /> }
            @case ('visit') { <app-visitors /> }
            @case ('rep') { <app-reports /> }
            @case ('audit') { <app-audit-log /> }
            @case ('pwd') { <app-password-admin /> }
          }
        </div>
        <p class="afoot">
          @if (auth.isFounder()) {
            <button type="button" (click)="downloadBackup()">Download backup</button>
            <button type="button" (click)="backupFile.click()">Restore backup</button>
            <input #backupFile type="file" accept=".json,application/json" hidden (change)="restoreBackup(backupFile)" />
          }
          @if (!onServer) { <button type="button" (click)="reset()">Reset demo data</button> }
        </p>
        </div>
      </div>
    </div>
`,
})
export class AdminShellComponent {
  protected readonly auth = inject(AuthService);
  protected readonly onServer = serverMode();
  protected readonly router = inject(Router);
  private readonly store = inject(StoreService);
  private readonly toast = inject(ToastService);

  private readonly url = toSignal(this.router.events.pipe(filter(e => e instanceof NavigationEnd), map(e => e.urlAfterRedirects)), { initialValue: this.router.url });
  /** ['admin', section, page] */
  protected readonly segments = computed(() => this.url().split(/[?#]/)[0].split('/').filter(Boolean));
  /** The address decides which section is open; an unknown or forbidden one shows the dashboard. */
  protected readonly tab = computed<TabId>(() => this.groups().flatMap(g => g.tabs).find(t => PATHS[t.id] === (this.segments()[1] ?? ''))?.id ?? 'dash');
  private readonly groupsDef: { title: string; tabs: { id: TabId; label: string; founderOnly?: boolean }[] }[] = [
    { title: 'Overview', tabs: [{ id: 'dash', label: 'Dashboard' }, { id: 'visit', label: 'Visitors' }] },
    { title: 'Bookings', tabs: [{ id: 'man', label: 'New receipt' }] },
    { title: 'Money', tabs: [{ id: 'don', label: 'Donations' }, { id: 'fund', label: 'Funds' }, { id: 'exp', label: 'Expenses' }] },
    { title: 'People', tabs: [{ id: 'fam', label: 'Donors' }, { id: 'trust', label: 'Trustees' }] },
    { title: 'Website', tabs: [{ id: 'events', label: 'Events' }, { id: 'content', label: 'Temple & timings' }, { id: 'site', label: 'Page text' }, { id: 'hero', label: 'Home banner' }, { id: 'gallery', label: 'Puja gallery' }, { id: 'news', label: 'News' }, { id: 'enq', label: 'Enquiries' }] },
    { title: 'Records', tabs: [{ id: 'rep', label: 'Reports' }, { id: 'audit', label: 'Audit log', founderOnly: true }] },
    { title: 'Account', tabs: [{ id: 'pwd', label: 'Change password' }] },
  ];
  /** One line icon (SVG path) per section. */
  protected readonly icons: Record<TabId, string> = {
    dash: 'M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z',
    don: 'M12 20s-8-4.7-8-10.5A4.5 4.5 0 0 1 12 7a4.5 4.5 0 0 1 8 2.500C20 15.300 12 20 12 20z',
    man: 'M7 5h10M7 9h10M7 5c7 0 7 8 0 8l7 7',
    book: 'M4 6h16v15H4zM4 10h16M8 3v5M16 3v5M9 15l2 2 4-4',
    fund: 'M4 9l8-5 8 5M5 10v8M10 10v8M14 10v8M19 10v8M3 20h18',
    exp: 'M6 3h12v18l-3-2-3 2-3-2-3 2zM9 8h6M9 12h6',
    content: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 7v5l3 2',
    site: 'M5 5h14M5 10h14M5 15h9M5 20h9',
    hero: 'M3 5h18v14H3zM3 16l5-5 4 4 3-3 6 6',
    gallery: 'M8 3h13v13H8zM16 16v5H3V8h5',
    news: 'M4 4h13v16H4zM17 9h3v9a2 2 0 0 1-3 2M7 8h7M7 12h7M7 16h4',
    events: 'M4 6h16v15H4zM4 10h16M8 3v5M16 3v5',
    fam: 'M9 11a3.500 3.500 0 1 0 0-7 3.500 3.500 0 0 0 0 7zM3 20c0-3.500 2.700-6 6-6s6 2.500 6 6M16 4.500a3.500 3.500 0 0 1 0 6.500M17 14c2.500.600 4 3 4 6',
    trust: 'M12 3l8 3v6c0 5-3.500 8-8 9-4.500-1-8-4-8-9V6zM9 12l2 2 4-4',
    enq: 'M3 6h18v12H3zM3 7l9 7 9-7',
    visit: 'M2 12s4-7 10-7 10 7 10 7-4 7-10 7-10-7-10-7zM12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6z',
    rep: 'M4 20h16M7 20v-7M12 20V5M17 20v-10',
    audit: 'M9 4h6v3H9zM9 5H5v16h14V5h-4M9 12h6M9 16h4',
    pwd: 'M6 11h12v10H6zM9 11V8a3 3 0 0 1 6 0v3',
  };
  protected readonly menu = signal(false);
  protected readonly acct = signal(false);
  protected readonly currentGroup = computed(() => this.groups().find(g => g.tabs.some(t => t.id === this.tab()))?.title ?? 'Admin');
  protected goTo(input: HTMLInputElement): void {
    const q = input.value.trim().toLowerCase();
    const hit = q && this.groups().flatMap(g => g.tabs).find(t => t.label.toLowerCase().startsWith(q));
    if (!hit) return;
    this.pick(hit.id);
    input.value = '';
    input.blur();
  }
  protected toggleAcct(e: Event): void { e.stopPropagation(); this.acct.update(v => !v); }
  @HostListener('document:click') protected closeAcct(): void { this.acct.set(false); }
  protected pick(id: TabId): void { this.router.navigateByUrl(PATHS[id] ? `/admin/${PATHS[id]}` : '/admin'); this.menu.set(false); window.scrollTo({ top: 0 }); }
  protected readonly groups = computed(() => this.groupsDef
    .map(g => ({ title: g.title, tabs: g.tabs.filter(t => !t.founderOnly || this.auth.isFounder()) }))
    .filter(g => g.tabs.length));
  /** The password screen is opened from the account menu, so it has no sidebar entry. */
  protected readonly menuGroups = computed(() => this.groups().filter(g => g.title !== 'Account'));
  protected readonly currentLabel = computed(() => this.groups().flatMap(g => g.tabs).find(t => t.id === this.tab())?.label ?? '');

  /** A copy of the records as a file: to keep them safe, or to move them from a browser to the server. */
  protected downloadBackup(): void {
    const link = document.createElement('a');
    link.href = URL.createObjectURL(new Blob([this.store.backup()], { type: 'application/json' }));
    link.download = `temple-backup-${todayIso()}.json`;
    link.click();
    URL.revokeObjectURL(link.href);
    this.store.log('backup', 'downloaded');
  }

  protected async restoreBackup(input: HTMLInputElement): Promise<void> {
    const file = input.files?.[0];
    input.value = ''; // the same file can be chosen again
    if (!file) return;
    const text = await file.text();
    const state = this.store.readBackup(text);
    if (!state) { this.toast.show('This is not a temple backup file'); return; }
    if (this.onServer) {
      this.toast.ask('Bring this backup into the server? This works only while the server has no records.', 'Import', async () => {
        try {
          await this.auth.request('POST', '/import', JSON.parse(text));
          await this.store.load();
          this.toast.show('Backup imported');
        } catch (error) { this.toast.show((error as Error).message); }
      });
      return;
    }
    this.toast.ask('Replace all data in this browser with the backup?', 'Restore', () => {
      this.store.restore(state);
      this.store.log('restore', file.name);
      this.toast.show('Backup restored');
    });
  }

  protected reset(): void {
    this.toast.ask('Reset all data to the DEMO sample data?', 'Reset', () => {
      this.store.resetToSample();
      this.auth.logout();
      this.toast.show('Sample data restored');
    });
  }
}
