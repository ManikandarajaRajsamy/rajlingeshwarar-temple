import { AutoArticlesComponent } from './auto-articles.component';
import { CommentsDrawerComponent } from './comments-drawer.component';
import { PreviewService } from '../core/preview';
import { ChangeDetectionStrategy, Component, ElementRef, computed, inject, signal, viewChild } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MAX_VIDEO_MB, serverMode } from '../core/api';
import { AuthService } from '../core/auth.service';
import { ContentService } from '../core/content.service';
import { ReadersService } from '../core/readers';
import { Focus, NewsArticle } from '../core/models';
import { newsLink, whatsappLink } from '../core/share';
import { ToastService } from '../core/ui.service';
import { focusStyle, todayIso } from '../core/utils';
import { FieldComponent } from '../shared/field.component';
import { ShortDatePipe } from '../shared/format.pipes';
import { ImageUploadComponent } from '../shared/image-upload.component';

/** What the player is showing now, as a picture. Empty if it has nothing to show yet. */
function frameOf(video: HTMLVideoElement): string {
  if (!video.videoWidth || video.readyState < 2) return '';
  const canvas = document.createElement('canvas'), scale = Math.min(1, 800 / video.videoWidth);
  canvas.width = Math.round(video.videoWidth * scale);
  canvas.height = Math.round(video.videoHeight * scale);
  canvas.getContext('2d')!.drawImage(video, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL('image/jpeg', 0.8);
}

/** News articles, written by the founder or the admin: a list, and one article at a time in a side editor. */
@Component({
  selector: 'app-news-admin',
  imports: [CommentsDrawerComponent, ReactiveFormsModule, FieldComponent, ImageUploadComponent, ShortDatePipe, AutoArticlesComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="pagebar">
      <h2>News <span class="ta">செய்திகள்</span></h2>
      <button type="button" class="btn btn-maroon btn-sm" (click)="edit()">+ Write article</button>
    </div>
    <app-auto-articles (opened)="edit($event)" />
    <div class="nw-bar">
      <label class="nw-search">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/></svg>
        <input type="search" aria-label="Search articles" placeholder="Search headline or text" #q (input)="query.set(q.value)" />
      </label>
      <div class="nw-cats" role="group" aria-label="Category">
        <button type="button" [class.on]="!category()" [attr.aria-pressed]="!category()" (click)="category.set('')">All <em>{{ content.news().length }}</em></button>
        @for (c of categories(); track c) { <button type="button" [class.on]="category() === c" [attr.aria-pressed]="category() === c" (click)="category.set(c)">{{ c }} <em>{{ count(c) }}</em></button> }
      </div>
    </div>
    <div class="nw-grid">
      @for (n of rows(); track n.id) {
        <article>
          <button type="button" class="nw-img" [attr.aria-label]="'Edit ' + n.title" (click)="edit(n)">
            @if (n.image) { <img [src]="n.image" alt="" [style]="at(n.focus)" /> } @else if (n.video) { <video class="vthumb" [src]="n.video + '#t=1'" muted playsinline preload="metadata" tabindex="-1" aria-hidden="true"></video> } @else { <span>No picture</span> }
            @if (n.id === latest()) { <b>Latest</b> }
            @if (n.video) { <i class="nw-play" aria-label="Has a video">▶</i> }
          </button>
          <div class="nw-text">
            <p class="nw-meta"><span>{{ n.category }}</span><time>{{ n.date | shortDate }}</time></p>
            <h3>{{ n.title }}</h3>
            <p class="nw-body">{{ n.body }}</p>
            <footer>
              <small>By {{ n.author }}</small>
              @if (canVideo) {
                <span class="nw-stats">
                <em title="Unique readers: different phones and browsers that opened it"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7-10-7-10-7z"/><circle cx="12" cy="12" r="3"/></svg>{{ readers.counts(n.id).readers }}<i class="sr-only"> unique readers</i></em>
                <em title="Repeat views: times those readers opened it again"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M17 2l4 4-4 4M3 11V9a3 3 0 0 1 3-3h15M7 22l-4-4 4-4M21 13v2a3 3 0 0 1-3 3H3"/></svg>{{ readers.counts(n.id).repeats }}<i class="sr-only"> repeat views</i></em>
                <em title="Likes"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" aria-hidden="true"><path d="M12 20s-8-4.7-8-10.5A4.5 4.5 0 0 1 12 7a4.5 4.5 0 0 1 8 2.5C20 15.3 12 20 12 20z"/></svg>{{ reactions()[n.id]?.likes ?? 0 }}<i class="sr-only"> likes</i></em>
                </span>
              }
              <div class="nw-acts">
                @if (canVideo) {
                  <button type="button" class="cm-btn" (click)="commenting.set(n.id)" [attr.aria-label]="'Comments on ' + n.title" title="Comments"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12a8 8 0 0 1-11.5 7.2L4 20l1-4.5A8 8 0 1 1 21 12z"/></svg>@if (reactions()[n.id]?.comments; as count) { <i>{{ count }}</i> }</button>
                }
                <a [href]="'/news/' + n.id" target="_blank" rel="noopener" [attr.aria-label]="'View ' + n.title" title="View on website"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7-10-7-10-7z"/><circle cx="12" cy="12" r="3"/></svg></a>
                <a class="wa" [href]="wa(n)" target="_blank" rel="noopener" [attr.aria-label]="'Share on WhatsApp: ' + n.title" title="Share on WhatsApp"><svg width="17" height="17" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2Zm0 18.2a8.2 8.2 0 0 1-4.2-1.1l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2Zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8-.2-.1-.4-.1-.6.1l-.8 1c-.1.2-.3.2-.5.1a6.7 6.7 0 0 1-3.4-2.9c-.3-.4.3-.4.7-1.3.1-.2 0-.3 0-.5l-.8-1.9c-.2-.5-.4-.4-.6-.4h-.5c-.2 0-.5.1-.7.3-.2.3-.9.9-.9 2.2s.9 2.6 1.1 2.8c.1.2 1.8 2.8 4.5 3.9 1.7.7 2.3.8 3.1.7.5-.1 1.5-.6 1.7-1.2.2-.6.2-1.1.2-1.2-.1-.2-.3-.2-.8-.5Z"/></svg></a>
                <button type="button" (click)="copy(n)" [attr.aria-label]="'Copy link: ' + n.title" title="Copy link"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7l-1.7 1.7M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7l1.7-1.7"/></svg></button>
                <button type="button" (click)="edit(n)" [attr.aria-label]="'Edit article: ' + n.title" title="Edit"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 20h4L19 9l-4-4L4 16zM13.5 6.5l4 4"/></svg></button>
                <button type="button" class="del" [attr.aria-label]="'Delete ' + n.title" title="Delete" (click)="remove(n)"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v5M14 11v5"/></svg></button>
              </div>
            </footer>
          </div>
        </article>
      } @empty { <p class="nw-none">No articles match.</p> }
    </div>

    @if (commented(); as n) { <app-comments-drawer [article]="n" (closed)="commenting.set('')" (changed)="loadReactions()" /> }

    @if (editing() !== null) {
      <div class="ev-shade"></div>
      <aside class="ev-drawer nw-drawer" role="dialog" aria-modal="true" [attr.aria-label]="(editing()?.id ? 'Edit' : 'Write') + ' article'" (keydown.escape)="close()">
        <header><h3>{{ editing()?.id ? 'Edit' : 'Write' }} article</h3><button type="button" aria-label="Close" (click)="close()">×</button></header>
        <form [formGroup]="form" (ngSubmit)="save()" novalidate>
          <div class="ev-fields">
            <div class="nw-pic"><app-image-upload [value]="image()" shape="wide" [maxSize]="800" label="Article picture" [adjust]="true" [ratio]="1.78" (changed)="image.set($event); focus.set(undefined)" [focus]="focus()" (focusChanged)="focus.set($event)" /></div>
            <div class="nw-video">
              <span class="nw-video-h">Video (what was done today)</span>
              @if (!canVideo) { <p>Videos need the temple server.</p> }
              @else if (progress() !== null) {
                <progress max="100" [value]="progress()"></progress>
                <p aria-live="polite">Uploading… {{ progress() }}% <button type="button" (click)="stopUpload()">Stop</button></p>
              } @else {
                @if (video()) { <video #player crossorigin="anonymous" [src]="video() + '#t=1'" controls playsinline preload="auto" (loadeddata)="cover(player)" (seeked)="cover(player)"></video> }
                <div class="nw-video-acts">
                  <label class="btn btn-line btn-sm">{{ video() ? 'Change video' : 'Add video' }}<input type="file" accept="video/mp4,video/webm,video/quicktime" (change)="pickVideo($event)" /></label>
                  @if (video()) {
                    <button type="button" class="btn btn-line btn-sm" (click)="useFrame()">Use this frame as picture</button>
                    <button type="button" class="btn btn-line btn-sm" (click)="video.set('')">Remove video</button>
                  }
                </div>
                <p>MP4 plays everywhere. Up to {{ maxMb }} MB.</p>
              }
            </div>
            <app-field label="Headline" [control]="form.controls.title" [errors]="{ required: 'Required.', pattern: 'Required.' }"><input formControlName="title" /></app-field>
            <div class="ev-two">
              <app-field label="Category" [control]="form.controls.category" [errors]="{ required: 'Required.' }"><input formControlName="category" list="news-cats" /></app-field>
              <app-field label="Date" [control]="form.controls.date" [errors]="{ required: 'Required.' }"><input type="date" formControlName="date" /></app-field>
            </div>
            <datalist id="news-cats">@for (c of categories(); track c) { <option [value]="c"></option> }</datalist>
            <app-field label="Article" [control]="form.controls.body" [errors]="{ required: 'Required.', pattern: 'Required.' }"><textarea rows="10" formControlName="body"></textarea></app-field>
            <p class="nw-by">Shown on the website as typed. Blank line: new paragraph. Start a line with <b>-</b> for a bullet, or <b>1.</b> for a numbered list.</p>
            <p class="nw-by">Posted by <b>{{ editing()?.author || me() }}</b></p>
          </div>
          <footer><button type="button" class="btn btn-line" (click)="close()">Cancel</button><button type="button" class="btn btn-line pv-btn" [disabled]="progress() !== null" (click)="openPreview()">Preview</button><button class="btn btn-maroon" [disabled]="progress() !== null">{{ editing()?.id ? 'Save changes' : 'Publish article' }}</button></footer>
        </form>
      </aside>
    }`,
})
export class NewsAdminComponent {
  protected readonly readers = inject(ReadersService);
  private readonly freshReaders = void this.readers.loadCounts();
  protected readonly content = inject(ContentService);
  private readonly auth = inject(AuthService);
  private readonly toast = inject(ToastService);
  private readonly fb = inject(NonNullableFormBuilder);
  protected readonly query = signal('');
  protected readonly reactions = signal<Record<string, { likes: number; comments: number }>>({});
  private readonly freshReactions = void this.loadReactions();
  /** The article whose comments are open. */
  protected readonly commenting = signal('');
  protected readonly commented = computed(() => this.content.news().find(n => n.id === this.commenting()) ?? null);
  protected readonly category = signal('');
  protected readonly editing = signal<Partial<NewsArticle> | null>(null);
  protected readonly image = signal('');
  protected readonly focus = signal<Focus | undefined>(undefined);
  protected readonly video = signal('');
  /** Percent sent, or null when no video is on its way. */
  protected readonly progress = signal<number | null>(null);
  protected readonly canVideo = serverMode();
  protected readonly maxMb = MAX_VIDEO_MB;
  private upload?: AbortController;
  private readonly player = viewChild<ElementRef<HTMLVideoElement>>('player');
  protected readonly categories = computed(() => [...new Set(this.content.news().map(n => n.category).filter(Boolean))].sort());
  protected count = (c: string) => this.content.news().filter(n => n.category === c).length;
  protected readonly latest = computed(() => [...this.content.news()].sort((a, b) => b.date.localeCompare(a.date))[0]?.id);
  protected readonly rows = computed(() => {
    const q = this.query().trim().toLowerCase();
    return this.content.news()
      .filter(n => (!this.category() || n.category === this.category()) && (!q || `${n.title} ${n.body}`.toLowerCase().includes(q)))
      .sort((a, b) => b.date.localeCompare(a.date));
  });
  protected readonly form = this.fb.group({
    title: ['', [Validators.required, Validators.pattern(/\S/)]], category: ['', Validators.required],
    date: ['', Validators.required], body: ['', [Validators.required, Validators.pattern(/\S/)]],
  });

  protected readonly at = focusStyle;

  protected async loadReactions(): Promise<void> {
    if (!serverMode()) return;
    try { this.reactions.set(await this.auth.request('GET', '/news/reactions')); } catch { /* shown as zero */ }
  }

  protected me(): string {
    if (!this.auth.isFounder()) return 'Temple Office';
    return this.content.trustees().find(t => /founder/i.test(t.designation))?.name ?? 'Founder';
  }
  protected edit(n?: NewsArticle): void {
    this.form.reset({ title: n?.title ?? '', category: n?.category ?? 'Temple News', date: n?.date ?? todayIso(), body: n?.body ?? '' });
    this.image.set(n?.image ?? '');
    this.focus.set(n?.focus);
    this.video.set(n?.video ?? '');
    this.stopUpload();
    this.editing.set(n ?? {});
  }
  protected close(): void {
    const changed = this.form.dirty || this.image() !== (this.editing()?.image ?? '') || this.focus() !== this.editing()?.focus
      || this.video() !== (this.editing()?.video ?? '') || this.progress() !== null;
    if (!changed) this.editing.set(null);
    else this.toast.ask('Close without saving this article?', 'Close', () => { this.stopUpload(); this.editing.set(null); });
  }
  protected async pickVideo(event: Event): Promise<void> {
    const input = event.target as HTMLInputElement, file = input.files?.[0];
    input.value = '';
    if (!file) return;
    if (file.size > MAX_VIDEO_MB * 1024 * 1024) { this.toast.show(`That video is larger than ${MAX_VIDEO_MB} MB. Send a shorter one.`); return; }
    const upload = this.upload = new AbortController();
    this.progress.set(0);
    try {
      const url = await this.auth.uploadVideo(file, p => this.progress.set(p), upload.signal);
      if (!upload.signal.aborted) this.video.set(url);
    } catch (error) {
      if (!upload.signal.aborted) this.toast.show((error as Error).message);
    } finally {
      if (this.upload === upload) this.progress.set(null);
    }
  }
  /** An article with no picture takes one from its video: the news card and the WhatsApp preview need it. */
  protected cover(player: HTMLVideoElement): void {
    if (!this.image()) this.image.set(frameOf(player));
  }
  protected useFrame(): void {
    const player = this.player()?.nativeElement, picture = player ? frameOf(player) : '';
    if (picture) { this.image.set(picture); this.focus.set(undefined); }
    else this.toast.show('The video is not ready yet. Play it for a moment, then try again.');
  }
  protected stopUpload(): void {
    this.upload?.abort();
    this.upload = undefined;
    this.progress.set(null);
  }
  protected wa(n: NewsArticle): string { return whatsappLink(n.title, n.id); }
  protected copy(n: NewsArticle): void {
    navigator.clipboard.writeText(newsLink(n.id)).then(() => this.toast.show('Link copied'), () => this.toast.show(newsLink(n.id)));
  }
  private readonly previews = inject(PreviewService);
  /** The article as it would be saved; a new one gets its id here. */
  private draft(id = this.editing()?.id ?? `n${Date.now()}`): NewsArticle {
    const v = this.form.getRawValue(), old = this.editing()!;
    return { id, author: old.author || this.me(), image: this.image(), ...(this.focus() ? { focus: this.focus() } : {}), title: v.title.trim(), category: v.category.trim(), date: v.date, body: v.body.trim(), ...(this.video() ? { video: this.video() } : {}), ...(old.updated ? { updated: old.updated } : {}), ...(old.commentsOff ? { commentsOff: true } : {}) };
  }
  protected openPreview(): void {
    if (this.form.invalid) { this.form.markAllAsTouched(); return; }
    const article = this.draft(), list = this.content.news();
    const news = this.editing()?.id ? list.map(n => n.id === article.id ? article : n) : [article, ...list];
    if (!this.previews.open({ patch: { news }, path: `news/${article.id}`, dirty: true, save: () => this.save() }))
      this.toast.show('This article is too large to preview. Publish it, then open the website.');
  }
  protected save(): void {
    if (this.progress() !== null) return;
    if (this.form.invalid) { this.form.markAllAsTouched(); return; }
    const old = this.editing()!;
    const article = this.draft();
    const list = this.content.news();
    this.content.saveNews(old.id ? list.map(n => n.id === old.id ? article : n) : [article, ...list]);
    this.editing.set(null);
    this.toast.show(old.id ? 'Article saved' : 'Article published');
  }
  protected remove(n: NewsArticle): void {
    this.toast.ask(`Delete “${n.title}”? It leaves the website at once.`, 'Delete', () => {
      this.content.removeArticle(n.id);
      this.toast.show('Article deleted');
    });
  }
}
