import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { ta } from '../core/tamil';
import { AbstractControl, FormControl, NonNullableFormBuilder, ReactiveFormsModule, ValidationErrors, Validators } from '@angular/forms';
import { ContentService } from '../core/content.service';

import { COUNTRIES } from '../core/phone';
import { FieldComponent } from '../shared/field.component';
import { PhotoComponent } from '../shared/photo.component';
import { ParallaxDirective } from '../shared/parallax.directive';
import { RevealDirective } from '../shared/reveal.directive';

@Component({
  selector: 'app-contact',
  imports: [ParallaxDirective, ReactiveFormsModule, FieldComponent, PhotoComponent, RevealDirective],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '(document:click)': 'onDoc($event)' },
  template: `
    <section id="contact" class="contact" appParallax>
      <div class="tex" aria-hidden="true"><app-photo [src]="c().image" alt="" /></div>
      <div class="wrap in">
        <form [formGroup]="form" (ngSubmit)="submit()" novalidate appReveal>
          <h2 class="h2 flush">{{ c().titleTa || c().title }}</h2>
          <div class="topics" role="group" aria-label="என் விருப்பம்">
            <span>என் விருப்பம்</span>
            @for (t of topics; track t) { <button type="button" [class.on]="topic() === t" [attr.aria-pressed]="topic() === t" (click)="chooseTopic(t)">{{ label(t) }}</button> }
          </div>
          <div class="row2">
            <app-field label="பெயர்" [control]="form.controls.first" [errors]="{ required: 'பெயர் தேவை.' }"><input formControlName="first" autocomplete="given-name" /></app-field>
            <app-field label="தந்தை / குடும்பப் பெயர்" [control]="form.controls.last"><input formControlName="last" autocomplete="family-name" /></app-field>
          </div>
          @if (other()) {
            <app-field label="பொருள்" [control]="form.controls.subject"><input formControlName="subject" placeholder="எதைப் பற்றிப் பேச விரும்புகிறீர்கள்?" /></app-field>
          }
          <div class="row2 row-reach">
          <app-field label="கைபேசி எண்" [control]="form.controls.mobile" [errors]="{ required: 'கைபேசி எண் தேவை.', mobile: mobileHint() }">
              <div class="phone-in">
<div class="cc" (keydown)="onKey($event)">
                  <button type="button" class="cc-btn" aria-haspopup="listbox" [attr.aria-expanded]="open()" aria-label="நாட்டுக் குறியீடு" (click)="toggle()">
                    <span>{{ cur().code === 'XX' ? 'பிற' : cur().code }}@if (cur().dial !== '+') { <b>{{ cur().dial }}</b> }</span>
                    <svg width="12" height="8" viewBox="0 0 12 8" aria-hidden="true"><path d="M1 1l5 5 5-5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>
                  </button>
                  @if (open()) {
                    <ul class="cc-list" role="listbox" aria-label="நாடு">
                      @for (k of countries; track k.code; let i = $index) {
                        <li role="option" [class.on]="k.code === cur().code" [class.hot]="i === hot()" [attr.aria-selected]="k.code === cur().code" (click)="pick(k.code)" (mouseenter)="hot.set(i)">
                          <span>{{ label(k.name) }}</span>@if (k.dial !== '+') { <b>{{ k.dial }}</b> }
                        </li>
                      }
                    </ul>
                  }
                </div>
                <input formControlName="mobile" inputmode="tel" maxlength="16" autocomplete="tel-national" [placeholder]="placeholder()" />
              </div>
            </app-field>
          <app-field label="மின்னஞ்சல் (விருப்பம்)" [control]="form.controls.email" [errors]="{ email: 'சரியான மின்னஞ்சலை உள்ளிடவும்.' }"><input type="email" formControlName="email" autocomplete="email" /></app-field>
          </div>
          <app-field label="செய்தி (குறைந்தது 10 எழுத்துகள்)" [control]="form.controls.message" [errors]="{ required: 'செய்தி தேவை.', minlength: 'செய்தி குறைந்தது 10 எழுத்துகள் இருக்க வேண்டும்.' }">
            <textarea formControlName="message" maxlength="2000"></textarea>
          </app-field>
          <button class="btn btn-red" [disabled]="sending()">{{ sending() ? 'அனுப்பப்படுகிறது…' : c().button }}</button>
          <div aria-live="polite">
            @if (sent()) { <div class="ok mt">நன்றி! உங்கள் செய்தி ஆலய அலுவலகத்தை அடைந்தது. உங்கள் கைபேசியில் தொடர்பு கொள்வோம்.</div> }
            @if (failed()) { <p class="err mt">{{ failed() }} நீங்கள் அழைக்கவும் செய்யலாம் {{ temple().phone }}.</p> }
          </div>
        </form>
        <div class="cside" appReveal>
          <div class="reach">
            <h3>{{ h().titleTa || h().title }}</h3>
            <a class="phone" [href]="'tel:' + phoneDigits()">
              <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2z"/></svg>
              <span><b>{{ temple().phone }}</b>@if (h().phoneNote) { <small>{{ h().phoneNote }}</small> }</span>
            </a>
            @if (temple().address) {
              <div class="place">
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 21s-7-6.2-7-12a7 7 0 0 1 14 0c0 5.8-7 12-7 12z"/><circle cx="12" cy="9" r="2.5"/></svg>
                <span><b>ஆலயத்திற்கு வாருங்கள்</b><small>{{ temple().addressTa || temple().address }}</small></span>
              </div>
            }
            @if (timings().length) {
              <div class="hours">
                <h4>தரிசன நேரம்</h4>
                <dl>@for (t of timings(); track $index) { <div><dt>{{ t[0] }}</dt><dd>{{ t[1] }}</dd></div> }</dl>
              </div>
            }
            <form class="subscribe" (ngSubmit)="subscribe()" novalidate>
              <label for="newsletter-email">{{ h().newsletterLabel }}</label>
              <div class="nl">
                <input id="newsletter-email" type="email" placeholder="உங்கள் மின்னஞ்சல்" autocomplete="email" [formControl]="email" [attr.aria-invalid]="email.invalid && email.touched" />
                <button type="submit">பதிவு செய்</button>
              </div>
              @if (email.invalid && email.touched) { <small class="err on-dark" role="alert">சரியான மின்னஞ்சல் முகவரியை உள்ளிடவும்.</small> }
              @if (done()) { <small role="status">நன்றி. உங்கள் மின்னஞ்சல் பதிவானது.</small> }
            </form>
          </div>
        </div>
      </div>
    </section>`,
})
export class ContactComponent {
  private readonly content = inject(ContentService);
  protected readonly c = computed(() => this.content.site().contact);
  protected readonly h = computed(() => this.content.site().help);
  protected readonly temple = this.content.temple;
  protected readonly timings = this.content.timings;
  protected phoneDigits = () => this.content.temple().phone.replace(/[^\d+]/g, '');
  protected readonly email = new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.email] });
  protected readonly done = signal(false);
  protected subscribe(): void {
    this.email.markAsTouched();
    if (this.email.invalid) return;
    this.content.addNewsletter(this.email.value.trim());
    this.email.reset('');
    this.done.set(true);
  }
  private readonly fb = inject(NonNullableFormBuilder);
  protected readonly sent = signal(false);
  protected readonly sending = signal(false);
  protected readonly failed = signal('');

  protected readonly form = this.fb.group({
    first: ['', [Validators.required, Validators.pattern(/\S/)]],
    last: [''],
    subject: ['Make a donation'],
    country: ['IN'],
    mobile: ['', [Validators.required, (c: AbstractControl) => this.checkMobile(c)]],
    email: ['', Validators.email],
    message: ['', [Validators.required, Validators.minLength(10)]],
  });

  protected readonly topic = signal('Make a donation');
  protected readonly other = computed(() => this.topic() === 'Other');
  protected chooseTopic(t: string): void { this.topic.set(t); this.form.controls.subject.setValue(t === 'Other' ? '' : t); }
  protected readonly topics = ['Make a donation', 'Book a pooja', 'Annadhanam', 'Renovation fund', 'Other'];
  protected readonly countries = COUNTRIES;
  protected readonly label = ta;
  protected readonly open = signal(false);
  protected readonly hot = signal(0);
  protected cur = () => this.country();
  protected toggle(): void {
    this.hot.set(Math.max(0, COUNTRIES.findIndex(k => k.code === this.country().code)));
    this.open.update(v => !v);
    if (this.open()) this.reveal();
  }
  protected pick(code: string): void { this.form.controls.country.setValue(code); this.open.set(false); }
  protected onDoc(e: Event): void { if (this.open() && !(e.target as HTMLElement).closest('.cc')) this.open.set(false); }
  protected onKey(e: KeyboardEvent): void {
    if (e.key === 'Escape') { this.open.set(false); return; }
    if (!this.open()) { if (e.key === 'ArrowDown') { e.preventDefault(); this.toggle(); } return; }
    const n = COUNTRIES.length;
    if (e.key === 'ArrowDown') { e.preventDefault(); this.hot.set((this.hot() + 1) % n); this.reveal(); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); this.hot.set((this.hot() + n - 1) % n); this.reveal(); }
    else if (e.key === 'Enter') { e.preventDefault(); this.pick(COUNTRIES[this.hot()].code); }
  }
  private reveal(): void { queueMicrotask(() => setTimeout(() => document.querySelector('.cc-list li.hot')?.scrollIntoView({ block: 'nearest' }))); }
  private country = () => COUNTRIES.find(k => k.code === this.form.controls.country.value) ?? COUNTRIES[0];
  private digits = (v: string) => v.replace(/[\s\-().]/g, '').replace(/^0+/, '');
  private checkMobile(c: AbstractControl): ValidationErrors | null {
    if (!c.value) return null;
    const raw = String(c.value).replace(/[\s\-().]/g, '');
    const k = this.country();
    const d = this.digits(String(c.value));
    const ok = /^\d+$/.test(raw) && d.length >= k.min && d.length <= k.max && (!k.start || k.start.test(d));
    return ok ? null : { mobile: true };
  }
  protected mobileHint(): string {
    const k = this.country();
    const n = k.min === k.max ? `${k.min}` : `${k.min}-${k.max}`;
    return `சரியான கைபேசி எண்ணை உள்ளிடவும் (${n} இலக்கங்கள், நாட்டுக் குறியீடு இல்லாமல்).`;
  }
  protected placeholder(): string { const k = this.country(); return k.code === 'IN' ? '98765 43210' : `${k.min} இலக்க எண்`; }

  constructor() { this.form.controls.country.valueChanges.subscribe(() => this.form.controls.mobile.updateValueAndValidity()); }

  protected async submit(): Promise<void> {
    if (this.sending()) return;
    if (this.form.invalid) { this.form.markAllAsTouched(); return; }
    const v = this.form.getRawValue();
    const k = this.country();
    this.sending.set(true);
    this.sent.set(false);
    this.failed.set('');
    try {
      await this.content.addEnquiry({ name: `${v.first} ${v.last}`.trim(), mobile: `${k.dial === '+' ? '' : k.dial + ' '}${this.digits(v.mobile)}`, email: v.email, subject: v.subject, message: v.message.trim() });
      this.form.reset({ country: v.country, subject: 'Make a donation' });
      this.topic.set('Make a donation');
      this.sent.set(true);
    } catch (error) {
      // the typed message stays in the form, to send again
      this.failed.set((error as Error).message.includes('Too Many') ? 'அதிகமான செய்திகள். ஒரு நிமிடம் கழித்து முயலவும்.' : 'செய்தியை அனுப்ப முடியவில்லை. மீண்டும் முயலவும்.');
    } finally { this.sending.set(false); }
  }
}
