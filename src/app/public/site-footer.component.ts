import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ContentService } from '../core/content.service';
import { ModalService, ScrollService } from '../core/ui.service';
import { ShortDatePipe } from '../shared/format.pipes';
import { PhotoComponent } from '../shared/photo.component';
import { CreditsDialogComponent } from './dialogs';

@Component({
  selector: 'app-site-footer',
  imports: [RouterLink, PhotoComponent, ShortDatePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <footer id="footer">
      <div class="wrap">
        <div class="fcols">
          <div class="fbrand">
            <a class="fb-logo" href="#/" (click)="scroll.to('home', $event)"><span class="om" aria-hidden="true">ॐ</span><span><b class="ta">{{ temple().nameTa }}</b><small>{{ temple().nameEn }}</small></span></a>
            <ul class="fb-contact">
              <li><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2z"/></svg><a [href]="'tel:' + phoneDigits()">{{ temple().phone }}</a></li>
              <li><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 6h18v12H3zM3 7l9 7 9-7"/></svg><a [href]="'mailto:' + temple().email">{{ temple().email }}</a></li>
              <li><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 21s7-6.2 7-11a7 7 0 0 0-14 0c0 4.8 7 11 7 11z"/><circle cx="12" cy="10" r="2.5"/></svg><span>{{ temple().address }}</span></li>
            </ul>
          </div>
          <div>
            <h4>Information</h4>
            <ul>@for (l of information; track l.id) { <li><a href="#/" (click)="scroll.to(l.id, $event)">{{ l.label }}</a></li> }</ul>
          </div>
          <div>
            <h4>Other</h4>
            <ul>
              @for (l of other; track l.id) { <li><a href="#/" (click)="scroll.to(l.id, $event)">{{ l.label }}</a></li> }
              <li><a routerLink="/admin">Admin</a></li>
              <li><button type="button" class="link plain" (click)="modal.open(credits)">Photo credits</button></li>
            </ul>
          </div>
          <div>
            <h4>Recent Posts</h4>
            @for (n of news(); track n.id) {
              <a class="rp" [routerLink]="['/news', n.id]">
                <app-photo [src]="n.image" alt="" />
                <span><small>{{ n.date | shortDate }}</small>{{ n.title }}</span>
              </a>
            }
          </div>
        </div>
        <div class="fbot">
          <div>{{ site().footer.copyright }}</div>
          <div class="fb-right">
          <div class="soc">
            @for (s of site().footer.socials; track s.name) { @if (s.url) { <a [href]="s.url" target="_blank" rel="noopener" [attr.aria-label]="s.name">{{ s.short }}</a> } }
          </div>
          <a class="totop" href="#/" (click)="scroll.to('home', $event)">Back to top ↑</a>
          </div>
        </div>
      </div>
    </footer>`,
})
export class SiteFooterComponent {
  private readonly content = inject(ContentService);
  protected readonly scroll = inject(ScrollService);
  protected readonly modal = inject(ModalService);
  protected readonly temple = this.content.temple;
  protected readonly news = this.content.news;
  protected readonly site = this.content.site;
  protected phoneDigits = () => this.temple().phone.replace(/[^\d+]/g, '');
  protected readonly credits = CreditsDialogComponent;

  protected readonly information = [
    { id: 'about', label: 'About the temple' }, { id: 'trustees', label: 'Founder president' },
    { id: 'puja', label: 'Puja rates & gallery' }, { id: 'donors', label: 'Donors' }, { id: 'wishes', label: 'Donor wishes' }, { id: 'events', label: 'Poojas & events' },
  ];
  protected readonly other = [
    { id: 'news', label: 'News' }, { id: 'contact', label: 'Connect with us' },
  ];
}
