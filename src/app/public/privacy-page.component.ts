import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ContentService } from '../core/content.service';
import { ScrollService } from '../core/ui.service';
import { SiteFooterComponent } from './site-footer.component';
import { SiteHeaderComponent } from './site-header.component';

/** Fill these in before the notice is published. */
const CONTACT = { name: '[fill in]', email: '[fill in]', phone: '[fill in]' };
const RETENTION = '[period]';
const UPDATED = '1 ஜனவரி 2027';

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
          <nav class="crumbs" aria-label="வழித்தடம்">
            <a href="/" (click)="scroll.to('home', $event)">முகப்பு</a><span>/</span><b>தனியுரிமை அறிவிப்பு</b>
          </nav>
          <h1>தனியுரிமை அறிவிப்பு</h1>
          <p>டிஜிட்டல் தனிநபர் தரவுப் பாதுகாப்புச் சட்டம், 2023 மற்றும் டிஜிட்டல் தனிநபர் தரவுப் பாதுகாப்பு விதிகள், 2025 ஆகியவற்றின்கீழ், ஸ்ரீ ராஜ் லிங்கேஸ்வரர் ஆலய அறக்கட்டளை தனிநபர் தரவுகளை எவ்வாறு கையாள்கிறது என்பதை இந்த அறிவிப்பு விளக்குகிறது.</p>
          <span class="pv-when">கடைசியாகப் புதுப்பித்தது: {{ updated }}</span>
        </div>
      </div>
      <div class="wrap pv-body">
        <nav class="pv-toc" aria-label="இந்தப் பக்கத்தில்">
          <b>இந்தப் பக்கத்தில்</b>
          <ol>
              <li><button type="button" (click)="go(1)"><i>1</i>நாங்கள் யார், யாரைத் தொடர்பு கொள்வது</button></li>
              <li><button type="button" (click)="go(2)"><i>2</i>நாங்கள் சேகரிப்பவை</button></li>
              <li><button type="button" (click)="go(3)"><i>3</i>எதற்காகப் பயன்படுத்துகிறோம்</button></li>
              <li><button type="button" (click)="go(4)"><i>4</i>சட்ட அடிப்படை</button></li>
              <li><button type="button" (click)="go(5)"><i>5</i>எவ்வளவு காலம் வைத்திருக்கிறோம்</button></li>
              <li><button type="button" (click)="go(6)"><i>6</i>யாருடன் பகிர்கிறோம்</button></li>
              <li><button type="button" (click)="go(7)"><i>7</i>எவ்வாறு பாதுகாக்கிறோம்</button></li>
              <li><button type="button" (click)="go(8)"><i>8</i>பொதுமக்களுக்குக் காட்டப்படுபவை</button></li>
              <li><button type="button" (click)="go(9)"><i>9</i>குழந்தைகள்</button></li>
              <li><button type="button" (click)="go(10)"><i>10</i>உங்கள் உரிமைகள்</button></li>
              <li><button type="button" (click)="go(11)"><i>11</i>தரவு மீறல்கள்</button></li>
              <li><button type="button" (click)="go(12)"><i>12</i>இந்த அறிவிப்பில் மாற்றங்கள்</button></li>
          </ol>
        </nav>
        <article>
            <section class="pv-card" id="pv-1">
              <h2><i>1</i>நாங்கள் யார், யாரைத் தொடர்பு கொள்வது</h2>
              <p><b>ஸ்ரீ ராஜ் லிங்கேஸ்வரர் ஆலய அறக்கட்டளை</b><br />{{ temple().addressTa || temple().address }}</p>
              <dl class="pv-contact">
                <div><dt>தரவுப் பாதுகாப்புத் தொடர்பாளர்</dt><dd>{{ contact.name }}</dd></div>
                <div><dt>மின்னஞ்சல்</dt><dd>{{ contact.email }}</dd></div>
                <div><dt>தொலைபேசி</dt><dd>{{ contact.phone }}</dd></div>
              </dl>
            </section>
            <section class="pv-card" id="pv-2">
              <h2><i>2</i>நாங்கள் சேகரிப்பவை</h2>
              <p>பெரும்பாலான விவரங்கள் எங்கள் காகிதப் படிவங்களில் தரப்பட்டு, ஆலயப் பணியாளர்களால் பதிவு செய்யப்படுகின்றன:</p>
          <ul class="pv-chips">
            <li>பெயர்கள்</li>
            <li>கைபேசி, WhatsApp எண்கள்</li>
            <li>முகவரி</li>
            <li>பிறந்த நாள், திருமண நாள்</li>
            <li>குடும்பப் படங்கள்</li>
            <li>குடும்ப உறுப்பினர் விவரங்கள்</li>
            <li>பூஜைக்காக ராசி, நட்சத்திரம்</li>
                <li>PAN, வரி ரசீது கேட்டால் மட்டும்</li>
            <li>ரசீதுக்கும் கணக்கிற்கும் நன்கொடை, கட்டண விவரங்கள்</li>
          </ul>
          <p>தொடர்புப் படிவத்தில் நீங்கள் உள்ளிடுபவற்றையும் (பெயர், கைபேசி எண், நீங்கள் தந்தால் மின்னஞ்சல் முகவரி, செய்தி), செய்தி மடலில் இணைய நீங்கள் உள்ளிடும் மின்னஞ்சல் முகவரியையும் இந்த இணையதளம் பெறுகிறது.</p>
            </section>
            <section class="pv-card" id="pv-3">
              <h2><i>3</i>எதற்காகப் பயன்படுத்துகிறோம்</h2>
              <ul>
            <li>பூஜை சேவைகள்</li>
            <li>ரசீதுகள்</li>
            <li>ஆலய நிகழ்வுகள் குறித்த அறிவிப்புகள்</li>
            <li>குடும்பம் ஒப்புதல் அளித்திருந்தால் மட்டும் பொதுவில் காட்டுதல்</li>
            <li>விசாரணைகளுக்குப் பதிலளித்தலும் நீங்கள் கேட்ட செய்தி மடலை அனுப்புதலும்</li>
          </ul>
            </section>
            <section class="pv-card" id="pv-4">
              <h2><i>4</i>சட்ட அடிப்படை</h2>
              <p>காகிதப் படிவத்திலோ, இந்த இணையதளத்தில் உங்கள் விவரங்களை அனுப்பும்போதோ நீங்கள் தரும் ஒப்புதல்; மேலும் வரி, தணிக்கைக்காகப் பதிவேடுகளை வைத்திருக்க வேண்டிய எங்கள் சட்டக் கடமைகள்.</p>
            </section>
            <section class="pv-card" id="pv-5">
              <h2><i>5</i>எவ்வளவு காலம் வைத்திருக்கிறோம்</h2>
              <p>பதிவேடுகள் {{ retention }} காலத்திற்கு வைக்கப்படும். அதன்பின் அவை அழிக்கப்படும் அல்லது அடையாளம் நீக்கப்படும்.</p>
            </section>
            <section class="pv-card" id="pv-6">
              <h2><i>6</i>யாருடன் பகிர்கிறோம்</h2>
              <p>நாங்கள் தனிநபர் தரவுகளை விற்பதில்லை. ஒப்பந்தத்தின்கீழ் எங்களுக்காகப் பணியாற்றும் சேவை வழங்குநர்களுடனும், சட்டம் கோரும்போது அதிகாரிகளுடனும் மட்டுமே பகிரப்படும்.</p>
          <p>இந்தியாவிற்கு வெளியே உள்ள சேவை வழங்குநர்கள்:</p>
          <ul>
            <li>Amazon Web Services: எங்கள் இணையதளம், பதிவேடுகள், காப்புப் பிரதிகள் ஆஸ்திரேலியாவின் சிட்னியில் சேமிக்கப்படுகின்றன.</li>
            <li>WhatsApp (Meta): ஆலய அறிவிப்போ ரசீதோ WhatsApp-இல் உங்களுக்கு அனுப்பப்படும்போது.</li>
          </ul>
            </section>
            <section class="pv-card" id="pv-7">
              <h2><i>7</i>எவ்வாறு பாதுகாக்கிறோம்</h2>
              <p>பொறுப்பின் அடிப்படையில் அணுகல் வரம்பிடப்பட்டுள்ளது; பணியாளர்கள் தங்கள் சொந்தக் கணக்கில் உள்நுழைகின்றனர்; அனுப்பும்போதும் சேமிக்கும்போதும் தரவு குறியாக்கம் செய்யப்படுகிறது; உள்நுழைவுகளும் மாற்றங்களும் பதிவு செய்யப்படுகின்றன.</p>
            </section>
            <section class="pv-card" id="pv-8">
              <h2><i>8</i>பொதுமக்களுக்குக் காட்டப்படுபவை</h2>
              <ul>
            <li>ஒப்புதல் அளித்த குடும்பம் மட்டுமே பட்டியலிடப்படும்.</li>
            <li>பிறந்த நாளும் திருமண நாளும் தேதி, மாதம் மட்டுமே காட்டப்படும்.</li>
            <li>பக்தர் குடும்பங்களின் முகவரிகள், ஜோதிட விவரங்கள் காட்டப்படாது. வாழ்த்துகளை நேரடியாகப் பெற குடும்பம் ஒப்புதல் அளித்தால் மட்டுமே அவர்களின் எண் வாழ்த்து மற்றும் அழைப்பு பொத்தான்களில் இடம்பெறும்.</li>
            <li>குழந்தைகளின் பெயர்களும் படங்களும் பெற்றோர் ஒப்புதலுடன் மட்டுமே காட்டப்படும்.</li>
          </ul>
            </section>
            <section class="pv-card" id="pv-9">
              <h2><i>9</i>குழந்தைகள்</h2>
              <p>பெற்றோர் அல்லது பாதுகாவலரின் சரிபார்க்கக்கூடிய ஒப்புதல் இன்றி 18 வயதுக்குட்பட்ட எவரின் தரவையும் நாங்கள் சேகரிப்பதில்லை.</p>
            </section>
            <section class="pv-card" id="pv-10">
              <h2><i>10</i>உங்கள் உரிமைகள்</h2>
              <p>உங்கள் தரவைப் பார்க்க, திருத்த அல்லது அழிக்கக் கோரலாம்; ஒப்புதலைத் திரும்பப் பெறலாம்; இந்த உரிமைகளை உங்களுக்காகச் செயல்படுத்த ஒருவரை நியமிக்கலாம். மேலே உள்ள தரவுப் பாதுகாப்புத் தொடர்பாளருக்கு உங்கள் கோரிக்கையை அனுப்புங்கள்; 90 நாட்களுக்குள் பதிலளிப்போம். இந்தியத் தரவுப் பாதுகாப்பு வாரியத்திடமும் புகார் அளிக்கலாம்.</p>
            </section>
            <section class="pv-card" id="pv-11">
              <h2><i>11</i>தரவு மீறல்கள்</h2>
              <p>தனிநபர் தரவு மீறல் ஏற்பட்டால், சட்டம் கோருவதுபோல் பாதிக்கப்பட்டவர்களுக்கும் இந்தியத் தரவுப் பாதுகாப்பு வாரியத்திற்கும் தெரிவிப்போம்.</p>
            </section>
            <section class="pv-card" id="pv-12">
              <h2><i>12</i>இந்த அறிவிப்பில் மாற்றங்கள்</h2>
              <p>எந்த மாற்றமும் நடைமுறைக்கு வருவதற்கு முன், அது குறித்த அறிவிப்பை இந்த இணையதளத்தில் வெளியிட்டு, மேலே உள்ள தேதியைப் புதுப்பிப்போம்.</p>
            </section>
          <p><a class="btn btn-line" routerLink="/">முகப்புக்குத் திரும்பு</a></p>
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
