import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { ContentService } from '../core/content.service';
import { GalleryItem, HeroSlide, NewsArticle, POOJA_TYPES, PoojaType } from '../core/models';
import { ToastService } from '../core/ui.service';
import { ImageUploadComponent } from '../shared/image-upload.component';

/** Home page banner slides: titles, text and picture. */
@Component({
  selector: 'app-hero-admin',
  imports: [ImageUploadComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <h2><span class="ta">முகப்பு படங்கள்</span>Home banner</h2>
    <div class="panel">
      <div class="tools"><button type="button" class="btn btn-red btn-sm" (click)="add()">+ Add slide</button><button type="button" class="btn btn-maroon btn-sm" (click)="save()">Save changes</button></div>
      <div class="rowgrid">
      @for (s of rows(); track $index) {
        <div class="rowcard">
          <div class="rowcard-head"><b>Slide {{ $index + 1 }}</b><button type="button" class="btn btn-line btn-sm" (click)="remove($index)">Delete</button></div>
          <div class="rowcard-body">
            <app-image-upload [value]="s.image" shape="wide" [maxSize]="1400" label="Banner image" (changed)="set($index, { image: $event })" />
            <div class="rowcard-fields">
              <div class="f"><label>Title (Tamil)</label><input [value]="s.titleTa" (input)="set($index, { titleTa: val($event) })" /></div>
              <div class="f"><label>Title (English)</label><input [value]="s.titleEn" (input)="set($index, { titleEn: val($event) })" /></div>
              <div class="f"><label>Text</label><textarea rows="2" [value]="s.text" (input)="set($index, { text: val($event) })"></textarea></div>
            </div>
          </div>
        </div>
      } @empty { <p class="muted">No slides. The home page needs at least one.</p> }
      </div>
    </div>`,
})
export class HeroAdminComponent {
  private readonly content = inject(ContentService);
  private readonly toast = inject(ToastService);
  protected readonly rows = signal<HeroSlide[]>(this.content.hero().map(s => ({ ...s })));
  protected val = (e: Event) => (e.target as HTMLInputElement).value;
  protected set(i: number, patch: Partial<HeroSlide>): void { this.rows.update(r => r.map((x, j) => j === i ? { ...x, ...patch } : x)); }
  protected add(): void { this.rows.update(r => [...r, { titleTa: '', titleEn: 'New slide', text: '', image: '' }]); }
  protected remove(i: number): void { this.rows.update(r => r.filter((_, j) => j !== i)); }
  protected save(): void {
    if (!this.rows().length) { this.toast.show('Keep at least one slide'); return; }
    this.content.saveHero(this.rows()); this.toast.show('Home banner saved');
  }
}

/** Puja gallery: picture, title and category for each item. */
@Component({
  selector: 'app-gallery-admin',
  imports: [ImageUploadComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <h2><span class="ta">பூஜை படங்கள்</span>Puja gallery</h2>
    <div class="panel">
      <div class="tools"><button type="button" class="btn btn-red btn-sm" (click)="add()">+ Add picture</button><button type="button" class="btn btn-maroon btn-sm" (click)="save()">Save changes</button></div>
      <div class="rowgrid">
      @for (g of rows(); track g.id) {
        <div class="rowcard">
          <div class="rowcard-head"><b>{{ g.title || 'New picture' }}</b><button type="button" class="btn btn-line btn-sm" (click)="remove(g.id)">Delete</button></div>
          <div class="rowcard-body">
            <app-image-upload [value]="g.image" shape="wide" [maxSize]="900" label="Gallery image" (changed)="set(g.id, { image: $event })" />
            <div class="rowcard-fields">
              <div class="f"><label>Title</label><input [value]="g.title" (input)="set(g.id, { title: val($event) })" /></div>
              <div class="f"><label>Category</label>
                <select [value]="g.category" (change)="set(g.id, { category: $any($event.target).value })">
                  @for (t of types; track t) { <option [selected]="t === g.category">{{ t }}</option> }
                </select></div>
            </div>
          </div>
        </div>
      } @empty { <p class="muted">No pictures yet.</p> }
      </div>
    </div>`,
})
export class GalleryAdminComponent {
  private readonly content = inject(ContentService);
  private readonly toast = inject(ToastService);
  protected readonly types: readonly PoojaType[] = POOJA_TYPES;
  protected readonly rows = signal<GalleryItem[]>(this.content.gallery().map(g => ({ ...g })));
  private seq = this.rows().length + 1000;
  protected val = (e: Event) => (e.target as HTMLInputElement).value;
  protected set(id: string, patch: Partial<GalleryItem>): void { this.rows.update(r => r.map(x => x.id === id ? { ...x, ...patch } : x)); }
  protected add(): void { this.rows.update(r => [{ id: `g${++this.seq}`, title: '', category: 'Daily Pooja', image: '' }, ...r]); }
  protected remove(id: string): void { this.rows.update(r => r.filter(x => x.id !== id)); }
  protected save(): void { this.content.saveGallery(this.rows()); this.toast.show('Gallery saved'); }
}

/** News articles: picture, headline, details and text. */
@Component({
  selector: 'app-news-admin',
  imports: [ImageUploadComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <h2><span class="ta">செய்திகள்</span>News</h2>
    <div class="panel">
      <div class="tools"><button type="button" class="btn btn-red btn-sm" (click)="add()">+ Add article</button><button type="button" class="btn btn-maroon btn-sm" (click)="save()">Save changes</button></div>
      <div class="rowgrid">
      @for (n of rows(); track n.id) {
        <div class="rowcard">
          <div class="rowcard-head"><b>{{ n.title || 'New article' }}</b><button type="button" class="btn btn-line btn-sm" (click)="remove(n.id)">Delete</button></div>
          <div class="rowcard-body">
            <app-image-upload [value]="n.image" shape="wide" [maxSize]="800" label="Article image" (changed)="set(n.id, { image: $event })" />
            <div class="rowcard-fields">
              <div class="f"><label>Headline</label><input [value]="n.title" (input)="set(n.id, { title: val($event) })" /></div>
              <div class="row2">
                <div class="f"><label>Category</label><input [value]="n.category" (input)="set(n.id, { category: val($event) })" /></div>
                <div class="f"><label>Date</label><input type="date" [value]="n.date" (input)="set(n.id, { date: val($event) })" /></div>
              </div>
              <div class="f"><label>Author</label><input [value]="n.author" (input)="set(n.id, { author: val($event) })" /></div>
              <div class="f"><label>Article text</label><textarea rows="3" [value]="n.body" (input)="set(n.id, { body: val($event) })"></textarea></div>
            </div>
          </div>
        </div>
      } @empty { <p class="muted">No articles yet.</p> }
      </div>
    </div>`,
})
export class NewsAdminComponent {
  private readonly content = inject(ContentService);
  private readonly toast = inject(ToastService);
  protected readonly rows = signal<NewsArticle[]>(this.content.news().map(n => ({ ...n })));
  private seq = this.rows().length + 1000;
  protected val = (e: Event) => (e.target as HTMLInputElement).value;
  protected set(id: string, patch: Partial<NewsArticle>): void { this.rows.update(r => r.map(x => x.id === id ? { ...x, ...patch } : x)); }
  protected add(): void { this.rows.update(r => [{ id: `n${++this.seq}`, category: 'Temple News', date: new Date().toISOString().slice(0, 10), title: '', author: '', body: '', image: '' }, ...r]); }
  protected remove(id: string): void { this.rows.update(r => r.filter(x => x.id !== id)); }
  protected save(): void { this.content.saveNews(this.rows()); this.toast.show('News saved'); }
}
