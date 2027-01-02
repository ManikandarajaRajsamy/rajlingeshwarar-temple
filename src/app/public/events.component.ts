import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { ta } from '../core/tamil';
import { ContentService } from '../core/content.service';
import { POOJA_TYPES, PoojaType } from '../core/models';
import { toIsoDate } from '../core/utils';
import { AvatarComponent } from '../shared/avatar.component';
import { SectionHeadingComponent } from '../shared/section-heading.component';
import { ScrollService } from '../core/ui.service';

@Component({
  selector: 'app-events',
  imports: [AvatarComponent, SectionHeadingComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section id="events" class="band">
      <div class="wrap">
        <app-section-heading [kickerTa]="v().kickerTa" [kicker]="v().kicker" [titleTa]="v().titleTa" [title]="v().title" />
        <p class="monthline"><b>{{ monthLabel }}</b> · இன்று முதல் வரும் பூஜைகள்</p>
        <div class="tabs" role="group" aria-label="பூஜை வகைத் தேர்வு">
          @for (t of filters; track t) {
            <button type="button" [attr.aria-pressed]="t === type()" (click)="type.set(t)">{{ label(t) }}</button>
          }
        </div>
        <ul class="cal-list" aria-live="polite" aria-label="இம்மாதம் வரவிருக்கும் பூஜைகள்">
          @for (e of shown(); track e.id) {
            <li>
              <time [attr.datetime]="e.date"><b>{{ day(e.date) }}</b><small>{{ month(e.date) }}</small></time>
              <div class="cal-what">
                <h4><span class="ta">{{ e.titleTa || e.title }}</span></h4>
                <p [title]="e.description"><em>{{ label(e.type) }}</em><span class="cal-desc">{{ e.description }}</span></p>
                @if (content.sponsorsOf(e); as by) {
                  @if (by.length) {
                    <span class="cal-by">@for (f of by; track f.id) { <app-avatar [name]="f.name" [photo]="f.photo" [focus]="f.focus" /> }<span><span class="cal-label"><span class="ta">முன்பதிவு</span> · </span><b>{{ names(by) }}</b></span></span>
                  } @else if (e.special && !e.sponsorIds?.length) {
                    <span class="cal-by open"><span class="cal-label"><span class="ta">முன்பதிவு</span> · </span>செய்யலாம்</span>
                  }
                }
              </div>
              <a class="cal-book" [href]="book(e)" target="_blank" rel="noopener" [attr.aria-label]="(e.titleTa || e.title) + ' – WhatsApp முன்பதிவு'">முன்பதிவு</a>
            </li>
          } @empty { <li class="cal-none">இம்மாதம் இந்த வகையில் வேறு பூஜை இல்லை.</li> }
        </ul>
        @if (events().length > first) {
          <p class="cal-more"><button type="button" [attr.aria-expanded]="all()" (click)="all.set(!all())">{{ all() ? 'குறைவாகக் காட்டு' : 'அனைத்தும் (' + events().length + ')' }}</button></p>
        }
      </div>
    </section>`,
})
export class EventsComponent {
  protected readonly label = ta;
  protected readonly content = inject(ContentService);
  protected readonly scroll = inject(ScrollService);
  protected book(e: { title: string; titleTa: string; date: string; type: string }): string {
    const d = new Date(`${e.date}T00:00:00`).toLocaleDateString('ta-IN', { day: 'numeric', month: 'long', year: 'numeric' });
    return this.content.whatsappUrl(`வணக்கம் ஐயா / அம்மா\n\n${this.content.temple().nameTa}-இல் நடைபெறும் கீழ்க்கண்ட பூஜையை முன்பதிவு செய்ய விரும்புகிறேன்:\n\n${e.titleTa || e.title}\nநாள்: ${d}\n\nஅதற்கான முறையை அன்புடன் தெரிவிக்குமாறு பணிவுடன் கேட்டுக்கொள்கிறேன்.\n\nமிக்க நன்றி`);
  }
  protected phone = () => this.content.temple().phone.replace(/[^\d+]/g, '');
  protected readonly v = computed(() => this.content.site().events);
  protected readonly filters: ('All' | PoojaType)[] = ['All', ...POOJA_TYPES];
  protected readonly type = signal<'All' | PoojaType>('All');

  private readonly now = new Date();
  private readonly today = toIsoDate(this.now);
  protected readonly monthLabel = this.now.toLocaleDateString('ta-IN', { month: 'long', year: 'numeric' });
  /** Published events in the current month that are still ahead (or today). */
  protected readonly events = computed(() => this.content.upcomingEvents()
    .filter(e => e.date.startsWith(this.today.slice(0, 7)) && e.date >= this.today)
    .filter(e => this.type() === 'All' || e.type === this.type()));

  /** The next few poojas; the rest open on request. */
  protected readonly first = matchMedia('(max-width: 900px)').matches ? 5 : 8;
  protected readonly all = signal(false);
  protected readonly shown = computed(() => this.all() ? this.events() : this.events().slice(0, this.first));
  protected names = (by: { name: string }[]) => by.map(f => f.name).join(', ');
  protected day = (iso: string) => iso.slice(8, 10);
  protected month = (iso: string) => new Date(`${iso}T00:00:00`).toLocaleDateString('ta-IN', { month: 'short' });
}
