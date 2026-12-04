import { NgComponentOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, ElementRef, effect, inject, viewChild } from '@angular/core';
import { ModalService, ToastService } from '../core/ui.service';

/** Renders the modal opened through ModalService, with focus trap + Esc to close. */
@Component({
  selector: 'app-modal-host',
  imports: [NgComponentOutlet],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '(document:keydown.escape)': 'modal.close()' },
  template: `
    @if (modal.current(); as m) {
      <div class="modal">
        <div class="mbg" (click)="modal.close()"></div>
        <div #box class="mbox" [class.wide]="m.wide" role="dialog" aria-modal="true" tabindex="-1" (keydown.tab)="trapFocus($event)">
          <button type="button" class="mclose" aria-label="Close" (click)="modal.close()">&times;</button>
          <ng-container *ngComponentOutlet="m.component; inputs: m.inputs" />
        </div>
      </div>
    }
    @if (toast.message()) { <div id="toast" role="status">{{ toast.message() }}</div> }`,
})
export class ModalHostComponent {
  protected readonly modal = inject(ModalService);
  protected readonly toast = inject(ToastService);
  private readonly box = viewChild<ElementRef<HTMLElement>>('box');
  private opener: Element | null = null;

  constructor() {
    effect(() => {
      const open = this.modal.current() !== null;
      document.body.style.overflow = open ? 'hidden' : '';
      if (open) {
        this.opener ??= document.activeElement;
        queueMicrotask(() => this.box()?.nativeElement.focus());
      } else if (this.opener) {
        (this.opener as HTMLElement).focus?.();
        this.opener = null;
      }
    });
  }

  protected trapFocus(event: Event): void {
    const e = event as KeyboardEvent;
    const box = this.box()?.nativeElement;
    if (!box) return;
    const items = Array.from(box.querySelectorAll<HTMLElement>('button,input,select,textarea,a[href]')).filter(x => !x.hasAttribute('disabled'));
    if (!items.length) return;
    const first = items[0], last = items[items.length - 1];
    if (e.shiftKey && (document.activeElement === first || document.activeElement === box)) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  }
}
