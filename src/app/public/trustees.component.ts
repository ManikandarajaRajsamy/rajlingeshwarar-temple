import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ContentService } from '../core/content.service';
import { Trustee } from '../core/models';
import { ParallaxDirective } from '../shared/parallax.directive';
import { RevealDirective } from '../shared/reveal.directive';

@Component({
  selector: 'app-trustees',
  imports: [RouterLink, RevealDirective, ParallaxDirective],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div id="trustees" class="wrap fd">
      @if (head(); as t) {
        <div class="fd-media" appParallax>
          <span class="fd-block" aria-hidden="true"></span>
          @if (t.photo) { <span class="fd-face"><img class="fd-img" [src]="t.photo" [alt]="t.name" /></span> } @else { <span class="fd-init" aria-hidden="true">{{ initials(t.name) }}</span> }
          <aside class="fd-note">
            <span class="fd-ic" aria-hidden="true">ॐ</span>
            <span><b>{{ t.name }}</b><small>{{ roles(t)[0] }}</small></span>
          </aside>
          @if (roles(t)[1]) { <span class="fd-badge">{{ roles(t)[1] }}</span> }
        </div>
        <div class="fd-text" appReveal>
          <span class="fd-kick">{{ v().kickerTa }}@if (v().kickerTa) { · }{{ v().kicker }}</span>
          <h2 class="fd-title"><span class="ta">{{ v().titleTa }}</span>{{ v().title }}</h2>
          @if (v().text) { <p class="fd-lead">{{ v().text }}</p> }
          @if (t.bio) { <p class="fd-bio">{{ t.bio }}</p> }
          <div class="fd-bar">
            <a class="fd-phone" [href]="'tel:' + temple().phone.replaceAll(' ', '')"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2z"/></svg>{{ temple().phone }}</a>
            <a class="fd-go" [routerLink]="['/founder', t.id]">Read full profile</a>
          </div>
        </div>
      } @else {
        <p class="muted">Founder President details will appear here.</p>
      }
    </div>`,
})
export class TrusteesComponent {
  private readonly content = inject(ContentService);
  protected readonly temple = this.content.temple;
  private readonly trustees = this.content.approvedTrustees;
  protected readonly v = computed(() => this.content.site().trustees);
  /** Only the head (founder president) is shown publicly; other trustees stay in admin. */
  protected readonly head = computed(() => this.trustees().find(t => /president|தலைவர்/i.test(t.designation)) ?? null);
  protected roles(t: Trustee): string[] { return t.designation.split('·').map(x => x.trim()).filter(Boolean); }
  protected surname(t: Trustee): string { return t.name.trim().split(/\s+/).pop() ?? t.name; }
  protected initials(name: string): string { return name.split(/\s+/).map(w => w[0]).slice(-2).join('').toUpperCase(); }
}
