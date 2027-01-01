import { ChangeDetectionStrategy, Component, computed, effect, inject, signal, untracked } from '@angular/core';
import { DomSanitizer } from '@angular/platform-browser';
import { PreviewService } from '../core/preview';

type Device = 'desktop' | 'mobile';

/** The real website in a frame, with the unsaved changes, at a computer's or a phone's size. */
@Component({
  selector: 'app-site-preview',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '(window:resize)': 'screen.set(size())', '(document:keydown.escape)': 'preview.close()' },
  template: `
    @if (preview.request(); as r) {
      <div class="sp" role="dialog" aria-modal="true" aria-label="Preview of the website">
        <header>
          <div class="sp-title"><b>Preview</b><span [class.live]="!r.dirty">{{ r.dirty ? 'Not saved' : 'Live now' }}</span></div>
          <div class="sp-device" role="group" aria-label="Screen">
            <button type="button" [attr.aria-pressed]="device() === 'desktop'" (click)="device.set('desktop')">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="12" rx="2"/><path d="M8 20h8M12 16v4"/></svg><i>Desktop</i></button>
            <button type="button" [attr.aria-pressed]="device() === 'mobile'" (click)="device.set('mobile')">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="7" y="3" width="10" height="18" rx="2.5"/><path d="M11 18h2"/></svg><i>Mobile</i></button>
          </div>
          <div class="sp-acts">
            <button type="button" class="sp-cancel" (click)="preview.close()">{{ r.dirty ? 'Back to editing' : 'Close' }}</button>
            @if (r.dirty) { <button type="button" class="sp-save" (click)="save()">Save<span class="wide">&nbsp;to website</span></button> }
          </div>
        </header>
        <div class="sp-stage">
          <div class="sp-window" [class.phone]="device() === 'mobile'">
            @if (device() === 'desktop') { <div class="sp-bar" aria-hidden="true"><i></i><i></i><i></i><span>{{ address }}</span></div> }
            <div class="sp-box" [style.width.px]="frame().width * frame().scale" [style.height.px]="frame().height * frame().scale">
              <iframe title="Website preview" [src]="url()" [style.width.px]="frame().width" [style.height.px]="frame().height" [style.transform]="'scale(' + frame().scale + ')'"></iframe>
            </div>
          </div>
        </div>
      </div>
    }`,
})
export class SitePreviewComponent {
  protected readonly preview = inject(PreviewService);
  private readonly sanitizer = inject(DomSanitizer);
  protected readonly size = () => ({ width: innerWidth, height: innerHeight });
  protected readonly screen = signal(this.size());
  protected readonly device = signal<Device>('desktop');

  /** Our own address: a page name and a number made here, nothing typed by anyone. */
  protected readonly url = computed(() => {
    const path = this.preview.request()?.path ?? '';
    return this.sanitizer.bypassSecurityTrustResourceUrl(new URL(`${path}?preview=1`, document.baseURI).href);
  });
  protected readonly address = location.host;
  /**
   * The frame keeps a real screen's width, so the page lays itself out as it would there, and is shrunk to fit.
   * Its height is whatever fills the window.
   */
  protected readonly frame = computed(() => {
    const { width: w, height: h } = this.screen();
    const small = w <= 640, gap = small ? 20 : 40, top = 60;
    if (this.device() === 'mobile') {
      // 390 × 844 is a common phone; 20 is the frame drawn around it
      const scale = Math.min(1, (w - gap - 20) / 390, (h - top - gap - 20) / 844);
      return { width: 390, height: 844, scale };
    }
    const width = Math.min(1600, Math.max(1280, w - gap));
    const scale = Math.min(1, (w - gap) / width);
    return { width, height: Math.round((h - top - gap - 34) / scale), scale };
  });

  constructor() {
    // on a phone the preview opens as a phone
    effect(() => { if (this.preview.request()) untracked(() => { this.screen.set(this.size()); this.device.set(innerWidth <= 900 ? 'mobile' : 'desktop'); }); });
  }

  protected save(): void {
    const request = this.preview.request();
    this.preview.close();
    request?.save();
  }
}
