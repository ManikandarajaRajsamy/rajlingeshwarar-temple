import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { FormControl, ReactiveFormsModule, Validators } from '@angular/forms';
import { ContentService } from '../core/content.service';
import { RevealDirective } from '../shared/reveal.directive';
import { SectionHeadingComponent } from '../shared/section-heading.component';

@Component({
  selector: 'app-help-band',
  imports: [ReactiveFormsModule, RevealDirective, SectionHeadingComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section id="help" class="tight">
      <div class="wrap">
        <div class="center" appReveal>
          <app-section-heading [kickerTa]="v().kickerTa" [kicker]="v().kicker" [titleTa]="v().titleTa" [title]="v().title" />
        </div>
        <div class="cta" appReveal>
          <div class="l">
            <svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2z"/></svg>
            <span>{{ temple().phone }}</span>@if (v().phoneNote) { <small>{{ v().phoneNote }}</small> }
          </div>
          <div class="r">
            <form (ngSubmit)="subscribe()" novalidate>
              <label for="newsletter-email">{{ v().newsletterLabel }}</label>
              <div class="nl">
                <input id="newsletter-email" type="email" placeholder="Enter your email" autocomplete="email" [formControl]="email" [attr.aria-invalid]="email.invalid && email.touched" />
                <button type="submit">Subscribe</button>
              </div>
              @if (email.invalid && email.touched) { <small class="err on-dark" role="alert">Enter a valid email address.</small> }
              @if (done()) { <small role="status">DEMO – saved in this browser. No email is sent.</small> }
            </form>
          </div>
        </div>
      </div>
    </section>`,
})
export class HelpBandComponent {
  private readonly content = inject(ContentService);
  protected readonly temple = this.content.temple;
  protected readonly v = computed(() => this.content.site().help);
  protected readonly email = new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.email] });
  protected readonly done = signal(false);

  protected subscribe(): void {
    this.email.markAsTouched();
    if (this.email.invalid) return;
    this.content.addNewsletter(this.email.value.trim());
    this.email.reset('');
    this.done.set(true);
  }
}
