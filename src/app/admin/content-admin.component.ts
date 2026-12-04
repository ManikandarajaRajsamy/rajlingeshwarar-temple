import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ContentService } from '../core/content.service';
import { ToastService } from '../core/ui.service';
import { parseLines } from '../core/utils';
import { FieldComponent } from '../shared/field.component';

interface TimingRow { label: string; time: string; }

/** Temple profile and darshan timings. News, gallery and banner have their own screens. */
@Component({
  selector: 'app-content-admin',
  imports: [ReactiveFormsModule, FieldComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <h2><span class="ta">உள்ளடக்கம்</span>Content</h2>
    <div class="split two">
    <div class="stack">
    <div class="panel">
      <h3>Temple profile</h3>
      <form [formGroup]="profile" (ngSubmit)="saveProfile()" novalidate class="narrow cols">
        <app-field label="பெயர் (Tamil)" [control]="profile.controls.nameTa"><input formControlName="nameTa" /></app-field>
        <app-field label="Name (English)" [control]="profile.controls.nameEn" [errors]="{ required: 'Required.' }"><input formControlName="nameEn" /></app-field>
        <app-field label="Short name – Tamil (logo)" [control]="profile.controls.shortTa"><input formControlName="shortTa" /></app-field>
        <app-field label="Short name – English (logo)" [control]="profile.controls.shortEn"><input formControlName="shortEn" /></app-field>
        <app-field label="Location" [control]="profile.controls.location"><input formControlName="location" /></app-field>
        <app-field label="Address" [control]="profile.controls.address"><input formControlName="address" /></app-field>
        <app-field label="Phone" [control]="profile.controls.phone"><input formControlName="phone" /></app-field>
        <app-field label="Email" [control]="profile.controls.email"><input formControlName="email" /></app-field>
        <div class="row-actions"><button class="btn btn-red btn-sm">Save profile</button></div>
      </form>
    </div>

      <div class="panel">
        <h3>தரிசன நேரம் · Darshan timings</h3>
        @for (t of timings(); track $index) {
          <div class="line-row">
            <input placeholder="Label (e.g. Morning)" [value]="t.label" (input)="setTiming($index, { label: val($event) })" />
            <input placeholder="Time (e.g. 5:30 AM – 12:00 PM)" [value]="t.time" (input)="setTiming($index, { time: val($event) })" />
            <button type="button" class="btn btn-line btn-sm" (click)="removeTiming($index)">Remove</button>
          </div>
        }
        <div class="tools"><button type="button" class="btn btn-line btn-sm" (click)="addTiming()">+ Add row</button>
          <button type="button" class="btn btn-red btn-sm" (click)="saveTimings()">Save timings</button></div>
      </div>
    </div>

    </div>`,
})
export class ContentAdminComponent {
  private readonly content = inject(ContentService);
  private readonly toast = inject(ToastService);
  private readonly fb = inject(NonNullableFormBuilder);

  protected readonly profile = this.fb.group({
    nameTa: [this.content.temple().nameTa], nameEn: [this.content.temple().nameEn, Validators.required],
    location: [this.content.temple().location], phone: [this.content.temple().phone],
    email: [this.content.temple().email], shortTa: [this.content.temple().shortTa ?? ''], shortEn: [this.content.temple().shortEn ?? ''], address: [this.content.temple().address],
  });
  protected readonly timings = signal<TimingRow[]>(parseLines(this.content.timingsText).map(p => ({ label: p[0] ?? '', time: p[1] ?? '' })));
  protected val = (e: Event) => (e.target as HTMLInputElement).value;

  protected addTiming(): void { this.timings.update(l => [...l, { label: '', time: '' }]); }
  protected removeTiming(i: number): void { this.timings.update(l => l.filter((_, j) => j !== i)); }
  protected setTiming(i: number, patch: Partial<TimingRow>): void { this.timings.update(l => l.map((x, j) => j === i ? { ...x, ...patch } : x)); }

  protected saveProfile(): void {
    if (this.profile.invalid) { this.profile.markAllAsTouched(); return; }
    this.content.saveProfile(this.profile.getRawValue());
    this.toast.show('Profile saved');
  }
  protected saveTimings(): void {
    this.content.saveTimings(this.timings().filter(t => t.label.trim() && t.time.trim()).map(t => `${t.label.trim()} | ${t.time.trim()}`).join('\n'));
    this.toast.show('Timings saved');
  }
}
