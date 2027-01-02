import { ChangeDetectionStrategy, Component, OnInit, inject, input, output, signal } from '@angular/core';
import { AuthService } from '../core/auth.service';
import { ContentService } from '../core/content.service';
import { NewsArticle } from '../core/models';
import { ToastService } from '../core/ui.service';
import { ShortDatePipe } from '../shared/format.pipes';

import { stickerOf } from '../core/stickers';

interface Comment { id: string; name: string; body: string; hidden: boolean; at: string; number?: number | null; }

/** The comments on one article: hide one from the website, delete it, or close comments for the whole article. */
@Component({
  selector: 'app-comments-drawer',
  imports: [ShortDatePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="ev-shade" (click)="closed.emit()"></div>
    <aside class="ev-drawer cm" role="dialog" aria-modal="true" aria-label="Comments" (keydown.escape)="closed.emit()">
      <header><h3>Comments</h3><button type="button" aria-label="Close" (click)="closed.emit()">×</button></header>
      <div class="cm-body">
        <p class="cm-title">{{ article().title }}</p>
        <label class="cm-switch"><span><b>Show comments on this article</b><small>Off: visitors see none and cannot add any.</small></span>
          <input type="checkbox" role="switch" [checked]="!article().commentsOff" (change)="open($any($event.target).checked)" /></label>
        <ul>
          @for (c of list(); track c.id) {
            <li [class.off]="c.hidden">
              <p><b>{{ c.name }}</b>@if (c.number) { <span title="This visitor's number on the Visitors page">Visitor {{ c.number }}</span> }<time>{{ c.at.slice(0, 10) | shortDate }}</time>@if (c.hidden) { <em>Hidden</em> }</p>
              @if (sticker(c.body); as s) { <img class="cm-sticker" [src]="s.src" [alt]="s.name" [title]="s.name" /> } @else { <p class="cm-text">{{ c.body }}</p> }
              <div><button type="button" (click)="hide(c)">{{ c.hidden ? 'Show on website' : 'Hide' }}</button><button type="button" class="del" (click)="remove(c)">Delete</button></div>
            </li>
          } @empty { <li class="cm-none">{{ loading() ? 'Loading…' : 'No comments yet.' }}</li> }
        </ul>
      </div>
    </aside>`,
})
export class CommentsDrawerComponent implements OnInit {
  protected readonly sticker = stickerOf;
  private readonly auth = inject(AuthService);
  private readonly content = inject(ContentService);
  private readonly toast = inject(ToastService);
  readonly article = input.required<NewsArticle>();
  readonly closed = output<void>();
  /** Something was added or removed, so the counts on the cards are out of date. */
  readonly changed = output<void>();
  protected readonly list = signal<Comment[]>([]);
  protected readonly loading = signal(true);

  ngOnInit(): void { void this.load(); }

  private async load(): Promise<void> {
    try { this.list.set(await this.auth.request<Comment[]>('GET', `/news/${encodeURIComponent(this.article().id)}/comments`)); }
    catch (error) { this.toast.show((error as Error).message); }
    this.loading.set(false);
  }

  protected open(show: boolean): void {
    const id = this.article().id;
    this.content.saveNews(this.content.news().map(n => n.id === id ? { ...n, commentsOff: show ? undefined : true } : n));
    this.toast.show(show ? 'Comments shown' : 'Comments closed for this article');
  }

  protected hide(c: Comment): void { void this.act('PUT', c.id, { hidden: !c.hidden }); }

  protected remove(c: Comment): void {
    this.toast.ask(`Delete the comment by ${c.name}?`, 'Delete', () => void this.act('DELETE', c.id));
  }

  private async act(method: string, id: string, body?: unknown): Promise<void> {
    try { await this.auth.request(method, `/news/comments/${encodeURIComponent(id)}`, body); }
    catch (error) { this.toast.show((error as Error).message); }
    await this.load();
    this.changed.emit();
  }
}
