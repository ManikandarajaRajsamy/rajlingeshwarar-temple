import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { ContentService } from '../core/content.service';
import { GalleryItem, HeroSlide, POOJA_TYPES, PoojaType } from '../core/models';
import { ToastService } from '../core/ui.service';
import { ImageUploadComponent } from '../shared/image-upload.component';

/** Home page banner slides: titles, text and picture, one slide at a time with a preview. */
@Component({
  selector: 'app-hero-admin',
  imports: [ImageUploadComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="pagebar">
      <h2>Home banner <span class="ta">முகப்பு படங்கள்</span></h2>
      <a class="btn btn-line btn-sm" href="#/" target="_blank" rel="noopener">Open website ↗</a>
    </div>

    <div class="pt hb">
      <nav class="panel pt-nav hb-nav" aria-label="Slides">
        @for (s of rows(); track $index; let i = $index) {
          <button type="button" [class.on]="index() === i" [attr.aria-current]="index() === i ? 'page' : null" (click)="open.set(i)">
            @if (s.image) { <img [src]="s.image" alt="" /> } @else { <span class="hb-none"></span> }
            <span><b>Slide {{ i + 1 }}</b><small>{{ s.titleEn || s.titleTa || 'No title' }}</small></span>
          </button>
        }
        <button type="button" class="hb-add" (click)="add()">+ Add slide</button>
      </nav>

      @if (slide(); as s) {
        <div class="panel pt-main">
          <header class="hb-head">
            <div><h3>Slide {{ index() + 1 }} of {{ rows().length }}</h3><p>Slides play in this order on the home page.</p></div>
            <div class="hb-tools">
              <button type="button" class="btn btn-line btn-sm" [disabled]="index() === 0" (click)="move(-1)">↑ Move earlier</button>
              <button type="button" class="btn btn-line btn-sm" [disabled]="index() === rows().length - 1" (click)="move(1)">↓ Move later</button>
              <button type="button" class="btn btn-line btn-sm hb-del" [disabled]="rows().length === 1" (click)="remove()">Delete</button>
            </div>
          </header>

          <div class="hb-preview" aria-label="Preview of the home page">
            <div class="hb-words"><b class="ta">{{ s.titleTa }}</b><strong>{{ s.titleEn }}</strong><span>{{ s.text }}</span></div>
            <div class="hb-frame" [class.drag]="s.image" [attr.tabindex]="s.image ? 0 : null" [attr.aria-label]="s.image ? 'Picture position: drag, or use the arrow keys' : null"
              (pointerdown)="grab($event)" (pointermove)="pull($event)" (pointerup)="release($event)" (pointercancel)="release($event)" (keydown)="nudge($event)" (wheel)="wheel($event)">
              @if (s.image) {
                <img [src]="s.image" alt="" draggable="false" [style.object-position]="(s.x ?? 50) + '% ' + (s.y ?? 50) + '%'" [style.transform-origin]="(s.x ?? 50) + '% ' + (s.y ?? 50) + '%'" [style.transform]="'scale(' + 1.06 * (s.zoom ?? 1) + ')'" />
                <em>✥ Drag to move · scroll or pinch to zoom</em>
                <div class="hb-zoom" (pointerdown)="$event.stopPropagation()" (keydown)="$event.stopPropagation()">
                  <button type="button" aria-label="Zoom out" [disabled]="(s.zoom ?? 1) <= 1" (click)="zoom(-0.1)">−</button>
                  <span>{{ percent(s) }}%</span>
                  <button type="button" aria-label="Zoom in" [disabled]="(s.zoom ?? 1) >= 2" (click)="zoom(0.1)">+</button>
                  <button type="button" class="hb-reset" (click)="set({ x: undefined, y: undefined, zoom: undefined })">Reset</button>
                </div>
              } @else { <p>No picture</p> }
            </div>
          </div>

          <section class="pt-group">
            <div class="pt-gt"><h4>Picture</h4><p>A wide photo works best. Drag it in the preview above to choose what shows.</p></div>
            <div class="pt-gf hb-upload"><app-image-upload [value]="s.image" shape="wide" [maxSize]="1400" label="Banner image" (changed)="set({ image: $event, x: undefined, y: undefined, zoom: undefined })" /></div>
          </section>
          <section class="pt-group">
            <div class="pt-gt"><h4>Words</h4><p>Shown beside the picture.</p></div>
            <div class="pt-gf">
              <label>Title · தமிழ்<input [value]="s.titleTa" (input)="set({ titleTa: val($event) })" /></label>
              <label>Title · English<input [value]="s.titleEn" (input)="set({ titleEn: val($event) })" /></label>
              <label>Text<textarea rows="3" [value]="s.text" (input)="set({ text: val($event) })"></textarea></label>
            </div>
          </section>
        </div>
      } @else {
        <div class="panel pt-main"><p class="muted">No slides. The home page needs at least one.</p></div>
      }
    </div>

    <div class="pt-save" [class.dirty]="dirty()" role="status">
      <span>@if (dirty()) { <b>Changes not saved yet.</b> They are lost if you leave this screen. } @else { Everything is saved. }</span>
      <button type="button" class="btn btn-line btn-sm" [disabled]="!dirty()" (click)="discard()">Discard</button>
      <button type="button" class="btn btn-maroon btn-sm" [disabled]="!dirty()" (click)="save()">Save changes</button>
    </div>`,
})
export class HeroAdminComponent {
  private readonly content = inject(ContentService);
  private readonly toast = inject(ToastService);
  protected readonly rows = signal<HeroSlide[]>(this.content.hero().map(s => ({ ...s })));
  protected readonly open = signal(0);
  protected readonly index = computed(() => Math.min(this.open(), this.rows().length - 1));
  protected readonly slide = computed(() => this.rows()[this.index()]);
  protected readonly dirty = computed(() => JSON.stringify(this.rows()) !== JSON.stringify(this.content.hero()));
  protected val = (e: Event) => (e.target as HTMLInputElement).value;
  protected set(patch: Partial<HeroSlide>): void { this.rows.update(r => r.map((x, j) => j === this.index() ? { ...x, ...patch } : x)); }
  protected drag: { px: number; py: number; x: number; y: number; spareX: number; spareY: number } | null = null;
  protected percent = (s: HeroSlide) => Math.round((s.zoom ?? 1) * 100);
  protected grab(e: PointerEvent): void {
    const s = this.slide(), frame = e.currentTarget as HTMLElement, img = frame.querySelector('img');
    if (!s?.image || !img) return;
    e.preventDefault();
    frame.setPointerCapture(e.pointerId);
    this.fingers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (this.fingers.size > 1) { this.drag = null; this.pinch = { gap: this.gap(), zoom: s.zoom ?? 1 }; return; }
    // how many pixels of the picture are hidden in each direction: that is how far it can travel
    const cover = Math.max(frame.clientWidth / img.naturalWidth, frame.clientHeight / img.naturalHeight) * 1.06 * (s.zoom ?? 1);
    this.drag = { px: e.clientX, py: e.clientY, x: s.x ?? 50, y: s.y ?? 50, spareX: img.naturalWidth * cover - frame.clientWidth, spareY: img.naturalHeight * cover - frame.clientHeight };
  }
  /** The picture follows the pointer, so the shown point moves the other way. */
  protected pull(e: PointerEvent): void {
    if (this.fingers.has(e.pointerId)) this.fingers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (this.pinch) { this.zoomTo(this.pinch.zoom * this.gap() / this.pinch.gap); return; }
    const d = this.drag;
    if (!d) return;
    this.set({ x: this.clamp(d.x - (e.clientX - d.px) / Math.max(1, d.spareX) * 100), y: this.clamp(d.y - (e.clientY - d.py) / Math.max(1, d.spareY) * 100) });
  }
  protected nudge(e: KeyboardEvent): void {
    const s = this.slide(), by = ({ ArrowLeft: [5, 0], ArrowRight: [-5, 0], ArrowUp: [0, 5], ArrowDown: [0, -5] } as Record<string, number[]>)[e.key];
    if (!s?.image || !by) return;
    e.preventDefault();
    this.set({ x: this.clamp((s.x ?? 50) + by[0]), y: this.clamp((s.y ?? 50) + by[1]) });
  }
  private readonly fingers = new Map<number, { x: number; y: number }>();
  private pinch: { gap: number; zoom: number } | null = null;
  private gap(): number {
    const [a, b] = [...this.fingers.values()];
    return Math.max(1, Math.hypot(a.x - b.x, a.y - b.y));
  }
  protected release(e: PointerEvent): void {
    this.fingers.delete(e.pointerId);
    this.drag = this.pinch = null;
  }
  protected wheel(e: WheelEvent): void {
    if (!this.slide()?.image) return;
    e.preventDefault(); // the page stays still while the picture zooms
    this.zoom(e.deltaY < 0 ? 0.05 : -0.05);
  }
  protected zoom(by: number): void { this.zoomTo((this.slide()?.zoom ?? 1) + by); }
  private zoomTo(value: number): void { this.set({ zoom: Math.round(Math.min(2, Math.max(1, value)) * 100) / 100 }); }
  private clamp = (v: number) => Math.round(Math.min(100, Math.max(0, v)));
  protected add(): void {
    this.rows.update(r => [...r, { titleTa: '', titleEn: 'New slide', text: '', image: '' }]);
    this.open.set(this.rows().length - 1);
  }
  protected move(by: 1 | -1): void {
    const list = [...this.rows()], i = this.index();
    [list[i], list[i + by]] = [list[i + by], list[i]];
    this.rows.set(list);
    this.open.set(i + by);
  }
  protected remove(): void {
    const i = this.index();
    this.toast.ask(`Delete slide ${i + 1}? It leaves the website when you save.`, 'Delete', () => this.rows.update(r => r.filter((_, j) => j !== i)));
  }
  protected discard(): void {
    this.toast.ask('Discard all changes that are not saved?', 'Discard', () => this.rows.set(this.content.hero().map(s => ({ ...s }))));
  }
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
