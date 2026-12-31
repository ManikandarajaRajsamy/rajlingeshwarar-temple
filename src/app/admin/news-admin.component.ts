import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { AuthService } from '../core/auth.service';
import { ContentService } from '../core/content.service';
import { NewsArticle } from '../core/models';
import { ToastService } from '../core/ui.service';
import { todayIso } from '../core/utils';
import { FieldComponent } from '../shared/field.component';
import { ShortDatePipe } from '../shared/format.pipes';
import { ImageUploadComponent } from '../shared/image-upload.component';

/** News articles, written by the founder or the admin: a list, and one article at a time in a side editor. */
@Component({
  selector: 'app-news-admin',
  imports: [ReactiveFormsModule, FieldComponent, ImageUploadComponent, ShortDatePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="pagebar">
      <h2>News <span class="ta">செய்திகள்</span></h2>
      <button type="button" class="btn btn-maroon btn-sm" (click)="edit()">+ Write article</button>
    </div>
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
            @if (n.image) { <img [src]="n.image" alt="" /> } @else { <span>No picture</span> }
            @if (n.id === latest()) { <b>Latest</b> }
          </button>
          <div class="nw-text">
            <p class="nw-meta"><span>{{ n.category }}</span>{{ n.date | shortDate }}</p>
            <h3>{{ n.title }}</h3>
            <p class="nw-body">{{ n.body }}</p>
            <footer>
              <small>By {{ n.author }}</small>
              <button type="button" class="btn btn-line btn-sm" (click)="edit(n)">Edit</button>
              <button type="button" class="nw-del" [attr.aria-label]="'Delete ' + n.title" title="Delete" (click)="remove(n)">
                <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v5M14 11v5"/></svg>
              </button>
            </footer>
          </div>
        </article>
      } @empty { <p class="nw-none">No articles match.</p> }
    </div>

    @if (editing() !== null) {
      <div class="ev-shade"></div>
      <aside class="ev-drawer nw-drawer" role="dialog" aria-modal="true" [attr.aria-label]="(editing()?.id ? 'Edit' : 'Write') + ' article'" (keydown.escape)="close()">
        <header><h3>{{ editing()?.id ? 'Edit' : 'Write' }} article</h3><button type="button" aria-label="Close" (click)="close()">×</button></header>
        <form [formGroup]="form" (ngSubmit)="save()" novalidate>
          <div class="ev-fields">
            <div class="nw-pic"><app-image-upload [value]="image()" shape="wide" [maxSize]="800" label="Article picture" (changed)="image.set($event)" /></div>
            <app-field label="Headline" [control]="form.controls.title" [errors]="{ required: 'Required.', pattern: 'Required.' }"><input formControlName="title" /></app-field>
            <div class="ev-two">
              <app-field label="Category" [control]="form.controls.category" [errors]="{ required: 'Required.' }"><input formControlName="category" list="news-cats" /></app-field>
              <app-field label="Date" [control]="form.controls.date" [errors]="{ required: 'Required.' }"><input type="date" formControlName="date" /></app-field>
            </div>
            <datalist id="news-cats">@for (c of categories(); track c) { <option [value]="c"></option> }</datalist>
            <app-field label="Article" [control]="form.controls.body" [errors]="{ required: 'Required.', pattern: 'Required.' }"><textarea rows="10" formControlName="body"></textarea></app-field>
            <p class="nw-by">Posted by <b>{{ editing()?.author || me() }}</b></p>
          </div>
          <footer><button type="button" class="btn btn-line" (click)="close()">Cancel</button><button class="btn btn-maroon">{{ editing()?.id ? 'Save changes' : 'Publish article' }}</button></footer>
        </form>
      </aside>
    }`,
})
export class NewsAdminComponent {
  protected readonly content = inject(ContentService);
  private readonly auth = inject(AuthService);
  private readonly toast = inject(ToastService);
  private readonly fb = inject(NonNullableFormBuilder);
  protected readonly query = signal('');
  protected readonly category = signal('');
  protected readonly editing = signal<Partial<NewsArticle> | null>(null);
  protected readonly image = signal('');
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

  protected me(): string {
    if (!this.auth.isFounder()) return 'Temple Office';
    return this.content.trustees().find(t => /founder/i.test(t.designation))?.name ?? 'Founder';
  }
  protected edit(n?: NewsArticle): void {
    this.form.reset({ title: n?.title ?? '', category: n?.category ?? 'Temple News', date: n?.date ?? todayIso(), body: n?.body ?? '' });
    this.image.set(n?.image ?? '');
    this.editing.set(n ?? {});
  }
  protected close(): void {
    const changed = this.form.dirty || this.image() !== (this.editing()?.image ?? '');
    if (!changed) this.editing.set(null);
    else this.toast.ask('Close without saving this article?', 'Close', () => this.editing.set(null));
  }
  protected save(): void {
    if (this.form.invalid) { this.form.markAllAsTouched(); return; }
    const v = this.form.getRawValue(), old = this.editing()!;
    const article: NewsArticle = { id: old.id ?? `n${Date.now()}`, author: old.author || this.me(), image: this.image(), title: v.title.trim(), category: v.category.trim(), date: v.date, body: v.body.trim() };
    const list = this.content.news();
    this.content.saveNews(old.id ? list.map(n => n.id === old.id ? article : n) : [article, ...list]);
    this.editing.set(null);
    this.toast.show(old.id ? 'Article saved' : 'Article published');
  }
  protected remove(n: NewsArticle): void {
    this.toast.ask(`Delete “${n.title}”? It leaves the website at once.`, 'Delete', () => {
      this.content.saveNews(this.content.news().filter(x => x.id !== n.id));
      this.toast.show('Article deleted');
    });
  }
}
