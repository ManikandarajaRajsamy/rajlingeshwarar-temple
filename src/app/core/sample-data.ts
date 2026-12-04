import { createSiteContent } from './site-defaults';
import { AppState, Donation, STORAGE_VERSION } from './models';
import { createCalendarEvents } from './sample-calendar';
import { offsetIso } from './utils';

/**
 * All DEMO sample data lives here so it can be replaced in one place.
 * Names, phone numbers, emails and addresses are samples only.
 */
const seedDonation = (n: number, daysAgo: number, fundId: string, family: string, amount: number,
  method: Donation['method']): Donation => ({
  id: `d${n}`, date: offsetIso(-daysAgo), fundId, donorName: family, family, mobile: `90000000${String(n).padStart(2, '0')}`,
  amount, method, status: 'Registered', reference: `DEMO-SEED-${n}`,
  receiptNo: `RC-2026-${String(n).padStart(4, '0')}`, source: 'seed',
});

/** DEMO day-wise schedule: recurring monthly poojas plus each month's festival day. */
const FESTIVAL_DAY: Record<string, [number, string]> = {
  Chithirai: [1, 'Tamil New Year abhishekam'], Vaikasi: [14, 'Vaikasi Visakam abhishekam'], Aani: [20, 'Aani Thirumanjanam'],
  Aadi: [18, 'Aadi Pooram – Ambal alankaram'], Aavani: [10, 'Aavani Moolam special pooja'], Purattasi: [9, 'Navaratri – Vijayadasami'],
  Aippasi: [16, 'Annabhishekam'], Karthigai: [10, 'Karthigai Deepam – lamp lighting'], Margazhi: [10, 'Thiruvathirai – Arudra darshan'],
  Thai: [1, 'Thai Pongal special pooja'], Maasi: [14, 'Maha Shivaratri – four-kala pooja'], Panguni: [12, 'Panguni Uthiram – Kalyana utsavam'],
};
const dayScheduleText = (): string => Object.entries(FESTIVAL_DAY).flatMap(([month, [day, fest]]) => {
  const rows: [number, string, string][] = [
    [day, fest, 'Festival day'],
    [13, 'Pradosham abhishekam', 'Evening 5:00 PM'],
    [15, 'Pournami pooja', 'Full moon'],
    [28, 'Pradosham abhishekam', 'Evening 5:00 PM'],
    [30, 'Amavasai pooja', 'New moon'],
  ];
  const seen = new Set<number>();
  return rows.filter(r => !seen.has(r[0]) && seen.add(r[0])).sort((a, b) => a[0] - b[0])
    .map(r => [month, 'Day ' + r[0], r[1], r[2]].join(' | '));
}).join('\n');

export const createSampleState = (): AppState => ({
  version: STORAGE_VERSION,
  sequence: { id: 100, receipt: 12 },
  temple: {
    nameTa: 'ஸ்ரீ ராஜ் மீனாம்பிகை உடனுறை ஸ்ரீ ராஜ் லிங்கேஸ்வரர் ஆலயம்',
    nameEn: 'Sri Raj Meenambigai Udanurai Sri Raj Lingeshwarar Aalayam',
    location: 'Alanganallur, Madurai District, Tamil Nadu',
    phone: '+91 90000 00000',
    email: 'info@example.org',
    shortTa: 'ஸ்ரீ ராஜ் லிங்கேஸ்வரர் ஆலயம்',
    shortEn: 'Sri Raj Lingeshwarar Aalayam',
    address: 'Alanganallur, Madurai District, Tamil Nadu 625 501',
  },
  site: createSiteContent(),
  hero: [
    { titleTa: 'தினசரி பூஜைகள்', titleEn: 'Temple Name · Daily Poojas', image: 'images/hero-1.jpg',
      text: 'Join the daily poojas of Sri Raj Lingeshwarar Aalayam, Alanganallur.' },
    { titleTa: 'திருவிழாக்கள்', titleEn: 'Festivals & Abhishekam', image: 'images/hero-2.jpg',
      text: 'Celebrate Maha Shivaratri, Pradosham and Karthigai Deepam with the whole community.' },
    { titleTa: 'அன்னதானம்', titleEn: 'Karthigai Deepam & Seva', image: 'images/hero-3.jpg',
      text: 'Light a lamp, support the annadhanam seva and feed devotees who visit the temple.' },
  ],
  timingsText: 'Morning | 5:30 AM – 12:00 PM\nEvening | 4:30 PM – 8:30 PM\nFestival days | 5:00 AM – 9:30 PM',
  scheduleText: [
    'Every day | Daily poojas | Kalasanthi 6:00 AM · Uchikala 12:00 PM · Sayaratchai 6:00 PM | All year round',
    'Every month | Pradosham & Annadhanam | Pradosha Abhishekam 5:00 PM · Annadhanam after the noon pooja | Pradosham twice a month',
    'Chithirai (Apr–May) | Tamil New Year | Special abhishekam and archana | First day of the Tamil year',
    'Vaikasi (May–Jun) | Vaikasi Visakam | Abhishekam and annadhanam | ',
    'Aani (Jun–Jul) | Aani Thirumanjanam | Grand abhishekam | ',
    'Aadi (Jul–Aug) | Aadi Pooram | Ambal alankaram and kumkum archana | Fridays of Aadi are special',
    'Aavani (Aug–Sep) | Aavani Moolam | Special pooja | ',
    'Purattasi (Sep–Oct) | Navaratri | Nine nights of pooja | Saturdays of Purattasi are special',
    'Aippasi (Oct–Nov) | Annabhishekam | Annabhishekam to the Lord on the full moon | Followed by annadhanam',
    'Karthigai (Nov–Dec) | Karthigai Deepam | Lamp lighting across the temple at dusk | Chokkapanai in the evening',
    'Margazhi (Dec–Jan) | Thiruvathirai | Arudra darshan and early morning poojas | Daily Thiruppavai recital',
    'Thai (Jan–Feb) | Thai Poosam / Pongal | Special abhishekam | ',
    'Maasi (Feb–Mar) | Maha Shivaratri | Four-kala night pooja | Devotees stay awake all night',
    'Panguni (Mar–Apr) | Panguni Uthiram | Kalyana utsavam | Annual festival',
  ].join('\n'),
  dayScheduleText: dayScheduleText(),
  events: [
    ...createCalendarEvents(new Date(), ['m1', 'm2#1', 'm3', 'm1#2', 'm4', 'm5', 'm3#1', 'm6', 'm7', 'm2']),
  ],
  funds: [
    { id: 'f1', tiers: ['Major Donor', 'Regular Donor', 'Well-wisher'], nameEn: 'Annadhanam', nameTa: 'அன்னதானம்', goal: 200000, opening: 15000, transfersIn: 0, transfersOut: 0, image: 'images/fund-annadhanam.jpg', description: 'Feed devotees every month at the temple.' },
    { id: 'f2', tiers: ['Major Donor'], nameEn: 'Renovation', nameTa: 'திருப்பணி', goal: 500000, opening: 50000, transfersIn: 0, transfersOut: 0, image: 'images/fund-renovation.jpg', description: 'Repair and renovation of the temple structure.' },
    { id: 'f4', tiers: ['Regular Donor', 'Well-wisher'], nameEn: 'General', nameTa: 'பொது நிதி', goal: 100000, opening: 10000, transfersIn: 0, transfersOut: 0, image: 'images/fund-general.jpg', description: 'Daily upkeep, oil, flowers and lighting.' },
  ],
  donations: [
    seedDonation(1, 40, 'f1', 'Murugesan Family', 100000, 'UPI'),
    seedDonation(2, 25, 'f1', 'Subramanian Family', 50000, 'UPI'),
    seedDonation(3, 10, 'f1', 'Annamalai Family', 10000, 'Cash'),
    seedDonation(4, 35, 'f2', 'Selvaraj Family', 250000, 'UPI'),
    seedDonation(5, 20, 'f2', 'Murugesan Family', 100000, 'UPI'),
    seedDonation(6, 3, 'f4', 'Karuppiah Family', 30000, 'Cash'),
    seedDonation(7, 30, 'f4', 'Meenakshi Sundaram', 75000, 'UPI'),
    seedDonation(8, 8, 'f4', 'Velusamy Family', 35000, 'UPI'),
    seedDonation(9, 15, 'f4', 'Lakshmi Narayanan', 50000, 'Cash'),
    seedDonation(10, 2, 'f4', 'Chellappa Family', 11000, 'UPI'),
    seedDonation(11, 0, 'f4', 'Muthuraman Family', 1000, 'Cash'),
    { id: 'd12', date: offsetIso(0), fundId: 'f4', donorName: 'Kannan Ramanathan', family: '', mobile: '9000000012', amount: 501, method: 'UPI', status: 'Pending', reference: 'DEMO-SEED-12', receiptNo: '', source: 'manual' },
    { id: 'd13', date: offsetIso(-1), fundId: 'f1', donorName: 'Saraswathi Kumar', family: '', mobile: '9000000013', amount: 2001, method: 'UPI', status: 'Pending', reference: 'DEMO-SEED-13', receiptNo: '', source: 'manual' },
  ],
  expenses: [
    { id: 'x1', date: offsetIso(-6), category: 'Pooja materials', amount: 4500, fundId: 'f4', vendor: 'Sri Murugan Stores', billRef: 'B-101', status: 'Approved', createdBy: 'admin' },
    { id: 'x2', date: offsetIso(-2), category: 'Annadhanam groceries', amount: 12000, fundId: 'f1', vendor: 'Annapoorani Provisions', billRef: 'B-102', status: 'Pending', createdBy: 'admin' },
    { id: 'x3', date: offsetIso(-1), category: 'Repair work', amount: 30000, fundId: 'f2', vendor: 'Madurai Builders', billRef: 'B-103', status: 'Pending', createdBy: 'admin' },
  ],
  families: [
    { id: 'm1', name: 'Murugesan Family', photo: 'images/pooja-1.jpg', kind: 'Family', member: 'Murugesan M', tier: 'Major Donor', year: 2026, consent: true, place: 'Alanganallur', people: [{ name: 'Murugesan M', photo: 'images/pooja-2.jpg' }, { name: 'Valliammai M', photo: 'images/pooja-3.jpg' }, { name: 'Karthik M', photo: 'images/pooja-4.jpg' }], dedication: 'Offered in memory of our elders.', fundId: 'f2' },
    { id: 'm2', name: 'Selvaraj Family', photo: 'images/gallery-1.jpg', kind: 'Family', member: 'Selvaraj S', tier: 'Major Donor', year: 2026, consent: true, place: 'Madurai', people: [{ name: 'Selvaraj S', photo: 'images/pooja-5.jpg' }, { name: 'Tamilselvi S', photo: 'images/pooja-6.jpg' }], dedication: 'With gratitude for the blessings of the Lord.', fundId: 'f2' },
    { id: 'm3', name: 'Subramanian Family', photo: 'images/pooja-6.jpg', kind: 'Family', member: 'Subramanian S', tier: 'Regular Donor', year: 2026, consent: true, place: 'Vadipatti', people: [{ name: 'Subramanian S', photo: 'images/gallery-1.jpg' }, { name: 'Revathi S', photo: 'images/gallery-3.jpg' }, { name: 'Arun S', photo: 'images/hero-3.jpg' }, { name: 'Divya S', photo: 'images/pooja-1.jpg' }], dedication: 'For the annadhanam seva.', fundId: 'f1' },
    { id: 'm4', name: 'Pandian Family', photo: 'images/hero-3.jpg', kind: 'Family', member: 'Pandian P', tier: 'Regular Donor', year: 2026, consent: true, place: 'Sholavandan', people: [{ name: 'Pandian P', photo: 'images/pooja-2.jpg' }, { name: 'Sudha P', photo: 'images/pooja-3.jpg' }], dedication: 'May the temple always shine.', fundId: 'f4' },
    { id: 'm5', name: 'Meenakshi Sundaram', photo: 'images/pooja-3.jpg', kind: 'Individual', member: 'Meenakshi Sundaram', tier: 'Regular Donor', year: 2025, consent: true, place: 'Alanganallur', people: [], dedication: 'For the daily upkeep of the temple.', fundId: 'f4' },
    { id: 'm6', name: 'Annamalai Family', photo: 'images/pooja-2.jpg', kind: 'Family', member: 'Annamalai A', tier: 'Well-wisher', year: 2026, consent: true, place: 'Madurai', people: [{ name: 'Annamalai A', photo: 'images/pooja-4.jpg' }, { name: 'Parvathi A', photo: 'images/pooja-5.jpg' }], dedication: 'A humble offering.', fundId: 'f1' },
    { id: 'm7', name: 'Lakshmi Narayanan', photo: 'images/gallery-3.jpg', kind: 'Individual', member: 'Lakshmi Narayanan', tier: 'Well-wisher', year: 2025, consent: true, place: 'Melur', people: [], dedication: 'For daily pooja expenses.', fundId: 'f4' },
    { id: 'm8', name: 'Karuppiah Family', photo: 'images/pooja-4.jpg', kind: 'Family', member: 'Karuppiah K', tier: 'Regular Donor', year: 2026, consent: false, place: 'Madurai', people: [{ name: 'Karuppiah K', photo: 'images/pooja-6.jpg' }, { name: 'Gomathi K', photo: 'images/gallery-1.jpg' }], dedication: '', fundId: '' },
    { id: 'm9', name: 'Velusamy Family', photo: 'images/pooja-5.jpg', kind: 'Family', member: 'Velusamy V', tier: 'Well-wisher', year: 2026, consent: false, place: 'Usilampatti', people: [{ name: 'Velusamy V', photo: 'images/gallery-3.jpg' }], dedication: '', fundId: '' },
  ],
  trustees: [
    { id: 't1', name: 'R. Chidambaram', photo: 'images/temple-front.jpg', designation: 'Founder President · நிறுவனத் தலைவர்', year: 2024, bio: 'Founded the temple trust and leads the board.', status: 'Approved' },
    { id: 't2', name: 'K. Vijayalakshmi', photo: 'images/hero-1.jpg', designation: 'Secretary · செயலாளர்', year: 2024, bio: 'Manages events and records.', status: 'Approved' },
    { id: 't3', name: 'S. Palaniappan', photo: 'images/hero-2.jpg', designation: 'Treasurer · பொருளாளர்', year: 2025, bio: 'Oversees funds and expenses.', status: 'Approved' },
    { id: 't4', name: 'M. Rajendran', photo: 'images/gallery-2.jpg', designation: 'Trustee · அறங்காவலர்', year: 2025, bio: 'Awaiting approval.', status: 'Pending' },
  ],
  gallery: [
    { id: 'g1', title: 'Morning Kalasanthi Pooja', category: 'Daily Pooja', image: 'images/pooja-1.jpg' },
    { id: 'g2', title: 'Karthigai Deepam Lamps', category: 'Festival Pooja', image: 'images/pooja-2.jpg' },
    { id: 'g3', title: 'Maha Shivaratri Abhishekam', category: 'Abhishekam', image: 'images/pooja-3.jpg' },
    { id: 'g4', title: 'Annadhanam Seva', category: 'Annadhanam', image: 'images/pooja-4.jpg' },
    { id: 'g5', title: 'Maha Shivaratri Night', category: 'Festival Pooja', image: 'images/pooja-5.jpg' },
    { id: 'g6', title: 'Kalash Pooja', category: 'Daily Pooja', image: 'images/pooja-6.jpg' },
  ],
  news: [
    { id: 'n1', category: 'Temple Life', date: offsetIso(-4), title: 'Renovation work begins on the outer prakaram', author: 'Temple Office', image: 'images/news-1.jpg',
      body: 'The trust has started renovation of the outer prakaram. Devotees may contribute to the Renovation fund. Daily poojas continue as usual during the work.' },
    { id: 'n2', category: 'Festivals', date: offsetIso(-9), title: 'How to observe Pradosham with the right rituals', author: 'Temple Office', image: 'images/news-2.jpg',
      body: 'Pradosham is observed in the evening twilight. Devotees bring bilva leaves and abhishekam items; please follow the instructions of the priests.' },
    { id: 'n3', category: 'Community', date: offsetIso(-15), title: 'Annadhanam continues every month', author: 'Temple Office', image: 'images/news-3.jpg',
      body: 'Meals were served to devotees through the Annadhanam fund. Thank you to all donors.' },
  ],
  enquiries: [],
  newsletter: [],
  audit: [],
});
