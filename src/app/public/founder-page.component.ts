import { tamilRoles } from '../core/tamil';
import { RichTextComponent } from '../shared/rich-text.component';
import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute } from '@angular/router';
import { map } from 'rxjs';
import { ContentService } from '../core/content.service';
import { ScrollService } from '../core/ui.service';
import { SiteFooterComponent } from './site-footer.component';
import { SiteHeaderComponent } from './site-header.component';

/** Separate page with the founder president's full profile. */
@Component({
  selector: 'app-founder-page',
  imports: [RichTextComponent, SiteFooterComponent, SiteHeaderComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-site-header [solid]="true" />
    <main id="main" class="founder-page">
      <div class="wrap">
        <nav class="crumbs" aria-label="வழித்தடம்">
          <a href="/" (click)="scroll.to('home', $event)">முகப்பு</a><span>/</span>
          <a href="/" (click)="scroll.to('trustees', $event)">நிறுவனர்</a><span>/</span>
          <b>{{ t()?.name ?? 'கிடைக்கவில்லை' }}</b>
        </nav>
        @if (t(); as p) {
          <article class="fp">
            <div class="fp-media">
              @if (p.photo) { <img [src]="p.photo" [alt]="p.name" /> } @else { <span class="fp-init" aria-hidden="true">{{ initials(p.name) }}</span> }
            </div>
            <div class="fp-body">
              <span class="fp-kick">{{ v().kickerTa || v().kicker }}</span>
              <h1>{{ p.name }}</h1>
              <p class="fp-tags">
                @for (r of roles(p); track r) { <span class="tag">{{ r }}</span> }
                <span class="tag">{{ p.year }} முதல்</span>
              </p>
              <app-rich-text class="fp-bio" [text]="p.bio" />
              <dl class="fp-facts">
                <div><dt>பொறுப்பு</dt><dd>{{ roles(p).join(' · ') }}</dd></div>
                <div><dt>ஆலயப் பணி தொடக்கம்</dt><dd>{{ p.year }}</dd></div>
                <div><dt>ஆலய அலுவலகம்</dt><dd>{{ temple().phone }}</dd></div>
              </dl>
              <div class="fp-acts">
                <a class="btn btn-red" [href]="'tel:' + phone()">ஆலய அலுவலகத்தை அழைக்க</a>
                <a class="btn btn-line" href="/" (click)="scroll.to('trustees', $event)">முகப்புக்குத் திரும்ப</a>
              </div>
            </div>
          </article>
        } @else {
          <p class="muted">இந்த விவரம் கிடைக்கவில்லை.</p>
        }
      </div>
    </main>
    <app-site-footer />`,
})
export class FounderPageComponent {
  protected readonly scroll = inject(ScrollService);
  private readonly content = inject(ContentService);
  protected readonly temple = this.content.temple;
  protected readonly v = computed(() => this.content.site().trustees);
  private readonly id = toSignal(inject(ActivatedRoute).paramMap.pipe(map(p => p.get('id'))), { initialValue: null });
  protected readonly t = computed(() => this.content.approvedTrustees().find(x => x.id === this.id()) ?? null);
  protected phone = () => this.temple().phone.replace(/[^\d+]/g, '');
  protected roles = (t: { designation: string }) => tamilRoles(t.designation);
  protected initials = (name: string) => name.split(/\s+/).map(w => w[0]).slice(-2).join('').toUpperCase();
}
