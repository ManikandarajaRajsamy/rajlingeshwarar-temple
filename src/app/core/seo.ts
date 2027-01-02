import { DOCUMENT } from '@angular/common';
import { Injectable, effect, inject, signal } from '@angular/core';
import { Meta, Title } from '@angular/platform-browser';
import { NavigationEnd, Router } from '@angular/router';
import { ContentService } from './content.service';

const SITE = 'https://srirajlingeshwarar.com';
const NAME = 'ஸ்ரீ ராஜ் லிங்கேஸ்வரர் ஆலயம்';
const TITLE = 'ஸ்ரீ ராஜ் லிங்கேஸ்வரர் சிவன் கோவில், அலங்காநல்லூர் | Sivan Temple in Madurai';
const DESCRIPTION = 'மதுரை அலங்காநல்லூரில் உள்ள சிவன் கோவில் – ஸ்ரீ ராஜ் லிங்கேஸ்வரர் ஆலயம்: பூஜைகள், தரிசன நேரம், நிகழ்வுகள், செய்திகள். Sri Raj Lingeshwarar Sivan (Shiva) Temple in Alanganallur, Madurai.';
/** Pages and articles about one family or person: open to visitors, but not offered to search engines. */
export const PRIVATE_PAGE = /^\/(admin|r|donor)(\/|$)|^\/news\/(birthday|wedding|welcome)-/;

/** Gives each page its own title, description and address for search engines. */
@Injectable({ providedIn: 'root' })
export class SeoService {
  private readonly router = inject(Router);
  private readonly content = inject(ContentService);
  private readonly title = inject(Title);
  private readonly meta = inject(Meta);
  private readonly doc = inject(DOCUMENT);
  private readonly path = signal('');

  constructor() {
    this.router.events.subscribe(e => { if (e instanceof NavigationEnd) this.path.set(e.urlAfterRedirects.split(/[?#]/)[0]); });
    effect(() => {
      const path = this.path();
      if (!path) return;
      const article = path.startsWith('/news/') ? this.content.news().find(n => `/news/${n.id}` === path) : undefined;
      const title = article ? `${article.title} | ${NAME}` : path === '/news' ? `செய்திகள் | சிவன் கோவில், அலங்காநல்லூர் – ${NAME}` : TITLE;
      const description = article ? article.body.replace(/\s+/g, ' ').slice(0, 160) : DESCRIPTION;
      const url = SITE + path;
      this.title.setTitle(path.startsWith('/admin') ? 'Temple Admin' : title);
      this.meta.updateTag({ name: 'description', content: description });
      this.meta.updateTag({ property: 'og:title', content: title });
      this.meta.updateTag({ property: 'og:description', content: description });
      this.meta.updateTag({ property: 'og:url', content: url });
      this.meta.updateTag({ name: 'robots', content: PRIVATE_PAGE.test(path) ? 'noindex, nofollow' : 'index, follow' });
      this.doc.querySelector('link[rel="canonical"]')?.setAttribute('href', url);
    });
  }
}
