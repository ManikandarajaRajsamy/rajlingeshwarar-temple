import { NgTemplateOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { aboutFocus, aboutPictures } from '../core/about';
import { ContentService } from '../core/content.service';
import { ScrollService } from '../core/ui.service';
import { PhotoComponent } from '../shared/photo.component';
import { RevealDirective } from '../shared/reveal.directive';
import { SectionHeadingComponent } from '../shared/section-heading.component';

/** About the temple: its highlights as a featured card + small cards. */
@Component({
  selector: 'app-about',
  imports: [NgTemplateOutlet, PhotoComponent, RevealDirective, SectionHeadingComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section id="about">
      <div class="av">
        <div class="wrap">
          <div class="center" appReveal>
            <app-section-heading [kickerTa]="a().kickerTa" [kicker]="a().kicker" [titleTa]="a().titleTa" [title]="a().title" />
            @if (a().text) { <p class="sec-sub">{{ a().text }}</p> }
          </div>
          @switch (a().layout ?? 'feature') {
            @case ('feature') {
              <div class="av-grid" [class.few]="beside() < 4" [class.none]="!cards().length">
                <article class="av-feature" appReveal>
                  @if (pictures()[0]) { <app-photo [src]="pictures()[0]" alt="Temple" [style.--x.%]="focus()[0].x" [style.--y.%]="focus()[0].y" [style.--zoom]="focus()[0].zoom" /> } @else { <span class="av-none" aria-hidden="true">ॐ</span> }
                  <div class="av-fbody">
                    <b class="ta">{{ a().cardTitleTa?.trim() || temple().nameTa }}</b>
                    <b>{{ a().cardTitle?.trim() || temple().nameEn }}</b>
                    <p>{{ a().cardPlace?.trim() || temple().location }}</p>
                    <a class="btn btn-gold btn-sm" href="/" (click)="scroll.to('puja', $event)">{{ a().button }}</a>
                  </div>
                </article>
                @for (c of cards().slice(0, beside()); track $index) {
                  <article class="av-card" [class.s2]="cards().length === 1" appReveal><ng-container *ngTemplateOutlet="card; context: { $implicit: c }" /></article>
                }
              </div>
              @if (cards().length > beside()) {
                <div class="av-tiles av-rest" [class.strip]="cards().length - beside() < 3">
                  @for (c of cards().slice(beside()); track $index) { <article class="av-card" appReveal><ng-container *ngTemplateOutlet="card; context: { $implicit: c }" /></article> }
                </div>
              }
            }
            @case ('grid') {
              <div class="av-tiles" [class.pairs]="cards().length === 2 || cards().length === 4">
                @for (c of cards(); track $index) { <article class="av-card" appReveal><ng-container *ngTemplateOutlet="card; context: { $implicit: c }" /></article> }
              </div>
            }
            @case ('rows') {
              <div class="av-rows">
                @for (c of cards(); track $index) { <article appReveal><ng-container *ngTemplateOutlet="card; context: { $implicit: c }" /></article> }
              </div>
            }
            @case ('mosaic') {
              <div class="av-mosaic">
                @for (c of cards(); track $index) { <article [style.grid-column]="'span ' + tiles()[$index]" appReveal><ng-container *ngTemplateOutlet="card; context: { $implicit: c }" /></article> }
              </div>
            }
            @case ('circles') {
              <div class="av-circles">
                @for (c of cards(); track $index) { <article appReveal><ng-container *ngTemplateOutlet="card; context: { $implicit: c }" /></article> }
              </div>
            }
            @case ('timeline') {
              <ol class="av-line">
                @for (c of cards(); track $index) { <li appReveal><b class="av-step" aria-hidden="true">{{ $index + 1 }}</b><article class="av-card"><ng-container *ngTemplateOutlet="card; context: { $implicit: c }" /></article></li> }
              </ol>
            }
            @case ('spotlight') {
              @if (cards().length) {
                <div class="av-spot" [class.one]="cards().length === 1">
                  <div class="av-picks" role="group" aria-label="Temple highlights">
                    @for (c of cards(); track $index) {
                      <button type="button" [attr.aria-pressed]="$index === picked()" (click)="pick.set($index)"><b aria-hidden="true">{{ $index + 1 }}</b><span>{{ c.title }}</span></button>
                    }
                  </div>
                  <article><ng-container *ngTemplateOutlet="card; context: { $implicit: cards()[picked()] }" /></article>
                </div>
              }
            }
            @case ('slider') {
              <div class="av-slider" [class.fits]="cards().length < 4">
                <div class="av-track" #track tabindex="0" role="group" aria-label="Temple highlights">
                  @for (c of cards(); track $index) { <article class="av-card"><ng-container *ngTemplateOutlet="card; context: { $implicit: c }" /></article> }
                </div>
                <div class="av-arrows">
                  <button type="button" aria-label="Previous" (click)="slide(track, -1)">‹</button>
                  <button type="button" aria-label="Next" (click)="slide(track, 1)">›</button>
                </div>
              </div>
            }
          }
          @if ((a().layout ?? 'feature') !== 'feature') {
            <p class="center av-more"><a class="btn btn-gold btn-sm" href="/" (click)="scroll.to('puja', $event)">{{ a().button }}</a></p>
          }
        </div>
      </div>
      <ng-template #card let-c>
        @if (c.image) { <app-photo [src]="c.image" [alt]="c.title" [style.--x.%]="c.focus.x" [style.--y.%]="c.focus.y" [style.--zoom]="c.focus.zoom" /> } @else { <span class="av-none" aria-hidden="true">ॐ</span> }
        <div class="av-words">
          <b>{{ c.title }}</b>
          @if (c.detail) { <p>{{ c.detail }}</p> }
        </div>
      </ng-template>
    </section>`,
})
export class AboutComponent {
  private readonly content = inject(ContentService);
  protected readonly temple = this.content.temple;
  protected readonly a = computed(() => this.content.site().about);
  protected readonly scroll = inject(ScrollService);
  protected readonly pictures = computed(() => aboutPictures(this.a()));
  protected readonly focus = computed(() => aboutFocus(this.a()));
  /** A card with no title is not shown. */
  protected readonly cards = computed(() => this.a().checks
    .map((title, i) => ({ title, detail: this.a().details?.[i]?.trim() ?? '', image: this.pictures()[i + 1], focus: this.focus()[i + 1] }))
    .filter(c => c.title.trim()));
  /** How many cards sit beside the main card, all of one size; the rest go in a row of their own underneath. */
  protected readonly beside = computed(() => { const n = this.cards().length; return n >= 4 ? 4 : n >= 2 ? 2 : n; });
  /** Mosaic: each card's width out of 12. Rows hold three or two, so no picture is left alone and stretched into a strip. */
  protected readonly tiles = computed(() => {
    const spans: number[] = [];
    let left = this.cards().length, turn = 0;
    while (left > 0) {
      const row = left <= 3 ? left : left === 4 ? 2 : 3;
      spans.push(...(row === 3 ? (turn % 2 ? [3, 3, 6] : [6, 3, 3]) : row === 2 ? (turn % 2 ? [5, 7] : [7, 5]) : [12]));
      left -= row;
      turn++;
    }
    return spans;
  });
  /** The card shown large in the Spotlight template. */
  protected readonly pick = signal(0);
  protected readonly picked = computed(() => Math.min(this.pick(), this.cards().length - 1));
  protected slide(track: HTMLElement, by: 1 | -1): void { track.scrollBy({ left: by * track.clientWidth * .8, behavior: 'smooth' }); }
}
