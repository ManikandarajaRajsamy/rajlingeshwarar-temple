import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { ContentService } from '../core/content.service';
import { Trustee } from '../core/models';
import { ModalService } from '../core/ui.service';
import { RevealDirective } from '../shared/reveal.directive';
import { SectionHeadingComponent } from '../shared/section-heading.component';
import { TrusteeDialogComponent } from './dialogs';

@Component({
  selector: 'app-trustees',
  imports: [RevealDirective, SectionHeadingComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section id="trustees" class="band">
      <div class="wrap vol">
        <div appReveal>
          <app-section-heading [kickerTa]="v().kickerTa" [kicker]="v().kicker" [titleTa]="v().titleTa" [title]="v().title" />
          @if (v().text) { <p>{{ v().text }}</p> }
          <p class="muted">Select the card to read more.</p>
        </div>
        <div class="head-wrap">
          @if (head(); as t) {
            <button type="button" class="card tcard" appReveal (click)="open(t)">
              @if (t.photo) { <img class="avatar tphoto" [src]="t.photo" [alt]="t.name" /> } @else { <div class="avatar" aria-hidden="true">{{ initials(t.name) }}</div> }
              <div class="cap"><small>{{ t.designation }}</small><b>{{ t.name }}</b></div>
            </button>
          } @else { <p class="muted">Founder President details will appear here.</p> }
        </div>
      </div>
    </section>`,
})
export class TrusteesComponent {
  private readonly content = inject(ContentService);
  private readonly trustees = this.content.approvedTrustees;
  protected readonly v = computed(() => this.content.site().trustees);
  /** Only the head (founder president) is shown publicly; other trustees stay in admin. */
  protected readonly head = computed(() => this.trustees().find(t => /president|தலைவர்/i.test(t.designation)) ?? null);
  private readonly modal = inject(ModalService);
  protected open(trustee: Trustee): void { this.modal.open(TrusteeDialogComponent, { trustee }); }
  protected initials(name: string): string { return name.split(/\s+/).map(w => w[0]).slice(-2).join('').toUpperCase(); }
}
