import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { ContentService } from '../core/content.service';
import { SectionText, ServiceCard, SiteContent } from '../core/models';
import { ToastService } from '../core/ui.service';
import { createSiteContent } from '../core/site-defaults';
import { ImageUploadComponent } from '../shared/image-upload.component';

type TextKey = 'about' | 'services' | 'donors' | 'trustees' | 'events' | 'puja' | 'help' | 'news';

const TARGETS = [
  { id: 'home', label: 'Home banner' }, { id: 'about', label: 'About the temple' }, { id: 'services', label: 'Services' },
  { id: 'donors', label: 'Donors' }, { id: 'trustees', label: 'Founder president' }, { id: 'events', label: 'Events & calendar' },
  { id: 'puja', label: 'Puja gallery' }, { id: 'help', label: 'Help / newsletter' }, { id: 'contact', label: 'Connect with us' }, { id: 'news', label: 'News' },
];

/** Every fixed heading, paragraph, button and picture on the public page – nothing there is hard-coded. */
@Component({
  selector: 'app-site-admin',
  imports: [ImageUploadComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <h2><span class="ta">பக்க உரை</span>Page text</h2>
    <p class="muted">Edit the headings, paragraphs, buttons and pictures of each section of the public website. Banner slides, gallery, news, events, donors and trustees have their own screens.</p>
    <div class="tools">
      <button type="button" class="btn btn-red btn-sm" (click)="save()">Save all changes</button>
      <button type="button" class="btn btn-line btn-sm" (click)="reset()">Restore original wording</button>
    </div>

    <div class="rowgrid">
      @for (s of sections; track s.key) {
        <div class="rowcard">
          <div class="rowcard-head"><b>{{ s.label }}</b></div>
          <div class="rowcard-fields">
            <div class="line-row">
              <input placeholder="Small heading (Tamil)" [value]="sec(s.key).kickerTa" (input)="setSec(s.key, { kickerTa: val($event) })" />
              <input placeholder="Small heading (English)" [value]="sec(s.key).kicker" (input)="setSec(s.key, { kicker: val($event) })" />
            </div>
            <div class="line-row">
              <input placeholder="Title (Tamil)" [value]="sec(s.key).titleTa" (input)="setSec(s.key, { titleTa: val($event) })" />
              <input placeholder="Title (English)" [value]="sec(s.key).title" (input)="setSec(s.key, { title: val($event) })" />
            </div>
            @if (s.hasText) { <textarea rows="2" placeholder="Paragraph (optional)" [value]="sec(s.key).text" (input)="setSec(s.key, { text: val($event) })"></textarea> }

            @if (s.key === 'about') {
              <label class="block-label">Highlights (one per line)</label>
              <textarea rows="4" [value]="site().about.checks.join('\n')" (input)="setChecks(val($event))"></textarea>
              <div class="line-row"><input placeholder="Button text" [value]="site().about.button" (input)="patchAbout({ button: val($event) })" /></div>
              <div class="imgrow">
                @for (img of site().about.images; track $index) {
                  <app-image-upload [value]="img" shape="wide" [maxSize]="900" [label]="'Picture ' + ($index + 1)" (changed)="setAboutImage($index, $event)" />
                }
              </div>
            }
            @if (s.key === 'services') {
              @for (c of site().services.cards; track $index) {
                <div class="rowcard"><div class="rowcard-head"><b>Card {{ $index + 1 }}</b><button type="button" class="btn btn-line btn-sm" (click)="removeCard($index)">Delete</button></div>
                  <div class="rowcard-fields">
                    <div class="line-row">
                      <input placeholder="Title (Tamil)" [value]="c.titleTa" (input)="setCard($index, { titleTa: val($event) })" />
                      <input placeholder="Title (English)" [value]="c.title" (input)="setCard($index, { title: val($event) })" />
                    </div>
                    <textarea rows="2" placeholder="Text" [value]="c.text" (input)="setCard($index, { text: val($event) })"></textarea>
                    <div class="line-row">
                      <select (change)="setCard($index, { target: val($event) })">@for (t of targets; track t.id) { <option [value]="t.id" [selected]="t.id === c.target">Opens: {{ t.label }}</option> }</select>
                      <label class="block-label"><input type="checkbox" [checked]="!!c.highlight" (change)="setCard($index, { highlight: chk($event) })" /> Highlight card</label>
                    </div>
                  </div>
                </div>
              }
              <div class="tools"><button type="button" class="btn btn-line btn-sm" (click)="addCard()">+ Add card</button></div>
            }
            @if (s.key === 'help') {
              <div class="line-row">
                <input placeholder="Note under the phone number" [value]="site().help.phoneNote" (input)="patchHelp({ phoneNote: val($event) })" />
                <input placeholder="Newsletter label" [value]="site().help.newsletterLabel" (input)="patchHelp({ newsletterLabel: val($event) })" />
              </div>
            }
          </div>
        </div>
      }

      <div class="rowcard">
        <div class="rowcard-head"><b>Pooja calendar</b></div>
        <div class="rowcard-fields">
          <div class="line-row">
            <input placeholder="Title (Tamil)" [value]="site().calendar.titleTa" (input)="patchCal({ titleTa: val($event) })" />
            <input placeholder="Title (English)" [value]="site().calendar.title" (input)="patchCal({ title: val($event) })" />
          </div>
          <input placeholder="Every-day poojas, e.g. Kalasanthi 6:00 AM · Uchikala 12:00 PM" [value]="site().calendar.dailyNote" (input)="patchCal({ dailyNote: val($event) })" />
        </div>
      </div>

      <div class="rowcard">
        <div class="rowcard-head"><b>Connect with us (contact form)</b></div>
        <div class="rowcard-body">
          <app-image-upload [value]="site().contact.image" shape="wide" [maxSize]="1400" label="Background picture" (changed)="patchContact({ image: $event })" />
          <div class="rowcard-fields">
            <div class="line-row">
              <input placeholder="Title (Tamil)" [value]="site().contact.titleTa" (input)="patchContact({ titleTa: val($event) })" />
              <input placeholder="Title (English)" [value]="site().contact.title" (input)="patchContact({ title: val($event) })" />
            </div>
            <div class="line-row">
              <input placeholder="Button text" [value]="site().contact.button" (input)="patchContact({ button: val($event) })" />
              <input placeholder="Festival name (right side)" [value]="site().contact.festival" (input)="patchContact({ festival: val($event) })" />
              <input placeholder="Greeting (e.g. HAPPY)" [value]="site().contact.festivalWish" (input)="patchContact({ festivalWish: val($event) })" />
            </div>
          </div>
        </div>
      </div>

      <div class="rowcard">
        <div class="rowcard-head"><b>Footer</b></div>
        <div class="rowcard-fields">
          <input placeholder="Copyright line" [value]="site().footer.copyright" (input)="patchFooter({ copyright: val($event) })" />
          @for (s of site().footer.socials; track s.name) {
            <div class="line-row">
              <span class="muted">{{ s.name }}</span>
              <input placeholder="Link, e.g. https://facebook.com/yourpage (empty = hidden)" [value]="s.url" (input)="setSocial($index, val($event))" />
            </div>
          }
        </div>
      </div>
    </div>`,
})
export class SiteAdminComponent {
  private readonly content = inject(ContentService);
  private readonly toast = inject(ToastService);
  protected readonly targets = TARGETS;
  protected readonly site = signal<SiteContent>(structuredClone(this.content.site()));
  protected readonly sections: { key: TextKey; label: string; hasText: boolean }[] = [
    { key: 'about', label: 'About the temple', hasText: true },
    { key: 'services', label: 'Services', hasText: false },
    { key: 'donors', label: 'Donors', hasText: true },
    { key: 'trustees', label: 'Founder president', hasText: true },
    { key: 'events', label: 'Events', hasText: false },
    { key: 'puja', label: 'Puja gallery', hasText: false },
    { key: 'help', label: 'Help / newsletter', hasText: false },
    { key: 'news', label: 'News', hasText: false },
  ];

  protected val = (e: Event) => (e.target as HTMLInputElement).value;
  protected chk = (e: Event) => (e.target as HTMLInputElement).checked;
  protected sec(k: TextKey): SectionText { return this.site()[k]; }
  protected setSec(k: TextKey, patch: Partial<SectionText>): void { this.site.update(s => ({ ...s, [k]: { ...s[k], ...patch } })); }

  protected patchAbout(p: Partial<SiteContent['about']>): void { this.site.update(s => ({ ...s, about: { ...s.about, ...p } })); }
  protected setChecks(text: string): void { this.patchAbout({ checks: text.split('\n').map(x => x.trim()).filter(Boolean) }); }
  protected setAboutImage(i: number, src: string): void { this.patchAbout({ images: this.site().about.images.map((x, j) => j === i ? src : x) }); }
  protected patchHelp(p: Partial<SiteContent['help']>): void { this.site.update(s => ({ ...s, help: { ...s.help, ...p } })); }
  protected patchCal(p: Partial<SiteContent['calendar']>): void { this.site.update(s => ({ ...s, calendar: { ...s.calendar, ...p } })); }
  protected patchContact(p: Partial<SiteContent['contact']>): void { this.site.update(s => ({ ...s, contact: { ...s.contact, ...p } })); }
  protected patchFooter(p: Partial<SiteContent['footer']>): void { this.site.update(s => ({ ...s, footer: { ...s.footer, ...p } })); }
  protected setSocial(i: number, url: string): void { this.patchFooter({ socials: this.site().footer.socials.map((x, j) => j === i ? { ...x, url } : x) }); }

  protected setCard(i: number, p: Partial<ServiceCard>): void {
    this.site.update(s => ({ ...s, services: { ...s.services, cards: s.services.cards.map((c, j) => j === i ? { ...c, ...p } : c) } }));
  }
  protected addCard(): void {
    this.site.update(s => ({ ...s, services: { ...s.services, cards: [...s.services.cards, { titleTa: '', title: 'New service', text: '', target: 'about' }] } }));
  }
  protected removeCard(i: number): void {
    this.site.update(s => ({ ...s, services: { ...s.services, cards: s.services.cards.filter((_, j) => j !== i) } }));
  }

  protected save(): void { this.content.saveSite(this.site()); this.toast.show('Page text saved'); }
  protected reset(): void {
    if (!confirm('Put back the original wording of every section? Unsaved edits are lost.')) return;
    this.site.set(createSiteContent());
  }
}
