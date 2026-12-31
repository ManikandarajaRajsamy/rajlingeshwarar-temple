import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { ContentService } from '../core/content.service';
import { SectionText, SiteContent } from '../core/models';
import { ToastService } from '../core/ui.service';
import { createSiteContent } from '../core/site-defaults';
import { ImageUploadComponent } from '../shared/image-upload.component';

type PartId = 'about' | 'trustees' | 'puja' | 'donors' | 'wishes' | 'events' | 'news' | 'contact' | 'footer';
type TextKey = 'about' | 'trustees' | 'puja' | 'donors' | 'wishes' | 'events' | 'news';

/** The sections of the public page, in the order visitors meet them, with the saved content each one edits. */
const PARTS: { id: PartId; label: string; hint: string; keys: (keyof SiteContent)[]; text?: TextKey; para?: boolean }[] = [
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
  imports: [ImageUploadComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="pagebar">
      <h2>Page text <span class="ta">பக்க உரை</span></h2>
      <a class="btn btn-line btn-sm" href="#/" target="_blank" rel="noopener">Open website ↗</a>
    </div>

    <div class="pt">
      <nav class="panel pt-nav" aria-label="Website sections">
        @for (p of parts; track p.id) {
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
              <div class="pt-gt"><h4>Highlights and button</h4><p>Points listed beside the introduction.</p></div>
              <div class="pt-gf">
            <label>Highlights <small>one per line</small><textarea rows="4" [value]="site().about.checks.join('\\n')" (input)="patchAbout({ checks: val($event).split('\\n') })"></textarea></label>
            <label class="pt-half">Button text<input [value]="site().about.button" (input)="patchAbout({ button: val($event) })" /></label>
              </div>
            </section>
            <section class="pt-group">
              <div class="pt-gt"><h4>Pictures</h4><p>Shown beside the text.</p></div>
              <div class="pt-gf">
            <div class="pt-images">
              @for (img of site().about.images; track $index) {
                <app-image-upload [value]="img" shape="wide" [maxSize]="900" [label]="'Picture ' + ($index + 1)" (changed)="setAboutImage($index, $event)" />
              }
            </div>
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
              <label>Festival name<input [value]="site().contact.festival" (input)="patchContact({ festival: val($event) })" /></label>
              <label>Greeting above it<input placeholder="HAPPY" [value]="site().contact.festivalWish" (input)="patchContact({ festivalWish: val($event) })" /></label>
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

        <button type="button" class="pt-restore" (click)="restore()">Restore the original wording of this section</button>
      </div>
    </div>

    <div class="pt-save" [class.dirty]="changed().size" role="status">
      <span>@if (changed().size) { <b>{{ changed().size }} {{ changed().size === 1 ? 'section has' : 'sections have' }} changes not saved yet.</b> They are lost if you leave this screen. } @else { Everything is saved. }</span>
      <button type="button" class="btn btn-line btn-sm" [disabled]="!changed().size" (click)="discard()">Discard</button>
      <button type="button" class="btn btn-maroon btn-sm" [disabled]="!changed().size" (click)="save()">Save changes</button>
    </div>`,
})
export class SiteAdminComponent {
  private readonly content = inject(ContentService);
  private readonly toast = inject(ToastService);
  protected readonly parts = PARTS;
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

  protected patchAbout(p: Partial<SiteContent['about']>): void { this.site.update(s => ({ ...s, about: { ...s.about, ...p } })); }
  protected setAboutImage(i: number, src: string): void { this.patchAbout({ images: this.site().about.images.map((x, j) => j === i ? src : x) }); }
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
