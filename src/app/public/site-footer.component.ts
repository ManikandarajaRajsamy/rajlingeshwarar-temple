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
          <div>
            <h4>About Us</h4>
            <p class="ta">{{ temple().nameTa }}</p><p>{{ temple().nameEn }}</p>
            <ul>
              <li>Phone: {{ temple().phone }}</li>
              <li>Email: {{ temple().email }}</li>
              <li>{{ temple().address }}</li>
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
              <a class="rp" href="#/" (click)="scroll.to('news', $event)">
                <app-photo [src]="n.image" alt="" />
                <span><small class="muted">{{ n.date | shortDate }}</small><br>{{ n.title }}</span>
              </a>
            }
          </div>
        </div>
        <div class="fbot">
          <div>{{ site().footer.copyright }}</div>
          <a class="logo-tab flat" href="#/" (click)="scroll.to('home', $event)"><span class="om" aria-hidden="true">ॐ</span><span><b class="ta">{{ temple().shortTa || temple().nameTa }}</b></span></a>
          <div class="soc">
            @for (s of site().footer.socials; track s.name) { @if (s.url) { <a [href]="s.url" target="_blank" rel="noopener" [attr.aria-label]="s.name">{{ s.short }}</a> } }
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
  protected readonly credits = CreditsDialogComponent;

  protected readonly information = [
    { id: 'puja', label: 'Puja' }, { id: 'services', label: 'Services' }, { id: 'about', label: 'Temple' },
    { id: 'events', label: 'Events' }, { id: 'trustees', label: 'Volunteers' }, { id: 'donors', label: 'Donors' },
  ];
  protected readonly other = [
    { id: 'news', label: 'Blog' }, { id: 'contact', label: 'Contact Us' },
  ];
}
