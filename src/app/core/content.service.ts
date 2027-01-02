import { inTamil, tamilNameOf } from './tamil';
import { Injectable, computed, inject } from '@angular/core';
import {
  Enquiry, Family, GalleryItem, HeroSlide, NewsArticle, PoojaEvent, PoojaType, SiteContent, TempleProfile, Trustee, Focus } from './models';
import { api, serverMode } from './api';
import { StoreService } from './store.service';
import { parseLines, todayIso } from './utils';
import { isCelebration, isCelebrationOf } from './celebration';
import { refreshedArticle, wantsWelcome, welcomeArticle, welcomeId } from './welcome';

/** A pooja sponsor as shown publicly: the family. */
export interface Sponsor { id: string; name: string; photo?: string; focus?: Focus; kind: string; place?: string; }

/** Public website content managed from the admin portal. */
@Injectable({ providedIn: 'root' })
export class ContentService {
  private readonly store = inject(StoreService);

  readonly temple = computed(() => this.store.state().temple);
  /** Digits of the WhatsApp number that receives messages (Admin → Page text → Connect), else the temple phone. */
  readonly whatsappNumber = computed(() => {
    const n = (this.store.state().site.contact.whatsapp || this.temple().phone).replace(/\D/g, '');
    return n.length === 10 ? '91' + n : n;
  });
  /** wa.me link that opens WhatsApp with the text ready to send. */
  whatsappUrl(text: string, number?: string): string { return `https://wa.me/${number || this.whatsappNumber()}?text=${encodeURIComponent(text)}`; }
  readonly site = computed(() => this.store.state().site);
  readonly hero = computed(() => this.store.state().hero);
  readonly events = computed(() => this.store.state().events);
  readonly trustees = computed(() => this.store.state().trustees);
  readonly approvedTrustees = computed(() => this.trustees().filter(t => t.status === 'Approved'));
  readonly families = computed(() => this.store.state().families);
  readonly gallery = computed(() => this.store.state().gallery);
  readonly news = computed(() => this.store.state().news);
  readonly enquiries = computed(() => this.store.state().enquiries);
  readonly timings = computed(() => parseLines(this.store.state().timingsText));
  readonly daySchedule = computed(() => parseLines(this.store.state().dayScheduleText));
  readonly schedule = computed(() => parseLines(this.store.state().scheduleText));

  readonly upcomingEvents = computed(() => this.events()
    .filter(e => e.status === 'Published' && e.date >= todayIso())
    .sort((a, b) => a.date.localeCompare(b.date)));

  /** Families that consented to be listed – names only, never amounts. */
  readonly honourFamilies = computed(() => this.families().filter(f => f.consent).map(inTamil));

  // ---- profile & text blocks ----
  saveProfile(temple: TempleProfile): void { this.store.patch({ temple }); this.store.log('save-profile', 'temple profile'); }
  saveSite(site: SiteContent): void { this.store.patch({ site }); this.store.log('save-site', 'page text'); }
  saveTimings(text: string): void { this.store.patch({ timingsText: text.trim() }); this.store.log('save-timings', 'darshan timings'); }
  saveSchedule(text: string): void { this.store.patch({ scheduleText: text.trim() }); this.store.log('save-schedule', 'pooja schedule'); }
  saveDaySchedule(text: string): void { this.store.patch({ dayScheduleText: text.trim() }); this.store.log('save-day-schedule', 'day-wise pooja schedule'); }
  get dayScheduleText(): string { return this.store.state().dayScheduleText; }
  get timingsText(): string { return this.store.state().timingsText; }
  get scheduleText(): string { return this.store.state().scheduleText; }

  /** A donor's record by the family name that payments are saved under. */
  familyNamed(name: string | undefined): Family | undefined {
    const key = name?.trim().toLowerCase();
    return key ? this.families().find(f => f.name.trim().toLowerCase() === key) : undefined;
  }
  /** The Tamil spelling of a donor's name, where one was entered. */
  tamilName(name: string, familyName = name): string { return tamilNameOf(this.familyNamed(familyName), name); }

  /** Sponsor family name for public display – only families that gave consent are named. */
  sponsorName(e: PoojaEvent): string { return this.sponsorsOf(e).map(f => f.name).join(', '); }
  /** The families that booked a pooja and gave permission to be shown. Each is named once, whoever of it booked. */
  sponsorsOf(e: PoojaEvent): Sponsor[] {
    return [...new Set((e.sponsorIds ?? []).map(id => id.split('#')[0]))].map(id => this.sponsorOf(id)).filter((f): f is Sponsor => !!f);
  }
  /**
   * Sponsor for public display – only if the family gave permission. An id is a whole family ("m1") or one person
   * of it ("m1#head", "m1#1"); the website names the family in both cases.
   */
  sponsorOf(id?: string): Sponsor | undefined {
    const f = id ? this.honourFamilies().find(x => x.id === id.split('#')[0]) : undefined;
    return f && { id: f.id, name: f.name, photo: f.photo, focus: f.focus, kind: f.kind ?? 'Family', place: f.place };
  }
  /** Name of a sponsor id for admin lists (no consent check). */
  sponsorLabel(id: string): string {
    const [fid, idx] = id.split('#');
    const f = this.families().find(x => x.id === fid);
    if (!f) return id;
    if (idx === undefined) return tamilNameOf(f, f.name);
    return `${tamilNameOf(f, (idx === 'head' ? f.member : f.people?.[+idx]?.name) ?? '?')} (${tamilNameOf(f, f.name)})`;
  }
  /** Published, upcoming poojas sponsored by a family (keeps the donor wall and calendar in sync). */
  sponsoredBy(familyId: string): PoojaEvent[] {
    const today = todayIso();
    return this.events().filter(e => e.sponsorIds?.some(s => s === familyId || s.startsWith(familyId + '#')) && e.status === 'Published' && e.date >= today)
      .sort((a, b) => a.date.localeCompare(b.date));
  }

  // ---- events ----
  saveEvent(input: Omit<PoojaEvent, 'id'> & { id?: string }): string {
    const events = this.events();
    const next = input.id
      ? events.map(e => e.id === input.id ? { ...e, ...input, id: e.id } : e)
      : [...events, { ...input, id: this.store.nextId('e') }];
    this.store.patch({ events: next });
    this.store.log('save-event', `${input.title} (${input.status})`);
    return input.id ?? next[next.length - 1].id;
  }
  togglePublish(id: string): void {
    const target = this.events().find(e => e.id === id);
    if (!target) return;
    const status = target.status === 'Published' ? 'Draft' : 'Published';
    this.store.patch({ events: this.events().map(e => e.id === id ? { ...e, status } : e) });
    this.store.log(status === 'Published' ? 'publish' : 'unpublish', target.title);
  }
  deleteEvent(id: string): void {
    this.store.patch({ events: this.events().filter(e => e.id !== id) });
    this.store.log('delete-event', id);
  }

  // ---- families & trustees ----
  saveFamily(input: Omit<Family, 'id'> & { id?: string }): void {
    const list = this.families();
    const id = input.id || this.store.nextId('m');
    const next = input.id ? list.map(f => f.id === input.id ? { ...f, ...input, id: f.id } : f) : [...list, { ...input, id }];
    this.store.patch({ families: next, events: this.remapMemberSponsors(input.id, list, next) });
    this.store.log('save-family', input.name);
    this.welcome(next.find(f => f.id === id)!, list.find(f => f.id === id));
  }
  /** A family no longer listed is no longer named: their celebration articles come down. */
  private dropCelebrations(familyId: string): void {
    const theirs = (n: NewsArticle) => isCelebrationOf(n.id, familyId);
    if (this.news().some(theirs)) this.saveNews(this.news().filter(n => !theirs(n)));
  }
  removeArticle(id: string): void {
    // an automatic celebration article would otherwise be written again the next time the portal opens
    if (isCelebration(id)) this.saveSite({ ...this.site(), skippedArticles: [...(this.site().skippedArticles ?? []), id].slice(-200) });
    this.saveNews(this.news().filter(n => n.id !== id));
  }
  /** Writes the welcome article for a newly listed family, and takes it down when the family leaves the honour board. */
  welcome(family: Family, before?: Family): void {
    if (!family.consent) { this.dropWelcome(family.id); this.dropCelebrations(family.id); return; }
    const article = this.news().find(n => n.id === welcomeId(family.id));
    if (!article) { if (this.site().autoArticles?.welcome !== false && wantsWelcome(family, before)) this.saveNews([welcomeArticle(family), ...this.news()]); return; }
    const next = before && refreshedArticle(article, before, family);
    if (next) this.saveNews(this.news().map(n => n.id === next.id ? next : n));
  }
  private dropWelcome(familyId: string): void {
    if (this.news().some(n => n.id === welcomeId(familyId))) this.saveNews(this.news().filter(n => n.id !== welcomeId(familyId)));
  }
  deleteFamily(id: string): void {
    const gone = this.families().find(f => f.id === id);
    if (!gone) return;
    // events stop naming the removed donor or their members as sponsors
    const events = this.events().map(e => e.sponsorIds?.some(s => s.split('#')[0] === id) ? { ...e, sponsorIds: e.sponsorIds.filter(s => s.split('#')[0] !== id) } : e);
    this.store.patch({ families: this.families().filter(f => f.id !== id), events });
    this.store.removeFamily(id);
    this.dropWelcome(id);
    this.dropCelebrations(id);
    this.store.log('delete-family', gone.name);
  }
  /** Member sponsors are stored by position ("m1#1"); keep them on the same person when members are reordered or removed. */
  private remapMemberSponsors(familyId: string | undefined, before: Family[], after: Family[]): PoojaEvent[] {
    const events = this.events();
    if (!familyId) return events;
    const oldPeople = before.find(f => f.id === familyId)?.people ?? [];
    const newPeople = after.find(f => f.id === familyId)?.people ?? [];
    if (oldPeople.length === newPeople.length && oldPeople.every((p, i) => p.name === newPeople[i].name)) return events;
    const remap = (id: string): string | null => {
      const [fid, idx] = id.split('#');
      if (fid !== familyId || idx === undefined || idx === 'head') return id;
      const at = newPeople.findIndex(p => p.name === oldPeople[+idx]?.name);
      return at < 0 ? null : `${fid}#${at}`;
    };
    return events.map(e => e.sponsorIds?.some(s => s.startsWith(familyId + '#'))
      ? { ...e, sponsorIds: e.sponsorIds.map(remap).filter((x): x is string => !!x) } : e);
  }
  setConsent(id: string, consent: boolean): void {
    const before = this.families().find(f => f.id === id);
    this.store.patch({ families: this.families().map(f => f.id === id ? { ...f, consent } : f) });
    this.store.log('honour-consent', `${id} → ${consent ? 'listed' : 'not listed'}`);
    if (before) this.welcome({ ...before, consent }, before);
  }
  saveTrustee(input: Omit<Trustee, 'id'> & { id?: string }): void {
    const list = this.trustees();
    const next = input.id ? list.map(t => t.id === input.id ? { ...t, ...input, id: t.id } : t) : [...list, { ...input, id: this.store.nextId('t') }];
    this.store.patch({ trustees: next });
    this.store.log('save-trustee', `${input.name} (${input.status})`);
  }

  // ---- line-based lists (news, gallery) ----
  saveNews(items: NewsArticle[]): void { this.store.patch({ news: items }); this.store.log('save-news', `${items.length} items`); }
  saveHero(items: HeroSlide[]): void { this.store.patch({ hero: items }); this.store.log('save-hero', `${items.length} slides`); }
  saveGallery(items: GalleryItem[]): void { this.store.patch({ gallery: items }); this.store.log('save-gallery', `${items.length} items`); }
  isPoojaType = (v: string): v is PoojaType => ['Daily Pooja', 'Festival Pooja', 'Abhishekam', 'Annadhanam'].includes(v);

  // ---- visitor submissions (without a server they stay in this browser) ----
  /** Rejects when the server did not take it, so the visitor is not told it was sent. */
  async addEnquiry(input: Omit<Enquiry, 'id' | 'date'>): Promise<void> {
    if (serverMode()) { await api('POST', '/public/enquiries', input); return; }
    this.store.patch({ enquiries: [{ ...input, id: this.store.nextId('q'), date: new Date().toISOString() }, ...this.enquiries()] });
  }
  addNewsletter(email: string): void {
    if (serverMode()) { void api('POST', '/public/newsletter', { email }).catch(() => {}); return; }
    this.store.patch({ newsletter: [...this.store.state().newsletter, email] });
  }
}
