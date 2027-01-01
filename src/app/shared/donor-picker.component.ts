import { tamilNameOf, tamilWords } from '../core/tamil';
import { ChangeDetectionStrategy, Component, computed, inject, input, output, signal } from '@angular/core';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { ContentService } from '../core/content.service';
import { Family } from '../core/models';
import { AvatarComponent } from './avatar.component';

/** People recorded in a family: its head and listed members. */
export function membersOf(f: Family): string[] {
  return [...new Set([f.member, ...(f.people ?? []).map(p => p.name)].map(n => (n ?? '').trim()).filter(n => n && n !== f.name))];
}

/** Dropdown of existing donors: opens on click, filters while typing, and still accepts a new name. */
type Row = { key: string; family: Family; person: string; photo?: string };

@Component({
  selector: 'app-donor-picker',
  imports: [ReactiveFormsModule, AvatarComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="ac pick">
      <input [formControl]="control()" autocomplete="off" placeholder="Search family or member name" role="combobox" aria-autocomplete="list" [attr.aria-expanded]="open()"
        (focus)="show()" (click)="show()" (input)="type($event)" (blur)="open.set(false)" (keydown)="key($event)" />
      @if (open()) {
        <ul class="ac-list" role="listbox">
          @for (r of rows(); track r.key; let i = $index) {
            <li role="option" [attr.aria-selected]="i === active()" [class.on]="i === active()" (mousedown)="$event.preventDefault(); pick(r)">
              <app-avatar [name]="ta(r, r.person || r.family.name)" [photo]="r.photo" />
              @if (r.person) {
                <span><b>{{ ta(r, r.person) }}</b><small>Member of {{ ta(r, r.family.name) }}</small></span>
              } @else {
                <span><b>{{ ta(r, r.family.name) }}</b><small>{{ r.family.kind ?? 'Family' }}@if (r.family.member && r.family.member !== r.family.name) { · {{ ta(r, r.family.member) }} }@if (r.family.place) { · {{ r.family.placeTa || r.family.place }} }</small></span>
              }
            </li>
          } @empty { <li class="muted">No match. It will be added as a new donor.</li> }
        </ul>
      }
    </div>`,
})
export class DonorPickerComponent {
  readonly control = input.required<FormControl<string>>();
  readonly picked = output<Family>();
  /** Emitted after `picked` when the user chose one person of a family. */
  readonly member = output<string>();
  private readonly content = inject(ContentService);
  protected readonly query = signal('');
  protected readonly open = signal(false);
  protected readonly active = signal(0);

  protected ta = (r: Row, name: string) => tamilNameOf(r.family, name);

  /** Every family; while searching, the members whose names match come first. */
  protected readonly rows = computed<Row[]>(() => {
    const q = this.query().trim().toLowerCase();
    const has = (text: string) => text.toLowerCase().includes(q);
    const families = [...this.content.families()].sort((a, b) => a.name.localeCompare(b.name));
    const people: Row[] = !q ? [] : families.filter(f => f.kind !== 'Individual').flatMap(f => membersOf(f).filter(m => has(`${m} ${tamilNameOf(f, m)}`))
      .map(person => ({ key: `${f.id}:${person}`, family: f, person, photo: f.people?.find(p => p.name.trim() === person)?.photo || (person === f.member.trim() ? f.headPhoto : undefined) })));
    const whole: Row[] = families.filter(f => has([f.name, f.member, f.place, ...(f.people ?? []).map(p => p.name), tamilWords(f)].join(' ')))
      .map(f => ({ key: f.id, family: f, person: '', photo: f.photo }));
    return [...people, ...whole];
  });

  /** Opening always lists everyone; filtering starts once the user types. */
  protected show(): void {
    if (this.open()) return;
    this.query.set('');
    this.active.set(0);
    this.open.set(true);
  }

  protected type(e: Event): void {
    this.query.set((e.target as HTMLInputElement).value);
    this.active.set(0);
    this.open.set(true);
  }

  protected pick(r: Row): void {
    this.control().setValue(r.family.name);
    this.open.set(false);
    this.picked.emit(r.family);
    if (r.person) this.member.emit(r.person);
  }

  protected key(e: KeyboardEvent): void {
    const n = this.rows().length;
    if (e.key === 'ArrowDown' && !this.open()) { e.preventDefault(); this.show(); return; }
    if (!this.open()) return;
    if (e.key === 'Escape') this.open.set(false);
    if (!n) return;
    if (e.key === 'ArrowDown') this.active.set((this.active() + 1) % n);
    else if (e.key === 'ArrowUp') this.active.set((this.active() + n - 1) % n);
    else if (e.key === 'Enter') this.pick(this.rows()[this.active()]);
    else return;
    e.preventDefault();
    const list = (e.target as HTMLElement).nextElementSibling;
    setTimeout(() => list?.querySelector('li.on')?.scrollIntoView({ block: 'nearest' }));
  }
}
