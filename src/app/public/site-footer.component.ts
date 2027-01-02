import { ChangeDetectionStrategy, Component, inject, computed } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ContentService } from '../core/content.service';
import { ScrollService } from '../core/ui.service';
import { TaDatePipe } from '../shared/format.pipes';
import { PhotoComponent } from '../shared/photo.component';

@Component({
  selector: 'app-site-footer',
  imports: [RouterLink, PhotoComponent, TaDatePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <footer id="footer">
      <div class="wrap">
        <div class="fcols">
          <div class="fbrand">
            <a class="fb-logo" href="/" (click)="scroll.to('home', $event)"><span class="om" aria-hidden="true">ॐ</span><span><b class="ta">{{ temple().nameTa }}</b></span></a>
            <p class="fb-about">மதுரை மாவட்டம், அலங்காநல்லூரில் அமைந்துள்ள சிவன் கோவில்.</p>
            <ul class="fb-contact">
              <li><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2z"/></svg><a [href]="'tel:' + phoneDigits()">{{ temple().phone }}</a></li>
              <li><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 6h18v12H3zM3 7l9 7 9-7"/></svg><a [href]="'mailto:' + temple().email">{{ temple().email }}</a></li>
              <li><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 21s7-6.2 7-11a7 7 0 0 0-14 0c0 4.8 7 11 7 11z"/><circle cx="12" cy="10" r="2.5"/></svg><span>{{ temple().addressTa || temple().address }}</span></li>
            </ul>
          </div>
          <div>
            <h4>தகவல்</h4>
            <ul>@for (l of information; track l.id) { <li><a href="/" (click)="scroll.to(l.id, $event)">{{ l.label }}</a></li> }</ul>
          </div>
          <div>
            <h4>மற்றவை</h4>
            <ul>
              @for (l of other; track l.id) { <li><a href="/" (click)="scroll.to(l.id, $event)">{{ l.label }}</a></li> }
              <li><a routerLink="/privacy">தனியுரிமை அறிவிப்பு</a></li>
              <li><a routerLink="/admin">நிர்வாகம்</a></li>
              <li><a routerLink="/credits">பட உரிமை</a></li>
            </ul>
          </div>
          <div class="ft-recent">
            <h4>சமீபத்திய செய்திகள்</h4>
            @for (n of news(); track n.id) {
              <a class="rp" [routerLink]="['/news', n.id]">
                <app-photo [src]="n.image" alt="" [focus]="n.focus" />
                <span><small>{{ n.date | taDate }}</small>{{ n.title }}</span>
              </a>
            }
            @if (content.news().length > news().length) { <a class="ft-more" routerLink="/news">மேலும் அறிய →</a> }
          </div>
        </div>
        <div class="fbot">
          <div>{{ site().footer.copyright }}</div>
          <div class="fb-right">
          <div class="soc">
            @for (s of site().footer.socials; track s.name) { @if (s.url) { <a [href]="s.url" target="_blank" rel="noopener" [attr.aria-label]="s.name">{{ s.short }}</a> } }
          </div>
          </div>
        </div>
      </div>
    </footer>`,
})
export class SiteFooterComponent {
  protected readonly content = inject(ContentService);
  protected readonly scroll = inject(ScrollService);
  protected readonly temple = this.content.temple;
  /** Only the latest four; the rest are on the news page. */
  protected readonly news = computed(() => [...this.content.news()].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 4));
  protected readonly site = this.content.site;
  protected phoneDigits = () => this.temple().phone.replace(/[^\d+]/g, '');

  protected readonly information = [
    { id: 'about', label: 'ஆலயம் பற்றி' }, { id: 'trustees', label: 'நிறுவனத் தலைவர்' },
    { id: 'puja', label: 'பூஜைகள் & படங்கள்' }, { id: 'donors', label: 'நன்கொடையாளர்கள்' }, { id: 'wishes', label: 'வாழ்த்துகள்' }, { id: 'events', label: 'பூஜைகள் & நிகழ்வுகள்' },
  ];
  protected readonly other = [
    { id: 'news', label: 'செய்திகள்' }, { id: 'contact', label: 'தொடர்பு கொள்ள' },
  ];
}
