export const STORAGE_VERSION = 32;

export type PoojaType = 'Daily Pooja' | 'Festival Pooja' | 'Abhishekam' | 'Annadhanam';
export const POOJA_TYPES: readonly PoojaType[] = ['Daily Pooja', 'Festival Pooja', 'Abhishekam', 'Annadhanam'];

export type DonationStatus = 'Pending' | 'Registered' | 'Cancelled';
export type ExpenseStatus = 'Pending' | 'Approved' | 'Rejected';
export type PublishStatus = 'Draft' | 'Published';
export type ApprovalStatus = 'Pending' | 'Approved' | 'Rejected';
export type PaymentMethod = 'Cash' | 'UPI';

export interface TempleProfile {
  nameTa: string;
  nameEn: string;
  location: string;
  phone: string;
  email: string;
  address: string;
  /** The website is in Tamil; receipts keep the English address above. */
  addressTa?: string;
  locationTa?: string;
  /** Printed on receipts; left blank on the sheet until entered. */
  pan?: string;
  reg12a?: string;
  approval80g?: string;
  valid80gFrom?: string;
  valid80gTo?: string;
  /** Bank name and last four digits of the trust's account. */
  bankAccount?: string;
  /** Who takes the money and who checks it, as printed on receipts. */
  receivedBy?: string;
  checkedBy?: string;
  /** Short name for the header and footer logo (falls back to the full name). */
  shortTa?: string;
  shortEn?: string;
}

/** Heading block of a public section; every field is editable in the admin. */
export interface SectionText { kickerTa: string; kicker: string; titleTa: string; title: string; text: string; }
export interface ServiceCard { titleTa: string; title: string; text: string; target: string; highlight?: boolean; }
export interface SocialLink { name: string; short: string; url: string; }
/** All fixed wording and pictures of the public page that are not part of another list. */
/** The news and wishes list under the banner. */
export interface NoticeSettings { show: boolean; newsDays: number; wishDays: number; /** Rows of each kind before "Show all". */ rows: number; }

/** The point of a picture kept in view (percent), and how far it is zoomed. */
export interface Focus { x: number; y: number; zoom: number; }

export type AboutLayout = 'feature' | 'grid' | 'rows' | 'slider' | 'mosaic' | 'circles' | 'spotlight' | 'timeline';

export interface SiteContent {
  /** Missing in data saved before the notice list existed: the defaults apply. */
  notices?: NoticeSettings;
  /** Automatic articles that staff deleted, so they are not written again. */
  skippedArticles?: string[];
  /** Which articles the temple writes by itself; missing means on. */
  autoArticles?: { welcome?: boolean; birthday?: boolean; wedding?: boolean };
  /** Order of the home page sections, which the top menu follows. Missing: the original order. */
  order?: string[];
  /** `details` has the longer words of each highlight card, in the order of `checks`; `layout` is the chosen template. */
  about: SectionText & { checks: string[]; images: string[]; button: string; details?: string[]; layout?: AboutLayout;
    /** `focus` goes with `images`. The card words, when empty, are the temple's name and place. */
    focus?: (Focus | null)[]; cardTitleTa?: string; cardTitle?: string; cardPlace?: string };
  services: SectionText & { cards: ServiceCard[] };
  donors: SectionText;
  wishes: SectionText;
  trustees: SectionText;
  events: SectionText;
  puja: SectionText;
  help: SectionText & { phoneNote: string; newsletterLabel: string };
  news: SectionText;
  calendar: { titleTa: string; title: string; dailyNote: string };
  contact: { titleTa: string; title: string; button: string; festival: string; festivalWish: string; image: string; /** Founder's WhatsApp number that receives the form messages (falls back to the temple phone). */ whatsapp?: string };
  footer: { copyright: string; socials: SocialLink[] };
  rates: { titleTa: string; title: string; note: string; items: { nameTa: string; nameEn: string; price: number | null }[] };
}

export interface HeroSlide { titleTa: string; titleEn: string; text: string; image: string; /** Which part of the picture shows: 0–100 across and down, and how far it is zoomed (1–2). */ x?: number; y?: number; zoom?: number; /** The same for phones, where the picture is tall; without them the values above are used. */ mx?: number; my?: number; mzoom?: number; }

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
  nameEn: string;
  nameTa: string;
  description: string;
  goal: number;
  opening: number;
  transfersIn: number;
  transfersOut: number;
  image: string;
}

/** Asked for on an 80G tax receipt. */
export interface TaxDetails { name: string; pan: string; address: string; }

export interface Donation {
  tax?: TaxDetails;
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
  /** Given by the server: the signed code of this receipt's link. */
  linkToken?: string;
  source: 'web' | 'manual' | 'seed' | 'pooja';
  /** The name on an event payment was chosen (or confirmed), so it no longer follows the people selected. */
  payerSet?: boolean;
  /** Why a cancelled entry is no longer counted, the day that happened, and the receipt that took its place. */
  voidKind?: 'Deleted' | 'Edited' | 'Replaced';
  voidedOn?: string;
  replacedBy?: string;
  /** Carried only by a receipt opened from its link, where the temple's fund list may differ. */
  fundName?: string;
  /** Set on money given by an event sponsor. */
  eventId?: string;
  /** Set on pooja bookings. */
  pooja?: string;
  poojaDate?: string;
}

export interface Expense {
  id: string;
  date: string;
  category: string;
  amount: number;
  fundId: string;
  /** No longer collected; kept so older records stay intact. */
  vendor?: string;
  billRef?: string;
  /** Cash, UPI or Bank transfer. Missing on older records. */
  method?: string;
  note?: string;
  status: ExpenseStatus;
  createdBy: string;
}

export const DONOR_KINDS = ['Family', 'Individual'] as const;
export type DonorKind = (typeof DONOR_KINDS)[number];

export const CELEBRATION_KINDS = ['Birthday', 'Wedding Anniversary'] as const;
export type CelebrationKind = (typeof CELEBRATION_KINDS)[number];
/** A birthday or wedding anniversary to wish a donor family. Only month and day are kept ("MM-DD"). */
export interface Celebration { who: string; kind: CelebrationKind; md: string; /** Optional WhatsApp number of the person, so visitors can send wishes (only add with their consent). */ phone?: string; }

export interface FamilyMember { name: string; /** As the website shows it. */ nameTa?: string; relation?: string; photo?: string; /** Which part of the photo shows. */ focus?: Focus; mobile?: string; /** Only when it differs from the mobile. */ whatsapp?: string; rasi?: string; star?: string; birthDate?: string; weddingDate?: string; }

export interface Family { /** Photo of the head of the family; `photo` is the family as a whole. */ headPhoto?: string;
  /** Which part of the family photo and of the head's photo shows. */
  focus?: Focus;
  headFocus?: Focus;
  id: string;
  name: string;
  member: string;
  /** The Tamil spellings the website shows. Payments and receipts keep using the names above. */
  /** The family agreed that website visitors may WhatsApp a wish straight to them: their numbers then appear in the page. */
  wishDirect?: boolean;
  nameTa?: string;
  memberTa?: string;
  placeTa?: string;
  year: number;
  consent: boolean;
  /** Contact number, filled into bookings. Never shown on the public site. */
  mobile?: string;
  /** WhatsApp number of the head, only when it differs from the mobile. */
  whatsapp?: string;
  /** Temple registration details (birthday / wedding day pooja card). Never shown on the public site. */
  rasi?: string;
  star?: string;
  birthDate?: string;
  weddingDate?: string;
  address?: string;
  registeredOn?: string;
  /** A donor can be a whole family or a single person; missing means Family. */
  kind?: DonorKind;
  /** Village / town shown on the donor card. */
  place?: string;
  /** Comma-separated family member names. */
  /** Each family member, with an optional photo. */
  people?: FamilyMember[];
  /** Short dedication or message shown on the donor card. */
  dedication?: string;
  /** Birthdays and wedding anniversaries shown in the public Wishes section (only for listed donors). */
  celebrations?: Celebration[];
  /** Fund the family supported (never an amount). */
  fundId?: string;
  /** Family photo as a small JPEG data URL, uploaded in the admin. */
  photo?: string;
}
export interface Trustee { id: string; name: string; /** Printed on receipts, which are in English only. */ nameEn?: string; designation: string; year: number; bio: string; status: ApprovalStatus; photo?: string; }
export interface GalleryItem { id: string; title: string; category: PoojaType; image: string; }
export interface NewsArticle { id: string; category: string; date: string; title: string; author: string; body: string; image: string; /** The part of the picture that shows in its frame. */ focus?: Focus; video?: string; /** No comments are shown or taken. Likes stay. */ commentsOff?: boolean; /** Set when an article was rewritten after it was published. */ updated?: string; }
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
  /** Choices offered on the expense form, managed by the admin. */
  expenseCategories: string[];
  /** Set once the Iyer salary choices have been added, so removing them later sticks. */
  maheswariNumberAdded?: boolean;
  salaryChoicesAdded?: boolean;
  families: Family[];
  trustees: Trustee[];
  gallery: GalleryItem[];
  news: NewsArticle[];
  enquiries: Enquiry[];
  newsletter: string[];
  audit: AuditEntry[];
}

/** Expense category for the priest's salary, paid from the General fund. */
export const SALARY_CATEGORY = 'Iyer salary';

/** Pooja booking money is kept in its own fund. */
export const POOJA_FUND_ID = 'f-pooja';
export const POOJA_FUND: Fund = { id: POOJA_FUND_ID, nameEn: 'Pooja bookings', nameTa: 'பூஜை முன்பதிவு', goal: 0, opening: 0, transfersIn: 0, transfersOut: 0, image: 'images/fund-general.jpg', description: 'Money received for booked poojas.' };
export const EVENT_FUND_ID = 'f-event';
export const EVENT_FUND: Fund = { id: EVENT_FUND_ID, nameEn: 'Event bookings', nameTa: 'நிகழ்ச்சி முன்பதிவு', goal: 0, opening: 0, transfersIn: 0, transfersOut: 0, image: 'images/fund-general.jpg', description: 'Money received for event bookings.' };

export const RASIS = ['மேஷம்', 'ரிஷபம்', 'மிதுனம்', 'கடகம்', 'சிம்மம்', 'கன்னி', 'துலாம்', 'விருச்சிகம்', 'தனுசு', 'மகரம்', 'கும்பம்', 'மீனம்'];
export const NAKSHATRAS = ['அஸ்வினி', 'பரணி', 'கார்த்திகை', 'ரோகிணி', 'மிருகசீரிடம்', 'திருவாதிரை', 'புனர்பூசம்', 'பூசம்', 'ஆயில்யம்', 'மகம்', 'பூரம்', 'உத்திரம்', 'அஸ்தம்', 'சித்திரை',
  'சுவாதி', 'விசாகம்', 'அனுஷம்', 'கேட்டை', 'மூலம்', 'பூராடம்', 'உத்திராடம்', 'திருவோணம்', 'அவிட்டம்', 'சதயம்', 'பூரட்டாதி', 'உத்திரட்டாதி', 'ரேவதி'];

/** Each rasi holds 2¼ nakshatrams, so a star on a boundary appears under both neighbouring rasis. Same order as RASIS. */
const RASI_STARS = [[0, 2], [2, 4], [4, 6], [6, 8], [9, 11], [11, 13], [13, 15], [15, 17], [18, 20], [20, 22], [22, 24], [24, 26]];
/** Nakshatrams that belong to a rasi; none until a rasi is chosen. */
export function starsOf(rasi?: string): string[] {
  const range = RASI_STARS[RASIS.indexOf(rasi ?? '')];
  return range ? NAKSHATRAS.slice(range[0], range[1] + 1) : [];
}
