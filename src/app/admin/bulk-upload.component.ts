import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { ImportRow, blankRecord, parseRecords, readImport } from '../core/bulk-import';
import { ContentService } from '../core/content.service';
import { FinanceService } from '../core/finance.service';
import { ToastService } from '../core/ui.service';
import { todayIso } from '../core/utils';

interface Row extends ImportRow { from: string; on: boolean; }

/** Adds many donors at once from the JSON of filled paper forms: check the preview, then save. */
@Component({
  selector: 'app-bulk-upload',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="panel bu">
      <div class="top">
        <div><h3>Bulk upload <span class="ta">மொத்தப் பதிவேற்றம்</span></h3><p>Add donors from the JSON of filled forms. Nothing is saved until you press Add.</p></div>
        <button type="button" class="btn btn-line btn-sm" (click)="template()">Blank template</button>
        <label class="btn btn-maroon btn-sm">Choose JSON files<input type="file" accept=".json,application/json" multiple (change)="pick($event)" /></label>
      </div>

      <details>
        <summary>Or paste the JSON here</summary>
        <textarea rows="6" spellcheck="false" aria-label="JSON records" #box></textarea>
        <button type="button" class="btn btn-line btn-sm" (click)="read([{ from: 'Pasted', text: box.value }])">Check</button>
        <button type="button" class="btn btn-line btn-sm bu-clear" (click)="box.value = ''; clear()">Clear all</button>
      </details>

      @for (e of failed(); track $index) { <p class="bad" role="alert">{{ e }}</p> }

      @if (rows().length) {
        <p class="sum">{{ rows().length }} record(s): <b>{{ chosen().length }}</b> to be added, {{ blocked() }} with problems, {{ repeats() }} duplicate (not added).</p>
        <ul>
          @for (r of rows(); track $index) {
            <li [class.err]="r.errors.length">
              <input type="checkbox" [checked]="r.on" [disabled]="!!r.errors.length" (change)="tick($index, $any($event.target).checked)" [attr.aria-label]="'Add ' + (r.donor.name || 'record ' + ($index + 1))" />
              <div>
                <b>{{ r.donor.name || 'No name' }} <i>{{ r.donor.kind }}</i>@if (r.duplicate) { <em>Already a donor</em> }</b>
                @if (tamil(r); as ta) { <small class="ta-names">{{ ta }}</small> }
                <small>{{ about(r) }}</small>
                @for (m of r.donor.people ?? []; track $index) { <small>+ {{ m.name }}@if (m.nameTa) { · <span class="ta-in">{{ m.nameTa }}</span> }</small> }
                @for (m of r.errors; track $index) { <span class="x">✕ {{ m }}</span> }
                @if (r.warnings.length) {
                  <details><summary>{{ r.warnings.length }} to check</summary>@for (m of r.warnings; track $index) { <span>{{ m }}</span> }</details>
                }
              </div>
            </li>
          }
        </ul>
        <div class="acts">
          <button type="button" class="btn btn-line btn-sm" (click)="clear()">Clear</button>
          <button type="button" class="btn btn-maroon btn-sm" [disabled]="!chosen().length" (click)="save()">Add {{ chosen().length }} donor(s)</button>
        </div>
      }
    </section>`,
  styles: `
    .bu { margin-bottom: 16px; }
    .top { display: flex; flex-wrap: wrap; align-items: center; gap: 10px; }
    .top > div { flex: 1; min-width: 220px; }
    h3 { margin: 0; font-size: 1.02rem; color: var(--maroon); }
    p { margin: 2px 0 0; font-size: .84rem; color: var(--muted); }
    label input { position: absolute; width: 1px; height: 1px; opacity: 0; }
    label:focus-within { outline: 2px solid var(--gold); }
    details { margin-top: 10px; font-size: .82rem; }
    summary { cursor: pointer; color: var(--muted); }
    textarea { display: block; width: 100%; box-sizing: border-box; margin: 8px 0; padding: 10px; border: 1px solid #d9ccc6; border-radius: 10px; font: .8rem/1.5 ui-monospace, Consolas, monospace; }
    .bu-clear { margin-left: 8px; }
    .bad { margin-top: 10px; padding: 8px 12px; border-radius: 10px; background: #fdeeee; color: #a3262c; }
    .sum { margin-top: 14px; }
    ul { list-style: none; margin: 8px 0 12px; padding: 0; max-height: 420px; overflow: auto; }
    li { display: flex; gap: 12px; padding: 11px 12px; margin-bottom: 6px; border: 1px solid #eee2db; border-radius: 12px; }
    li.err { border-color: #e7b4b4; background: #fdf6f6; }
    li > input { width: 18px; height: 18px; margin-top: 2px; accent-color: var(--maroon); }
    li div { min-width: 0; }
    li b { display: block; }
    li i, li em { margin-left: 6px; padding: 1px 8px; border-radius: 99px; background: #f4ece7; font-size: .7rem; font-style: normal; font-weight: 600; color: var(--muted); }
    li em { background: #fff0d9; color: #8a5a00; }
    li small, li span { display: block; font-size: .8rem; color: var(--muted); }
    li .x { color: #a3262c; }
    li small.ta-names { color: var(--maroon); font-weight: 600; }
    li small .ta-in { display: inline; color: var(--maroon); }
    li details { margin-top: 4px; }
    .acts { display: flex; justify-content: flex-end; gap: 8px; }`,
})
export class BulkUploadComponent {
  private readonly content = inject(ContentService);
  private readonly finance = inject(FinanceService);
  private readonly toast = inject(ToastService);

  protected readonly rows = signal<Row[]>([]);
  protected readonly failed = signal<string[]>([]);
  protected readonly chosen = computed(() => this.rows().filter(r => r.on && !r.errors.length));
  protected readonly blocked = computed(() => this.rows().filter(r => r.errors.length && !r.duplicate).length);
  protected readonly repeats = computed(() => this.rows().filter(r => r.duplicate).length);

  protected async pick(event: Event): Promise<void> {
    const input = event.target as HTMLInputElement;
    const files = await Promise.all([...input.files ?? []].map(async f => ({ from: f.name, text: await f.text() })));
    input.value = ''; // so the same file can be chosen again after a correction
    this.read(files);
  }

  protected read(sources: { from: string; text: string }[]): void {
    const failed: string[] = [], records: Record<string, unknown>[] = [], from: string[] = [];
    for (const s of sources) {
      try {
        for (const r of parseRecords(s.text)) { records.push(r); from.push(s.from); }
      } catch (error) { failed.push(`${s.from}: ${(error as Error).message}`); }
    }
    const read = readImport(records, this.content.families(), this.finance.openFunds().map(s => s.fund), todayIso());
    this.failed.set(failed);
    this.rows.set(read.map((r, i) => ({ ...r, from: from[i], on: !r.errors.length })));
  }

  protected about(r: Row): string {
    const n = r.donor.people?.length ?? 0;
    return [r.donor.member !== r.donor.name ? r.donor.member : '', r.donor.mobile, r.donor.place, n ? `${n} member${n > 1 ? 's' : ''}` : '', r.from].filter(Boolean).join(' · ');
  }

  /** The Tamil names as they will be saved, so they can be checked before adding. */
  protected tamil(r: Row): string {
    return [...new Set([r.donor.nameTa, r.donor.memberTa, r.donor.placeTa])].filter(Boolean).join(' · ');
  }

  protected tick(i: number, on: boolean): void { this.rows.update(l => l.map((r, j) => j === i ? { ...r, on } : r)); }
  protected clear(): void { this.rows.set([]); this.failed.set([]); }

  protected save(): void {
    const chosen = this.chosen();
    for (const r of chosen) this.content.saveFamily(r.donor);
    this.toast.show(`${chosen.length} donor(s) added`);
    this.clear();
  }

  protected template(): void {
    const url = URL.createObjectURL(new Blob([JSON.stringify([blankRecord()], null, 2)], { type: 'application/json' }));
    Object.assign(document.createElement('a'), { href: url, download: 'donor-upload-template.json' }).click();
    URL.revokeObjectURL(url);
  }
}
