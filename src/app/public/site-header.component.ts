import { ChangeDetectionStrategy, Component, HostListener, computed, inject, input, signal } from '@angular/core';
import { SECTIONS, sectionOrder } from '../core/sections';
import { ContentService } from '../core/content.service';
import { ModalService, ScrollService } from '../core/ui.service';
import { SearchDialogComponent } from './dialogs';

@Component({
  selector: 'app-site-header',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <header id="hdr" [class.scrolled]="scrolled() || solid()">
      <div class="wrap hbar">
        <div class="hleft">
          <button type="button" class="burger" aria-label="Menu" aria-controls="main-nav" [attr.aria-expanded]="menuOpen()" (click)="menuOpen.set(!menuOpen())"><svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16"/></svg></button>
          <nav id="main-nav" aria-label="Main" [class.open]="menuOpen()">
            @for (item of items(); track item.id) {
              <a href="/" (click)="go(item.id, $event)">{{ item.label }}</a>
            }
          </nav>
        </div>
        <a class="logo-tab" href="/" aria-label="Temple home" (click)="go('home', $event)">
          <span class="om" aria-hidden="true">ॐ</span>
          <span><b class="ta">{{ temple().shortTa || temple().nameTa }}</b><small>{{ temple().shortEn || temple().nameEn }}</small></span>
        </a>
        <div class="hright">
          <a class="support" href="/" (click)="go('contact', $event)">
            <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2z"/></svg>
            <span><small>Get support</small><b>{{ temple().phone }}</b></span>
          </a>
          <a class="btn btn-red btn-sm hdr-cta" href="/" (click)="go('contact', $event)">Contact us</a>
          <button type="button" class="icon-btn" aria-label="Search" (click)="modal.open(search)">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/></svg>
          </button>
        </div>
      </div>
    </header>`,
})
export class SiteHeaderComponent {
  readonly solid = input(false);
  protected readonly modal = inject(ModalService);
  private readonly scroll = inject(ScrollService);
  protected readonly temple = inject(ContentService).temple;
  protected readonly search = SearchDialogComponent;

  protected readonly scrolled = signal(false);
  protected readonly menuOpen = signal(false);
  private readonly content = inject(ContentService);
  /** Home first, then the sections in the order the page shows them. */
  protected readonly items = computed(() => [{ id: 'home', label: 'Home' },
    ...sectionOrder(this.content.site().order).flatMap(id => SECTIONS.filter(x => x.id === id && x.menu).map(x => ({ id, label: x.menu! })))]);

  @HostListener('window:scroll')
  protected onScroll(): void { this.scrolled.set(window.scrollY > 40); }

  protected go(id: string, event: Event): void { this.menuOpen.set(false); this.scroll.to(id, event); }
}
