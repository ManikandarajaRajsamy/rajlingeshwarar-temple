export const STORAGE_VERSION = 22;

export type PoojaType = 'Daily Pooja' | 'Festival Pooja' | 'Abhishekam' | 'Annadhanam';
export const POOJA_TYPES: readonly PoojaType[] = ['Daily Pooja', 'Festival Pooja', 'Abhishekam', 'Annadhanam'];

export type DonationStatus = 'Pending' | 'Registered' | 'Cancelled';
export type ExpenseStatus = 'Pending' | 'Approved' | 'Rejected';
export type PublishStatus = 'Draft' | 'Published';
export type ApprovalStatus = 'Pending' | 'Approved' | 'Rejected';
export type PaymentMethod = 'Cash' | 'UPI';
export type DonorTier = 'Major Donor' | 'Regular Donor' | 'Well-wisher';
export const DONOR_TIERS: readonly DonorTier[] = ['Major Donor', 'Regular Donor', 'Well-wisher'];

export interface TempleProfile {
  nameTa: string;
  nameEn: string;
  location: string;
  phone: string;
  email: string;
  address: string;
  /** Short name for the header and footer logo (falls back to the full name). */
  shortTa?: string;
  shortEn?: string;
}

/** Heading block of a public section; every field is editable in the admin. */
export interface SectionText { kickerTa: string; kicker: string; titleTa: string; title: string; text: string; }
export interface ServiceCard { titleTa: string; title: string; text: string; target: string; highlight?: boolean; }
export interface SocialLink { name: string; short: string; url: string; }
/** All fixed wording and pictures of the public page that are not part of another list. */
export interface SiteContent {
  about: SectionText & { checks: string[]; images: string[]; button: string };
  services: SectionText & { cards: ServiceCard[] };
  donors: SectionText;
  trustees: SectionText;
  events: SectionText;
  puja: SectionText;
  help: SectionText & { phoneNote: string; newsletterLabel: string };
  news: SectionText;
  calendar: { titleTa: string; title: string; dailyNote: string };
  contact: { titleTa: string; title: string; button: string; festival: string; festivalWish: string; image: string };
  footer: { copyright: string; socials: SocialLink[] };
}

export interface HeroSlide { titleTa: string; titleEn: string; text: string; image: string; }

export interface PoojaEvent {
  id: string;
  title: string;
  titleTa: string;
  date: string;
  type: PoojaType;
  status: PublishStatus;
  description: string;
  /** Donor family sponsoring (உபயம்) this pooja or annadhanam – id of a Family. */
  /** Donors sponsoring (உபயம்) this pooja – one or more. */
  sponsorIds?: string[];
  /** Special day (festival, annadhanam, new/full moon, Pradosham) – each should have a sponsor. */
  special?: boolean;
  /** Start time, e.g. 6:00 AM. */
  time?: string;
  /** Tamil day, tithi and nakshatra from the panchangam. */
  panchang?: string;
}



export interface Fund {
  id: string;
  /** Donor groups that can support this fund. */
  tiers: DonorTier[];
  nameEn: string;
  nameTa: string;
  description: string;
  goal: number;
  opening: number;
  transfersIn: number;
  transfersOut: number;
  image: string;
}

export interface Donation {
  id: string;
  date: string;
  fundId: string;
  donorName: string;
  family: string;
  mobile: string;
  amount: number;
  method: PaymentMethod;
  status: DonationStatus;
  reference: string;
  receiptNo: string;
  source: 'web' | 'manual' | 'seed';
}

export interface Expense {
  id: string;
  date: string;
  category: string;
  amount: number;
  fundId: string;
  vendor: string;
  billRef: string;
  status: ExpenseStatus;
  createdBy: string;
}

export const DONOR_KINDS = ['Family', 'Individual'] as const;
export type DonorKind = (typeof DONOR_KINDS)[number];

export interface FamilyMember { name: string; relation?: string; photo?: string; }

export interface Family {
  id: string;
  name: string;
  member: string;
  tier: DonorTier;
  year: number;
  consent: boolean;
  /** A donor can be a whole family or a single person; missing means Family. */
  kind?: DonorKind;
  /** Village / town shown on the donor card. */
  place?: string;
  /** Comma-separated family member names. */
  /** Each family member, with an optional photo. */
  people?: FamilyMember[];
  /** Short dedication or message shown on the donor card. */
  dedication?: string;
  /** Fund the family supported (never an amount). */
  fundId?: string;
  /** Family photo as a small JPEG data URL, uploaded in the admin. */
  photo?: string;
}
export interface Trustee { id: string; name: string; designation: string; year: number; bio: string; status: ApprovalStatus; photo?: string; }
export interface GalleryItem { id: string; title: string; category: PoojaType; image: string; }
export interface NewsArticle { id: string; category: string; date: string; title: string; author: string; body: string; image: string; }
export interface Enquiry { id: string; date: string; name: string; mobile: string; email: string; subject: string; message: string; }
export interface AuditEntry { time: string; user: string; action: string; detail: string; }

export interface AppState {
  version: number;
  sequence: { id: number; receipt: number };
  temple: TempleProfile;
  site: SiteContent;
  hero: HeroSlide[];
  timingsText: string;
  scheduleText: string;
  /** Day-wise poojas per Tamil month: "Month | Day | Pooja | Note". */
  dayScheduleText: string;
  events: PoojaEvent[];
  funds: Fund[];
  donations: Donation[];
  expenses: Expense[];
  families: Family[];
  trustees: Trustee[];
  gallery: GalleryItem[];
  news: NewsArticle[];
  enquiries: Enquiry[];
  newsletter: string[];
  audit: AuditEntry[];
}
