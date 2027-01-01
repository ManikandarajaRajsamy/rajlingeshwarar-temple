import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ContentService } from '../core/content.service';
import { ScrollService } from '../core/ui.service';
import { SiteFooterComponent } from './site-footer.component';
import { SiteHeaderComponent } from './site-header.component';

/** Fill these in before the notice is published. */
const CONTACT = { name: '[fill in]', email: '[fill in]', phone: '[fill in]' };
const RETENTION = '[period]';
const UPDATED = '1 January 2027';

/** Privacy Notice under the Digital Personal Data Protection Act, 2023 and the Rules of 2025. */
@Component({
  selector: 'app-privacy-page',
  imports: [RouterLink, SiteFooterComponent, SiteHeaderComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-site-header [solid]="true" />
    <main id="main" class="news-page pv-page">
      <div class="pv-hero">
        <div class="wrap">
          <nav class="crumbs" aria-label="Breadcrumb">
            <a href="/" (click)="scroll.to('home', $event)">Home</a><span>/</span><b>Privacy Notice</b>
          </nav>
          <h1>Privacy Notice</h1>
          <p>This notice explains how Sri Raj Lingeshwarar Aalayam Trust handles personal data, under the Digital Personal Data Protection Act, 2023 and the Digital Personal Data Protection Rules, 2025.</p>
          <span class="pv-when">Last updated: {{ updated }}</span>
        </div>
      </div>
      <div class="wrap pv-body">
        <nav class="pv-toc" aria-label="On this page">
          <b>On this page</b>
          <ol>
              <li><button type="button" (click)="go(1)"><i>1</i>Who we are and whom to contact</button></li>
              <li><button type="button" (click)="go(2)"><i>2</i>What we collect</button></li>
              <li><button type="button" (click)="go(3)"><i>3</i>Why we use it</button></li>
              <li><button type="button" (click)="go(4)"><i>4</i>Legal basis</button></li>
              <li><button type="button" (click)="go(5)"><i>5</i>How long we keep it</button></li>
              <li><button type="button" (click)="go(6)"><i>6</i>Who we share it with</button></li>
              <li><button type="button" (click)="go(7)"><i>7</i>How we protect it</button></li>
              <li><button type="button" (click)="go(8)"><i>8</i>What is shown to the public</button></li>
              <li><button type="button" (click)="go(9)"><i>9</i>Children</button></li>
              <li><button type="button" (click)="go(10)"><i>10</i>Your rights</button></li>
              <li><button type="button" (click)="go(11)"><i>11</i>Data breaches</button></li>
              <li><button type="button" (click)="go(12)"><i>12</i>Changes to this notice</button></li>
          </ol>
        </nav>
        <article>
            <section class="pv-card" id="pv-1">
              <h2><i>1</i>Who we are and whom to contact</h2>
              <p><b>Sri Raj Lingeshwarar Aalayam Trust</b><br />{{ temple().address }}</p>
              <dl class="pv-contact">
                <div><dt>Data Protection Contact</dt><dd>{{ contact.name }}</dd></div>
                <div><dt>Email</dt><dd>{{ contact.email }}</dd></div>
                <div><dt>Phone</dt><dd>{{ contact.phone }}</dd></div>
              </dl>
            </section>
            <section class="pv-card" id="pv-2">
              <h2><i>2</i>What we collect</h2>
              <p>Most details are given on our paper forms and entered by temple staff:</p>
          <ul class="pv-chips">
            <li>Names</li>
            <li>Mobile and WhatsApp numbers</li>
            <li>Address</li>
            <li>Birth and wedding dates</li>
            <li>Family photos</li>
            <li>Family member details</li>
            <li>Rasi and nakshatram (star), for pooja</li>
                <li>PAN, only if you ask for a tax receipt</li>
            <li>Donation and payment details, for receipts and accounts</li>
          </ul>
          <p>This website also receives what you type into the contact form (your name, mobile number, email address if you give it, and message) and the email address you enter to subscribe to our newsletter.</p>
            </section>
            <section class="pv-card" id="pv-3">
              <h2><i>3</i>Why we use it</h2>
              <ul>
            <li>Pooja services</li>
            <li>Receipts</li>
            <li>Notices about temple events</li>
            <li>Public display, only where the family has consented</li>
            <li>Replying to enquiries and sending the newsletter you asked for</li>
          </ul>
            </section>
            <section class="pv-card" id="pv-4">
              <h2><i>4</i>Legal basis</h2>
              <p>Your consent, given on the paper form or when you send us your details on this website, and our legal obligations to keep records for tax and audit.</p>
            </section>
            <section class="pv-card" id="pv-5">
              <h2><i>5</i>How long we keep it</h2>
              <p>Records are kept for {{ retention }}. After that they are deleted or anonymised.</p>
            </section>
            <section class="pv-card" id="pv-6">
              <h2><i>6</i>Who we share it with</h2>
              <p>We do not sell personal data. It is shared only with service providers working for us under contract, and with authorities where the law requires it.</p>
          <p>Providers outside India:</p>
          <ul>
            <li>Amazon Web Services: our website, records and backups are stored in Sydney, Australia.</li>
            <li>WhatsApp (Meta): when a temple notice or receipt is sent to you on WhatsApp.</li>
          </ul>
            </section>
            <section class="pv-card" id="pv-7">
              <h2><i>7</i>How we protect it</h2>
              <p>Access is limited by role, staff sign in with their own login, data is encrypted in transit and in storage, and sign-ins and changes are logged.</p>
            </section>
            <section class="pv-card" id="pv-8">
              <h2><i>8</i>What is shown to the public</h2>
              <ul>
            <li>A family is listed only if it has consented.</li>
            <li>Birthdays and anniversaries are shown as day and month only.</li>
            <li>No phone numbers, addresses or astrological details of devotee families are shown.</li>
            <li>Children's names and photos are shown only with parental consent.</li>
          </ul>
            </section>
            <section class="pv-card" id="pv-9">
              <h2><i>9</i>Children</h2>
              <p>We do not collect the data of anyone under 18 without verifiable consent from a parent or guardian.</p>
            </section>
            <section class="pv-card" id="pv-10">
              <h2><i>10</i>Your rights</h2>
              <p>You may ask to see your data, correct it or have it erased, withdraw your consent, and nominate someone to exercise these rights for you. Send your request to the Data Protection Contact above; we answer within 90 days. You may also complain to the Data Protection Board of India.</p>
            </section>
            <section class="pv-card" id="pv-11">
              <h2><i>11</i>Data breaches</h2>
              <p>If a personal data breach happens, we will inform the affected persons and the Data Protection Board of India as the law requires.</p>
            </section>
            <section class="pv-card" id="pv-12">
              <h2><i>12</i>Changes to this notice</h2>
              <p>Before any change takes effect, we will post a notice about it on this website and update the date above.</p>
            </section>
          <p><a class="btn btn-line" routerLink="/">Back to home</a></p>
        </article>
      </div>
    </main>
    <app-site-footer />`,
})
export class PrivacyPageComponent {
  protected readonly scroll = inject(ScrollService);
  protected readonly temple = inject(ContentService).temple;
  protected readonly contact = CONTACT;
  protected readonly retention = RETENTION;
  protected readonly updated = UPDATED;

  protected go(n: number): void {
    document.getElementById(`pv-${n}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
}
