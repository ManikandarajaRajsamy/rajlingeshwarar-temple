import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ContentService } from '../core/content.service';
import { Trustee } from '../core/models';
import { AvatarComponent } from '../shared/avatar.component';
import { ImageUploadComponent } from '../shared/image-upload.component';
import { FieldComponent } from '../shared/field.component';

@Component({
  selector: 'app-trustees-admin',
  imports: [ReactiveFormsModule, FieldComponent, AvatarComponent, ImageUploadComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <h2><span class="ta">அறங்காவலர்கள்</span>Trustees</h2>
    <div class="split side">
    @if (editing() !== null) {
      <div class="edit-panel">
        <h3>{{ editing()?.id ? 'Edit' : 'Add' }} trustee</h3>
        <form [formGroup]="form" (ngSubmit)="save()" novalidate class="narrow">
          <app-field label="Name" [control]="form.controls.name" [errors]="{ required: 'Required.' }"><input formControlName="name" /></app-field>
          <app-field label="Name in English (printed on receipts)" [control]="form.controls.nameEn"><input formControlName="nameEn" maxlength="120" /></app-field>
          <app-field label="Designation" [control]="form.controls.designation" [errors]="{ required: 'Required.' }"><input formControlName="designation" /></app-field>
          <div class="row2">
            <app-field label="Year" [control]="form.controls.year" [errors]="{ required: 'Required.', min: 'Enter a year.' }"><input type="number" formControlName="year" /></app-field>
            <app-field label="Approval status" [control]="form.controls.status"><select formControlName="status"><option>Pending</option><option>Approved</option><option>Rejected</option></select></app-field>
          </div>
          <div class="f"><label>Photo</label><app-image-upload [value]="photo()" label="Trustee photo" (changed)="photo.set($event)" /></div>
          <app-field label="Short bio" [control]="form.controls.bio"><textarea rows="3" formControlName="bio"></textarea></app-field>
          <div class="row-actions"><button class="btn btn-red btn-sm">Save</button><button type="button" class="btn btn-line btn-sm" (click)="editing.set(null)">Cancel</button></div>
        </form>
      </div>
    }
    <div class="panel">
      <div class="tools"><button type="button" class="btn btn-red btn-sm" (click)="edit(undefined)">+ Add trustee</button></div>
      <div class="tw"><table>
        <thead><tr><th>Name</th><th>Designation</th><th>Year</th><th>Status</th><th></th></tr></thead>
        <tbody>
          @for (t of content.trustees(); track t.id) {
            <tr><td><span class="who"><app-avatar [name]="t.name" [photo]="t.photo" />{{ t.name }}</span></td><td>{{ t.designation }}</td><td>{{ t.year }}</td><td><span [class]="'bd ' + t.status">{{ t.status }}</span></td>
              <td><button type="button" class="btn btn-line btn-sm" (click)="edit(t)">Edit</button></td></tr>
          }
        </tbody>
      </table></div>
      <p class="hint">Only Approved trustees show on the public site.</p>
    </div>
    </div>`,
})
export class TrusteesAdminComponent {
  protected readonly content = inject(ContentService);
  private readonly fb = inject(NonNullableFormBuilder);
  protected readonly editing = signal<Partial<Trustee> | null>(null);
  protected readonly photo = signal('');

  protected readonly form = this.fb.group({
    name: ['', [Validators.required, Validators.pattern(/\S/)]], designation: ['', Validators.required], nameEn: [''],
    year: [new Date().getFullYear(), [Validators.required, Validators.min(1900)]],
    status: this.fb.control<Trustee['status']>('Pending'), bio: [''],
  });

  protected edit(trustee?: Trustee): void {
    this.form.reset(trustee ?? { name: '', nameEn: '', designation: '', year: new Date().getFullYear(), status: 'Pending', bio: '' });
    this.photo.set(trustee?.photo ?? '');
    this.editing.set(trustee ?? {});
  }

  protected save(): void {
    if (this.form.invalid) { this.form.markAllAsTouched(); return; }
    const v = this.form.getRawValue();
    this.content.saveTrustee({ ...v, name: v.name.trim(), nameEn: v.nameEn.trim(), designation: v.designation.trim(), photo: this.photo(), id: this.editing()?.id });
    this.editing.set(null);
  }
}
