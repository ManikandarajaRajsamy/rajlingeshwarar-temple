import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

interface Block { kind: 'p' | 'ul' | 'ol'; lines: string[]; start?: number }

const BULLET = /^\s*[-*•●▪‣]\s+(.*)$/;
const NUMBER = /^\s*(\d{1,3})[.)]\s+(.*)$/;

/**
 * What was typed in a text box, shown the same way: a blank line starts a paragraph, a new line stays a new line,
 * and lines starting with "-", "*" or "•" (or "1.") become a list.
 */
export function blocksOf(text: string): Block[] {
  const blocks: Block[] = [];
  let apart = true;
  for (const line of text.split(/\r?\n/)) {
    if (!line.trim()) { apart = true; continue; }
    const bullet = BULLET.exec(line), number = bullet ? null : NUMBER.exec(line);
    const kind: Block['kind'] = bullet ? 'ul' : number ? 'ol' : 'p';
    if (apart || blocks[blocks.length - 1].kind !== kind) blocks.push({ kind, lines: [], ...(number ? { start: Number(number[1]) } : {}) });
    apart = false;
    blocks[blocks.length - 1].lines.push(bullet ? bullet[1] : number ? number[2] : line);
  }
  return blocks;
}

@Component({
  selector: 'app-rich-text',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @for (b of blocks(); track $index) {
      @switch (b.kind) {
        @case ('ul') { <ul>@for (l of b.lines; track $index) { <li>{{ l }}</li> }</ul> }
        @case ('ol') { <ol [start]="b.start ?? 1">@for (l of b.lines; track $index) { <li>{{ l }}</li> }</ol> }
        @default { <p>@for (l of b.lines; track $index; let last = $last) {<span>{{ l }}</span>@if (!last) {<br />}}</p> }
      }
    }`,
  styles: `
    :host { display: block; overflow-wrap: break-word; }
    p, ul, ol { margin: 0 0 10px; max-width: none; font: inherit; color: inherit; }
    p > span { white-space: pre-wrap; }
    ul, ol { padding-left: 1.35em; }
    ul { list-style: disc; } ol { list-style: decimal; }
    li { margin: 0 0 4px; break-inside: avoid; }
    :host > :last-child { margin-bottom: 0; }`,
})
export class RichTextComponent {
  readonly text = input('');
  protected readonly blocks = computed(() => blocksOf(this.text()));
}
