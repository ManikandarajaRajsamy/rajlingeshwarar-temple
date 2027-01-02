import { publicCelebrations } from '../core/wishes';
import { tamilWords } from '../core/tamil';
import { ChangeDetectionStrategy, Component, computed, effect, inject, input, signal, untracked } from '@angular/core';
import { Router } from '@angular/router';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ContentService } from '../core/content.service';
import { FinanceService } from '../core/finance.service';
import { CELEBRATION_KINDS, Celebration, DONOR_KINDS, DonorKind, RASIS, starsOf, Family, FamilyMember, Focus } from '../core/models';
import { ToastService } from '../core/ui.service';
import { todayIso, sumBy, familySize } from '../core/utils';
import { ImageUploadComponent } from '../shared/image-upload.component';
import { FieldComponent } from '../shared/field.component';
import { AvatarComponent } from '../shared/avatar.component';
import { InrPipe } from '../shared/format.pipes';
import { StarPickerComponent } from '../shared/star-picker.component';
import { ContactNumbersComponent } from '../shared/contact-numbers.component';
import { mobileKey, nameKey, sameDonor } from '../core/donor-match';
import { isPhone, waDigits } from '../core/phone';

type Step = 'basic' | 'members' | 'more';
const STEPS: { id: Step; label: string; ta: string }[] = [
  { id: 'basic', label: 'Basic details', ta: 'அடிப்படை விவரம்' }, { id: 'members', label: 'Family members', ta: 'குடும்ப உறுப்பினர்கள்' }, { id: 'more', label: 'Wishes & honour board', ta: 'வாழ்த்து' },
];
import { DatePartsComponent } from '../shared/date-parts.component';
import { BulkUploadComponent } from './bulk-upload.component';

@Component({
  selector: 'app-families',
  imports: [BulkUploadComponent, DatePartsComponent, ReactiveFormsModule, AvatarComponent, FieldComponent, InrPipe, ImageUploadComponent, StarPickerComponent, ContactNumbersComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (editing() !== null) {
    <form class="dform" [formGroup]="form" (ngSubmit)="save()" novalidate>
      <div class="pagebar">
        <h2>{{ editing()?.id ? 'Edit donor' : 'Add donor' }} <span class="ta">நன்கொடையாளர்</span></h2>
        <button type="button" class="btn btn-line btn-sm" (click)="close()">← Back to donors</button>
      </div>

      <div class="df-shell">
      <aside class="panel df-side">
        <div class="df-photo">
          <app-image-upload [value]="form.controls.photo.value" label="Donor photo" [adjust]="true" [maxSize]="640" (changed)="form.controls.photo.setValue($event); form.controls.focus.setValue(undefined)" [focus]="form.controls.focus.value" (focusChanged)="form.controls.focus.setValue($event)" />
          <small>JPG/PNG, with permission</small>
        </div>
        <fieldset class="df-kind"><legend class="sr-only">Donor type</legend>
          @for (k of kinds; track k) { <label><input type="radio" formControlName="kind" [value]="k" (change)="step.set('basic')" /><span>{{ k }}</span></label> }
        </fieldset>
        <nav class="df-steps" aria-label="Donor form steps">
          @for (t of steps(); track t.id; let i = $index) {
            <button type="button" [class.on]="step() === t.id" [attr.aria-current]="step() === t.id ? 'step' : null" (click)="step.set(t.id)"><i>{{ i + 1 }}</i><span>{{ t.label }}<small class="ta">{{ t.ta }}</small></span></button>
          }
        </nav>
      </aside>

      <div class="panel df-main">
      <section [hidden]="step() !== 'basic'">
        <header><h3>Basic details</h3><p>Who is giving. Name, mobile and WhatsApp number are required.</p></header>
        <div class="df-fields">
            <app-field class="df-wide" [label]="isFamily() ? 'Family name (குடும்பம்)' : 'Full name (பெயர்)'" [control]="form.controls.name" [errors]="{ required: 'Required.' }"><input formControlName="name" /></app-field>
            @if (isFamily()) { <app-field label="Head of family" [control]="form.controls.member"><input formControlName="member" /></app-field> }
            <app-field class="df-wide" label="Name in Tamil (shown on the website)" [control]="form.controls.nameTa"><input formControlName="nameTa" /></app-field>
            @if (isFamily()) { <app-field label="Head of family in Tamil" [control]="form.controls.memberTa"><input formControlName="memberTa" /></app-field> }
            <app-contact-numbers class="df-full" [mobile]="form.controls.mobile.value" (mobileChange)="form.controls.mobile.setValue($event)" [whatsapp]="headWhatsapp()" (whatsappChange)="headWhatsapp.set($event)" [showError]="tried()" />
            <app-field label="Place / village" [control]="form.controls.place"><input formControlName="place" /></app-field>
            <app-field label="Place in Tamil" [control]="form.controls.placeTa"><input formControlName="placeTa" /></app-field>
            <app-field label="Registration date (பதிவு நாள்)" [control]="form.controls.registeredOn"><input type="date" formControlName="registeredOn" /></app-field>
            <app-field label="Fund supported" [control]="form.controls.fundId"><select formControlName="fundId"><option value="">—</option>@for (s of finance.openFunds(); track s.fund.id) { <option [value]="s.fund.id">{{ s.fund.nameEn }}</option> }</select></app-field>
            <app-field class="df-full" label="Address (விலாசம்)" [control]="form.controls.address"><textarea rows="2" formControlName="address"></textarea></app-field>
        </div>
      </section>

      <section [hidden]="step() !== 'members'">
        <header>
          @if (isFamily()) { <h3>Family members <em>{{ people().length }}</em></h3><p>Add each member with their pooja details. Used for birthday and wedding day poojas. For donors listed on the honour board, the day and month also appear as wishes on the website.</p> }
          @else { <h3>Pooja details <span class="ta">பூஜை விவரங்கள்</span></h3><p>Used for birthday and wedding day poojas. For donors listed on the honour board, the day and month also appear as wishes on the website.</p> }
        </header>
        <div [class.mc]="isFamily()">
          @if (isFamily()) {
            <div class="mc-photo"><app-image-upload [value]="form.controls.headPhoto.value" [maxSize]="320" label="Head of family photo" [adjust]="true" [round]="true" (changed)="form.controls.headPhoto.setValue($event); form.controls.headFocus.setValue(undefined)" [focus]="form.controls.headFocus.value" (focusChanged)="form.controls.headFocus.setValue($event)" /></div>
          }
          <div class="mc-body">
            @if (isFamily()) {
              <header class="mc-head"><b>{{ form.controls.member.value || form.controls.name.value || 'Name not entered' }}</b><span class="mc-tag">Head of family</span></header>
              <h5>Pooja details <small>optional</small></h5>
            }
            <div class="df-four">
              <app-field label="Rasi (ராசி)" [control]="form.controls.rasi"><select formControlName="rasi" (change)="headRasiChanged()"><option value="" [hidden]="!form.controls.rasi.value">{{ form.controls.rasi.value ? 'Not known' : '' }}</option>@for (r of rasis; track r) { <option [value]="r">{{ r }}</option> }</select></app-field>
              <app-star-picker [rasi]="form.controls.rasi.value" [value]="form.controls.star.value" (picked)="form.controls.star.setValue($event)" />
              <app-field label="Birthday (பிறந்த நாள்)" [control]="form.controls.birthDate"><app-date-parts formControlName="birthDate" /></app-field>
              <app-field label="Wedding day (திருமணநாள்)" [control]="form.controls.weddingDate"><app-date-parts formControlName="weddingDate" /></app-field>
            </div>
          </div>
        </div>
        @if (isFamily()) {
          @for (p of people(); track $index) {
            <div class="mc">
              <div class="mc-photo"><app-image-upload [value]="p.photo" [maxSize]="320" label="Member photo" [adjust]="true" [round]="true" (changed)="setPerson($index, { photo: $event, focus: undefined })" [focus]="p.focus" (focusChanged)="setPerson($index, { focus: $event })" /></div>
              <div class="mc-body">
                <header class="mc-head">
                  <b>{{ p.name || 'Member ' + ($index + 1) }}</b>@if (p.relation) { <span class="mc-tag">{{ p.relation }}</span> }
                  <button type="button" class="df-x" [attr.aria-label]="'Remove ' + (p.name || 'member')" title="Remove member" (click)="removePerson($index)">×</button>
                </header>
                <div class="mc-grid">
                  <label>Name *<input [value]="p.name" (input)="setPerson($index, { name: val($event) })" /></label>
                  <label>Name in Tamil<input [value]="p.nameTa ?? ''" (input)="setPerson($index, { nameTa: val($event) })" /></label>
                  <label>Relation<input placeholder="Wife, Son, Daughter…" [value]="p.relation ?? ''" (input)="setPerson($index, { relation: val($event) })" /></label>
                </div>
                @if (p.name && p.name.trim() === form.controls.member.value.trim()) {
                  <p class="df-same">Same person as the head of family: numbers and pooja details are entered above.</p>
                } @else {
                  <h5>Contact</h5>
                  <app-contact-numbers [mobile]="p.mobile ?? ''" (mobileChange)="setPerson($index, { mobile: $event })" [whatsapp]="p.whatsapp" (whatsappChange)="setPerson($index, { whatsapp: $event })" [showError]="tried()" />
                  <h5>Pooja details <small>optional</small></h5>
                  <div class="df-pfour">
                    <label>Rasi (ராசி)<select (change)="setRasi($index, val($event))"><option value="" [hidden]="!p.rasi">{{ p.rasi ? 'Not known' : '' }}</option>@for (r of rasis; track r) { <option [value]="r" [selected]="p.rasi === r">{{ r }}</option> }</select></label>
                    <app-star-picker [rasi]="p.rasi" [value]="p.star" (picked)="setPerson($index, { star: $event })" />
                    <app-date-parts label="Birthday (பிறந்த நாள்)" [value]="p.birthDate ?? ''" (valueChange)="setPerson($index, { birthDate: $event })" />
                    <app-date-parts label="Wedding day (திருமணநாள்)" [value]="p.weddingDate ?? ''" (valueChange)="setPerson($index, { weddingDate: $event })" />
                  </div>
                }
              </div>
            </div>
          }
          <button type="button" class="df-add" (click)="addPerson()">+ Add member</button>
        }
      </section>

      <section [hidden]="step() !== 'more'">
        <header><h3>Birthdays &amp; anniversaries</h3><p>Only the day and month appear on the website.</p></header>
        @if (autoDates(); as auto) {
          @if (auto.length) {
            <div class="ow-auto">
              <b>Already added from family details</b>
              <ul>@for (c of auto; track $index) { <li><i [class.ann]="c.kind !== 'Birthday'">{{ dayMonth(c.md) }}</i><span>{{ c.who }}<small>{{ c.kind }}</small></span></li> }</ul>
            </div>
          }
        }
        @for (c of celebs(); track $index) {
          <div class="ow-card">
            <div class="ow-top">
              <div class="ow-kind" role="group" aria-label="Occasion">
                @for (k of celebKinds; track k) { <button type="button" [attr.aria-pressed]="c.kind === k" (click)="setCeleb($index, { kind: k })">{{ k }}</button> }
              </div>
              <button type="button" class="df-x" aria-label="Remove occasion" title="Remove" (click)="removeCeleb($index)">×</button>
            </div>
            <div class="ow-fields">
              <label><span>Whose?</span><input list="ow-names" autocomplete="off" placeholder="Pick or type a name" [value]="c.who" (input)="setCeleb($index, { who: val($event) })" /></label>
              <app-date-parts label="Date" [noYear]="true" [value]="c.md" (valueChange)="setCeleb($index, { md: $event })" />
              <label><span>WhatsApp <em>optional</em></span><input type="tel" placeholder="Only with their consent" [value]="c.phone ?? ''" (input)="setCeleb($index, { phone: val($event) })" /></label>
            </div>
          </div>
        }
        <datalist id="ow-names">@for (n of familyNames(); track n) { <option [value]="n"></option> }</datalist>
        <button type="button" class="df-add" (click)="addCeleb()">+ Add another occasion</button>

        <header class="df-second"><h3>Honour board</h3><p>Names only are shown publicly, never amounts.</p></header>
        <label class="ow-switch">
          <span><b>Show on the honour board</b><small>Tick only when the donor has given permission.</small></span>
          <input type="checkbox" role="switch" formControlName="consent" /><i aria-hidden="true"></i>
        </label>
        <label class="ow-switch">
          <span><b>Wishes go straight to their WhatsApp</b><small>Anyone who visits the website can then see their numbers. Turn on only when the family agrees.</small></span>
          <input type="checkbox" role="switch" formControlName="wishDirect" /><i aria-hidden="true"></i>
        </label>
        <app-field label="Dedication / message (optional)" [control]="form.controls.dedication"><textarea rows="2" placeholder="Shown on the donor's page" formControlName="dedication"></textarea></app-field>
      </section>

      <div class="df-actions">
        @if (nextStep(-1); as prev) { <button type="button" class="btn btn-line df-back" (click)="step.set(prev)">← Back</button> }
        <button type="button" class="btn btn-line" (click)="close()">Cancel</button>
        @if (nextStep(1); as next) { <button type="button" class="btn btn-line" (click)="step.set(next)">Next →</button> }
        <button class="btn btn-maroon">Save donor</button>
      </div>
      </div>
      </div>
    </form>
    } @else {
    <div class="pagebar">
      <h2>Donors <span class="ta">குடும்பங்கள் / பக்தர்கள்</span></h2>
      <div class="todaybar">
        <span>Families <b>{{ stats().families }}</b></span><span>Individuals <b>{{ stats().individuals }}</b></span><span>On honour board <b>{{ stats().listed }}</b></span><span>Collected <b>{{ stats().collected | inr }}</b></span>
      </div>
    </div>
    <app-bulk-upload />
    <div class="panel dl">
      <div class="dl-bar">
        <input class="dl-search" type="search" aria-label="Search donors" placeholder="Search name, place or mobile" #q (input)="query.set(q.value); pageNo.set(1)" />
        <div class="pb-tabs" role="group" aria-label="Donor type">
          @for (k of filters; track k.id) { <button type="button" [class.on]="kindFilter() === k.id" [attr.aria-pressed]="kindFilter() === k.id" (click)="kindFilter.set(k.id); pageNo.set(1)">{{ k.label }}@if (k.id === 'nomobile') { <em>{{ noMobile() }}</em> }</button> }
        </div>
        <label class="dl-sort">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 4v16m-4-4 4 4 4-4M17 20V4m-4 4 4-4 4 4"/></svg>
          <span>Sort</span>
          <select #s (change)="sort.set($any(s.value)); pageNo.set(1)"><option value="recent">Recently added</option><option value="name">Name A–Z</option><option value="amount">Highest collected</option></select>
        </label>
        <button type="button" class="btn btn-maroon btn-sm" (click)="edit()">+ Add donor</button>
      </div>
      <ul class="dr">
        <li class="dr-head" aria-hidden="true"><span>Donor</span><span>Mobile</span><span class="num">Collected</span><span>Honour board</span><span></span></li>
        @for (f of pageRows(); track f.id) {
          <li>
            <button type="button" class="dl-who" (click)="edit(f)"><app-avatar [name]="f.nameTa || f.name" [photo]="f.photo" [focus]="f.focus" /><span><b>{{ f.nameTa || f.name }}@if (f.kind === 'Individual') { <em>Individual</em> }</b><small>{{ about(f) }}</small></span></button>
            <div class="dr-tel">
              @if (f.mobile) {
                <a [href]="'tel:' + f.mobile">{{ f.mobile }}</a>
                <a class="dr-wa" [href]="'https://wa.me/' + wa(f)" target="_blank" rel="noopener" [attr.aria-label]="'WhatsApp ' + f.name" title="Open WhatsApp"><svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2zm4.5 13.9c-.2.5-1.1 1-1.6 1-.4 0-.9.200-3-.6-2.500-1-4.100-3.600-4.200-3.800-.1-.2-1-1.300-1-2.500s.6-1.800.9-2.100c.2-.2.500-.3.700-.3h.5c.2 0 .4 0 .6.500l.8 2c.1.100.1.300 0 .500l-.5.700c-.2.200-.3.300-.1.600.2.300.8 1.300 1.700 2 1.100 1 2 1.300 2.300 1.400.3.100.4.100.6-.1l.8-1c.2-.3.4-.2.6-.1l1.900.900c.3.100.5.200.5.300.1.100.1.600-.1 1.100z"/></svg></a>
              } @else { <button type="button" (click)="edit(f)">+ Add number</button> }
            </div>
            <span class="num dr-sum">@if (collected(f); as sum) { <b>{{ sum | inr }}</b> } @else { <span class="dl-none">—</span> }</span>
            <label class="dl-switch"><input type="checkbox" role="switch" [checked]="f.consent" (change)="toggle(f, $any($event.target).checked)" [attr.aria-label]="'List ' + f.name + ' on the honour board'" /><i></i></label>
            <span class="dr-acts"><button type="button" class="dr-edit" [attr.aria-label]="'Edit ' + f.name" title="Edit" (click)="edit(f)"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 20h4L19 9l-4-4L4 16v4zM14 6l4 4"/></svg></button><button type="button" class="dr-edit dr-del" [attr.aria-label]="'Remove ' + f.name" title="Remove donor" (click)="remove(f)"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v5M14 11v5"/></svg></button></span>
          </li>
        } @empty { <li class="dr-none">No donors match.</li> }
      </ul>
      <footer class="dr-foot">
        <span>@if (rows().length) { Showing {{ (current() - 1) * size + 1 }}–{{ (current() - 1) * size + pageRows().length }} of {{ rows().length }} · } Honour board shows names only, never amounts.</span>
        @if (pages() > 1) {
          <nav aria-label="Pages">
            <button type="button" [disabled]="current() === 1" (click)="pageNo.set(current() - 1)">‹ Previous</button>
            <b>{{ current() }} / {{ pages() }}</b>
            <button type="button" [disabled]="current() === pages()" (click)="pageNo.set(current() + 1)">Next ›</button>
          </nav>
        }
      </footer>
    </div>
    }`,
})
export class FamiliesComponent {
  private readonly content = inject(ContentService);
  protected readonly finance = inject(FinanceService);
  private readonly toast = inject(ToastService);
  private readonly router = inject(Router);
  /** Last part of the address: '' is the list, 'new' adds a donor, otherwise the id of the donor being edited. */
  readonly page = input('');

  constructor() {
    effect(() => {
      const page = this.page();
      untracked(() => this.open(page));
    });
  }
  private readonly fb = inject(NonNullableFormBuilder);
  protected readonly kinds = DONOR_KINDS;
  protected readonly step = signal<Step>('basic');
  protected steps(): { id: Step; label: string; ta: string }[] {
    // an individual has no members, so that step only holds their own pooja details
    return STEPS.map(t => t.id === 'members' && !this.isFamily() ? { ...t, label: 'Pooja details', ta: 'பூஜை விவரம்' } : t);
  }
  protected nextStep(by: 1 | -1): Step | undefined {
    const list = this.steps();
    return list[list.findIndex(t => t.id === this.step()) + by]?.id;
  }
  protected readonly rasis = RASIS;
  /** A star that does not belong to the newly chosen rasi is cleared. */
  protected headRasiChanged(): void {
    const { rasi, star } = this.form.controls;
    if (!starsOf(rasi.value).includes(star.value)) star.setValue('');
  }
  protected setRasi(i: number, rasi: string): void {
    const star = this.people()[i].star ?? '';
    this.setPerson(i, { rasi, star: starsOf(rasi).includes(star) ? star : '' });
  }

  protected readonly query = signal('');
  protected isFamily(): boolean { return this.form.controls.kind.value === 'Family'; }
  protected readonly editing = signal<Partial<Family> | null>(null);

  protected readonly celebKinds = CELEBRATION_KINDS;
  protected readonly celebs = signal<Celebration[]>([]);
  /** The dates the website already takes from the pooja details, so they are not entered twice. */
  protected autoDates(): Celebration[] {
    const v = this.form.getRawValue();
    return publicCelebrations({ ...v, id: '', member: v.member || v.name, people: v.kind === 'Family' ? this.people() : [], celebrations: [] } as Family);
  }
  /** Names to choose from under "Whose?". */
  protected familyNames(): string[] {
    const v = this.form.getRawValue();
    return [...new Set([v.member || v.name, ...this.people().map(p => p.name)].map(n => (n ?? '').trim()).filter(Boolean))];
  }
  protected dayMonth(md: string): string {
    return new Date(2000, +md.slice(0, 2) - 1, +md.slice(3)).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
  }
  protected addCeleb(): void { this.celebs.update(l => [...l, { who: '', kind: 'Birthday', md: '' }]); }
  protected removeCeleb(i: number): void { this.celebs.update(l => l.filter((_, j) => j !== i)); }
  protected setCeleb(i: number, patch: Partial<Celebration>): void { this.celebs.update(l => l.map((c, j) => j === i ? { ...c, ...patch } : c)); }
  protected readonly people = signal<FamilyMember[]>([]);
  protected val = (e: Event) => (e.target as HTMLInputElement).value;
  protected readonly headWhatsapp = signal<string | undefined>(undefined);
  /** Set once Save is pressed, so empty number boxes say so. */
  protected readonly tried = signal(false);
  protected addPerson(): void { this.people.update(l => [...l, { name: '' }]); }
  protected removePerson(i: number): void { this.people.update(l => l.filter((_, j) => j !== i)); }
  protected setPerson(i: number, patch: Partial<FamilyMember>): void { this.people.update(l => l.map((p, j) => j === i ? { ...p, ...patch } : p)); }

  protected readonly filters = [{ id: '', label: 'All' }, { id: 'Family', label: 'Families' }, { id: 'Individual', label: 'Individuals' }, { id: 'nomobile', label: 'Number missing' }];
  protected readonly noMobile = computed(() => this.content.families().filter(f => this.missingNumber(f)).length);
  private missingNumber(f: Family): boolean {
    return !f.mobile || (f.people ?? []).some(p => !p.mobile && p.name.trim() !== f.member.trim());
  }
  protected readonly kindFilter = signal('');
  protected readonly sort = signal<'recent' | 'name' | 'amount'>('recent');

  protected readonly rows = computed(() => {
    const q = this.query().trim().toLowerCase();
    const list = this.content.families().filter(f => (!this.kindFilter() || (this.kindFilter() === 'nomobile' ? this.missingNumber(f) : (f.kind ?? 'Family') === this.kindFilter()))
      && (!q || [f.name, f.member, f.place, f.mobile, ...(f.people ?? []).map(p => p.name), tamilWords(f)].join(' ').toLowerCase().includes(q)));
    if (this.sort() === 'recent') return list.reverse(); // stored in the order added
    return list.sort((a, b) => this.sort() === 'amount' ? this.collected(b) - this.collected(a) : a.name.localeCompare(b.name));
  });

  protected readonly size = 10;
  /** Kept on the component so returning from a donor shows the same page. */
  protected readonly pageNo = signal(1);
  protected readonly pages = computed(() => Math.max(1, Math.ceil(this.rows().length / this.size)));
  protected readonly current = computed(() => Math.min(this.pageNo(), this.pages()));
  protected readonly pageRows = computed(() => this.rows().slice((this.current() - 1) * this.size, this.current() * this.size));
  protected wa(f: Family): string { return waDigits(f.whatsapp || f.mobile); }

  protected readonly stats = computed(() => {
    const all = this.content.families();
    const individuals = all.filter(f => f.kind === 'Individual').length;
    return { families: all.length - individuals, individuals, listed: all.filter(f => f.consent).length, collected: sumBy(all, f => this.collected(f)) };
  });

  /** Second line under the name: place, members, and the head of family when the family name does not already say it. */
  protected about(f: Family): string {
    const members = familySize(f);
    const head = f.member && !f.name.toLowerCase().includes(f.member.toLowerCase()) ? f.memberTa || f.member : '';
    return [head, f.placeTa || f.place, members ? `${members} member${members > 1 ? 's' : ''}` : ''].filter(Boolean).join(' · ');
  }

  protected readonly form = this.fb.group({
    name: ['', [Validators.required, Validators.pattern(/\S/)]], member: [''], nameTa: [''], memberTa: [''], placeTa: [''],
    kind: this.fb.control<DonorKind>('Family'), year: [new Date().getFullYear(), [Validators.required, Validators.min(1900)]], consent: [false], wishDirect: [false],
    mobile: [''], rasi: [''], star: [''], birthDate: [''], weddingDate: [''], address: [''], registeredOn: [''], place: [''], dedication: [''], fundId: [''], photo: [''], headPhoto: [''], focus: this.fb.control<Focus | undefined>(undefined), headFocus: this.fb.control<Focus | undefined>(undefined),
  });

  protected collected = (f: Family) => sumBy(this.finance.registered().filter(d => d.family.toLowerCase() === f.name.toLowerCase()), d => d.amount);

  protected toggle(f: Family, consent: boolean): void {
    this.content.setConsent(f.id, consent);
    this.toast.show(consent ? 'Listed on honour board' : 'Removed from honour board');
  }

  protected remove(f: Family): void {
    const paid = this.collected(f) ? ' Payments and receipts already recorded stay in the accounts.' : '';
    this.toast.ask(`Remove ${f.name}? Their details and family members are deleted and cannot be brought back.${paid}`, 'Remove', () => {
      this.content.deleteFamily(f.id);
      this.toast.show(`${f.name} removed`);
    });
  }

  protected edit(family?: Family): void { this.router.navigate(['/admin/donors', family?.id ?? 'new']); }
  protected close(): void { this.router.navigateByUrl('/admin/donors'); }

  private open(page: string): void {
    if (!page) { this.editing.set(null); return; }
    const family = this.content.families().find(f => f.id === page);
    if (page !== 'new' && !family) { this.close(); return; }
    this.fill(family);
  }

  private fill(family?: Family): void {
    this.people.set((family?.people ?? []).map(p => ({ ...p })));
    this.celebs.set((family?.celebrations ?? []).map(c => ({ ...c })));
    this.headWhatsapp.set(family?.whatsapp);
    this.tried.set(false);
    this.form.reset({ wishDirect: false, nameTa: '', memberTa: '', placeTa: '', mobile: '', rasi: '', star: '', birthDate: '', weddingDate: '', address: '', registeredOn: family ? '' : todayIso(), place: '', dedication: '', fundId: '', photo: '', headPhoto: '', focus: undefined, headFocus: undefined, ...(family ?? { name: '', member: '', kind: 'Family', year: new Date().getFullYear(), consent: false }) });
    this.step.set('basic');
    this.editing.set(family ?? {});
    window.scrollTo({ top: 0 });
  }

  protected save(): void {
    if (this.form.invalid) { this.step.set('basic'); this.form.markAllAsTouched(); return; }
    const v = this.form.getRawValue();
    const family = v.kind === 'Family';
    // blank member rows are dropped; anyone named (or given a number) must be complete
    const people = family ? this.people().filter(p => p.name.trim() || p.mobile) : [];
    const valid = (mobile: string | undefined, whatsapp: string | undefined) => isPhone(mobile) && (whatsapp === undefined || isPhone(whatsapp));
    const isHead = (p: FamilyMember) => p.name.trim() === v.member.trim() && !!v.member.trim();
    const bad = people.find(p => !p.name.trim() || (!isHead(p) && !valid(p.mobile, p.whatsapp)));
    this.tried.set(true);
    if (!valid(v.mobile, this.headWhatsapp())) { this.step.set('basic'); this.toast.show('Add the mobile and WhatsApp number'); return; }
    if (bad) { this.step.set('members'); this.toast.show(bad.name.trim() ? `Add the mobile and WhatsApp number of ${bad.name.trim()}` : 'Enter the member’s name'); return; }
    // one donor, one record; an edit is checked only when it changes the number or the names
    const entry = { name: v.name.trim(), member: family ? v.member.trim() : v.name.trim(), mobile: v.mobile };
    const before = this.editing();
    const changed = !before?.id || mobileKey(before.mobile) !== mobileKey(entry.mobile) || nameKey(before as Family) !== nameKey(entry);
    const twin = changed && this.content.families().find(f => f.id !== before?.id && sameDonor(f, entry));
    if (twin) { this.step.set('basic'); this.toast.show(`Already a donor: ${twin.name}`); return; }
    const own = (mobile: string | undefined, whatsapp: string | undefined) => whatsapp === mobile ? undefined : whatsapp;
    this.content.saveFamily({ ...v, whatsapp: own(v.mobile, this.headWhatsapp()), address: v.address.trim(), year: v.registeredOn ? Number(v.registeredOn.slice(0, 4)) : v.year, name: v.name.trim(), member: v.kind === 'Family' ? v.member.trim() : v.name.trim(), place: v.place.trim(), people: people.map(p => isHead(p) ? { ...p, name: p.name.trim(), mobile: v.mobile, whatsapp: own(v.mobile, this.headWhatsapp()) } : { ...p, name: p.name.trim(), whatsapp: own(p.mobile, p.whatsapp) }), dedication: v.dedication.trim(), celebrations: this.celebs().filter(c => c.who.trim() && /^\d{2}-\d{2}$/.test(c.md)).map(c => ({ ...c, who: c.who.trim(), phone: (c.phone ?? '').trim() || undefined })), id: this.editing()?.id });
    this.close();
  }
}
