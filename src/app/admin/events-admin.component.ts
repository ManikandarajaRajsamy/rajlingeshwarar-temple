import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ContentService } from '../core/content.service';
import { POOJA_TYPES, PoojaEvent } from '../core/models';
import { foldSpelling, offsetIso, todayIso } from '../core/utils';
import { AvatarComponent } from '../shared/avatar.component';
import { MonthPickerComponent } from '../shared/month-picker.component';
import { FieldComponent } from '../shared/field.component';

@Component({
  selector: 'app-events-admin',
  imports: [ReactiveFormsModule, AvatarComponent, MonthPickerComponent, FieldComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <h2><span class="ta">நிகழ்வுகள்</span>Events</h2>
    <div class="split side">
    @if (editing() !== null) {
      <div class="edit-panel">
        <h3>{{ editing()?.id ? 'Edit' : 'Add' }} event</h3>
        <form [formGroup]="form" (ngSubmit)="save()" novalidate class="narrow">
          <app-field label="Title (English)" [control]="form.controls.title" [errors]="{ required: 'Required.' }"><input formControlName="title" /></app-field>
          <app-field label="தலைப்பு (Tamil)" [control]="form.controls.titleTa"><input formControlName="titleTa" /></app-field>
          <div class="row2">
            <app-field label="Date" [control]="form.controls.date" [errors]="{ required: 'Required.' }"><input type="date" formControlName="date" /></app-field>
            <app-field label="Pooja type" [control]="form.controls.type"><select formControlName="type">@for (t of types; track t) { <option>{{ t }}</option> }</select></app-field>
          </div>
          <label class="block-label"><input type="checkbox" formControlName="special" /> Special day – needs a sponsor (உபயம்)</label>
          <div class="f wide-f sponsor-pick">
            <label>Sponsors – families or individuals · உபயம் (one or more)</label>
            <div class="picked">
              @for (id of picked(); track id) { <span class="pill">{{ nameOf(id) }}<button type="button" aria-label="Remove sponsor" (click)="unpick(id)">×</button></span> }
              @if (!picked().length) { <span class="muted">No sponsor yet</span> }
            </div>
            <div class="ac">
              <input #sq autocomplete="off" placeholder="Search a family or a family member and add" role="combobox" aria-autocomplete="list" [attr.aria-expanded]="sopen() && matches().length > 0"
                (input)="query.set(sq.value); sopen.set(true); active.set(0)" (blur)="sopen.set(false)" (keydown)="key($event, sq)" />
              @if (sopen() && matches().length) {
                <ul class="ac-list" role="listbox">
                  @for (m of matches(); track m.id; let i = $index) {
                    <li role="option" [class.on]="i === active()" (mousedown)="$event.preventDefault(); add(m.id); sq.value = ''">
                      <app-avatar [name]="m.name" [photo]="m.photo" />
                      <span><b>{{ m.name }}</b><small>{{ m.sub }}</small></span>
                    </li>
                  }
                </ul>
              } @else if (sopen() && query().trim()) {
                <ul class="ac-list"><li class="muted">No matching donor</li></ul>
              }
            </div>
          </div>
          <app-field label="Status" [control]="form.controls.status"><select formControlName="status"><option>Draft</option><option>Published</option></select></app-field>
          <app-field label="Description" [control]="form.controls.description"><textarea rows="3" formControlName="description"></textarea></app-field>
          <div class="row-actions"><button class="btn btn-red btn-sm">Save</button><button type="button" class="btn btn-line btn-sm" (click)="editing.set(null)">Cancel</button></div>
        </form>
      </div>
    }
    <div class="panel">
      <div class="month-tools">
        <button type="button" class="btn btn-red btn-sm" (click)="edit(undefined)">+ Add event</button>
        <app-month-picker [value]="month()" (changed)="month.set($event)" />
        <input type="search" placeholder="Search events" aria-label="Search events" (input)="q.set($any($event.target).value)" />
        <span class="count">{{ rows().length }} events</span>
      </div>
      <div class="tools">
        <label class="block-label"><input type="checkbox" [checked]="onlyMissing()" (change)="onlyMissing.set($any($event.target).checked)" /> Only special days without a sponsor ({{ missing() }})</label>
      </div>
      <div class="tw"><table>
        <thead><tr><th>Date</th><th>Event</th><th>Type</th><th>Sponsor</th><th>Status</th><th>Actions</th></tr></thead>
        <tbody>
          @for (e of rows(); track e.id) {
            <tr>
              <td><span class="dcell"><b>{{ day(e.date) }}</b><small>{{ monthYear(e.date) }}</small></span></td><td>{{ e.title }}<br><small class="ta">{{ e.titleTa }}</small></td><td>{{ e.type }}</td><td [class.warn]="e.special && !e.sponsorIds?.length">{{ sponsorOf(e) || (e.special ? 'Not assigned' : '—') }}</td>
              <td><span [class]="'bd ' + e.status">{{ e.status }}</span></td>
              <td><div class="mini">
                <button type="button" class="btn btn-line btn-sm" (click)="edit(e)">Edit</button>
                <button type="button" class="btn btn-sm" [class]="e.status === 'Published' ? 'btn btn-line btn-sm' : 'btn btn-red btn-sm'" (click)="content.togglePublish(e.id)">{{ e.status === 'Published' ? 'Unpublish' : 'Publish' }}</button>
                <button type="button" class="btn btn-line btn-sm" (click)="remove(e)">Delete</button>
              </div></td>
            </tr>
          }
        </tbody>
      </table></div>
      <p class="hint">Only Published events appear on the public site.</p>
    </div>
    </div>`,
})
export class EventsAdminComponent {
  protected readonly content = inject(ContentService);
  private readonly fb = inject(NonNullableFormBuilder);
  protected readonly types = POOJA_TYPES;
  protected readonly editing = signal<Partial<PoojaEvent> | null>(null);
  protected readonly onlyMissing = signal(false);
  protected readonly missing = computed(() => this.content.events().filter(e => e.special && !e.sponsorIds?.length).length);
  protected readonly month = signal(todayIso().slice(0, 7));
  protected readonly q = signal('');
  protected readonly rows = computed(() => [...this.content.events()]
    .filter(e => this.month() === 'all' || e.date.startsWith(this.month()))
    .filter(e => !this.q().trim() || foldSpelling(`${e.title} ${e.titleTa}`).includes(foldSpelling(this.q().trim())))
    .filter(e => !this.onlyMissing() || (e.special && !e.sponsorIds?.length))
    .sort((a, b) => a.date.localeCompare(b.date)));

  protected readonly form = this.fb.group({
    title: ['', [Validators.required, Validators.pattern(/\S/)]], titleTa: [''], date: ['', Validators.required],
    type: this.fb.control<PoojaEvent['type']>('Daily Pooja'), status: this.fb.control<PoojaEvent['status']>('Draft'), description: [''], special: [false],
  });

  protected readonly picked = signal<string[]>([]);
  protected nameOf = (id: string) => this.content.sponsorLabel(id);
  /** Every choosable sponsor: the complete family, or any single member of it. */
  protected readonly options = computed(() => this.content.families().flatMap(f => [
    { id: f.id, name: f.name, photo: f.photo, sub: `${f.kind ?? 'Family'}${f.place ? ' · ' + f.place : ''} · ${f.tier}`, text: `${f.name} ${f.member} ${f.place ?? ''} ${(f.people ?? []).map(p => p.name).join(' ')}` },
    ...(f.kind === 'Individual' ? [] : (f.people ?? []).map((p, i) => ({
      id: `${f.id}#${i}`, name: p.name, photo: p.photo || f.photo, sub: `Member of ${f.name}`, text: `${p.name} ${f.name} ${f.place ?? ''}`,
    }))),
  ]));
  protected readonly available = computed(() => this.options().filter(o => !this.picked().includes(o.id)));
  protected readonly query = signal('');
  protected readonly sopen = signal(false);
  protected readonly active = signal(0);
  /** Donors not yet chosen that match what was typed; the list stays closed until something is typed. */
  protected readonly matches = computed(() => {
    const q = this.query().trim().toLowerCase();
    if (!q) return [];
    return this.available().filter(o => o.text.toLowerCase().includes(q)).slice(0, 20);
  });
  protected add(id: string): void { if (id && !this.picked().includes(id)) this.picked.update(l => [...l, id]); this.query.set(''); this.active.set(0); }
  protected key(e: KeyboardEvent, input: HTMLInputElement): void {
    const n = this.matches().length;
    if (!n) return;
    if (e.key === 'ArrowDown') { e.preventDefault(); this.sopen.set(true); this.active.set((this.active() + 1) % n); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); this.active.set((this.active() + n - 1) % n); }
    else if (e.key === 'Enter' && this.sopen()) { e.preventDefault(); this.add(this.matches()[this.active()].id); input.value = ''; }
    else if (e.key === 'Escape') this.sopen.set(false);
  }
  protected unpick(id: string): void { this.picked.update(l => l.filter(x => x !== id)); }
  protected day = (iso: string) => iso.slice(8, 10);
  protected monthYear = (iso: string) => {
    const d = new Date(iso + 'T00:00');
    return `${d.toLocaleDateString('en-IN', { weekday: 'short' })}, ${d.toLocaleDateString('en-IN', { month: 'short', year: 'numeric' })}`;
  };
  protected sponsorOf(e: PoojaEvent): string { return (e.sponsorIds ?? []).map(this.nameOf).join(', '); }

  protected edit(event?: PoojaEvent): void {
    this.picked.set(event?.sponsorIds ?? []);
    this.form.reset({ special: false, ...(event ?? { title: '', titleTa: '', date: offsetIso(7), type: 'Daily Pooja', status: 'Draft', description: '' }) });
    this.editing.set(event ?? {});
  }

  protected save(): void {
    if (this.form.invalid) { this.form.markAllAsTouched(); return; }
    this.content.saveEvent({ ...this.form.getRawValue(), sponsorIds: this.picked(), id: this.editing()?.id });
    this.editing.set(null);
  }

  protected remove(event: PoojaEvent): void {
    if (confirm(`Delete "${event.title}"?`)) this.content.deleteEvent(event.id);
  }
}
