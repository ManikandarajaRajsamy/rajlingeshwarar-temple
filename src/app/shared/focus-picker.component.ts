import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { Focus } from '../core/models';

/** Choose the part of a picture that shows in its frame: drag it (or use the arrow keys), and zoom. */
@Component({
  selector: 'app-focus-picker',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="pfocus" tabindex="0" role="group" [attr.aria-label]="label() + ': drag, or use the arrow keys'" [style.aspect-ratio]="ratio()"
      (pointerdown)="grab($event)" (pointermove)="pull($event)" (pointerup)="drag = null" (pointercancel)="drag = null" (keydown)="nudge($event)">
      @let at = value();
      <img [src]="src()" alt="" draggable="false" [style.object-position]="at.x + '% ' + at.y + '%'" [style.transform-origin]="at.x + '% ' + at.y + '%'" [style.transform]="'scale(' + at.zoom + ')'" />
      <em aria-hidden="true">✥ Drag</em>
      <div class="pfocus-zoom" (pointerdown)="$event.stopPropagation()" (keydown)="$event.stopPropagation()">
        <button type="button" aria-label="Zoom out" [disabled]="at.zoom <= 1" (click)="zoom(-0.1)">−</button>
        <button type="button" aria-label="Zoom in" [disabled]="at.zoom >= 2" (click)="zoom(0.1)">+</button>
      </div>
    </div>`,
})
export class FocusPickerComponent {
  readonly src = input.required<string>();
  readonly value = input.required<Focus>();
  readonly ratio = input(2);
  readonly label = input('Picture position');
  readonly changed = output<Focus>();
  protected drag: { px: number; py: number; from: Focus; spareX: number; spareY: number } | null = null;

  protected grab(e: PointerEvent): void {
    const frame = e.currentTarget as HTMLElement, img = frame.querySelector('img');
    if (!img?.naturalWidth) return;
    e.preventDefault();
    frame.setPointerCapture(e.pointerId);
    // how many pixels of the picture are hidden in each direction: that is how far it can travel
    const cover = Math.max(frame.clientWidth / img.naturalWidth, frame.clientHeight / img.naturalHeight) * this.value().zoom;
    this.drag = { px: e.clientX, py: e.clientY, from: this.value(), spareX: img.naturalWidth * cover - frame.clientWidth, spareY: img.naturalHeight * cover - frame.clientHeight };
  }
  /** The picture follows the pointer, so the shown point moves the other way. */
  protected pull(e: PointerEvent): void {
    const d = this.drag;
    if (d) this.move(d.from.x - (e.clientX - d.px) / Math.max(1, d.spareX) * 100, d.from.y - (e.clientY - d.py) / Math.max(1, d.spareY) * 100);
  }
  protected nudge(e: KeyboardEvent): void {
    const by = ({ ArrowLeft: [5, 0], ArrowRight: [-5, 0], ArrowUp: [0, 5], ArrowDown: [0, -5] } as Record<string, number[]>)[e.key];
    if (!by) return;
    e.preventDefault();
    this.move(this.value().x + by[0], this.value().y + by[1]);
  }
  protected zoom(by: number): void { this.changed.emit({ ...this.value(), zoom: Math.round(Math.min(2, Math.max(1, this.value().zoom + by)) * 10) / 10 }); }
  private move(x: number, y: number): void {
    const inside = (v: number) => Math.round(Math.min(100, Math.max(0, v)));
    this.changed.emit({ ...this.value(), x: inside(x), y: inside(y) });
  }
}
