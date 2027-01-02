import { ta } from '../core/tamil';
import { ChangeDetectionStrategy, Component, computed, effect, inject, untracked, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { map } from 'rxjs';
import { AuthService } from '../core/auth.service';
import { ContentService } from '../core/content.service';
import { ReadersService } from '../core/readers';
import { NewsArticle } from '../core/models';
import { newsLink, whatsappLink } from '../core/share';
import { ScrollService, ToastService } from '../core/ui.service';
import { TaDatePipe } from '../shared/format.pipes';
import { RichTextComponent } from '../shared/rich-text.component';
import { PhotoComponent } from '../shared/photo.component';
import { SiteFooterComponent } from './site-footer.component';
import { SiteHeaderComponent } from './site-header.component';
import { ReactionsComponent } from './reactions.component';

/** Separate page for one news article. */
@Component({
  selector: 'app-news-page',
  imports: [ReactionsComponent, RichTextComponent, PhotoComponent, TaDatePipe, RouterLink, SiteFooterComponent, SiteHeaderComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-site-header [solid]="true" />
    <main id="main" class="news-page np-read">
      <div class="wrap">
        <nav class="crumbs" aria-label="வழித்தடம்">
          <a href="/" (click)="scroll.to('home', $event)">முகப்பு</a><span>/</span>
          <a routerLink="/news">செய்திகள்</a>
        </nav>
        @if (article(); as n) {
          <div class="np-layout">
          <article class="np-article">
            <header>
              <div class="np-meta"><span class="tag">{{ label(n.category) }}</span><span>{{ n.date | taDate }}</span>@if (n.updated) { <span>புதுப்பிக்கப்பட்டது: {{ n.updated | taDate }}</span> }@if (readers.ready()) { <span class="nv-eye" title="வாசகர்கள்"><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7-10-7-10-7z"/><circle cx="12" cy="12" r="3"/></svg>{{ readers.of(n.id) }}<span class="sr-only"> வாசகர்கள்</span></span> }</div>
              <h1>{{ n.title }}</h1>
              <div class="np-by">
                <span><b>{{ n.author }}</b></span>
                <div class="np-share">
                  <a class="np-icon np-wa" [href]="wa(n)" target="_blank" rel="noopener" aria-label="WhatsApp-இல் பகிர" title="WhatsApp-இல் பகிர">
                    <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2Zm0 18.2a8.2 8.2 0 0 1-4.2-1.1l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2Zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8-.2-.1-.4-.1-.6.1l-.8 1c-.1.2-.3.2-.5.1a6.7 6.7 0 0 1-3.4-2.9c-.3-.4.3-.4.7-1.3.1-.2 0-.3 0-.5l-.8-1.9c-.2-.5-.4-.4-.6-.4h-.5c-.2 0-.5.1-.7.3-.2.3-.9.9-.9 2.2s.9 2.6 1.1 2.8c.1.2 1.8 2.8 4.5 3.9 1.7.7 2.3.8 3.1.7.5-.1 1.5-.6 1.7-1.2.2-.6.2-1.1.2-1.2-.1-.2-.3-.2-.8-.5Z"/></svg>
                  </a>
                  <button type="button" class="np-icon" (click)="copy(n.id)" aria-label="இணைப்பை நகலெடு" title="இணைப்பை நகலெடு">
                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7l-1.7 1.7M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7l1.7-1.7"/></svg>
                  </button>
                </div>
              </div>
            </header>
            @if (n.video) { <video class="np-video" [src]="n.video" [poster]="n.image || null" controls playsinline preload="metadata"></video> }
            @else { <app-photo class="np-photo" [class.whole]="whole(n)" [src]="n.image" [alt]="n.title" [focus]="whole(n) ? undefined : n.focus" (shape)="upright.set($event < 1.3 ? n.image : '')" /> }
            <app-rich-text class="np-body" [text]="n.body" />
            @if (trustees().length) {
              <footer class="np-trust">
                <h2>ஆலய அறங்காவலர்கள்</h2>
                <ul>@for (t of trustees(); track t.id) { <li>{{ t.name }}</li> }</ul>
              </footer>
            }
            <app-reactions [article]="n.id" [title]="n.title" [category]="n.category" />
          </article>
          <aside class="np-side" aria-label="மேலும் செய்திகள்">
            @if (others().length) {
              <h2 class="np-more-h">மேலும் செய்திகள்</h2>
              <div class="np-more">
                @for (o of others(); track o.id) {
                  <a class="np-card" [routerLink]="['/news', o.id]">
                    @if (!o.image && o.video) { <video class="vthumb" [src]="o.video + '#t=1'" muted playsinline preload="metadata" tabindex="-1" aria-hidden="true"></video> } @else { <app-photo [src]="o.image" [alt]="o.title" [focus]="o.focus" /> }
                    <span><b>{{ o.title }}</b><small><em>{{ label(o.category) }}</em>{{ o.date | taDate }}</small></span>
                  </a>
                }
              </div>
            }
            <p class="np-back"><a class="btn btn-line" href="/" (click)="scroll.to('news', $event)">← அனைத்துச் செய்திகள்</a></p>
          </aside>
          </div>
        } @else {
          <p class="muted">இந்தச் செய்தி கிடைக்கவில்லை.</p>
        }
      </div>
    </main>
    <app-site-footer />`,
})
export class NewsPageComponent {
  protected readonly trustees = inject(ContentService).approvedTrustees;
  protected readonly label = ta;
  protected readonly scroll = inject(ScrollService);
  private readonly content = inject(ContentService);
  private readonly id = toSignal(inject(ActivatedRoute).paramMap.pipe(map(p => p.get('id'))), { initialValue: null });
  /** The picture found to be upright or square: a wide frame would show little but the face, so it keeps its own shape. */
  protected readonly upright = signal('');
  /** Unless the staff zoomed in on a part of it. */
  protected whole(n: NewsArticle): boolean { return this.upright() === n.image && (n.focus?.zoom ?? 1) <= 1; }
  protected readonly article = computed(() => this.content.news().find(n => n.id === this.id()) ?? null);
  protected readonly others = computed(() => this.content.news().filter(n => n.id !== this.id()).slice(0, 3));
  private readonly toast = inject(ToastService);
  protected readonly readers = inject(ReadersService);

  constructor() {
    const auth = inject(AuthService);
    // the temple's own staff checking an article are not readers
    const opened = computed(() => this.article()?.id);
    // by id, so news arriving again from the server is not counted as another opening
    effect(() => { const id = opened(); if (id) untracked(() => { if (!auth.session()) void this.readers.read(id); }); });
  }

  protected wa(n: NewsArticle): string { return whatsappLink(n.title, n.id); }
  protected copy(id: string): void {
    navigator.clipboard.writeText(newsLink(id)).then(() => this.toast.show('இணைப்பு நகலெடுக்கப்பட்டது'), () => this.toast.show(newsLink(id)));
  }
}
