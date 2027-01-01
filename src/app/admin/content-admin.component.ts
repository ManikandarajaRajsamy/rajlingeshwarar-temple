import { TopbarDirective } from '../shared/topbar.directive';
import { PreviewService } from '../core/preview';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { ContentService } from '../core/content.service';
import { TempleProfile } from '../core/models';
import { ToastService } from '../core/ui.service';
import { parseLines } from '../core/utils';

/** `from`/`to` are 24 hour "HH:MM". `text` holds a timing typed in another form, which is kept as written. */
interface TimingRow { label: string; from: string; to: string; text?: string; }

const RANGE = /^(\d{1,2}):(\d{2})\s*(AM|PM)\s*[–-]\s*(\d{1,2}):(\d{2})\s*(AM|PM)$/i;
const to24 = (h: string, m: string, half: string) => `${String(Number(h) % 12 + (half.toUpperCase() === 'PM' ? 12 : 0)).padStart(2, '0')}:${m}`;
const to12 = (t: string) => { const [h, m] = t.split(':').map(Number); return `${h % 12 || 12}:${String(m).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`; };

/** Temple profile and darshan timings, saved together. News, gallery and banner have their own screens. */
@Component({
  imports: [TopbarDirective],
  selector: 'app-content-admin',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="pagebar">
      <h2>Temple &amp; timings <span class="ta">ஆலயம் &amp; நேரங்கள்</span></h2>
      <a class="btn btn-line btn-sm" href="/" target="_blank" rel="noopener">Open website ↗</a>
    </div>

    @let p = profile();
    <div class="panel pt-main tt">
      <header><h3>Temple profile</h3><p>Shown in the website header, footer, receipts and messages.</p></header>
      <section class="pt-group">
        <div class="pt-gt"><h4>Full name</h4><p>The temple’s complete name.</p></div>
        <div class="pt-gf">
          <label>பெயர் (Tamil)<input [value]="p.nameTa" (input)="set('nameTa', $event)" /></label>
          <label>Name (English) *<input [value]="p.nameEn" (input)="set('nameEn', $event)" [attr.aria-invalid]="!p.nameEn.trim()" />@if (!p.nameEn.trim()) { <small class="err">Required.</small> }</label>
        </div>
      </section>
      <section class="pt-group">
        <div class="pt-gt"><h4>Short name</h4><p>Used beside the logo. Leave empty to use the full name.</p></div>
        <div class="pt-gf pt-pair">
          <label>Tamil<input [value]="p.shortTa ?? ''" (input)="set('shortTa', $event)" /></label>
          <label>English<input [value]="p.shortEn ?? ''" (input)="set('shortEn', $event)" /></label>
        </div>
      </section>
      <section class="pt-group">
        <div class="pt-gt"><h4>Contact</h4><p>Visitors call or write here.</p></div>
        <div class="pt-gf pt-pair">
          <label>Phone<input type="tel" [value]="p.phone" (input)="set('phone', $event)" /></label>
          <label>Email<input type="email" [value]="p.email" (input)="set('email', $event)" /></label>
        </div>
      </section>
      <section class="pt-group">
        <div class="pt-gt"><h4>Where it is</h4><p>The short place name and the full postal address.</p></div>
        <div class="pt-gf">
          <label>Location<input [value]="p.location" (input)="set('location', $event)" /></label>
          <label>Address<textarea rows="2" [value]="p.address" (input)="set('address', $event)"></textarea></label>
        </div>
      </section>
    </div>

    <div class="panel pt-main rd">
      <header>
        <div><h3>Receipt details <span class="ta">ரசீது விவரங்கள்</span></h3><p>Enter once. Empty boxes are left off the receipt.</p></div>
        <span class="rd-count" [class.all]="filled() === 7">{{ filled() }} of 7 filled</span>
      </header>
      <div class="rd-body">
        <div class="rd-form">
          <fieldset>
            <legend><i>1</i>Trust registration</legend>
            <label>Trust PAN<input class="rd-caps" maxlength="10" placeholder="ABCDE1234F" [value]="p.pan ?? ''" [attr.aria-invalid]="badPan()" (input)="set('pan', $event)" />@if (badPan()) { <small class="err">5 letters, 4 digits, 1 letter.</small> }</label>
            <label>12A / 12AB registration no.<input [value]="p.reg12a ?? ''" (input)="set('reg12a', $event)" /></label>
          </fieldset>
          <fieldset>
            <legend><i>2</i>80G approval <small>The tax line prints only with a number</small></legend>
            <label class="rd-wide">Approval number<input [value]="p.approval80g ?? ''" (input)="set('approval80g', $event)" /></label>
            <label>Valid from<input type="date" [value]="p.valid80gFrom ?? ''" (input)="set('valid80gFrom', $event)" /></label>
            <label>Valid to<input type="date" [value]="p.valid80gTo ?? ''" [attr.aria-invalid]="badDates()" (input)="set('valid80gTo', $event)" />@if (badDates()) { <small class="err">Must be after “Valid from”.</small> }</label>
          </fieldset>
          <fieldset>
            <legend><i>3</i>Payment block <small>Filled on every receipt</small></legend>
            <label class="rd-wide">Trust bank account<input placeholder="Bank name, XXXX 1234" [value]="p.bankAccount ?? ''" (input)="set('bankAccount', $event)" /></label>
            <label>Received by
              <select (change)="set('receivedBy', $event)">
                <option value="" [selected]="!p.receivedBy">Temple Office</option>
                @for (n of people(p.receivedBy); track n) { <option [value]="n" [selected]="n === p.receivedBy">{{ n }}</option> }
              </select></label>
            <label>Checked by (trustee)
              <select (change)="set('checkedBy', $event)">
                <option value="" [selected]="!p.checkedBy">{{ treasurer() ? 'Treasurer (default)' : 'Left off' }}</option>
                @for (n of people(p.checkedBy); track n) { <option [value]="n" [selected]="n === p.checkedBy">{{ n }}</option> }
              </select></label>
          </fieldset>
        </div>
        <aside class="rd-paper" aria-label="How it prints on a tax receipt">
          <span class="rd-tag">Preview · tax receipt</span>
          <h4>Donation Receipt · 80G</h4>
          <dl>
            <div><dt>Trust PAN</dt><dd [class.none]="!p.pan">{{ p.pan || 'left off' }}</dd></div>
            <div><dt>12A / 12AB Reg.</dt><dd [class.none]="!p.reg12a">{{ p.reg12a || 'left off' }}</dd></div>
            <div class="rd-wide"><dt>80G Approval</dt><dd [class.none]="!p.approval80g">{{ p.approval80g || 'left off' }}</dd>
              @if (p.approval80g && p.valid80gFrom && p.valid80gTo) { <dd class="rd-valid">Valid {{ day(p.valid80gFrom) }} to {{ day(p.valid80gTo) }}</dd> }</div>
          </dl>
          <h5>Payment</h5>
          <dl>
            <div><dt>Received by</dt><dd>{{ p.receivedBy || 'Temple Office' }}</dd></div>
            <div><dt>Checked by</dt><dd>{{ p.checkedBy || treasurer() || 'left off' }}</dd></div>
            <div class="rd-wide"><dt>Trust account</dt><dd [class.none]="!p.bankAccount">{{ p.bankAccount || 'left off' }}</dd></div>
          </dl>
          @if (p.approval80g) { <p>This donation is eligible for deduction under section 80G of the Income-tax Act.</p> }
        </aside>
      </div>
    </div>

    <div class="panel pt-main tt">
      <header><h3>Darshan timings <span class="ta">தரிசன நேரம்</span></h3><p>When the temple is open, in the order shown on the website.</p></header>
      <div class="tt-table">
        @if (timings().length) { <div class="tt-row head" aria-hidden="true"><span>Name</span><span>Opens</span><span>Closes</span><span></span></div> }
        @for (t of timings(); track $index; let i = $index) {
          <div class="tt-row">
            <input aria-label="Name" placeholder="Morning" [value]="t.label" (input)="row(i, { label: val($event) })" />
            @if (t.text !== undefined) {
              <input class="tt-text" aria-label="Timing" [value]="t.text" (input)="row(i, { text: val($event) })" />
            } @else {
              <input type="time" aria-label="Opens" [value]="t.from" (input)="row(i, { from: val($event) })" />
              <input type="time" aria-label="Closes" [value]="t.to" (input)="row(i, { to: val($event) })" />
            }
            <button type="button" class="tt-del" [attr.aria-label]="'Remove ' + (t.label || 'timing')" title="Remove" (click)="removeRow(i)">×</button>
            @if (backwards(t)) { <small class="err">Closing time must be after opening time.</small> }
          </div>
        } @empty { <p class="tt-none">No timings yet.</p> }
      </div>
      <button type="button" class="df-add tt-add" (click)="addRow()">+ Add timing</button>
    </div>

    <div appTopbar class="pt-save" [class.dirty]="dirty()" role="status">
      <span>@if (dirty()) { <b>Unsaved changes</b> <i>Preview them, then save. Leaving this screen loses them.</i> } @else { Everything is saved. }</span>
      <button type="button" class="btn btn-line btn-sm act-cancel" title="Discard changes" [disabled]="!dirty()" (click)="discard()">Discard changes</button>
      <button type="button" class="btn btn-line btn-sm pv-btn" title="Preview" (click)="openPreview()">Preview</button>
      <button type="button" class="btn btn-maroon btn-sm act-save" title="Save changes" [disabled]="!dirty()" (click)="save()">Save changes</button>
    </div>`,
})
export class ContentAdminComponent {
  private readonly content = inject(ContentService);
  private readonly toast = inject(ToastService);

  protected readonly trustees = this.content.approvedTrustees;
  /** The trustees, and a name saved earlier that is no longer among them. */
  protected people(saved?: string): string[] {
    const names = this.trustees().map(t => t.name);
    return saved && !names.includes(saved) ? [...names, saved] : names;
  }
  protected readonly treasurer = computed(() => this.trustees().find(t => t.designation.startsWith('Treasurer'))?.name ?? '');
  protected readonly filled = computed(() => {
    const p = this.profile();
    return [p.pan, p.reg12a, p.approval80g, p.valid80gFrom, p.valid80gTo, p.bankAccount, p.checkedBy || this.treasurer()].filter(Boolean).length;
  });
  protected readonly badPan = () => { const pan = this.profile().pan ?? ''; return pan.length >= 10 && !/^[A-Z]{5}\d{4}[A-Z]$/.test(pan); };
  protected readonly badDates = () => { const p = this.profile(); return !!p.valid80gFrom && !!p.valid80gTo && p.valid80gTo <= p.valid80gFrom; };
  protected day = (iso: string) => new Date(iso).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'UTC' });
  protected readonly profile = signal<TempleProfile>({ ...this.content.temple() });
  protected readonly timings = signal<TimingRow[]>(this.stored());
  private readonly saved = signal(this.snapshot());
  protected readonly dirty = computed(() => this.snapshot() !== this.saved());
  protected val = (e: Event) => (e.target as HTMLInputElement).value;

  protected set(key: keyof TempleProfile, e: Event): void { this.profile.update(p => ({ ...p, [key]: key === 'pan' ? this.val(e).toUpperCase().trim() : this.val(e) })); }
  protected row(i: number, patch: Partial<TimingRow>): void { this.timings.update(l => l.map((x, j) => j === i ? { ...x, ...patch } : x)); }
  protected addRow(): void { this.timings.update(l => [...l, { label: '', from: '', to: '' }]); }
  protected removeRow(i: number): void { this.timings.update(l => l.filter((_, j) => j !== i)); }
  protected backwards = (t: TimingRow) => t.text === undefined && !!t.from && !!t.to && t.to <= t.from;

  protected discard(): void {
    this.toast.ask('Discard all changes that are not saved?', 'Discard', () => {
      this.profile.set({ ...this.content.temple() });
      this.timings.set(this.stored());
    });
  }

  protected save(): void {
    const p = this.profile();
    if (!p.nameEn.trim()) { this.toast.show('Enter the temple name in English'); return; }
    if (this.badPan() || this.badDates()) { this.toast.show('Check the PAN and the 80G dates under Receipt details'); return; }
    // a row left completely empty is dropped; a half filled one must be finished
    const rows = this.timings().filter(t => t.label.trim() || t.from || t.to || t.text?.trim());
    const bad = rows.find(t => !t.label.trim() || (t.text === undefined ? !t.from || !t.to || this.backwards(t) : !t.text.trim()));
    if (bad) { this.toast.show(`Check the timing${bad.label.trim() ? ' “' + bad.label.trim() + '”' : ''}: it needs a name, opening and closing time`); return; }
    this.content.saveProfile(p);
    this.content.saveTimings(rows.map(t => `${t.label.trim()} | ${t.text?.trim() ?? `${to12(t.from)} – ${to12(t.to)}`}`).join('\n'));
    this.timings.set(this.stored());
    this.saved.set(this.snapshot());
    this.toast.show('Temple details saved');
  }

  private readonly previews = inject(PreviewService);
  protected openPreview(): void {
    const timingsText = this.timings().filter(t => t.label.trim()).map(t => `${t.label.trim()} | ${t.text?.trim() ?? (t.from && t.to ? `${to12(t.from)} – ${to12(t.to)}` : '')}`).join('\n');
    if (!this.previews.open({ patch: { temple: this.profile(), timingsText }, section: 'contact', dirty: this.dirty(), save: () => this.save() }))
      this.toast.show('The preview could not be opened. Save, then open the website.');
  }

  private stored(): TimingRow[] {
    return parseLines(this.content.timingsText).map(([label = '', time = '']) => {
      const m = RANGE.exec(time.trim());
      return m ? { label, from: to24(m[1], m[2], m[3]), to: to24(m[4], m[5], m[6]) } : { label, from: '', to: '', text: time };
    });
  }
  private snapshot(): string { return JSON.stringify([this.profile(), this.timings()]); }
}
