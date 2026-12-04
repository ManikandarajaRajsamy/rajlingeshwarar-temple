import { ChangeDetectionStrategy, Component, HostListener, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { AuthService } from '../core/auth.service';
import { StoreService } from '../core/store.service';
import { ToastService } from '../core/ui.service';
import { AuditLogComponent } from './audit-log.component';
import { ContentAdminComponent } from './content-admin.component';
import { DashboardComponent } from './dashboard.component';
import { DonationsAdminComponent } from './donations-admin.component';
import { EnquiriesComponent } from './enquiries.component';
import { EventsAdminComponent } from './events-admin.component';
import { ExpensesComponent } from './expenses.component';
import { FamiliesComponent } from './families.component';
import { FundsComponent } from './funds.component';
import { GalleryAdminComponent, HeroAdminComponent, NewsAdminComponent } from './media-admin.component';
import { ManualCollectionComponent } from './manual-collection.component';
import { ReportsComponent } from './reports.component';
import { SiteAdminComponent } from './site-admin.component';
import { TrusteesAdminComponent } from './trustees-admin.component';

type TabId = 'dash' | 'don' | 'man' | 'fund' | 'exp' | 'content' | 'site' | 'hero' | 'gallery' | 'news' | 'events' | 'fam' | 'trust' | 'enq' | 'rep' | 'audit';

@Component({
  selector: 'app-admin-shell',
  imports: [SiteAdminComponent, GalleryAdminComponent, HeroAdminComponent, NewsAdminComponent, AuditLogComponent, ContentAdminComponent, DashboardComponent, DonationsAdminComponent, EnquiriesComponent, EventsAdminComponent,
    ExpensesComponent, FamiliesComponent, FundsComponent, ManualCollectionComponent, ReportsComponent, TrusteesAdminComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="adm" [class.menu-open]="menu()">
      <header class="ahdr">
        <div class="wrap abar">
          <button type="button" class="burger" aria-label="Menu" [attr.aria-expanded]="menu()" (click)="menu.set(!menu())">@if (menu()) { <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg> } @else { <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16"/></svg> }</button>
          <nav class="anav" aria-label="Admin sections">
            @for (g of groups(); track g.title) {
              @if (g.tabs.length === 1) {
                <button type="button" class="alink" [class.on]="g.tabs[0].id === tab()" (click)="pick(g.tabs[0].id)">{{ g.tabs[0].label }}</button>
              } @else {
                <div class="ag" [class.on]="has(g)">
                  <span class="alink agt" tabindex="0">{{ g.title }}</span>
                  <div class="agm">
                    @for (t of g.tabs; track t.id) {
                      <button type="button" [class.on]="t.id === tab()" (click)="pick(t.id)">{{ t.label }}</button>
                    }
                  </div>
                </div>
              }
            }
            <div class="mextra">
              <div class="muser">Signed in as <b>{{ auth.session()?.username }}</b></div>
              <button type="button" (click)="router.navigateByUrl('/')">View website</button>
              <button type="button" (click)="auth.logout()">Logout</button>
            </div>
          </nav>
          <a class="logo-tab" href="#/admin" aria-label="Temple admin home" (click)="$event.preventDefault(); pick('dash')">
            <span class="om" aria-hidden="true">ॐ</span>
            <span><b class="ta">ஸ்ரீ ராஜ் லிங்கேஸ்வரர் ஆலயம்</b><small>Temple Admin</small></span>
          </a>
          <div class="acts">
            <button type="button" class="alink" (click)="router.navigateByUrl('/')">View website</button>
            <div class="acct" [class.open]="acct()">
              <button type="button" class="acct-btn" aria-haspopup="menu" [attr.aria-expanded]="acct()" (click)="toggleAcct($event)">
                <span class="av" aria-hidden="true">{{ auth.session()?.username?.charAt(0) }}</span>
                <b>{{ auth.session()?.username }}</b>
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg>
              </button>
              <div class="acct-menu" role="menu">
                <div class="hd"><b>{{ auth.session()?.username }}</b><small>{{ auth.isFounder() ? 'Founder · full access' : 'Admin · cannot approve expenses' }}</small></div>
                <button type="button" role="menuitem" (click)="auth.logout()">Logout</button>
              </div>
            </div>
          </div>
        </div>
      </header>
      <div class="wrap">
        <div class="acontent">
          @switch (tab()) {
            @case ('dash') { <app-dashboard /> }
            @case ('don') { <app-donations-admin /> }
            @case ('man') { <app-manual-collection /> }
            @case ('fund') { <app-funds /> }
            @case ('exp') { <app-expenses /> }
            @case ('content') { <app-content-admin /> }
            @case ('site') { <app-site-admin /> }
            @case ('hero') { <app-hero-admin /> }
            @case ('gallery') { <app-gallery-admin /> }
            @case ('news') { <app-news-admin /> }
            @case ('events') { <app-events-admin /> }
            @case ('fam') { <app-families /> }
            @case ('trust') { <app-trustees-admin /> }
            @case ('enq') { <app-enquiries /> }
            @case ('rep') { <app-reports /> }
            @case ('audit') { <app-audit-log /> }
          }
        </div>
        <p class="afoot"><button type="button" (click)="reset()">Reset demo data</button></p>
      </div>
    </div>
`,
})
export class AdminShellComponent {
  protected readonly auth = inject(AuthService);
  protected readonly router = inject(Router);
  private readonly store = inject(StoreService);
  private readonly toast = inject(ToastService);

  protected readonly tab = signal<TabId>('dash');
  private readonly groupsDef: { title: string; tabs: { id: TabId; label: string; founderOnly?: boolean }[] }[] = [
    { title: 'Overview', tabs: [{ id: 'dash', label: 'Dashboard' }] },
    { title: 'Money', tabs: [{ id: 'don', label: 'Donations' }, { id: 'man', label: 'Manual collection' }, { id: 'fund', label: 'Funds' }, { id: 'exp', label: 'Expenses' }] },
    { title: 'Website', tabs: [{ id: 'content', label: 'Temple & timings' }, { id: 'site', label: 'Page text' }, { id: 'hero', label: 'Home banner' }, { id: 'gallery', label: 'Puja gallery' }, { id: 'news', label: 'News' }, { id: 'events', label: 'Events' }, { id: 'fam', label: 'Donors' }, { id: 'trust', label: 'Trustees' }, { id: 'enq', label: 'Enquiries' }] },
    { title: 'Records', tabs: [{ id: 'rep', label: 'Reports' }, { id: 'audit', label: 'Audit log', founderOnly: true }] },
  ];
  protected readonly menu = signal(false);
  protected readonly acct = signal(false);
  protected toggleAcct(e: Event): void { e.stopPropagation(); this.acct.update(v => !v); }
  @HostListener('document:click') protected closeAcct(): void { this.acct.set(false); }
  protected has = (g: { tabs: { id: TabId }[] }) => g.tabs.some(t => t.id === this.tab());
  protected pick(id: TabId): void { this.tab.set(id); this.menu.set(false); (document.activeElement as HTMLElement | null)?.blur(); }
  protected readonly groups = computed(() => this.groupsDef
    .map(g => ({ title: g.title, tabs: g.tabs.filter(t => !t.founderOnly || this.auth.isFounder()) }))
    .filter(g => g.tabs.length));
  protected readonly currentLabel = computed(() => this.groups().flatMap(g => g.tabs).find(t => t.id === this.tab())?.label ?? '');

  protected reset(): void {
    if (!confirm('Reset all data to the DEMO sample data?')) return;
    this.store.resetToSample();
    this.auth.logout();
    this.toast.show('Sample data restored');
  }
}
