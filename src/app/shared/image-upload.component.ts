import { Focus } from '../core/models';
import { FocusPickerComponent } from './focus-picker.component';
import { onWebsite } from '../core/tamil';
import { ChangeDetectionStrategy, Component, input, output, signal } from '@angular/core';

/**
 * Choose, preview and remove one image. The picture is resized in the browser and returned as a
 * data URL so it stays small in the browser database (DEMO: a real app would upload it to a server).
 * `square` crops to a square (portraits); `wide` keeps the shape and limits the width.
 */
@Component({
  selector: 'app-image-upload',
  imports: [FocusPickerComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="imgup" [class.square]="shape() === 'square'">
      @if (adjust() && value()) {
        <app-focus-picker class="imgup-adj" [class.circle]="round()" [src]="value()!" [value]="focus() ?? middle" [ratio]="ratio()" [label]="label() + ' position'" (changed)="focusChanged.emit($event)" />
      } @else {
        <div class="imgup-prev">
          @if (value()) { <img [src]="value()" [alt]="label()" /> } @else { <span>{{ web ? 'படம் இல்லை' : 'No image' }}</span> }
        </div>
      }
      <div class="imgup-act">
        <label class="btn btn-line btn-sm">
          {{ value() ? (web ? 'படத்தை மாற்று' : 'Change image') : (web ? 'படம் சேர்' : 'Upload image') }}
          <input type="file" accept="image/*" hidden (change)="pick($event)" />
        </label>
        @if (value()) { <button type="button" class="btn btn-line btn-sm" (click)="changed.emit('')">{{ web ? 'நீக்கு' : 'Remove' }}</button> }
        @if (error()) { <small class="err" role="alert">{{ error() }}</small> }
      </div>
    </div>`,
})
export class ImageUploadComponent {
  protected readonly web = onWebsite();
  readonly value = input<string | undefined>('');
  readonly label = input('Image');
  readonly shape = input<'square' | 'wide'>('square');
  readonly maxSize = input(480);
  readonly changed = output<string>();
  /** Keeps the whole picture, and lets the shown part be dragged and zoomed. */
  readonly adjust = input(false);
  /** Width over height of the frame the picture is adjusted in. */
  readonly ratio = input(1);
  readonly round = input(false);
  readonly focus = input<Focus | undefined>(undefined);
  readonly focusChanged = output<Focus>();
  protected readonly middle: Focus = { x: 50, y: 50, zoom: 1 };
  protected readonly error = signal('');

  protected pick(event: Event): void {
    const el = event.target as HTMLInputElement;
    const file = el.files?.[0];
    el.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) { this.error.set(this.web ? 'படக் கோப்பைத் தேர்வு செய்யவும்.' : 'Please choose an image file.'); return; }
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const max = this.maxSize();
        const canvas = document.createElement('canvas');
        const ctx = canvas.getContext('2d');
        if (this.shape() === 'square' && !this.adjust()) {
          const side = Math.min(img.width, img.height);
          canvas.width = canvas.height = max;
          ctx?.drawImage(img, (img.width - side) / 2, (img.height - side) / 2, side, side, 0, 0, max, max);
        } else {
          const scale = Math.min(1, this.adjust() ? max * 1.5 / Math.max(img.width, img.height) : max / img.width);
          canvas.width = Math.round(img.width * scale);
          canvas.height = Math.round(img.height * scale);
          ctx?.drawImage(img, 0, 0, canvas.width, canvas.height);
        }
        this.error.set('');
        // a cut-out picture keeps its transparent background (JPEG would turn it black)
        const transparent = file.type !== 'image/jpeg' && !!ctx && ctx.getImageData(0, 0, canvas.width, canvas.height).data.some((v, i) => i % 4 === 3 && v < 250);
        this.changed.emit(transparent ? canvas.toDataURL('image/png') : canvas.toDataURL('image/jpeg', 0.8));
      };
      img.onerror = () => this.error.set(this.web ? 'படத்தைப் படிக்க முடியவில்லை.' : 'That image could not be read.');
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  }
}
