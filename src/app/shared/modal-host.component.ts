import { NgComponentOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, ElementRef, effect, inject, viewChild } from '@angular/core';
import { ModalService, ToastService } from '../core/ui.service';

/** Renders the modal opened through ModalService, with focus trap + Esc to close. */
@Component({
  selector: 'app-modal-host',
  imports: [NgComponentOutlet],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '(document:keydown.escape)': 'escape()' },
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
    @if (toast.question(); as q) {
      <div class="toast-ask-bg" (click)="toast.answer(false)"></div>
      <div class="toast-ask" role="alertdialog" aria-modal="true" aria-labelledby="ask-text" (keydown.tab)="trapAsk($event)">
        <p id="ask-text">{{ q.text }}</p>
        <button #no type="button" class="ask-no" (click)="toast.answer(false)">Cancel</button>
        <button #ok type="button" class="ask-yes" (click)="toast.answer(true)">{{ q.yes }}</button>
      </div>
    } @else if (toast.message()) { <div id="toast" role="status">{{ toast.message() }}</div> }`,
})
export class ModalHostComponent {
  protected readonly modal = inject(ModalService);
  protected readonly toast = inject(ToastService);
  private readonly box = viewChild<ElementRef<HTMLElement>>('box');
  private readonly no = viewChild<ElementRef<HTMLButtonElement>>('no');
  private readonly ok = viewChild<ElementRef<HTMLButtonElement>>('ok');
  private opener: Element | null = null;

  constructor() {
    effect(() => this.no()?.nativeElement.focus());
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

  protected escape(): void {
    if (this.toast.question()) this.toast.answer(false);
    else this.modal.close();
  }

  /** Tab moves between the two answers only. */
  protected trapAsk(event: Event): void {
    event.preventDefault();
    const no = this.no()?.nativeElement, ok = this.ok()?.nativeElement;
    (document.activeElement === no ? ok : no)?.focus();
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
