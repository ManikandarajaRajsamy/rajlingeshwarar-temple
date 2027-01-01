import { tamilNameOf, tamilWords } from '../core/tamil';
import { PreviewService } from '../core/preview';
import { ChangeDetectionStrategy, Component, computed, effect, inject, input, signal, untracked } from '@angular/core';
import { Router } from '@angular/router';
import { AbstractControl, NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ContentService } from '../core/content.service';
import { FinanceService } from '../core/finance.service';
import { InrPipe, ShortDatePipe } from '../shared/format.pipes';
import { ToastService } from '../core/ui.service';
import { Donation, Family, POOJA_TYPES, PoojaEvent } from '../core/models';
import { foldSpelling, offsetIso, todayIso } from '../core/utils';
import { AvatarComponent } from '../shared/avatar.component';
import { MonthPickerComponent } from '../shared/month-picker.component';
import { FieldComponent } from '../shared/field.component';

type Step = 'details' | 'sponsors' | 'publish';
interface Chooser { id: string; name: string; persons: { id: string; name: string }[]; }



import { ReceiptDownloadsComponent } from './receipt-downloads.component';

@Component({
  selector: 'app-events-admin',
  imports: [ReceiptDownloadsComponent, ReactiveFormsModule, AvatarComponent, MonthPickerComponent, FieldComponent, InrPipe, ShortDatePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (editing(); as ed) {
    <form class="dform evf" [formGroup]="form" (ngSubmit)="save()" novalidate>
      <div class="pagebar">
        <h2>{{ ed.id ? 'Edit event' : 'Add event' }} <span class="ta">நிகழ்வு</span></h2>
        <button type="button" class="btn btn-line btn-sm" (click)="close()">← Back to events</button>
      </div>

      <div class="df-shell">
      <aside class="panel df-side">
        <div class="evf-date">
          @if (form.controls.date.value; as d) { <b>{{ day(d) }}</b><small>{{ weekday(d) }} · {{ monthYear(d) }}</small> } @else { <b>–</b><small>No date</small> }
        </div>
        <p class="evf-title">{{ form.controls.title.value || 'New pooja' }}<small>{{ form.controls.type.value }}</small></p>
        <nav class="df-steps" aria-label="Event form steps">
          @for (t of steps; track t.id; let n = $index) {
            <button type="button" [class.on]="step() === t.id" [attr.aria-current]="step() === t.id ? 'step' : null" (click)="step.set(t.id)"><i>{{ n + 1 }}</i><span>{{ t.label }}<small class="ta">{{ t.ta }}</small></span></button>
          }
        </nav>
      </aside>

      <div class="panel df-main">
        <section [hidden]="step() !== 'details'">
          <header><h3>Pooja details</h3><p>Name, date and kind of pooja.</p></header>
          <div class="evf-two">
            <app-field label="Title (English)" [control]="form.controls.title" [errors]="{ required: 'Required.', pattern: 'Required.' }"><input formControlName="title" /></app-field>
            <app-field label="தலைப்பு (Tamil)" [control]="form.controls.titleTa"><input formControlName="titleTa" /></app-field>
            <app-field label="Date" [control]="form.controls.date" [errors]="{ required: 'Required.', past: 'This day is over. Choose today or later.' }"><input type="date" [min]="today" formControlName="date" /></app-field>
            <app-field label="Pooja type" [control]="form.controls.type"><select formControlName="type">@for (t of types; track t) { <option [value]="t">{{ t }}</option> }</select></app-field>
          </div>
          <label class="df-consent"><input type="checkbox" formControlName="special" /> Special day – should be booked by a family</label>
        </section>

        <section [hidden]="step() !== 'sponsors'">
          <header><h3>Bookings <em>{{ choosers().length }}</em></h3><p>Add one or more families or individuals. For a family, choose everyone or only some people.</p></header>
          <div class="ac">
            <input #sq autocomplete="off" aria-label="Add a family" placeholder="Search a family or a family member and add" role="combobox" aria-autocomplete="list" [attr.aria-expanded]="sopen() && matches().length > 0"
              (input)="query.set(sq.value); sopen.set(true); active.set(0)" (blur)="sopen.set(false)" (keydown)="key($event, sq)" />
            @if (sopen() && matches().length) {
              <ul class="ac-list" role="listbox">
                @for (m of matches(); track m.id; let n = $index) {
                  <li role="option" [class.on]="n === active()" (mousedown)="$event.preventDefault(); add(m.id); sq.value = ''">
                    <app-avatar [name]="m.name" [photo]="m.photo" />
                    <span><b>{{ m.name }}</b><small>{{ m.sub }}</small></span>
                  </li>
                }
              </ul>
            } @else if (sopen() && query().trim()) {
              <ul class="ac-list"><li class="muted">No matching donor</li></ul>
            }
          </div>
          @if (choosers().length) {
            <dl class="evf-sum">
              <div><dt>Received</dt><dd>{{ collected(editing()?.id ?? '') | inr }}</dd></div>
              <div><dt>Goes to fund</dt><dd>Event bookings</dd></div>
            </dl>
          }
          @for (c of choosers(); track c.id) {
            @let paid = paidBy(c.name);
            <article class="evf-sp">
              <header>
                <app-avatar [name]="c.name" [photo]="c.photo" />
                <span><b>{{ c.name }}</b><small>{{ c.sub }}</small></span>
                <i class="evf-state" [class.ok]="paid.length">{{ paid.length ? (sumOf(paid) | inr) + ' received' : 'Not paid' }}</i>
                @if (!paid.length) { <button type="button" class="evf-link evf-off" [attr.aria-label]="'Remove ' + c.name" (click)="removeFamily(c.id)">Remove</button> }
              </header>
              @if (c.persons.length) {
                <div class="evf-pick" role="group" [attr.aria-label]="'Who is booking from ' + c.name">
                  <button type="button" [class.on]="picked().includes(c.id)" [attr.aria-pressed]="picked().includes(c.id)" (click)="toggle(c.id)">Whole family</button>
                  @for (m of c.persons; track m.id) { <button type="button" [class.on]="picked().includes(m.id)" [attr.aria-pressed]="picked().includes(m.id)" (click)="toggle(m.id)">{{ m.name }}@if (m.head) { <em>Head</em> }</button> }
                </div>
              }
              <div class="evf-pay">
                @for (d of paid; track d.id) {
                  <div class="evf-rcpt" [class.open]="moving() === d.id">
                    <div class="evf-paid">
                      <span class="tick" aria-hidden="true">✓</span>
                      <div class="who"><b>{{ d.amount | inr }}</b><strong>{{ d.tax?.name || d.donorName }}</strong><small>{{ d.method }} · {{ d.receiptNo }} · {{ d.date | shortDate }}@if (d.tax) { · <em class="tag80">80G</em> }</small></div>
                      <div class="acts">
                        <app-receipt-downloads [donation]="d" />
                        <button type="button" class="mv" [class.on]="moving() === d.id" [attr.aria-expanded]="moving() === d.id" [attr.aria-label]="'Move payment ' + d.receiptNo" (click)="toggleMove(d.id)"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 8h13m-4-4 4 4-4 4M20 16H7m4-4-4 4 4 4"/></svg>Move</button>
                        <button type="button" class="rm" [attr.aria-label]="'Delete payment ' + d.receiptNo" (click)="deletePayment(d)"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v5M14 11v5"/></svg>Delete</button>
                      </div>
                    </div>
                    @if (moving() === d.id) {
                      <div class="evf-move">
                        <h6>Move to which pooja? <small>Today or later</small></h6>
                        <input type="search" aria-label="Search poojas" placeholder="Search by pooja name" [value]="moveQuery()" (input)="moveQuery.set($any($event.target).value)" />
                        <div class="list" role="radiogroup" aria-label="Poojas">
                          @for (e of moveTargets(); track e.id) {
                            <button type="button" role="radio" [attr.aria-checked]="moveTo() === e.id" [class.on]="moveTo() === e.id" (click)="moveTo.set(e.id)">
                              <span class="dt"><b>{{ day(e.date) }}</b>{{ monthYear(e.date) }}</span>
                              <span class="nm"><b>{{ e.title }}</b><small>{{ e.type }}@if (e.status === 'Draft') { <em>Draft</em> }</small></span>
                              <i aria-hidden="true"></i>
                            </button>
                          } @empty { <p>No pooja matches.</p> }
                        </div>
                        <div class="foot">
                          <p>The booking moves with the money, and that pooja is shown on the website. Unsaved changes on this page are dropped.</p>
                          <button type="button" class="btn btn-line btn-sm" (click)="toggleMove(d.id)">Cancel</button>
                          <button type="button" class="btn btn-maroon btn-sm" [disabled]="!moveTo() || busy()" (click)="movePayment(d)">Move {{ d.amount | inr }}</button>
                        </div>
                      </div>
                    }
                  </div>
                }
                <button type="button" class="evf-more" (click)="pay(c.id)">{{ paid.length ? '+ Add another payment' : '+ Record a payment' }}</button>
              </div>
            </article>
          } @empty { <p class="evf-none">No booking yet. Search above to add one.</p> }
        </section>

        <section [hidden]="step() !== 'publish'">
          <header><h3>Description &amp; website</h3><p>What visitors read, and whether they see it.</p></header>
          <app-field label="Description" [control]="form.controls.description"><textarea rows="5" formControlName="description"></textarea></app-field>
          <label class="evf-pub"><span class="dl-switch"><input type="checkbox" role="switch" [checked]="form.controls.status.value === 'Published'" (change)="form.controls.status.setValue($any($event.target).checked ? 'Published' : 'Draft')" /><i></i></span>
            <span><b>Show on the website</b><small>{{ form.controls.status.value === 'Published' ? 'Visitors can see this pooja.' : 'Saved as a draft, hidden from visitors.' }}</small></span></label>
        </section>

        <div class="df-actions">
          @if (nextStep(-1); as prev) { <button type="button" class="btn btn-line df-back" (click)="step.set(prev)">← Back</button> }
          <button type="button" class="btn btn-line" (click)="close()">Cancel</button>
          @if (nextStep(1); as next) { <button type="button" class="btn btn-line" (click)="step.set(next)">Next →</button> }
          <button type="button" class="btn btn-line pv-btn" (click)="openPreview()">Preview</button>
          <button class="btn btn-maroon">Save event</button>
        </div>
      </div>
      </div>
    </form>
    } @else {
    <div class="pagebar">
      <h2>Events <span class="ta">நிகழ்வுகள்</span></h2>
      <div class="todaybar"><span>Poojas <b>{{ inMonth().length }}</b></span><span>Booked <b>{{ sponsored() }}</b></span><span>Drafts <b>{{ drafts() }}</b></span></div>
    </div>

    <div class="panel ev">
      <div class="ev-bar">
        <app-month-picker [value]="month()" (changed)="month.set($event)" />
        <input class="ev-search" type="search" placeholder="Search events" aria-label="Search events" (input)="q.set($any($event.target).value)" />
        <div class="pb-tabs" role="group" aria-label="Filter">
          <button type="button" [class.on]="!onlyMissing()" [attr.aria-pressed]="!onlyMissing()" (click)="onlyMissing.set(false)">All</button>
          <button type="button" [class.on]="onlyMissing()" [attr.aria-pressed]="onlyMissing()" (click)="onlyMissing.set(true)">Not booked <em>{{ missing() }}</em></button>
        </div>
        <button type="button" class="btn btn-maroon btn-sm ev-add" (click)="edit(undefined)">+ Add event</button>
      </div>

      <div class="ag">
        @for (g of days(); track g.date) {
          <section [class.past]="g.date < today" [class.today]="g.date === today">
            <time [attr.datetime]="g.date"><b>{{ day(g.date) }}</b><small>{{ weekday(g.date) }}</small>@if (month() === 'all') { <small>{{ monthYear(g.date) }}</small> }@if (g.date === today) { <em>Today</em> }</time>
            <ul>
              @for (e of g.items; track e.id) {
                <li>
                  @if (g.date < today) {
                    <div class="ag-name"><b>{{ e.title }}</b><small><span class="ta">{{ e.titleTa }}</span>@if (e.titleTa) { · }{{ e.type }}</small></div>
                    <div class="ag-who">
                      @for (id of e.sponsorIds ?? []; track id) { <span [title]="nameOf(id)">{{ nameOf(id) }}</span> }
                      @if (!e.sponsorIds?.length) { <em>Not booked</em> }
                      @if (collected(e.id); as sum) { <i class="got">{{ sum | inr }} received</i> }
                    </div>
                    <p class="ag-done">{{ e.status === 'Published' ? 'Completed' : 'Draft' }}</p>
                  } @else {
                    <button type="button" class="ag-name" (click)="edit(e)"><b>{{ e.title }}</b><small><span class="ta">{{ e.titleTa }}</span>@if (e.titleTa) { · }{{ e.type }}</small></button>
                    <div class="ag-who">
                      @for (id of e.sponsorIds ?? []; track id) { <span [title]="nameOf(id)">{{ nameOf(id) }}</span> }
                      @if (!e.sponsorIds?.length) { <button type="button" [class.need]="e.special" (click)="book(e)">{{ e.special ? '+ Needs booking' : '+ Add booking' }}</button> }
                    @else if (collected(e.id); as sum) { <i class="got">{{ sum | inr }} received</i> }
                    @else { <button type="button" class="need" (click)="book(e)">Collect payment</button> }
                    </div>
                    <label class="dl-switch" [title]="e.status === 'Published' ? 'Shown on the website' : 'Draft'"><input type="checkbox" role="switch" [checked]="e.status === 'Published'" (change)="content.togglePublish(e.id)" [attr.aria-label]="'Show ' + e.title + ' on the website'" /><i></i></label>
                    <div class="ag-acts">
                      <button type="button" [attr.aria-label]="'Edit ' + e.title" title="Edit" (click)="edit(e)"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 20h4L19 9l-4-4L4 16v4zM14 6l4 4"/></svg></button>
                      <button type="button" class="del" [attr.aria-label]="'Delete ' + e.title" title="Delete" (click)="remove(e)"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 7h16M10 11v6M14 11v6M5 7l1 13h12l1-13M9 7V4h6v3"/></svg></button>
                    </div>
                  }
                </li>
              }
            </ul>
          </section>
        } @empty { <p class="ag-none">No events match.</p> }
      </div>
      <p class="hint">{{ rows().length }} shown. Past days are kept as a record and cannot be changed.</p>
    </div>
    }`,
})
export class EventsAdminComponent {
  protected readonly content = inject(ContentService);
  private readonly fb = inject(NonNullableFormBuilder);
  protected readonly types = POOJA_TYPES;
  protected sumOf(list: Donation[]): number { return list.reduce((sum, d) => sum + d.amount, 0); }
  protected readonly finance = inject(FinanceService);
  private readonly toast = inject(ToastService);

  private readonly payments = computed(() => this.finance.donations().filter(d => d.eventId && d.status === 'Registered'));
  protected collected(eventId: string): number { return this.payments().filter(d => d.eventId === eventId).reduce((sum, d) => sum + d.amount, 0); }
  protected paidBy(family: string): Donation[] { return this.payments().filter(d => d.eventId === this.editing()?.id && d.family === family); }

  /** For a payment entered by mistake: it leaves the event and the totals, and is kept in the accounts as deleted. */
  protected deletePayment(d: Donation): void {
    this.toast.ask(`Delete the payment of ₹${d.amount.toLocaleString('en-IN')} (${d.receiptNo})? It is removed from this event and the totals.`, 'Delete', () => {
      this.finance.cancel(d.id, 'Deleted').then(
        () => this.toast.show('Payment deleted'),
        (error: Error) => this.toast.show(`Not deleted: ${error.message}`));
    });
  }

  /** Id of the payment whose list of poojas is open. */
  protected readonly moving = signal('');
  protected readonly moveQuery = signal('');
  protected readonly moveTo = signal('');
  protected readonly busy = signal(false);
  protected readonly moveTargets = computed(() => {
    const q = foldSpelling(this.moveQuery().trim());
    return this.content.events()
      .filter(e => e.id !== this.editing()?.id && e.date >= todayIso() && (!q || foldSpelling(`${e.title} ${e.titleTa}`).includes(q)))
      .sort((a, b) => a.date.localeCompare(b.date));
  });
  protected toggleMove(id: string): void {
    this.moving.update(open => open === id ? '' : id);
    this.moveQuery.set('');
    this.moveTo.set('');
  }
  protected movePayment(d: Donation): void {
    const to = this.content.events().find(e => e.id === this.moveTo());
    if (!to || this.busy()) return;
    this.busy.set(true);
    this.finance.move(d.id, to.id).then(
      // this page still holds the old booking, so it is closed rather than saved over the change
      () => { this.busy.set(false); this.toggleMove(d.id); this.close(); this.toast.show(`Payment moved to ${to.title}`); },
      (error: Error) => { this.busy.set(false); this.toast.show(`Not moved: ${error.message}`); });
  }

  private readonly router = inject(Router);
  /** Last part of the address: '' is the list, 'new' adds an event, otherwise the id of the event being edited. */
  readonly page = input('');
  protected readonly steps: { id: Step; label: string; ta: string }[] = [
    { id: 'details', label: 'Pooja details', ta: 'பூஜை விவரம்' }, { id: 'sponsors', label: 'Bookings', ta: 'முன்பதிவு' }, { id: 'publish', label: 'Website', ta: 'இணையதளம்' },
  ];
  protected readonly step = signal<Step>('details');
  private startStep: Step = 'details';
  protected nextStep(by: 1 | -1): Step | undefined { return this.steps[this.steps.findIndex(t => t.id === this.step()) + by]?.id; }

  constructor() {
    effect(() => {
      const page = this.page();
      untracked(() => this.open(page));
    });
  }
  protected readonly editing = signal<Partial<PoojaEvent> | null>(null);
  protected readonly onlyMissing = signal(false);
  protected readonly month = signal(todayIso().slice(0, 7));
  protected readonly today = todayIso();
  protected readonly inMonth = computed(() => this.content.events().filter(e => this.month() === 'all' || e.date.startsWith(this.month())));
  protected readonly missing = computed(() => this.inMonth().filter(e => this.needsSponsor(e)).length);
  /** Only days still to come can be given a sponsor. */
  private needsSponsor(e: PoojaEvent): boolean { return !!e.special && !e.sponsorIds?.length && e.date >= todayIso(); }
  protected readonly sponsored = computed(() => this.inMonth().filter(e => e.sponsorIds?.length).length);
  protected readonly drafts = computed(() => this.inMonth().filter(e => e.status !== 'Published').length);
  protected readonly q = signal('');
  protected readonly rows = computed(() => [...this.inMonth()]
    .filter(e => !this.q().trim() || foldSpelling(`${e.title} ${e.titleTa}`).includes(foldSpelling(this.q().trim())))
    .filter(e => !this.onlyMissing() || this.needsSponsor(e))
    .sort((a, b) => a.date.localeCompare(b.date)));

  protected readonly days = computed(() => [...new Set(this.rows().map(e => e.date))].map(date => ({ date, items: this.rows().filter(e => e.date === date) })));

  protected readonly form = this.fb.group({
    title: ['', [Validators.required, Validators.pattern(/\S/)]], titleTa: [''], date: ['', [Validators.required, (c: AbstractControl<string>) => c.value && c.value < todayIso() ? { past: true } : null]],
    type: this.fb.control<PoojaEvent['type']>('Daily Pooja'), status: this.fb.control<PoojaEvent['status']>('Draft'), description: [''], special: [false],
  });

  protected readonly picked = signal<string[]>([]);
  protected nameOf = (id: string) => this.content.sponsorLabel(id);
  /** Every choosable sponsor: the complete family, or any single member of it. */
  protected readonly options = computed(() => this.content.families().flatMap(f => [
    { id: f.id, name: f.nameTa || f.name, photo: f.photo, sub: `${f.kind ?? 'Family'}${f.place ? ' · ' + f.place : ''}`, text: `${f.name} ${f.member} ${f.place ?? ''} ${(f.people ?? []).map(p => p.name).join(' ')} ${tamilWords(f)}` },
    ...this.personsOf(f).map(p => ({
      id: p.id, name: tamilNameOf(f, p.name), photo: p.photo || f.photo, sub: `${p.head ? 'Head' : 'Member'} of ${f.nameTa || f.name}`, text: `${p.name} ${f.name} ${f.place ?? ''} ${tamilWords(f)}`,
    })),
  ]));
  /** People of a family who can sponsor on their own; the head is added when not already listed as a member. */
  private personsOf(f: Family): { id: string; name: string; photo?: string; head: boolean }[] {
    if (f.kind === 'Individual') return [];
    const head = (f.member ?? '').trim();
    const members = (f.people ?? []).map((p, i) => ({ id: `${f.id}#${i}`, name: p.name, photo: p.photo, head: p.name.trim() === head }));
    const listed = members.some(p => p.head);
    return head && head !== f.name && !listed ? [{ id: `${f.id}#head`, name: head, photo: f.headPhoto, head: true }, ...members] : members;
  }
  /** For every family already chosen: the whole family or any of its people, to tick on and off. */
  protected readonly choosers = computed(() => [...new Set(this.picked().map(id => id.split('#')[0]))]
    .map(id => this.content.families().find(f => f.id === id))
    .filter((f): f is Family => !!f)
    .map(f => ({ id: f.id, name: f.nameTa || f.name, photo: f.photo, sub: `${f.kind ?? 'Family'}${f.place ? ' · ' + f.place : ''}`, persons: this.personsOf(f) })));
  protected removeFamily(id: string): void { this.picked.update(l => l.filter(x => x.split('#')[0] !== id)); }
  /** Choosing a person replaces "whole family"; choosing the whole family replaces its people. */
  protected toggle(id: string): void {
    const [family, person] = id.split('#');
    // a family that has paid for this event cannot be unticked altogether
    const name = this.content.families().find(f => f.id === family)?.name ?? '';
    if (this.picked().includes(id) && this.paidBy(name).length && !this.picked().some(x => x !== id && x.split('#')[0] === family)) {
      this.toast.show('A payment has been received, so this booking stays on the event.');
      return;
    }
    this.picked.update(list => list.includes(id) ? list.filter(x => x !== id)
      : [...list.filter(x => person === undefined ? x.split('#')[0] !== family : x !== family), id]);
  }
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
    if (e.key === 'Enter') e.preventDefault(); // choosing a sponsor must not save the event
    if (!n) return;
    if (e.key === 'ArrowDown') { e.preventDefault(); this.sopen.set(true); this.active.set((this.active() + 1) % n); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); this.active.set((this.active() + n - 1) % n); }
    else if (e.key === 'Enter' && this.sopen()) { e.preventDefault(); this.add(this.matches()[this.active()].id); input.value = ''; }
    else if (e.key === 'Escape') this.sopen.set(false);
  }
  protected unpick(id: string): void { this.picked.update(l => l.filter(x => x !== id)); }
  protected day = (iso: string) => iso.slice(8, 10);
  protected weekday = (iso: string) => new Date(iso + 'T00:00').toLocaleDateString('en-GB', { weekday: 'short' });
  protected monthYear = (iso: string) => new Date(iso + 'T00:00').toLocaleDateString('en-GB', { month: 'short', year: 'numeric' });
  protected edit(event?: PoojaEvent, step: Step = 'details'): void {
    if (event && event.date < todayIso()) return;
    this.startStep = step;
    this.router.navigate(['/admin/events', event?.id ?? 'new']);
  }
  /** Booking from the list opens the payment screen; with several families booked, the event itself, to choose one. */
  protected book(e: PoojaEvent): void {
    if (e.date < todayIso()) return;
    const families = [...new Set((e.sponsorIds ?? []).map(s => s.split('#')[0]))];
    if (families.length > 1) { this.edit(e, 'sponsors'); return; }
    void this.router.navigate(['/admin/add-donation/event', e.id, ...families]).then(() => window.scrollTo({ top: 0 }));
  }
  protected close(): void { this.router.navigateByUrl('/admin/events'); }

  private open(page: string): void {
    if (!page) { this.editing.set(null); return; }
    const event = this.content.events().find(e => e.id === page);
    // unknown ids and days that are over go back to the list
    if (page !== 'new' && (!event || event.date < todayIso())) { this.close(); return; }
    this.picked.set(event?.sponsorIds ?? []);
    this.query.set('');
    this.form.reset({ special: false, ...(event ?? { title: '', titleTa: '', date: offsetIso(7), type: 'Daily Pooja', status: 'Draft', description: '' }) });
    // coming back from a payment opens the bookings again
    this.step.set(history.state?.step ?? this.startStep);
    this.startStep = 'details';
    this.editing.set(event ?? {});
    window.scrollTo({ top: 0 });
  }

  protected save(): void {
    if (!this.keep()) return;
    this.toast.show('Event saved');
    this.close();
  }

  /** Money is taken on the same screen as a donation. The event is saved first, so the booking is not lost. */
  protected pay(familyId: string): void {
    const id = this.keep();
    if (id) void this.router.navigate(['/admin/add-donation/event', id, familyId]).then(() => window.scrollTo({ top: 0 }));
  }

  private readonly previews = inject(PreviewService);
  protected openPreview(): void {
    if (this.form.invalid) { this.step.set('details'); this.form.markAllAsTouched(); return; }
    const v = this.form.getRawValue(), id = this.editing()?.id ?? 'preview';
    const event = { ...this.editing(), ...v, id, title: v.title.trim(), sponsorIds: this.picked(), status: 'Published' } as PoojaEvent;
    const events = [...this.content.events().filter(e => e.id !== id), event];
    this.previews.open({ patch: { events }, section: 'events', dirty: true, save: () => this.save() });
  }

  private keep(): string | null {
    if (this.form.invalid) { this.step.set('details'); this.form.markAllAsTouched(); return null; }
    const v = this.form.getRawValue();
    // a booked family is shown on the website, which lists published poojas only
    const status = this.picked().length ? 'Published' : v.status;
    const id = this.content.saveEvent({ ...v, status, title: v.title.trim(), sponsorIds: this.picked(), id: this.editing()?.id });
    if (this.month() !== 'all') this.month.set(v.date.slice(0, 7));
    return id;
  }

  protected remove(event: PoojaEvent): void {
    if (event.date < todayIso()) return;
    this.toast.ask(`Delete “${event.title}”?`, 'Delete', () => {
      this.content.deleteEvent(event.id);
      this.toast.show('Event deleted');
    });
  }
}
