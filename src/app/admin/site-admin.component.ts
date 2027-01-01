import { TopbarDirective } from '../shared/topbar.directive';
import { PreviewService } from '../core/preview';
import { SECTIONS, sectionOrder } from '../core/sections';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { FocusPickerComponent } from '../shared/focus-picker.component';
import { aboutFocus, aboutPictures } from '../core/about';
import { ContentService } from '../core/content.service';
import { Focus, SectionText, SiteContent } from '../core/models';
import { ToastService } from '../core/ui.service';
import { createSiteContent, NOTICE_DEFAULTS } from '../core/site-defaults';
import { ImageUploadComponent } from '../shared/image-upload.component';

type PartId = 'order' | 'notices' | 'about' | 'trustees' | 'puja' | 'donors' | 'wishes' | 'events' | 'news' | 'contact' | 'footer';
type TextKey = 'about' | 'trustees' | 'puja' | 'donors' | 'wishes' | 'events' | 'news';

/** The sections of the public page, in the order visitors meet them, with the saved content each one edits. */
const PARTS: { id: PartId; label: string; hint: string; keys: (keyof SiteContent)[]; text?: TextKey; para?: boolean }[] = [
  { id: 'order', label: 'Section order', hint: 'Drag sections into place. The website and its top menu follow this order.', keys: ['order'] },
  { id: 'notices', label: 'News & Wishes', hint: 'The latest news and donor wishes on the home page.', keys: ['notices'] },
  { id: 'about', label: 'About the temple', hint: 'Heading, introduction, highlights and pictures.', keys: ['about'], text: 'about', para: true },
  { id: 'trustees', label: 'Founder president', hint: 'Heading and message. The name and designation are edited under Trustees.', keys: ['trustees'], text: 'trustees', para: true },
  { id: 'puja', label: 'Pooja rates', hint: 'Section heading and the price list.', keys: ['puja', 'rates'], text: 'puja' },
  { id: 'donors', label: 'Donors', hint: 'Heading above the donor wall. Donors are added under Donors.', keys: ['donors'], text: 'donors', para: true },
  { id: 'wishes', label: 'Wishes', hint: 'Birthday and anniversary greetings section.', keys: ['wishes'], text: 'wishes', para: true },
  { id: 'events', label: 'Events', hint: 'Heading above the calendar. Poojas are added under Events.', keys: ['events'], text: 'events' },
  { id: 'news', label: 'News', hint: 'Heading above the news. Articles are added under News.', keys: ['news'], text: 'news' },
  { id: 'contact', label: 'Connect with us', hint: 'Contact form, phone and newsletter.', keys: ['contact', 'help'] },
  { id: 'footer', label: 'Footer', hint: 'Copyright line and social media links.', keys: ['footer'] },
];

/** Every fixed heading, paragraph, button and picture on the public page – nothing there is hard-coded. */
@Component({
  selector: 'app-site-admin',
  imports: [FocusPickerComponent, TopbarDirective, ImageUploadComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="pagebar">
      <h2>Page text <span class="ta">பக்க உரை</span></h2>
      <a class="btn btn-line btn-sm" href="/" target="_blank" rel="noopener">Open website ↗</a>
    </div>

    <div class="pt">
      <nav class="panel pt-nav" aria-label="Website sections">
        @for (p of parts(); track p.id) {
          <button type="button" [class.on]="open() === p.id" [attr.aria-current]="open() === p.id ? 'page' : null" (click)="open.set(p.id)">
            {{ p.label }}@if (changed().has(p.id)) { <i title="Not saved yet"></i> }
          </button>
        }
      </nav>

      <div class="panel pt-main">
        <header><h3>{{ part().label }}</h3><p>{{ part().hint }}</p></header>

        @if (part().text; as k) {
          <section class="pt-group">
              <div class="pt-gt"><h4>Headings</h4><p>Shown above the section, in both languages.</p></div>
              <div class="pt-gf">
          <div class="pt-pair">
            <label>Small heading · தமிழ்<input [value]="sec(k).kickerTa" (input)="setSec(k, { kickerTa: val($event) })" /></label>
            <label>Small heading · English<input [value]="sec(k).kicker" (input)="setSec(k, { kicker: val($event) })" /></label>
            <label>Main title · தமிழ்<input [value]="sec(k).titleTa" (input)="setSec(k, { titleTa: val($event) })" /></label>
            <label>Main title · English<input [value]="sec(k).title" (input)="setSec(k, { title: val($event) })" /></label>
          </div>
              </div>
            </section>
          @if (part().para) {
          <section class="pt-group">
              <div class="pt-gt"><h4>Introduction</h4><p>The short text under the title.</p></div>
              <div class="pt-gf">
                <label>Paragraph<textarea rows="3" [value]="sec(k).text" (input)="setSec(k, { text: val($event) })"></textarea></label>
              </div>
            </section>
          }
        }

        @switch (open()) {
          @case ('order') {
            <ol class="so">
              @for (id of order(); track id; let i = $index) {
                <li [class.held]="held() === id" (pointerdown)="grab($event, id)"><button type="button" class="so-grip" [attr.aria-label]="'Reorder ' + sectionName(id) + ', place ' + (i + 1) + '. Use the up and down arrow keys.'" title="Drag to reorder" (keydown)="nudge($event, id)"></button><b>{{ i + 1 }}</b><span>{{ sectionName(id) }}</span></li>
              }
            </ol>
            <p class="pt-tip">The banner always stays first and the footer last.</p>
          }
          @case ('notices') {
            <div class="nws">
              <label class="nws-row nws-main">
                <span><b>Show on the home page</b><small>Turn it off to hide the list from the website.</small></span>
                <input type="checkbox" role="switch" [checked]="notices().show" (change)="patchNotices({ show: checked($event) })" />
              </label>
              <fieldset [disabled]="!notices().show">
                <legend>What it lists</legend>
                @for (n of noticeNumbers; track n.key) {
                  <div class="nws-row">
                    <span><b>{{ n.title }}</b><small>{{ n.hint }}</small></span>
                    <div class="nws-step">
                      <button type="button" [attr.aria-label]="'Less: ' + n.title" [disabled]="notices()[n.key] <= 1" (click)="step(n.key, -1, n.max)">−</button>
                      <input type="number" min="1" [max]="n.max" [attr.aria-label]="n.title" [value]="notices()[n.key]" (change)="setNumber($event, n.key, n.max)" />
                      <button type="button" [attr.aria-label]="'More: ' + n.title" [disabled]="notices()[n.key] >= n.max" (click)="step(n.key, 1, n.max)">+</button>
                    </div>
                    <em>{{ n.unit }}</em>
                  </div>
                }
              </fieldset>
            </div>
          }
          @case ('trustees') {
            @if (founder(); as f) {
              <section class="pt-group">
                <div class="pt-gt"><h4>Founder photo</h4><p>Large portrait on the website. A picture with the background removed looks best.</p></div>
                <div class="pt-gf">
                  <div class="pt-images pt-founder">
                    <app-image-upload [value]="founderPhoto()" shape="wide" [maxSize]="900" [label]="'Photo of ' + f.name" (changed)="founderPhoto.set($event)" />
                  </div>
                  <p class="pt-who">{{ f.name }} · {{ f.designation }}</p>
                </div>
              </section>
            }
          }
          @case ('about') {
            <section class="pt-group">
              <div class="pt-gt"><h4>Template</h4><p>How the cards are laid out. Use Preview to see it with your pictures.</p></div>
              <div class="pt-gf">
                <div class="tpl" role="radiogroup" aria-label="Template">
                  @for (l of layouts; track l.id) {
                    <label [class.on]="aboutLayout() === l.id">
                      <input type="radio" name="about-layout" [value]="l.id" [checked]="aboutLayout() === l.id" (change)="patchAbout({ layout: l.id })" />
                      <span [class]="'tpl-art tpl-' + l.id" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i></span>
                      <b>{{ l.name }}</b><small>{{ l.hint }}</small>
                    </label>
                  }
                </div>
                @if (aboutLayout() !== 'feature') { <label class="pt-half">Button text<input [value]="site().about.button" (input)="patchAbout({ button: val($event) })" /></label> }
              </div>
            </section>
            @if (aboutLayout() === 'feature') { <section class="pt-group">
              <div class="pt-gt"><h4>Main card</h4><p>The large card. Leave a box empty to use the words from Temple &amp; timings.</p></div>
              <div class="pt-gf">
                <div class="abc abc-main">
                  <div class="abc-pic">
                    @if (aboutImages()[0]) { <app-focus-picker [src]="aboutImages()[0]" [value]="aboutFocus()[0]" [ratio]="1.45" label="Main picture" (changed)="setFocus(0, $event)" /> }
                    <app-image-upload [value]="aboutImages()[0]" shape="wide" [maxSize]="900" label="Main picture" (changed)="setAboutImage(0, $event)" />
                  </div>
                </div>
                <div class="pt-pair">
                  <label>Title · தமிழ்<input [value]="site().about.cardTitleTa ?? ''" [placeholder]="temple().nameTa" (input)="patchAbout({ cardTitleTa: val($event) })" /></label>
                  <label>Title · English<input [value]="site().about.cardTitle ?? ''" [placeholder]="temple().nameEn" (input)="patchAbout({ cardTitle: val($event) })" /></label>
                  <label>Place<input [value]="site().about.cardPlace ?? ''" [placeholder]="temple().location" (input)="patchAbout({ cardPlace: val($event) })" /></label>
                  <label>Button text<input [value]="site().about.button" (input)="patchAbout({ button: val($event) })" /></label>
                </div>
              </div>
            </section> }
            <section class="pt-group">
              <div class="pt-gt"><h4>Highlight cards</h4><p>Each card has its own words and the picture that shows them.</p></div>
              <div class="pt-gf">
                <ol class="abc">
                  @for (c of site().about.checks; track $index) {
                    <li>
                      <div class="abc-pic" [class.pic-circle]="aboutLayout() === 'circles'">
                        @if (aboutImages()[$index + 1]) { <app-focus-picker [src]="aboutImages()[$index + 1]" [value]="aboutFocus()[$index + 1]" [ratio]="cardRatio()" [label]="'Picture for card ' + ($index + 1)" (changed)="setFocus($index + 1, $event)" /> }
                        <app-image-upload [value]="aboutImages()[$index + 1]" shape="wide" [maxSize]="900" [label]="'Picture for card ' + ($index + 1)" (changed)="setAboutImage($index + 1, $event)" />
                      </div>
                      <label>Card {{ $index + 1 }}<input [value]="c" (input)="setCheck($index, val($event))" /></label>
                      <label>Details <small>optional</small><textarea rows="3" [value]="site().about.details?.[$index] ?? ''" (input)="setDetail($index, val($event))"></textarea></label>
                      <button type="button" class="abc-del" [attr.aria-label]="'Remove card ' + ($index + 1)" (click)="removeCheck($index)">Remove card</button>
                    </li>
                  }
                </ol>
                <button type="button" class="btn btn-line btn-sm abc-add" (click)="addCheck()">+ Add card</button>
              </div>
            </section>
          }
          @case ('puja') {
            <section class="pt-group">
              <div class="pt-gt"><h4>List title and note</h4><p>Shown above and below the prices.</p></div>
              <div class="pt-gf">
                <div class="pt-pair">
                  <label>List title · தமிழ்<input [value]="site().rates.titleTa" (input)="patchRates({ titleTa: val($event) })" /></label>
                  <label>List title · English<input [value]="site().rates.title" (input)="patchRates({ title: val($event) })" /></label>
                </div>
                <label>Note under the list<input [value]="site().rates.note" (input)="patchRates({ note: val($event) })" /></label>
              </div>
            </section>
            <section class="pt-prices">
              <header><h4>Price list <em>{{ site().rates.items.length }}</em></h4><button type="button" class="btn btn-maroon btn-sm" (click)="addRate()">+ Add pooja</button></header>
              <div class="pt-table">
                <div class="pt-rate head" aria-hidden="true"><span>#</span><span>Pooja · தமிழ்</span><span>Pooja · English</span><span>Price</span><span>Order</span></div>
                @for (r of site().rates.items; track $index; let i = $index, first = $first, last = $last) {
                  <div class="pt-rate">
                    <b>{{ i + 1 }}</b>
                    <textarea rows="1" aria-label="Pooja name in Tamil" [value]="r.nameTa" (keydown.enter)="$event.preventDefault()" (input)="setRate(i, { nameTa: val($event) })"></textarea>
                    <textarea rows="1" aria-label="Pooja name in English" [value]="r.nameEn" (keydown.enter)="$event.preventDefault()" (input)="setRate(i, { nameEn: val($event) })"></textarea>
                    <span class="pt-price"><i aria-hidden="true">₹</i><input aria-label="Price in rupees" type="number" min="0" placeholder="—" [value]="r.price ?? ''" (input)="setRate(i, { price: val($event) === '' ? null : +val($event) })" /></span>
                    <span class="pt-acts">
                      <button type="button" [disabled]="first" [attr.aria-label]="'Move ' + r.nameEn + ' up'" title="Move up" (click)="moveRate(i, -1)">↑</button>
                      <button type="button" [disabled]="last" [attr.aria-label]="'Move ' + r.nameEn + ' down'" title="Move down" (click)="moveRate(i, 1)">↓</button>
                      <button type="button" class="del" [attr.aria-label]="'Remove ' + r.nameEn" title="Remove" (click)="removeRate(i)">×</button>
                    </span>
                  </div>
                }
              </div>
              <p class="pt-tip">Leave the price empty to show the pooja without one.</p>
            </section>
          }
          @case ('contact') {
            <section class="pt-group">
              <div class="pt-gt"><h4>Contact form</h4><p>What visitors see and where messages go.</p></div>
              <div class="pt-gf">
            <div class="pt-pair">
              <label>Title · தமிழ்<input [value]="site().contact.titleTa" (input)="patchContact({ titleTa: val($event) })" /></label>
              <label>Title · English<input [value]="site().contact.title" (input)="patchContact({ title: val($event) })" /></label>
              <label>Button text<input [value]="site().contact.button" (input)="patchContact({ button: val($event) })" /></label>
              <label>WhatsApp number that receives messages<input type="tel" placeholder="+91 99424 21611" [value]="site().contact.whatsapp ?? ''" (input)="patchContact({ whatsapp: val($event) })" /></label>
            </div>
              </div>
            </section>
            <section class="pt-group">
              <div class="pt-gt"><h4>Background</h4><p>Picture behind the form.</p></div>
              <div class="pt-gf">
                <div class="pt-images">
              <app-image-upload [value]="site().contact.image" shape="wide" [maxSize]="1400" label="Background picture" (changed)="patchContact({ image: $event })" />
                </div>
              </div>
            </section>
            <section class="pt-group">
              <div class="pt-gt"><h4>Phone and newsletter</h4><p>The panel beside the form.</p></div>
              <div class="pt-gf">
            <div class="pt-pair">
              <label>Title · தமிழ்<input [value]="site().help.titleTa" (input)="setHelp({ titleTa: val($event) })" /></label>
              <label>Title · English<input [value]="site().help.title" (input)="setHelp({ title: val($event) })" /></label>
              <label>Note under the phone number<input [value]="site().help.phoneNote" (input)="setHelp({ phoneNote: val($event) })" /></label>
              <label>Newsletter label<input [value]="site().help.newsletterLabel" (input)="setHelp({ newsletterLabel: val($event) })" /></label>
            </div>
              </div>
            </section>
          }
          @case ('footer') {
            <section class="pt-group">
              <div class="pt-gt"><h4>Copyright</h4><p>The last line of the page.</p></div>
              <div class="pt-gf">
            <label>Copyright line<input [value]="site().footer.copyright" (input)="patchFooter({ copyright: val($event) })" /></label>
              </div>
            </section>
            <section class="pt-group">
              <div class="pt-gt"><h4>Social media</h4><p>An empty link hides the icon.</p></div>
              <div class="pt-gf">
            @for (s of site().footer.socials; track s.name) {
              <label>{{ s.name }}<input type="url" placeholder="https://" [value]="s.url" (input)="setSocial($index, val($event))" /></label>
            }
              </div>
            </section>
          }
        }

        <button type="button" class="pt-restore" (click)="restore()">Restore the original {{ open() === 'order' ? 'order' : open() === 'notices' ? 'settings' : 'wording of this section' }}</button>
      </div>
    </div>

    <div appTopbar class="pt-save" [class.dirty]="changed().size" role="status">
      <span>@if (changed().size) { <b>{{ changed().size }} unsaved {{ changed().size === 1 ? "section" : "sections" }}</b> <i>Preview, then save. Leaving this screen loses them.</i> } @else { Everything is saved. }</span>
      <button type="button" class="btn btn-line btn-sm act-cancel" title="Discard changes" [disabled]="!changed().size" (click)="discard()">Discard changes</button>
      <button type="button" class="btn btn-line btn-sm pv-btn" title="Preview" (click)="openPreview()">Preview</button>
      <button type="button" class="btn btn-maroon btn-sm act-save" title="Save changes" [disabled]="!changed().size" (click)="save()">Save changes</button>
    </div>`,
})
export class SiteAdminComponent {
  private readonly content = inject(ContentService);
  private readonly toast = inject(ToastService);
  protected readonly open = signal<PartId>('about');
  protected readonly part = computed(() => PARTS.find(p => p.id === this.open())!);
  protected readonly site = signal<SiteContent>(structuredClone(this.content.site()));
  /** The same trustee the website shows in the founder section. */
  protected readonly founder = computed(() => this.content.approvedTrustees().find(t => /president|தலைவர்/i.test(t.designation)) ?? null);
  protected readonly founderPhoto = signal(this.founder()?.photo ?? '');
  /** Sections whose draft differs from what is saved. */
  protected readonly changed = computed(() => {
    const draft = this.site(), saved = this.content.site();
    const photoChanged = this.founderPhoto() !== (this.founder()?.photo ?? '');
    return new Set(PARTS.filter(p => (p.id === 'trustees' && photoChanged) || p.keys.some(k => JSON.stringify(draft[k]) !== JSON.stringify(saved[k]))).map(p => p.id));
  });

  protected val = (e: Event) => (e.target as HTMLInputElement).value;
  protected sec(k: TextKey): SectionText { return this.site()[k]; }
  protected setSec(k: TextKey, patch: Partial<SectionText>): void { this.site.update(s => ({ ...s, [k]: { ...s[k], ...patch } })); }

  protected readonly order = computed(() => sectionOrder(this.site().order));
  protected sectionName = (id: string) => SECTIONS.find(s => s.id === id)?.label ?? id;
  private moveSection(id: string, to: number): void {
    const order: string[] = this.order().filter(x => x !== id);
    order.splice(Math.max(0, Math.min(to, order.length)), 0, id);
    if (order.join() !== this.order().join()) this.site.update(s => ({ ...s, order }));
  }

  protected readonly held = signal('');
  /** Dragging, with a mouse or a finger: the list re-arranges under the pointer. A finger drags by the grip, so the rest of the row still scrolls the page. */
  protected grab(e: PointerEvent, id: string): void {
    if (e.button !== 0 || (e.pointerType !== 'mouse' && !(e.target as HTMLElement).closest('.so-grip'))) return;
    const list = (e.currentTarget as HTMLElement).parentElement!;
    e.preventDefault();
    this.held.set(id);
    const done = new AbortController(), signal_ = done.signal;
    addEventListener('pointermove', m => {
      // its place is the number of other rows whose middle is above the pointer
      const others = [...list.children].filter(row => !row.classList.contains('held'));
      this.moveSection(id, others.filter(row => { const r = row.getBoundingClientRect(); return r.top + r.height / 2 < m.clientY; }).length);
      const edge = m.clientY < 90 ? -12 : m.clientY > innerHeight - 60 ? 12 : 0;
      if (edge) scrollBy(0, edge);
    }, { signal: signal_ });
    for (const end of ['pointerup', 'pointercancel', 'blur']) addEventListener(end, () => { done.abort(); this.held.set(''); }, { signal: signal_ });
  }

  protected nudge(e: KeyboardEvent, id: string): void {
    const by = e.key === 'ArrowUp' ? -1 : e.key === 'ArrowDown' ? 1 : 0;
    if (!by) return;
    e.preventDefault();
    const grip = e.target as HTMLElement;
    this.moveSection(id, (this.order() as string[]).indexOf(id) + by);
    setTimeout(() => grip.focus());
  }
  /** The list on the left follows the page: the general parts first, then the sections in their order. */
  protected readonly parts = computed(() => {
    const order = this.order();
    const place = (id: PartId) => id === 'order' ? -3 : id === 'footer' ? 99 : order.indexOf(id);
    return [...PARTS].sort((a, b) => place(a.id) - place(b.id));
  });

  private readonly previews = inject(PreviewService);
  protected openPreview(): void {
    const id = this.open(), founder = this.founder(), photo = this.founderPhoto();
    const section = id === 'order' || (id === 'notices' && this.order()[0] === 'notices') ? 'home' : id;
    const patch = { site: this.site(), ...(founder && photo !== (founder.photo ?? '') && { trustees: this.content.trustees().map(t => t.id === founder.id ? { ...t, photo } : t) }) };
    if (!this.previews.open({ patch, section, dirty: this.changed().size > 0, save: () => this.save() }))
      this.toast.show('These pictures are too large to preview. Save, then open the website.');
  }

  protected readonly noticeNumbers = [
    { key: 'newsDays', title: 'News', hint: 'Articles published in the past', unit: 'days', max: 365 },
    { key: 'wishDays', title: 'Wishes', hint: 'Birthdays and anniversaries of listed donors, coming in the next', unit: 'days', max: 365 },
    { key: 'rows', title: 'List length', hint: 'Shown of each before "Show all"', unit: 'rows', max: 10 },
  ] as const;
  protected checked(e: Event): boolean { return (e.target as HTMLInputElement).checked; }
  protected step(key: 'newsDays' | 'wishDays' | 'rows', by: 1 | -1, max: number): void { this.patchNotices({ [key]: Math.max(1, Math.min(max, this.notices()[key] + by)) }); }
  protected notices() { return { ...NOTICE_DEFAULTS, ...this.site().notices }; }
  protected patchNotices(p: Partial<NonNullable<SiteContent['notices']>>): void { this.site.update(s => ({ ...s, notices: { ...this.notices(), ...p } })); }
  /** A whole number from 1 to `max`; anything else goes back to the default. */
  protected setNumber(e: Event, key: 'newsDays' | 'wishDays' | 'rows', max: number): void {
    const input = e.target as HTMLInputElement, n = Math.round(Number(input.value));
    const value = n >= 1 ? Math.min(n, max) : NOTICE_DEFAULTS[key];
    input.value = String(value);
    this.patchNotices({ [key]: value });
  }

  protected patchAbout(p: Partial<SiteContent['about']>): void { this.site.update(s => ({ ...s, about: { ...s.about, ...p } })); }
  protected readonly aboutImages = computed(() => aboutPictures(this.site().about));
  /** A new picture starts uncut. */
  protected setAboutImage(i: number, src: string): void { this.patchAbout({ images: this.aboutImages().map((x, j) => j === i ? src : x), focus: this.savedFocus().map((x, j) => j === i ? null : x) }); }
  protected readonly temple = inject(ContentService).temple;
  protected readonly aboutFocus = computed(() => aboutFocus(this.site().about));
  protected setFocus(i: number, focus: Focus): void { this.patchAbout({ images: this.aboutImages(), focus: this.savedFocus().map((x, j) => j === i ? focus : x) }); }
  private savedFocus(): (Focus | null)[] { return this.aboutImages().map((_, i) => this.site().about.focus?.[i] ?? null); }
  /** The frame a card's picture has in the chosen template (width ÷ height). */
  protected readonly cardRatio = computed(() => ({ feature: 2, grid: 1.65, rows: 1.5, slider: 1.55, mosaic: 1.5, circles: 1, spotlight: 1.6, timeline: 1.7 })[this.aboutLayout()]);
  protected setCheck(i: number, text: string): void { this.patchAbout({ checks: this.site().about.checks.map((x, j) => j === i ? text : x), images: this.aboutImages() }); }
  protected addCheck(): void { this.patchAbout({ checks: [...this.site().about.checks, ''], images: [...this.aboutImages(), ''], focus: [...this.savedFocus(), null], details: [...this.aboutDetails(), ''] }); }
  /** A card takes its picture and details with it. */
  protected removeCheck(i: number): void { this.patchAbout({ checks: this.site().about.checks.filter((_, j) => j !== i), images: this.aboutImages().filter((_, j) => j !== i + 1), focus: this.savedFocus().filter((_, j) => j !== i + 1), details: this.aboutDetails().filter((_, j) => j !== i) }); }
  private aboutDetails(): string[] { return this.site().about.checks.map((_, i) => this.site().about.details?.[i] ?? ''); }
  protected setDetail(i: number, text: string): void { this.patchAbout({ details: this.aboutDetails().map((x, j) => j === i ? text : x) }); }
  protected readonly aboutLayout = computed(() => this.site().about.layout ?? 'feature');
  protected readonly layouts = [
    { id: 'feature', name: 'Main card + cards', hint: 'One large card beside small ones' },
    { id: 'grid', name: 'Photo grid', hint: 'Equal cards, three in a row' },
    { id: 'rows', name: 'Story', hint: 'Picture beside words, best for long details' },
    { id: 'slider', name: 'Slider', hint: 'One line that scrolls, best for many pictures' },
    { id: 'mosaic', name: 'Mosaic', hint: 'Large photos with the words on them' },
    { id: 'circles', name: 'Circles', hint: 'Round pictures, light and simple' },
    { id: 'spotlight', name: 'Spotlight', hint: 'Pick a title, see it large' },
    { id: 'timeline', name: 'Timeline', hint: 'Numbered steps down a line' },
  ] as const;
  protected setHelp(p: Partial<SiteContent['help']>): void { this.site.update(s => ({ ...s, help: { ...s.help, ...p } })); }
  protected patchContact(p: Partial<SiteContent['contact']>): void { this.site.update(s => ({ ...s, contact: { ...s.contact, ...p } })); }
  protected patchFooter(p: Partial<SiteContent['footer']>): void { this.site.update(s => ({ ...s, footer: { ...s.footer, ...p } })); }
  protected setSocial(i: number, url: string): void { this.patchFooter({ socials: this.site().footer.socials.map((x, j) => j === i ? { ...x, url } : x) }); }

  protected patchRates(p: Partial<Omit<SiteContent['rates'], 'items'>>): void { this.site.update(s => ({ ...s, rates: { ...s.rates, ...p } })); }
  protected setRate(i: number, p: Partial<SiteContent['rates']['items'][number]>): void {
    this.site.update(s => ({ ...s, rates: { ...s.rates, items: s.rates.items.map((r, j) => j === i ? { ...r, ...p } : r) } }));
  }
  protected addRate(): void { this.site.update(s => ({ ...s, rates: { ...s.rates, items: [...s.rates.items, { nameTa: '', nameEn: 'New pooja', price: null }] } })); }
  protected moveRate(i: number, by: 1 | -1): void {
    const items = [...this.site().rates.items];
    [items[i], items[i + by]] = [items[i + by], items[i]];
    this.site.update(s => ({ ...s, rates: { ...s.rates, items } }));
  }
  protected removeRate(i: number): void { this.site.update(s => ({ ...s, rates: { ...s.rates, items: s.rates.items.filter((_, j) => j !== i) } })); }

  protected save(): void {
    // empty lines are kept while typing and dropped here
    this.patchAbout({ checks: this.site().about.checks.map(c => c.trim()).filter(Boolean) });
    this.content.saveSite(this.site());
    const founder = this.founder();
    if (founder && this.founderPhoto() !== (founder.photo ?? '')) this.content.saveTrustee({ ...founder, photo: this.founderPhoto() });
    this.toast.show('Page text saved');
  }
  protected discard(): void {
    this.toast.ask('Discard all changes that are not saved?', 'Discard', () => {
      this.site.set(structuredClone(this.content.site()));
      this.founderPhoto.set(this.founder()?.photo ?? '');
    });
  }
  /** Puts the starting wording back into the open section; nothing changes on the website until saved. */
  protected restore(): void {
    const part = this.part();
    this.toast.ask(`Put back the original wording of “${part.label}”?`, 'Put back', () => {
      const original = createSiteContent();
      this.site.update(s => ({ ...s, ...Object.fromEntries(part.keys.map(k => [k, original[k]])) }));
    });
  }
}
