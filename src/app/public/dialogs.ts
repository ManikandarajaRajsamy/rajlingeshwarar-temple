import { ta, tamilRoles } from '../core/tamil';
import { ChangeDetectionStrategy, Component, HostListener, computed, inject, input, signal } from '@angular/core';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { ContentService } from '../core/content.service';
import credits from '../core/credits.json';
import { Family, GalleryItem, NewsArticle, Trustee } from '../core/models';
import { Router } from '@angular/router';
import { ModalService, ScrollService } from '../core/ui.service';
import { foldSpelling } from '../core/utils';
import { TaDatePipe } from '../shared/format.pipes';
import { PhotoComponent } from '../shared/photo.component';

@Component({
  selector: 'app-trustee-dialog',
  imports: [],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (trustee(); as t) {
      <h3>{{ t.name }}</h3>
      <p><span class="tag">{{ role(t.designation) }}</span> <span class="tag">{{ t.year }} முதல்</span></p>
      <p>{{ t.bio }}</p>
      <p class="hint">படம் ஆலயத்தால் சேர்க்கப்படும்.</p>
    }`,
})
export class TrusteeDialogComponent {
  protected readonly role = (d: string) => tamilRoles(d).join(' · '); readonly trustee = input<Trustee>(); }

@Component({
  selector: 'app-news-dialog',
  imports: [PhotoComponent, TaDatePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (article(); as n) {
      <span class="tag">{{ label(n.category) }}</span>
      <h3 class="mt">{{ n.title }}</h3>
      <p class="hint">{{ n.date | taDate }} · {{ n.author }}</p>
      <app-photo class="news-photo" [src]="n.image" [alt]="n.title" />
      <p class="mt">{{ n.body }}</p>
    }`,
})
export class NewsDialogComponent { protected readonly label = ta; readonly article = input<NewsArticle>(); }

@Component({
  selector: 'app-lightbox-dialog',
  imports: [PhotoComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (current(); as item) {
      <h3>{{ item.title }}</h3>
      <app-photo class="lightbox-photo" [src]="item.image" [alt]="item.title" />
      <div class="lbn">
        <button type="button" class="btn btn-line btn-sm" (click)="step(-1)">முந்தையது</button>
        <span class="tag">{{ label(item.category) }} · {{ index() + 1 }}/{{ items().length }}</span>
        <button type="button" class="btn btn-line btn-sm" (click)="step(1)">அடுத்தது</button>
      </div>
    }`,
})
export class LightboxDialogComponent {
  protected readonly label = ta;
  readonly items = input<GalleryItem[]>([]);
  readonly start = input(0);
  protected readonly offset = signal(0);
  protected readonly index = computed(() => (this.start() + this.offset() + this.items().length * 1000) % Math.max(1, this.items().length));
  protected readonly current = computed(() => this.items()[this.index()]);

  @HostListener('document:keydown.arrowright') protected next(): void { this.step(1); }
  @HostListener('document:keydown.arrowleft') protected prev(): void { this.step(-1); }
  protected step(delta: number): void { this.offset.update(o => o + delta); }
}

interface SearchResult { kind: string; section: string; label: string; hay: string; note?: string; family?: Family; }

@Component({
  selector: 'app-search-dialog',
  imports: [ReactiveFormsModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <h3>தேடல்</h3>
    <div class="f">
      <label for="site-search">நிகழ்வுகள், செய்திகள், படங்கள், நன்கொடையாளர்களைத் தேடுங்கள்</label>
      <input id="site-search" type="search" autocomplete="off" [formControl]="query" />
    </div>
    <div aria-live="polite">
      @if (query.value.trim().length < 2) {
        <p class="muted">குறைந்தது 2 எழுத்துகள் தட்டச்சு செய்யவும்.</p>
      } @else {
        @for (r of results(); track $index) {
          <p><button type="button" class="link" (click)="go(r)">{{ r.label }}</button> <span class="tag">{{ r.kind }}</span>@if (r.note) { <small class="muted"> · {{ r.note }}</small> }</p>
        } @empty { <p class="muted">எதுவும் கிடைக்கவில்லை.</p> }
      }
    </div>`,
})
export class SearchDialogComponent {
  private readonly content = inject(ContentService);
  private readonly modal = inject(ModalService);
  private readonly scroll = inject(ScrollService);
  private readonly router = inject(Router);

  protected readonly query = new FormControl('', { nonNullable: true });
  private readonly text = signal('');

  constructor() { this.query.valueChanges.subscribe(v => this.text.set(v.trim().toLowerCase())); }

  protected readonly results = computed<SearchResult[]>(() => {
    const q = this.text();
    if (q.length < 2) return [];
    const all: SearchResult[] = [
      ...this.eventResults(),
      ...this.content.news().map(n => ({ kind: 'செய்தி', section: 'news', label: n.title, hay: n.title })),
      ...this.content.gallery().map(g => ({ kind: 'பூஜை', section: 'puja', label: g.title, hay: g.title })),
      // Donors: only families and individuals who gave permission to be listed.
      ...this.content.honourFamilies().map(f => ({
        kind: 'நன்கொடையாளர்', section: 'donors', label: f.name, note: [ta(f.kind ?? 'Family'), f.place].filter(Boolean).join(' · '), family: f,
        hay: `${f.name} ${f.place ?? ''} ${(f.people ?? []).map(p => p.name).join(' ')} ${f.member}`,
      })),
    ];
    const fq = foldSpelling(q);
    return all.filter(r => foldSpelling(r.hay).includes(fq)).slice(0, 30);
  });

  /** Recurring poojas appear once, with their next date (or the latest one if all are past). */
  private eventResults(): SearchResult[] {
    const today = new Date().toISOString().slice(0, 10);
    const byTitle = new Map<string, { title: string; titleTa: string; date: string }>();
    for (const e of this.content.events().filter(x => x.status === 'Published').sort((a, b) => a.date.localeCompare(b.date))) {
      const seen = byTitle.get(e.title);
      if (!seen || (seen.date < today && e.date >= today) || (seen.date < today && e.date > seen.date)) byTitle.set(e.title, e);
    }
    return [...byTitle.values()].map(e => ({
      kind: 'நிகழ்வு', section: 'events', label: e.titleTa || e.title, hay: `${e.title} ${e.titleTa}`,
      note: new Date(e.date + 'T00:00').toLocaleDateString('ta-IN', { day: 'numeric', month: 'short', year: 'numeric' }),
    }));
  }

  /** A donor opens their details; everything else scrolls to its section. */
  protected go(r: SearchResult): void {
    this.modal.close();
    if (r.family) void this.router.navigate(['/donor', r.family.id]);
    else setTimeout(() => this.scroll.to(r.section));
  }
}

@Component({
  selector: 'app-credits-dialog',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <h3>பட உரிமை</h3>
    <p class="hint">படங்கள் Wikimedia Commons-இன் திறந்த உரிமப் படங்கள். மூலத்தையும் உரிமத்தையும் காணத் தலைப்பைத் தொடவும்.</p>
    <ul class="credits">
      @for (c of list; track c.file) {
        <li><a [href]="c.source" target="_blank" rel="noopener">{{ c.title }}</a> — {{ c.author || 'தெரியவில்லை' }}, {{ c.license }} <small>({{ c.file }})</small></li>
      }
    </ul>`,
})
export class CreditsDialogComponent {
  protected readonly list = Object.entries(credits as Record<string, { title: string; author: string; license: string; source: string }>)
    .map(([file, c]) => ({ file, ...c }));
}
