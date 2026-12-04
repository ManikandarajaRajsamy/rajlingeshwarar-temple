import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ContentService } from '../core/content.service';
import { FinanceService } from '../core/finance.service';
import { DONOR_KINDS, DONOR_TIERS, DonorKind, Family, FamilyMember } from '../core/models';
import { ToastService } from '../core/ui.service';
import { sumBy } from '../core/utils';
import { ImageUploadComponent } from '../shared/image-upload.component';
import { FieldComponent } from '../shared/field.component';
import { AvatarComponent } from '../shared/avatar.component';
import { InrPipe } from '../shared/format.pipes';

@Component({
  selector: 'app-families',
  imports: [ReactiveFormsModule, AvatarComponent, FieldComponent, InrPipe, ImageUploadComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <h2><span class="ta">குடும்பங்கள் / பக்தர்கள்</span>Donors (families &amp; individuals) &amp; honour board</h2>
    <div class="split side">
    @if (editing() !== null) {
      <div class="edit-panel">
        <h3>{{ editing()?.id ? 'Edit' : 'Add' }} donor</h3>
        <form [formGroup]="form" (ngSubmit)="save()" novalidate class="narrow">
          <app-field label="Donor type" [control]="form.controls.kind"><select formControlName="kind">@for (k of kinds; track k) { <option>{{ k }}</option> }</select></app-field>
          <app-field label="Name – family or individual (பெயர்)" [control]="form.controls.name" [errors]="{ required: 'Required.' }"><input formControlName="name" /></app-field>
          <app-field label="Member name" [control]="form.controls.member"><input formControlName="member" /></app-field>
          <app-field label="Place / village" [control]="form.controls.place"><input formControlName="place" /></app-field>
          <app-field label="Tier" [control]="form.controls.tier"><select formControlName="tier">@for (t of tiers; track t) { <option>{{ t }}</option> }</select></app-field>
          <app-field label="Year" [control]="form.controls.year" [errors]="{ required: 'Required.', min: 'Enter a year.' }"><input type="number" formControlName="year" /></app-field>
          <app-field label="Fund supported" [control]="form.controls.fundId"> <select formControlName="fundId"><option value="">—</option>@for (s of finance.fundSummaries(); track s.fund.id) { @if (s.fund.tiers.includes(form.controls.tier.value)) { <option [value]="s.fund.id">{{ s.fund.nameEn }}</option> } }</select> </app-field>
          <label class="block-label inline"><input type="checkbox" formControlName="consent" /> Listed on honour board (permission given)</label>
          @if (form.controls.kind.value === 'Family') {
            <div class="f people-edit">
              <label>Family members (each with a photo)</label>
              @for (p of people(); track $index) {
                <div class="person">
                  <app-image-upload [value]="p.photo" [maxSize]="320" label="Member photo" (changed)="setPerson($index, { photo: $event })" />
                  <div class="pfields">
                    <input placeholder="Member name" [value]="p.name" (input)="setPerson($index, { name: val($event) })" />
                    <input placeholder="Relation (e.g. Father, Daughter)" [value]="p.relation ?? ''" (input)="setPerson($index, { relation: val($event) })" />
                    <button type="button" class="btn btn-line btn-sm" (click)="removePerson($index)">Remove member</button>
                  </div>
                </div>
              }
              <button type="button" class="btn btn-line btn-sm" (click)="addPerson()">+ Add member</button>
            </div>
          }
          <app-field label="Dedication / message (shown on the honour wall)" [control]="form.controls.dedication"><textarea rows="2" formControlName="dedication"></textarea></app-field>
          <div class="f">
            <label for="family-photo">Family photo (JPG/PNG – only upload with the family's permission)</label>
            <app-image-upload [value]="form.controls.photo.value" label="Donor photo" (changed)="form.controls.photo.setValue($event)" />
          </div>
          <div class="row-actions"><button class="btn btn-red btn-sm">Save</button><button type="button" class="btn btn-line btn-sm" (click)="editing.set(null)">Cancel</button></div>
        </form>
      </div>
    }
    <div class="panel">
      <div class="tools">
        <div class="f"><label for="fam-q">Search (தேடல்)</label><input id="fam-q" placeholder="Name or member" #q (input)="query.set(q.value)" /></div>
        <button type="button" class="btn btn-red btn-sm" (click)="edit(undefined)">+ Add donor</button>
      </div>
      <div class="tw"><table>
        <thead><tr><th>Donor</th><th>Type</th><th>Member</th><th>Tier</th><th>Year</th><th>Collected</th><th>Listed on honour board</th><th></th></tr></thead>
        <tbody>
          @for (f of rows(); track f.id) {
            <tr>
              <td><span class="who"><app-avatar [name]="f.name" [photo]="f.photo" />{{ f.name }}</span></td><td>{{ f.kind ?? 'Family' }}</td><td>{{ f.member }}</td><td>{{ f.tier }}</td><td>{{ f.year }}</td><td class="num">{{ collected(f) | inr }}</td>
              <td><label><input type="checkbox" [checked]="f.consent" (change)="toggle(f, $any($event.target).checked)" /> {{ f.consent ? 'Listed' : 'Not listed' }}</label></td>
              <td><button type="button" class="btn btn-line btn-sm" (click)="edit(f)">Edit</button></td>
            </tr>
          } @empty { <tr><td colspan="8" class="muted">No donors.</td></tr> }
        </tbody>
      </table></div>
      <p class="hint">Only donors marked "Listed on honour board" appear on the public honour board (names only, never amounts).</p>
    </div>
    </div>`,
})
export class FamiliesComponent {
  private readonly content = inject(ContentService);
  protected readonly finance = inject(FinanceService);
  private readonly toast = inject(ToastService);
  private readonly fb = inject(NonNullableFormBuilder);
  protected readonly tiers = DONOR_TIERS;
  protected readonly kinds = DONOR_KINDS;
  protected readonly query = signal('');
  protected readonly editing = signal<Partial<Family> | null>(null);

  protected readonly people = signal<FamilyMember[]>([]);
  protected val = (e: Event) => (e.target as HTMLInputElement).value;
  protected addPerson(): void { this.people.update(l => [...l, { name: '' }]); }
  protected removePerson(i: number): void { this.people.update(l => l.filter((_, j) => j !== i)); }
  protected setPerson(i: number, patch: Partial<FamilyMember>): void { this.people.update(l => l.map((p, j) => j === i ? { ...p, ...patch } : p)); }

  protected readonly rows = computed(() => {
    const q = this.query().trim().toLowerCase();
    return this.content.families().filter(f => !q || `${f.name} ${f.member}`.toLowerCase().includes(q));
  });

  protected readonly form = this.fb.group({
    name: ['', [Validators.required, Validators.pattern(/\S/)]], member: [''],
    kind: this.fb.control<DonorKind>('Family'), tier: this.fb.control<Family['tier']>('Well-wisher'), year: [new Date().getFullYear(), [Validators.required, Validators.min(1900)]], consent: [false],
    place: [''], dedication: [''], fundId: [''], photo: [''],
  });

  protected collected = (f: Family) => sumBy(this.finance.registered().filter(d => d.family.toLowerCase() === f.name.toLowerCase()), d => d.amount);

  protected toggle(f: Family, consent: boolean): void {
    this.content.setConsent(f.id, consent);
    this.toast.show(consent ? 'Listed on honour board' : 'Removed from honour board');
  }

  protected edit(family?: Family): void {
    this.people.set((family?.people ?? []).map(p => ({ ...p })));
    this.form.reset({ place: '', dedication: '', fundId: '', photo: '', ...(family ?? { name: '', member: '', kind: 'Family', tier: 'Well-wisher', year: new Date().getFullYear(), consent: false }) });
    this.editing.set(family ?? {});
  }

  protected save(): void {
    if (this.form.invalid) { this.form.markAllAsTouched(); return; }
    const v = this.form.getRawValue();
    const fund = this.finance.fundSummaries().find(s => s.fund.id === v.fundId)?.fund;
    if (fund && !fund.tiers.includes(v.tier)) v.fundId = '';
    this.content.saveFamily({ ...v, name: v.name.trim(), member: v.member.trim(), place: v.place.trim(), people: v.kind === 'Family' ? this.people().filter(p => p.name.trim()).map(p => ({ ...p, name: p.name.trim() })) : [], dedication: v.dedication.trim(), id: this.editing()?.id });
    this.editing.set(null);
  }
}
