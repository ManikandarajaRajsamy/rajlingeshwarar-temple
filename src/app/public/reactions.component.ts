import { ChangeDetectionStrategy, Component, DestroyRef, ElementRef, computed, effect, inject, input, signal, untracked, viewChild } from '@angular/core';
import { api, serverMode } from '../core/api';
import { askName, isReadyName, keepName, readerId, storedName } from '../core/reader';
import { newsLink } from '../core/share';
import { Sticker, stickerOf, stickerText } from '../core/stickers';
import { OwnEmojis, ReactionPickerComponent } from './reaction-picker.component';
import { TA_MONTHS } from '../core/tamil';
import { isWelcome } from '../core/welcome';

interface Comment { id: string; name: string; body: string; at: string; mine?: boolean; }
interface Reactions { likes: number; liked: boolean; open: boolean; comments: Comment[]; }

interface Story { heading: string; ask: string; write: string; ready: string[]; emoji: OwnEmojis; }

function storyOf(id: string, about: string): Story {
  if (/birthday|பிறந்தநாள்/i.test(about)) return {
    heading: '🎂 பிறந்தநாள் வாழ்த்துச் சொல்லுங்கள்', ask: 'உங்கள் அன்பான வாழ்த்து அவர்களின் நாளை இன்னும் சிறப்பாக்கும்.', write: 'வாழ்த்து எழுதுங்கள்…',
    ready: ['இனிய பிறந்தநாள் வாழ்த்துகள் 🎂', 'இறைவன் அருளால் நீடூழி வாழ்க 🙏', 'நலமும் வளமும் பெருகட்டும் 🌺'], emoji: { name: 'பிறந்தநாள்', list: '🎂 🎉 🎁 🎈 🥳 🍰 🧁 🎊 💐 🌟 🙏 ❤️ 😊 👏 ✨ 🪔' },
  };
  if (/wedding|anniversary|திருமண/i.test(about)) return {
    heading: '💐 திருமண நாள் வாழ்த்துச் சொல்லுங்கள்', ask: 'தம்பதியரை அன்புடன் வாழ்த்துங்கள்.', write: 'வாழ்த்து எழுதுங்கள்…',
    ready: ['இனிய திருமண நாள் வாழ்த்துகள் 💐', 'என்றும் இணைந்து மகிழ்ந்து வாழ்க 🙏', 'இறைவன் அருள் என்றும் துணை நிற்கட்டும் 🪔'], emoji: { name: 'மணநாள்', list: '💐 💑 💍 👰 🤵 🎉 🎁 🥳 💞 🌹 🙏 ❤️ 😍 👏 ✨ 🪔' },
  };
  if (isWelcome(id)) return {
    heading: '🙏 புதிய குடும்பத்தை வரவேற்போம்', ask: 'ஆலயக் குடும்பத்தில் இணைந்தவர்களை அன்புடன் வாழ்த்துங்கள்.', write: 'வரவேற்பு எழுதுங்கள்…',
    ready: ['ஆலயக் குடும்பத்திற்கு அன்புடன் வரவேற்கிறோம் 🙏', 'வாழ்த்துகள்! 🌺', 'இறைவன் அருள் என்றும் இருக்கட்டும் 🪔'], emoji: { name: 'வரவேற்பு', list: '🤝 🙏 🏡 👨‍👩‍👧‍👦 💐 🎉 🌺 🪔 😊 ❤️ 👏 ✨ 🌸 😇 🙌 🫶' },
  };
  return {
    heading: '🪔 ஓம் நமச்சிவாய', ask: 'உங்கள் பிரார்த்தனையையும் கருத்தையும் பகிருங்கள்.', write: 'கருத்து எழுதுங்கள்…',
    ready: ['ஓம் நமச்சிவாய 🙏', 'அருமையான தரிசனம் 🪔', 'நற்பணி தொடரட்டும் 👏'], emoji: { name: 'பக்தி', list: '🙏 🪔 🕉️ 🔱 🛕 📿 🥥 🔔 🌼 🪷 🔥 ✨ 🌙 ☀️ 🐘 🦚' },
  };
}

/** Likes and comments under a news article. Needs the temple server; without it nothing is shown. */
@Component({
  selector: 'app-reactions',
  imports: [ReactionPickerComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (data(); as d) {
      <section class="rx" aria-label="விருப்பம் மற்றும் கருத்துகள்">
        <div class="rx-bar">
          <button type="button" class="rx-like" [class.on]="d.liked" [class.pop]="popped()" [attr.aria-pressed]="d.liked" (click)="like()" (animationend)="popped.set(false)">
            <svg width="18" height="18" viewBox="0 0 24 24" [attr.fill]="d.liked ? 'currentColor' : 'none'" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" aria-hidden="true"><path d="M12 20s-8-4.7-8-10.5A4.5 4.5 0 0 1 12 7a4.5 4.5 0 0 1 8 2.5C20 15.3 12 20 12 20z"/></svg>
            <span aria-live="polite">{{ d.likes ? d.likes + ' ' : '' }}விருப்பம்</span>
          </button>
          @if (d.open) {
            <button type="button" (click)="write()"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" aria-hidden="true"><path d="M21 12a8.5 8.5 0 0 1-12.3 7.6L3.5 21l1.4-5A8.5 8.5 0 1 1 21 12z"/></svg><span>{{ d.comments.length ? d.comments.length + ' ' : '' }}கருத்து</span></button>
          }
          <a [href]="share()" target="_blank" rel="noopener" aria-label="WhatsApp-இல் பகிர்"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 3 10 14M21 3l-7 18-4-7-7-4z"/></svg><span>பகிர்</span></a>
        </div>
        @if (d.open) {
          <div class="rx-ask"><b>{{ story().heading }}</b><span>{{ story().ask }}</span></div>
          @if (d.comments.length > 2) {
            <button type="button" class="rx-more" [attr.aria-expanded]="all()" (click)="all.set(!all())">{{ all() ? 'குறைவாகக் காட்டு' : 'அனைத்து ' + d.comments.length + ' கருத்துகளையும் காண்க' }}</button>
          }
          <ul class="rx-list" [class.all]="all()">
            @for (c of shown(); track c.id) {
              <li>
                <span class="rx-face" [style.--h]="hue(c.name)" aria-hidden="true"><i>{{ face(c.name) }}</i></span>
                <div class="rx-bubble" [class.bare]="!!sticker(c.body)" [attr.tabindex]="c.mine ? 0 : null">
                  <b>{{ c.name }}</b>
                  @if (sticker(c.body); as s) { <span class="rx-sticker"><picture><source [srcset]="s.still" media="(prefers-reduced-motion: reduce)" /><img [src]="s.src" [alt]="s.name" [title]="s.name" /></picture></span> } @else { <p class="rx-text">{{ c.body }}</p> }
                  <span class="rx-foot">
                    <time [attr.datetime]="c.at">{{ when(c.at) }}</time>
                  </span>
                </div>
                @if (c.mine) { <button type="button" class="rx-undo" title="திரும்பப் பெறு" aria-label="திரும்பப் பெறு" [disabled]="busy()" (click)="undo(c, box)"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 14 4 9l5-5M4 9h10a6 6 0 0 1 0 12h-3"/></svg></button> }
              </li>
            }
          </ul>
          <div class="rx-ready" aria-label="தயார் வாழ்த்துகள்">
            @for (w of story().ready; track w) { <button type="button" (click)="box.value = w; box.focus()">{{ w }}</button> }
          </div>
          <app-reaction-picker [own]="story().emoji" (emoji)="box.value = box.value + $event" (sticker)="sendSticker($event)" />
          <form class="rx-form" (submit)="$event.preventDefault(); send(box)" novalidate>
            <span class="rx-face" [style.--h]="hue(name())" aria-hidden="true"><i>{{ face(name()) }}</i></span>
            <textarea #box rows="1" maxlength="1000" [placeholder]="story().write" [attr.aria-label]="story().write" (keydown.enter)="$event.preventDefault(); send(box)"></textarea>
            <button class="rx-post" [disabled]="busy()">பதிவிடு</button>
          </form>
          <div class="rx-me">
            @if (renaming()) {
              <label>பெயர் <input #who type="text" maxlength="60" autocomplete="name" [value]="name()" (keydown.enter)="rename(who.value)" /></label>
              <button type="button" (click)="rename(who.value)">சரி</button>
            } @else {
              <small [class.err]="error()" aria-live="polite">{{ error() || 'உங்கள் பெயரும் கருத்தும் அனைவருக்கும் தெரியும்.' }}</small>
              <button type="button" (click)="renaming.set(true)">பெயரை மாற்று</button>
            }
          </div>
        }
      </section>
    }`,
})
export class ReactionsComponent {
  readonly article = input.required<string>();
  readonly title = input('');
  readonly category = input('');
  /** What the reader is invited to say depends on what the article is about. */
  protected readonly story = computed(() => storyOf(this.article(), `${this.category()} ${this.title()}`));
  private readonly box = viewChild<ElementRef<HTMLTextAreaElement>>('box');
  protected write(): void { this.box()?.nativeElement.focus(); }
  protected readonly share = computed(() => `https://wa.me/?text=${encodeURIComponent(`${this.title()}\n${newsLink(this.article())}`)}`);
  protected readonly popped = signal(false);
  protected readonly renaming = signal(false);
  protected readonly data = signal<Reactions | null>(null);
  protected readonly busy = signal(false);
  protected readonly error = signal('');
  protected readonly all = signal(false);
  /** The latest two, as they were said; the rest open on request. */
  protected readonly shown = computed(() => this.all() ? this.data()?.comments ?? [] : (this.data()?.comments ?? []).slice(-2));
  private readonly reader = readerId().id;
  /** A browser tells a website nothing about who is using it, so the server gives it a name of its own, which may be replaced. */
  protected readonly name = signal(storedName());

  constructor() {
    effect(() => { this.article(); untracked(() => { this.data.set(null); this.all.set(false); this.error.set(''); void this.load(); }); });
    // others' likes and comments appear while the page stays open
    const timer = setInterval(() => { if (!document.hidden) void this.load(); }, 20_000);
    inject(DestroyRef).onDestroy(() => clearInterval(timer));
    if (!this.name() || isReadyName(this.name())) void this.readyName();
  }

  private async readyName(): Promise<void> {
    if (!serverMode()) return;
    try {
      const name = await askName(this.reader, false);
      keepName(name);
      this.name.set(name);
    }
    catch { /* the visitor types one instead */ }
  }

  private path(rest: string): string { return `/public/news/${encodeURIComponent(this.article())}/${rest}`; }

  private async load(): Promise<void> {
    if (!serverMode()) return;
    const id = this.article();
    try {
      const data = await api<Reactions>('GET', `${this.path('reactions')}?reader=${this.reader}`);
      if (id === this.article()) this.data.set(data);
    } catch { /* the article reads the same without them */ }
  }

  protected async like(): Promise<void> {
    const before = this.data()!, liked = !before.liked;
    this.data.set({ ...before, liked, likes: before.likes + (liked ? 1 : -1) });
    this.popped.set(liked);
    try { await api('POST', this.path('like'), { reader: this.reader, liked }); }
    catch { this.data.set(before); }
  }

  protected readonly sticker = stickerOf;

  protected async send(box: HTMLTextAreaElement): Promise<void> {
    const body = box.value.trim();
    if (body && await this.post(body)) box.value = '';
  }

  /** Takes back one's own comment; its words return to the box, ready to be put right. */
  protected async undo(comment: Comment, box: HTMLTextAreaElement): Promise<void> {
    if (this.busy()) return;
    this.busy.set(true);
    this.error.set('');
    try {
      await api('POST', this.path(`comments/${encodeURIComponent(comment.id)}/undo`), { reader: this.reader });
      if (!box.value && !stickerOf(comment.body)) box.value = comment.body;
      await this.load();
    } catch { this.error.set('திரும்பப் பெற முடியவில்லை. மீண்டும் முயலுங்கள்.'); }
    this.busy.set(false);
  }

  protected sendSticker(sticker: Sticker): void { void this.post(stickerText(sticker)); }

  private async post(body: string): Promise<boolean> {
    const name = this.name().trim();
    if (this.busy()) return false;
    if (!name) { this.renaming.set(true); return false; }
    this.busy.set(true);
    this.error.set('');
    let posted = false;
    try {
      await api('POST', this.path('comments'), { reader: this.reader, name, body });
      posted = true;
      await this.load();
    } catch (e) {
      this.error.set(/links/i.test((e as Error).message) ? 'கருத்தில் இணைய இணைப்புகளைச் சேர்க்க முடியாது.' : 'பதிவிட முடியவில்லை. சிறிது நேரம் கழித்து மீண்டும் முயலுங்கள்.');
    }
    this.busy.set(false);
    return posted;
  }

  /** The new name goes onto the comments already written, too. */
  protected async rename(value: string): Promise<void> {
    const name = value.trim();
    this.renaming.set(false);
    if (!name || name === this.name()) return;
    this.error.set('');
    try {
      const saved = serverMode() ? (await api<{ name: string }>('POST', '/public/reader/name', { reader: this.reader, name })).name : name;
      keepName(saved);
      this.name.set(saved);
      await this.load();
    } catch (e) {
      this.error.set(/links/i.test((e as Error).message) ? 'பெயரில் இணைய இணைப்புகளைச் சேர்க்க முடியாது.' : 'பெயரை மாற்ற முடியவில்லை. மீண்டும் முயலுங்கள்.');
    }
  }

  /** The letter in the round picture: a numbered visitor shows the number. */
  protected face(name: string): string { return /\d+$/.exec(name)?.[0].slice(-3) ?? (Array.from(new Intl.Segmenter('ta').segment(name.trim()), s => s.segment)[0] || 'ॐ'); }
  /** The same name keeps the same warm colour: reds through golds. */
  protected hue(name: string): number { return 340 + [...name].reduce((sum, c) => sum + c.codePointAt(0)!, 0) % 60; }
  /** As a chat shows it: the clock time for today, the day for anything older. */
  protected when(at: string): string {
    const d = new Date(at);
    return d.toDateString() === new Date().toDateString()
      ? d.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit', hour12: true }).toUpperCase()
      : `${d.getDate()} ${TA_MONTHS[d.getMonth()]}`;
  }

}
