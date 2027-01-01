import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute } from '@angular/router';
import { map } from 'rxjs';
import { ContentService } from '../core/content.service';
import { ScrollService } from '../core/ui.service';
import { DonorDetailComponent } from './donor-detail.component';
import { SiteFooterComponent } from './site-footer.component';
import { SiteHeaderComponent } from './site-header.component';

/** Separate screen with one donor's details (only donors who gave permission can be opened). */
@Component({
  selector: 'app-donor-page',
  imports: [DonorDetailComponent, SiteFooterComponent, SiteHeaderComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-site-header [solid]="true" />
    <main id="main" class="donor-page">
      <div class="wrap">
        <nav class="crumbs" aria-label="வழித்தடம்">
          <a href="/" (click)="scroll.to('home', $event)">முகப்பு</a><span>/</span>
          <a href="/" (click)="scroll.to('donors', $event)">நன்கொடையாளர்கள்</a><span>/</span>
          <b>{{ family()?.name ?? 'கிடைக்கவில்லை' }}</b>
        </nav>
        @if (family(); as f) {
          <app-donor-detail [family]="f" />
        } @else {
          <p class="muted">இந்த நன்கொடையாளர் பட்டியலில் இல்லை.</p>
        }
        <p class="mt"><a class="btn btn-line" href="/" (click)="scroll.to('donors', $event)">அனைத்து நன்கொடையாளர்களும்</a></p>
      </div>
    </main>
    <app-site-footer />`,
})
export class DonorPageComponent {
  protected readonly scroll = inject(ScrollService);
  private readonly content = inject(ContentService);
  private readonly id = toSignal(inject(ActivatedRoute).paramMap.pipe(map(p => p.get('id'))), { initialValue: null });
  protected readonly family = computed(() => this.content.honourFamilies().find(f => f.id === this.id()) ?? null);
}
