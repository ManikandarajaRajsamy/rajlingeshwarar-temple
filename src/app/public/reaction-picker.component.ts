import { ChangeDetectionStrategy, Component, DestroyRef, ElementRef, afterRenderEffect, computed, inject, input, output, signal, viewChild } from '@angular/core';
import { GODS, Sticker } from '../core/stickers';

/** The emojis that come first: what the article is about. */
export interface OwnEmojis { name: string; list: string; }
interface Group { key: string; name: string; face?: string; emoji: string[]; stickers: Sticker[]; }

const emojiGroup = (name: string, list: string): Group => {
  const emoji = list.split(' ');
  return { key: name, name, face: emoji[0], emoji, stickers: [] };
};
const EMOJIS: Group[] = [
  emojiGroup('பக்தி', '🙏 🪔 🕉️ 🔱 🛕 📿 🥥 🔔 🌼 🪷 🔥 ✨ 🌙 ☀️ 🐘 🦚'),
  emojiGroup('மகிழ்ச்சி', '😊 😀 😄 😁 🥰 😍 🤩 😇 🙂 😌 🥹 😂 🤗 😎 🤲 🙌'),
  emojiGroup('அன்பு', '❤️ 🧡 💛 💚 💙 💜 🤍 💖 💗 💞 💕 💝 🫶 🤝 👨‍👩‍👧‍👦 🏡'),
  emojiGroup('பாராட்டு', '👍 👏 💯 ⭐ 🌟 🏆 👌 💪 ✌️ 🤟 🥇 🎯 🌈 💫 ✅ 🔝'),
  emojiGroup('மலர்', '🌺 🌸 🌹 🌻 💐 🌷 🏵️ 🍀 🌿 🌴 🥭 🍌 🍎 🍇 🍬 🍚'),
];

/**
 * A row of groups as in a chat app: rest the pointer on one, or tap it, and everything in it opens above.
 * A deity's picture is sent at once; an emoji is added to the words being written.
 */
@Component({
  selector: 'app-reaction-picker',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '(pointerleave)': 'later($event)', '(pointerenter)': 'stay()', '(keydown.escape)': 'open.set("")', '(document:pointerdown)': 'outside($event)' },
  template: `
    @if (current(); as g) {
      <div #pop class="pk-pop" role="group" [attr.aria-label]="g.name">
        <b>{{ g.name }}</b>
        @if (g.stickers.length) {
          <div class="pk-pics">
            @for (s of g.stickers; track s.id) { <button type="button" [attr.aria-label]="s.name + ' படத்தைப் பதிவிடு'" (click)="open.set(''); sticker.emit(s)"><picture><source [srcset]="s.still" media="(prefers-reduced-motion: reduce)" /><img [src]="s.src" alt="" /></picture></button> }
          </div>
        } @else {
          <div class="pk-emojis">
            @for (e of g.emoji; track e) { <button type="button" [attr.aria-label]="e" (click)="emoji.emit(e)">{{ e }}</button> }
          </div>
        }
      </div>
    }
    <div class="pk-row" (scroll)="open.set('')">
      @for (g of groups(); track g.key) {
        <button type="button" [class.on]="open() === g.key" [attr.data-key]="g.key" [attr.aria-expanded]="open() === g.key" (pointerenter)="hover(g.key, $event)" (click)="tap(g.key, $event)">
          @if (g.face) { <i>{{ g.face }}</i> } @else { <img [src]="g.stickers[0].still" alt="" loading="lazy" /> }
          <span>{{ g.name }}</span>
        </button>
      }
    </div>`,
})
export class ReactionPickerComponent {
  readonly own = input.required<OwnEmojis>();
  readonly emoji = output<string>();
  readonly sticker = output<Sticker>();

  protected readonly groups = computed<Group[]>(() => [
    ...GODS.map(g => ({ key: g.key, name: g.name, emoji: [], stickers: g.stickers })),
    emojiGroup(this.own().name, this.own().list),
    ...EMOJIS.filter(g => g.name !== this.own().name),
  ]);
  protected readonly open = signal('');
  protected readonly current = computed(() => this.groups().find(g => g.key === this.open()));
  private closing: ReturnType<typeof setTimeout> | undefined;

  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly pop = viewChild<ElementRef<HTMLElement>>('pop');

  constructor() {
    inject(DestroyRef).onDestroy(() => this.stay());
    // the panel is as wide as what it holds: centre it over its button, kept inside the row, its arrow on the button
    afterRenderEffect(() => {
      const pop = this.pop()?.nativeElement, key = this.current()?.key;
      const button = key && this.host.querySelector<HTMLElement>(`.pk-row [data-key="${key}"]`);
      if (!pop || !button) return;
      const row = this.host.getBoundingClientRect(), b = button.getBoundingClientRect();
      const middle = b.left - row.left + b.width / 2;
      const left = Math.max(0, Math.min(middle - pop.offsetWidth / 2, row.width - pop.offsetWidth));
      pop.style.left = `${left}px`;
      pop.style.setProperty('--arrow', `${middle - left}px`);
    });
  }

  protected hover(key: string, event: PointerEvent): void { if (event.pointerType === 'mouse') this.open.set(key); }
  /** A finger opens and closes; a mouse has already opened it by arriving. */
  protected tap(key: string, event: Event): void {
    const touch = (event as PointerEvent).pointerType === 'touch';
    this.open.set(touch && this.open() === key ? '' : key);
  }
  protected stay(): void { clearTimeout(this.closing); }
  protected later(event: PointerEvent): void {
    this.stay();
    if (event.pointerType === 'mouse') this.closing = setTimeout(() => this.open.set(''), 350);
  }
  protected outside(event: Event): void { if (this.open() && !(event.target as Element).closest('app-reaction-picker')) this.open.set(''); }
}
