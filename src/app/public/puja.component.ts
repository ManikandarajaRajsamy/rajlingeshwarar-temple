import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { ContentService } from '../core/content.service';
import { GalleryItem, POOJA_TYPES, PoojaType } from '../core/models';
import { ModalService } from '../core/ui.service';
import { PhotoComponent } from '../shared/photo.component';
import { RevealDirective } from '../shared/reveal.directive';
import { SectionHeadingComponent } from '../shared/section-heading.component';
import { LightboxDialogComponent } from './dialogs';

@Component({
  selector: 'app-puja',
  imports: [PhotoComponent, RevealDirective, SectionHeadingComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section id="puja">
      <div class="wrap">
        <app-section-heading [kickerTa]="v().kickerTa" [kicker]="v().kicker" [titleTa]="v().titleTa" [title]="v().title" />
        <div class="tabs" role="group" aria-label="Filter gallery">
          @for (c of categories; track c) { <button type="button" [attr.aria-pressed]="c === category()" (click)="category.set(c)">{{ c }}</button> }
        </div>
        <div class="grid g3">
          @for (g of items(); track g.id; let i = $index) {
            <button type="button" class="card gc" appReveal [attr.aria-label]="'Open ' + g.title" (click)="open(i)">
              <app-photo [src]="g.image" [alt]="g.title" />
              <div class="b"><span>{{ g.title }}</span><span class="more">View</span></div>
            </button>
          } @empty { <p class="muted">No items.</p> }
        </div>
      </div>
    </section>`,
})
export class PujaComponent {
  private readonly content = inject(ContentService);
  private readonly gallery = this.content.gallery;
  protected readonly v = computed(() => this.content.site().puja);
  private readonly modal = inject(ModalService);
  protected readonly categories: ('All' | PoojaType)[] = ['All', ...POOJA_TYPES];
  protected readonly category = signal<'All' | PoojaType>('All');
  protected readonly items = computed<GalleryItem[]>(() => this.gallery().filter(g => this.category() === 'All' || g.category === this.category()));

  protected open(index: number): void { this.modal.open(LightboxDialogComponent, { items: this.items(), start: index }, true); }
}
