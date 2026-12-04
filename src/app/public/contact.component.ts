import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ContentService } from '../core/content.service';
import { MOBILE_PATTERN } from '../core/utils';
import { FieldComponent } from '../shared/field.component';
import { PhotoComponent } from '../shared/photo.component';
import { RevealDirective } from '../shared/reveal.directive';

@Component({
  selector: 'app-contact',
  imports: [ReactiveFormsModule, FieldComponent, PhotoComponent, RevealDirective],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section id="contact" class="contact">
      <div class="tex" aria-hidden="true"><app-photo [src]="c().image" alt="" /></div>
      <div class="wrap in">
        <form [formGroup]="form" (ngSubmit)="submit()" novalidate appReveal>
          <h2 class="h2 flush"><span class="ta">{{ c().titleTa }}</span>{{ c().title }}</h2>
          <div class="row2">
            <app-field label="First name" [control]="form.controls.first" [errors]="{ required: 'Name is required.' }"><input formControlName="first" autocomplete="given-name" /></app-field>
            <app-field label="Last name" [control]="form.controls.last"><input formControlName="last" autocomplete="family-name" /></app-field>
          </div>
          <div class="row2">
            <app-field label="Subject" [control]="form.controls.subject"><input formControlName="subject" /></app-field>
            <app-field label="Mobile (10 digits)" [control]="form.controls.mobile" [errors]="{ required: 'Mobile number is required.', pattern: 'Enter a 10-digit mobile number.' }">
              <input formControlName="mobile" inputmode="numeric" maxlength="10" autocomplete="tel" />
            </app-field>
          </div>
          <app-field label="Email address (optional)" [control]="form.controls.email" [errors]="{ email: 'Enter a valid email.' }"><input type="email" formControlName="email" autocomplete="email" /></app-field>
          <app-field label="Message (at least 10 characters)" [control]="form.controls.message" [errors]="{ required: 'Message is required.', minlength: 'Message must be at least 10 characters.' }">
            <textarea formControlName="message"></textarea>
          </app-field>
          <button class="btn btn-red">{{ c().button }}</button> <span class="demo">DEMO – saved in this browser only</span>
          <div aria-live="polite">@if (sent()) { <div class="ok mt">DEMO – thank you! Your message was saved in this browser only. No email or SMS was sent.</div> }</div>
        </form>
        <div class="festivals" aria-label="Festivals" appReveal>
          <span>{{ c().festival }}<small>{{ c().festivalWish }}</small></span>
        </div>
      </div>
    </section>`,
})
export class ContactComponent {
  private readonly content = inject(ContentService);
  protected readonly c = computed(() => this.content.site().contact);
  private readonly fb = inject(NonNullableFormBuilder);
  protected readonly sent = signal(false);

  protected readonly form = this.fb.group({
    first: ['', [Validators.required, Validators.pattern(/\S/)]],
    last: [''],
    subject: [''],
    mobile: ['', [Validators.required, Validators.pattern(MOBILE_PATTERN)]],
    email: ['', Validators.email],
    message: ['', [Validators.required, Validators.minLength(10)]],
  });

  protected submit(): void {
    if (this.form.invalid) { this.form.markAllAsTouched(); return; }
    const v = this.form.getRawValue();
    this.content.addEnquiry({ name: `${v.first} ${v.last}`.trim(), mobile: v.mobile, email: v.email, subject: v.subject, message: v.message.trim() });
    this.form.reset();
    this.sent.set(true);
  }
}
