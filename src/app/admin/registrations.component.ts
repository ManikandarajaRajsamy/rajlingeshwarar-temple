import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { AuthService } from '../core/auth.service';
import { AvatarComponent } from '../shared/avatar.component';
import { ContentService } from '../core/content.service';
import { Family } from '../core/models';
import { waDigits } from '../core/phone';
import { StoreService } from '../core/store.service';
import { ToastService } from '../core/ui.service';

interface Waiting { id: string; sentAt: string; data: Omit<Family, 'id' | 'year'>; }

/** The form to share, and what people have sent with it: each entry becomes a donor only when approved. */
@Component({
  selector: 'app-registrations',
  imports: [AvatarComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="panel rg">
      <div class="share">
        <span class="ic" aria-hidden="true"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M9 4h6a1 1 0 0 1 1 1v1H8V5a1 1 0 0 1 1-1zM8 5H6a1 1 0 0 0-1 1v13a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V6a1 1 0 0 0-1-1h-2M9 12h6M9 16h4"/></svg></span>
        <div class="txt"><h3>Registration form <span class="ta">பதிவுப் படிவம்</span></h3><p>People fill in their own details. You approve before they become donors.</p></div>
        <div class="link">
          <span [title]="link">{{ link }}</span>
          <button type="button" (click)="copy()">Copy</button>
        </div>
        <a class="wa" [href]="share" target="_blank" rel="noopener"><svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2zm0 18.200a8.200 8.200 0 0 1-4.200-1.200l-.3-.2-3 .8.8-2.900-.2-.3A8.200 8.200 0 1 1 12 20.200z"/></svg>Share</a>
      </div>

      <div class="head">
        <h4>Waiting for approval <em [class.none]="!list().length">{{ list().length }}</em></h4>
        <button type="button" class="refresh" (click)="load()"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 11a8 8 0 1 0-2.3 6.3M20 4v7h-7"/></svg>Refresh</button>
      </div>

      @for (r of list(); track r.id) {
        <article [class.open]="opened() === r.id">
          <div class="row">
            <app-avatar [name]="r.data.name" [photo]="r.data.headPhoto || r.data.photo" />
            <div class="who">
              <b>{{ r.data.name }} <i>{{ r.data.kind }}</i></b>
              <small>
                <a [href]="'tel:' + r.data.mobile">{{ r.data.mobile }}</a>
                @if (r.data.place) { <span>{{ r.data.place }}</span> }
                @if (r.data.people?.length; as n) { <span>{{ n }} member{{ n > 1 ? 's' : '' }}</span> }
                <span>Sent {{ sent(r.sentAt) }}</span>
              </small>
              @if (known().has(digits(r.data.mobile))) { <strong>⚠ This number already belongs to a donor</strong> }
            </div>
            <div class="acts">
              <button type="button" class="more" [attr.aria-expanded]="opened() === r.id" (click)="opened.set(opened() === r.id ? '' : r.id)">{{ opened() === r.id ? 'Hide details' : 'View details' }}</button>
              <button type="button" class="btn btn-maroon btn-sm" [disabled]="busy()" (click)="approve(r)">✓ Approve</button>
              <button type="button" class="del" [disabled]="busy()" (click)="remove(r)" [attr.aria-label]="'Delete registration of ' + r.data.name" title="Delete"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v5M14 11v5"/></svg></button>
            </div>
          </div>
          @if (opened() === r.id) {
            <div class="detail">
              <div class="chips">
                <span [class.yes]="r.data.consent">{{ r.data.consent ? '✓ Agreed to the website donor board' : 'Not to be shown on the website' }}</span>
                @if (r.data.address) { <span>{{ r.data.address }}</span> }
              </div>
              <ul>
                @for (p of persons(r.data); track $index) {
                  <li>
                    <app-avatar [name]="p.name" [photo]="p.photo" />
                    <div>
                      <b>{{ p.name }} <i>{{ p.role }}</i></b>
                      <dl>
                        @if (p.birthday) { <dt>Birthday</dt><dd>{{ p.birthday }}</dd> }
                        @if (p.wedding) { <dt>Wedding day</dt><dd>{{ p.wedding }}</dd> }
                        @if (p.astro) { <dt>Rasi · Star</dt><dd>{{ p.astro }}</dd> }
                        @if (p.mobile) { <dt>Mobile</dt><dd>{{ p.mobile }}</dd> }
                      </dl>
                      @if (!p.birthday && !p.wedding && !p.astro && !p.mobile) { <small>No pooja details given</small> }
                    </div>
                  </li>
                }
              </ul>
              @if (r.data.kind === 'Family' && r.data.photo) { <img class="group" [src]="r.data.photo" alt="Family photo" /> }
            </div>
          }
        </article>
      } @empty {
        <p class="empty">Nothing is waiting. New registrations appear here.</p>
      }
    </section>`,
  styles: `
    .rg { margin-bottom: 16px; }
    .share { display: flex; flex-wrap: wrap; align-items: center; gap: 12px; padding-bottom: 14px; border-bottom: 1px solid var(--line); }
    .ic { display: grid; place-items: center; width: 42px; height: 42px; border-radius: 12px; background: #f9ecea; color: var(--maroon); }
    .txt { flex: 1 1 240px; min-width: 0; } h3 { margin: 0; font-size: 1rem; } .txt p { margin: 2px 0 0; color: var(--muted); font-size: .82rem; }
    .link { display: flex; align-items: center; min-width: 0; max-width: 100%; height: 38px; border: 1px solid #d9ccc6; border-radius: 10px; overflow: hidden; background: #fbf7f4; }
    .link span { padding: 0 12px; font-size: .8rem; color: var(--ink); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; max-width: 280px; }
    .link button { align-self: stretch; border: 0; border-left: 1px solid #d9ccc6; background: #fff; padding: 0 14px; font: inherit; font-size: .8rem; font-weight: 600; color: var(--maroon); cursor: pointer; }
    .wa { display: inline-flex; align-items: center; gap: 6px; height: 38px; padding: 0 16px; border-radius: 10px; background: #1fa855; color: #fff; font-size: .82rem; font-weight: 600; text-decoration: none; }
    .head { display: flex; justify-content: space-between; align-items: center; margin: 14px 0 8px; }
    h4 { margin: 0; font-size: .92rem; } h4 em { font-style: normal; margin-left: 6px; background: var(--gold); border-radius: 99px; padding: 1px 9px; font-size: .76rem; } h4 em.none { background: #eee6e1; }
    .refresh, .more { display: inline-flex; align-items: center; gap: 5px; border: 0; background: none; font: inherit; font-size: .8rem; font-weight: 600; color: var(--maroon); cursor: pointer; }
    article { border: 1px solid var(--line); border-radius: 14px; margin-top: 8px; transition: border-color .15s, box-shadow .15s; }
    article.open { border-color: #d9bcb4; box-shadow: 0 6px 18px rgba(70, 16, 26, .07); }
    .row { display: flex; flex-wrap: wrap; align-items: center; gap: 14px; padding: 12px 14px; }
    app-avatar { flex: none; width: 48px; height: 48px; }
    .who { flex: 1 1 240px; min-width: 0; } b { font-size: .95rem; }
    b i { font-style: normal; font-weight: 600; font-size: .68rem; margin-left: 6px; padding: 2px 8px; border-radius: 99px; background: #f9ecea; color: var(--maroon); vertical-align: middle; }
    .who small { display: flex; flex-wrap: wrap; gap: 2px 0; color: var(--muted); font-size: .8rem; }
    .who small > * + *::before { content: '·'; margin: 0 8px; color: #c9b8b0; }
    .who small a { color: inherit; text-decoration: none; }
    strong { display: block; margin-top: 3px; color: #a4610b; font-size: .78rem; }
    .acts { display: flex; align-items: center; gap: 8px; margin-left: auto; }
    .del { display: grid; place-items: center; width: 34px; height: 34px; border: 1px solid #ecd5d2; border-radius: 9px; background: #fff; color: var(--red, #c9393f); cursor: pointer; }
    .del:hover { background: #fdeeee; }
    .detail { padding: 12px 14px 14px; border-top: 1px dashed var(--line); }
    .chips { display: flex; flex-wrap: wrap; gap: 8px; margin-bottom: 10px; }
    .chips span { font-size: .76rem; padding: 4px 10px; border-radius: 99px; background: #f4efec; color: var(--muted); }
    .chips span.yes { background: #e6f5ec; color: #1c7a42; }
    ul { list-style: none; margin: 0; padding: 0; display: grid; grid-template-columns: repeat(auto-fill, minmax(230px, 1fr)); gap: 10px; }
    li { display: flex; gap: 10px; padding: 12px; border-radius: 12px; background: #fbf7f4; }
    li app-avatar { width: 40px; height: 40px; }
    dl { display: grid; grid-template-columns: max-content 1fr; gap: 2px 10px; margin: 6px 0 0; font-size: .8rem; } dt { color: var(--muted); } dd { margin: 0; }
    li small, .empty { color: var(--muted); font-size: .8rem; }
    .group { display: block; margin-top: 10px; max-width: 220px; border-radius: 12px; }
    .empty { text-align: center; padding: 18px; border: 1px dashed #d9ccc6; border-radius: 14px; margin: 0; }
    @media (max-width: 640px) { .link, .link span { flex: 1; max-width: none; } .acts { width: 100%; justify-content: flex-end; } }`,
})
export class RegistrationsComponent {
  private readonly auth = inject(AuthService);
  private readonly content = inject(ContentService);
  private readonly store = inject(StoreService);
  private readonly toast = inject(ToastService);

  protected readonly link = new URL('register', document.baseURI).href;
  protected readonly share = `https://wa.me/?text=${encodeURIComponent(`நன்கொடையாளர் பதிவுப் படிவம் / Donor registration form:\n${this.link}`)}`;
  protected readonly list = signal<Waiting[]>([]);
  protected readonly busy = signal(false);
  protected readonly known = computed(() => new Set(this.content.families().map(f => waDigits(f.mobile)).filter(Boolean)));
  protected digits = waDigits;

  constructor() { void this.load(); }

  protected async load(): Promise<void> {
    try { this.list.set(await this.auth.request<Waiting[]>('GET', '/registrations')); }
    catch (error) { this.toast.show((error as Error).message); }
  }

  protected readonly opened = signal('');

  /** Everyone in one registration: the head of the family (or the individual) first. */
  protected persons(d: Waiting['data']) {
    const family = d.kind === 'Family';
    const one = (name: string, role: string, photo: string | undefined, mobile: string | undefined, p: { rasi?: string; star?: string; birthDate?: string; weddingDate?: string }) =>
      ({ name, role, photo, mobile, birthday: this.day(p.birthDate), wedding: this.day(p.weddingDate), astro: [p.rasi, p.star].filter(Boolean).join(' · ') });
    return [
      one(family ? d.member || d.name : d.name, family ? 'Head of family' : 'Individual', family ? d.headPhoto : d.photo, '', d),
      ...(d.people ?? []).map(p => one(p.name, p.relation || 'Member', p.photo, p.mobile, p)),
    ];
  }

  private day(value?: string): string {
    return value ? new Date(`${value}T00:00:00`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : '';
  }

  protected sent(at: string): string {
    const minutes = Math.floor((Date.now() - Date.parse(at)) / 60_000);
    return minutes < 1 ? 'just now' : minutes < 60 ? `${minutes} min ago` : minutes < 1440 ? `${Math.floor(minutes / 60)} h ago` : this.day(at.slice(0, 10));
  }

  protected async copy(): Promise<void> {
    try { await navigator.clipboard.writeText(this.link); this.toast.show('Link copied'); }
    catch { this.toast.show('Select the link and copy it'); }
  }

  protected approve(r: Waiting): void { void this.act('POST', `/registrations/${r.id}/approve`, `${r.data.name} added to donors`, true); }

  protected remove(r: Waiting): void {
    this.toast.ask(`Delete the registration of ${r.data.name}?`, 'Delete', () => void this.act('DELETE', `/registrations/${r.id}`, 'Registration deleted', false));
  }

  private async act(method: string, path: string, done: string, added: boolean): Promise<void> {
    this.busy.set(true);
    try {
      await this.auth.request(method, path);
      if (added) await this.store.refresh();
      this.toast.show(done);
    } catch (error) { this.toast.show((error as Error).message); }
    await this.load();
    this.busy.set(false);
  }
}
