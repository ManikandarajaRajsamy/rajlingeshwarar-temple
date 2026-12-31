import { createSiteContent } from './site-defaults';
import { AppState, Celebration, Donation, Family, STORAGE_VERSION, EVENT_FUND, POOJA_FUND } from './models';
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

/** Demo wishes dated around today so the public section always has something to show. */
export const sampleCelebrations = (): Record<string, Celebration[]> => {
  const md = (n: number) => offsetIso(n).slice(5);
  return {
    m11: [{ who: 'Maheswari Ammal', kind: 'Birthday', md: md(0), phone: '9363117418' }],
    m12: [{ who: 'Sanjay & Family', kind: 'Wedding Anniversary', md: md(2) }],
    m13: [{ who: 'Sivan Raju', kind: 'Birthday', md: md(5) }],
    m14: [{ who: 'Mutami & Arasan', kind: 'Wedding Anniversary', md: md(9) }],
    m17: [{ who: 'Vassu Supramaniam', kind: 'Birthday', md: md(14) }],
    m19: [{ who: 'Ramani & Magalingam', kind: 'Wedding Anniversary', md: md(21) }],
  };
};

const attachCelebrations = (list: Family[]): Family[] => { const c = sampleCelebrations(); return list.map(f => c[f.id] ? { ...f, celebrations: c[f.id] } : f); };

export const createSampleState = (): AppState => ({
  version: STORAGE_VERSION,
  sequence: { id: 100, receipt: 12 },
  temple: {
    nameTa: 'ஸ்ரீ ராஜ் மீனாம்பிகை உடனுறை ஸ்ரீ ராஜ் லிங்கேஸ்வரர் ஆலயம்',
    nameEn: 'Sri Raj Meenambigai Udanurai Sri Raj Lingeshwarar Aalayam',
    location: 'Alanganallur, Madurai District, Tamil Nadu',
    phone: '+91 99424 21611',
    email: 'info@example.org',
    shortTa: 'ஸ்ரீ ராஜ் லிங்கேஸ்வரர் ஆலயம்',
    shortEn: 'Sri Raj Lingeshwarar Aalayam',
    address: 'Alanganallur, Madurai District, Tamil Nadu 625 501',
  },
  site: createSiteContent(),
  hero: [
    { titleTa: 'ஸ்ரீ ராஜ் மீனாம்பிகை உடனுறை ஸ்ரீ ராஜ் லிங்கேஸ்வரர் ஆலயம்', titleEn: 'Sri Raj Meenambigai Udanurai Sri Raj Lingeshwarar Aalayam', image: 'images/hero-1.jpg',
      text: 'Join the daily poojas of the temple at Alanganallur, Madurai.' },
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
    {
      id: 'c-pradosham-annadhanam', title: 'Pradosham Annadhanam', titleTa: 'பிரதோஷ அன்னதானம்', date: '2026-12-18', type: 'Annadhanam', status: 'Published',
      time: '6:00 PM', description: 'Starts 6:00 PM. Annadhanam on the day of Pradosham.', special: true, sponsorIds: ['m37'],
    },
    {
      id: 'c-pitru-tarpanam', title: 'Pitru Tarpanam (Amavasai)', titleTa: 'பித்ரு தர்ப்பணம் (அமாவாசை)', date: '2027-01-17', type: 'Festival Pooja', status: 'Published',
      time: '8:00 AM – 12:00 PM', special: true,
      description: 'Aadi Punya Amavasai Pitru Tarpanam, Sunday 17 Jan 2027, 8:00 AM – 12:00 PM. Also offered on Puratasi and Thai Amavasai. All pooja items are available at the temple. Contact: Sri Sri K. Rajsamy – 99424 21611, 80727 24070. Landmarks: Ayyappan Kovil, Alanganallur bus stop, Mettupatti Road.',
    },
    ...createCalendarEvents(new Date(), ['m10', 'm11', 'm12', 'm13', 'm13#1', 'm14', 'm15', 'm16', 'm17', 'm18', 'm19', 'm19#1', 'm20', 'm21', 'm22', 'm22#1', 'm23', 'm24', 'm25', 'm25#1', 'm26', 'm27', 'm28', 'm28#1', 'm29', 'm30', 'm31', 'm31#1', 'm32', 'm33', 'm34', 'm34#1', 'm35', 'm36']),
  ],
  funds: [
    { id: 'f1', nameEn: 'Annadhanam', nameTa: 'அன்னதானம்', goal: 200000, opening: 15000, transfersIn: 0, transfersOut: 0, image: 'images/fund-annadhanam.jpg', description: 'Feed devotees every month at the temple.' },
    { id: 'f2', nameEn: 'Renovation', nameTa: 'திருப்பணி', goal: 500000, opening: 50000, transfersIn: 0, transfersOut: 0, image: 'images/fund-renovation.jpg', description: 'Repair and renovation of the temple structure.' },
    { id: 'f4', nameEn: 'General', nameTa: 'பொது நிதி', goal: 100000, opening: 10000, transfersIn: 0, transfersOut: 0, image: 'images/fund-general.jpg', description: 'Daily upkeep, oil, flowers and lighting.' },
    { ...POOJA_FUND },
    { ...EVENT_FUND }
  ],
  donations: [
    seedDonation(1, 40, 'f1', 'Sanjay Nadar Family', 100000, 'UPI'),
    seedDonation(2, 25, 'f1', 'Sivan Raju Parameswaran Family', 50000, 'UPI'),
    seedDonation(3, 10, 'f1', 'Mutami Arasan Govindasamy Family', 10000, 'Cash'),
    seedDonation(4, 35, 'f2', 'Vassu Supramaniam Family', 250000, 'UPI'),
    seedDonation(5, 20, 'f2', 'Chinnaiya Raman Family', 100000, 'UPI'),
    seedDonation(6, 3, 'f4', 'Ramani Magalingam Family', 30000, 'Cash'),
    seedDonation(7, 30, 'f4', 'Saravanan Balasubramaniam Family', 75000, 'UPI'),
    seedDonation(8, 8, 'f4', 'Sivan Raman Family', 35000, 'UPI'),
    seedDonation(9, 15, 'f4', 'Kaliappan Suppiah Family', 50000, 'Cash'),
    seedDonation(10, 2, 'f4', 'Sanjay Nadar Family', 11000, 'UPI'),
    seedDonation(11, 0, 'f4', 'Sivan Raju Parameswaran Family', 1000, 'Cash'),
  ],
  salaryChoicesAdded: true,
  maheswariNumberAdded: true,
  expenseCategories: ['Iyer salary', 'Pooja materials', 'Annadhanam groceries', 'Repair work', 'Electricity & water', 'Flowers & decoration'],
  expenses: [
    { id: 'x1', date: offsetIso(-6), category: 'Pooja materials', amount: 4500, fundId: 'f4', status: 'Approved', createdBy: 'admin' },
    { id: 'x2', date: offsetIso(-2), category: 'Annadhanam groceries', amount: 12000, fundId: 'f1', status: 'Pending', createdBy: 'admin' },
    { id: 'x3', date: offsetIso(-1), category: 'Repair work', amount: 30000, fundId: 'f2', status: 'Pending', createdBy: 'admin' },
  ],
  families: attachCelebrations([
    { id: 'm10', name: 'Bathra Kaliamman Sri Sanggili Karuppar Swami', photo: 'images/pooja-2.jpg', kind: 'Individual', member: 'Bathra Kaliamman Sri Sanggili Karuppar Swami', year: 2026, consent: true, place: 'Batu Pahat, Johor', people: [], dedication: 'பத்திரகாளியம்மன் - ஸ்ரீ சங்கிலி கருப்பர் சுவாமி', fundId: 'f4' },
    { id: 'm11', mobile: '9363117418', name: 'Teacher Maheswari Ammal Family', photo: 'images/pooja-3.jpg', kind: 'Family', member: 'Maheswari Ammal', year: 2026, consent: true, place: 'Malaysia - Kluang', people: [], dedication: 'ஆசிரியர் ஆசீர்வாதம் - ஆசிரியர் மகேஸ்வரி அம்மாள் குடும்பம்', fundId: 'f4' },
    { id: 'm12', name: 'Sanjay Nadar Family', photo: 'images/pooja-6.jpg', kind: 'Family', member: 'Sanjay Nadar', year: 2026, consent: true, place: 'Malaysia', people: [{ name: 'Sanjay Nadar', photo: 'images/pooja-4.jpg' }, { name: 'Suresh Soundra Pandian', photo: 'images/pooja-5.jpg' }], dedication: 'சஞ்சய் நாடார் - சுரேஷ் சௌந்தரபாண்டியன்', fundId: 'f4' },
    { id: 'm13', name: 'Sivan Raju Parameswaran Family', photo: 'images/gallery-3.jpg', kind: 'Family', member: 'Sivan Raju Parameswaran', year: 2026, consent: true, place: 'Kluang', people: [{ name: 'Sivan Raju Parameswaran', photo: 'images/gallery-1.jpg' }, { name: 'Pachiappan Sangari', photo: 'images/gallery-2.jpg' }], dedication: 'சிவன்ராஜ் பரமேஸ்வரன் - பச்சையப்பன் சங்கரி', fundId: 'f4' },
    { id: 'm14', name: 'Mutami Arasan Govindasamy Family', photo: 'images/hero-3.jpg', kind: 'Family', member: 'Mutami Arasan Govindasamy', year: 2026, consent: true, place: 'KL', people: [{ name: 'Mutami Arasan Govindasamy', photo: 'images/hero-1.jpg' }, { name: 'Lechumi Sinnappan Govindasamy Appoo', photo: 'images/hero-2.jpg' }], dedication: 'முத்தமிழ் அரசன் கோவிந்தசாமி - லெட்சுமி சின்னப்பன் கோவிந்தசாமி', fundId: 'f4' },
    { id: 'm15', name: 'Lechumi Sinnappan Govindasamy Appoo', photo: 'images/pooja-1.jpg', kind: 'Individual', member: 'Lechumi Sinnappan Govindasamy Appoo', year: 2026, consent: true, place: 'KL', people: [], dedication: 'லெட்சுமி சின்னப்பன் - கோவிந்தசாமி', fundId: 'f4' },
    { id: 'm16', name: 'Mithran', photo: 'images/pooja-2.jpg', kind: 'Individual', member: 'Mithran', year: 2026, consent: true, place: 'Kluang', people: [], dedication: 'மித்ரன்', fundId: 'f4' },
    { id: 'm17', name: 'Vassu Supramaniam Family', photo: 'images/pooja-5.jpg', kind: 'Family', member: 'Vassu Supramaniam', year: 2026, consent: true, place: 'Sri Lalang, Kluang', people: [{ name: 'Vassu Supramaniam', photo: 'images/pooja-3.jpg' }, { name: 'Lisa ST Matthew', photo: 'images/pooja-4.jpg' }], dedication: 'வாசு சுப்பிரமணியம் - லிசா ST மேத்திவ்', fundId: 'f4' },
    { id: 'm18', name: 'Chinnaiya Raman Family', photo: 'images/gallery-2.jpg', kind: 'Family', member: 'Chinnaiya Raman', year: 2026, consent: true, place: 'Taman Desa, Kluang', people: [{ name: 'Chinnaiya Raman', photo: 'images/pooja-6.jpg' }, { name: 'Dhanalakshmi Muthu', photo: 'images/gallery-1.jpg' }], dedication: 'சின்னையா ராமன் - தனலெட்சுமி முத்து', fundId: 'f4' },
    { id: 'm19', name: 'Ramani Magalingam Family', photo: 'images/hero-2.jpg', kind: 'Family', member: 'Ramani Magalingam', year: 2026, consent: true, place: 'Puchong, Malaysia', people: [{ name: 'Ramani Magalingam', photo: 'images/gallery-3.jpg' }, { name: 'Nantini Moorthy', photo: 'images/hero-1.jpg' }], dedication: 'ரமணி மகாலிங்கம், நந்தினி மூர்த்தி', fundId: 'f4' },
    { id: 'm20', name: 'Saravanan Balasubramaniam Family', photo: 'images/pooja-2.jpg', kind: 'Family', member: 'Saravanan Balasubramaniam', year: 2026, consent: true, place: 'Banting, Selangor', people: [{ name: 'Saravanan Balasubramaniam', photo: 'images/hero-3.jpg' }, { name: 'Sathiavani Shanmugam', photo: 'images/pooja-1.jpg' }], dedication: 'சரவணன் பாலசுப்பிரமணியம் - சத்தியவாணி சண்முகம்', fundId: 'f4' },
    { id: 'm21', name: 'Sivan Raman Family', photo: 'images/pooja-5.jpg', kind: 'Family', member: 'Sivan Raman', year: 2026, consent: true, place: 'Rengam, Johor', people: [{ name: 'Sivan Raman', photo: 'images/pooja-3.jpg' }, { name: 'Rajeswary Pandian', photo: 'images/pooja-4.jpg' }], dedication: 'சிவன் ராமன் - ராஜேஸ்வரி பாண்டியன்', fundId: 'f4' },
    { id: 'm22', name: 'Kaliappan Suppiah Family', photo: 'images/gallery-2.jpg', kind: 'Family', member: 'Kaliappan Suppiah', year: 2026, consent: true, place: 'Paloh, Kluang', people: [{ name: 'Kaliappan Suppiah', photo: 'images/pooja-6.jpg' }, { name: 'Sagunthala Arumugam', photo: 'images/gallery-1.jpg' }], dedication: 'காளியப்பன் சுப்பையா - சகுந்தலா ஆறுமுகம்', fundId: 'f4' },
    { id: 'm23', name: 'Maran Muniyandi Family', photo: 'images/hero-2.jpg', kind: 'Family', member: 'Maran Muniyandi', year: 2026, consent: true, place: 'Jalan Angerimelan, Taman Kluang', people: [{ name: 'Maran Muniyandi', photo: 'images/gallery-3.jpg' }, { name: 'Nirmala Govindhan', photo: 'images/hero-1.jpg' }], dedication: 'மாறன் முனியாண்டி - நிர்மலா கோவிந்தன்', fundId: 'f4' },
    { id: 'm24', name: 'Sasidharan Chandran Family', photo: 'images/pooja-2.jpg', kind: 'Family', member: 'Sasidharan Chandran', year: 2026, consent: true, place: 'Taman Desa, Kluang', people: [{ name: 'Sasidharan Chandran', photo: 'images/hero-3.jpg' }, { name: 'Gayathri Chinnaya', photo: 'images/pooja-1.jpg' }], dedication: 'காயத்ரி சின்னையா - சசிதரன் சந்திரன்', fundId: 'f4' },
    { id: 'm25', name: 'Mohan Siva Family', photo: 'images/pooja-5.jpg', kind: 'Family', member: 'Mohan Siva', year: 2026, consent: true, place: 'Kota Tinggi, Johor', people: [{ name: 'Mohan Siva', photo: 'images/pooja-3.jpg' }, { name: 'Sri Vidhaya Haridas', photo: 'images/pooja-4.jpg' }], dedication: 'மோகன் சிவா - ஸ்ரீ வித்யா ஹரிதாஸ்', fundId: 'f4' },
    { id: 'm26', name: 'Muthukrishnan Durairasu Family', photo: 'images/gallery-2.jpg', kind: 'Family', member: 'Muthukrishnan Durairasu', year: 2026, consent: true, place: 'Seremban', people: [{ name: 'Muthukrishnan Durairasu', photo: 'images/pooja-6.jpg' }, { name: 'Kalpanah Letchumy Kurusamy', photo: 'images/gallery-1.jpg' }], dedication: 'முத்துகிருஷ்ணன் துரைராசு - கல்பனா லெட்சுமிகுருசாமி', fundId: 'f4' },
    { id: 'm27', name: 'Nadaraja Sadayin Family', photo: 'images/hero-2.jpg', kind: 'Family', member: 'Nadaraja Sadayin', year: 2026, consent: true, place: 'Kluang', people: [{ name: 'Nadaraja Sadayin', photo: 'images/gallery-3.jpg' }, { name: 'Thanalekshimi Ramiah', photo: 'images/hero-1.jpg' }], dedication: 'நடராஜன் சடையன் - தனலெட்சுமி ரமேஷ்', fundId: 'f4' },
    { id: 'm28', name: 'Sandrasakaran Munian Family', photo: 'images/pooja-2.jpg', kind: 'Family', member: 'Sandrasakaran Munian', year: 2026, consent: true, place: 'Taman Bukit Kuda, Klang, Selangor', people: [{ name: 'Sandrasakaran Munian', photo: 'images/hero-3.jpg' }, { name: 'Neelahambhai Vellu Pillai', photo: 'images/pooja-1.jpg' }], dedication: 'சந்திரசேகரன் முனியன் - நீலம்பிகை வேலுப்பிள்ளை', fundId: 'f4' },
    { id: 'm29', name: 'Sooria Narayanan Krishnan Naidu Family', photo: 'images/pooja-5.jpg', kind: 'Family', member: 'Sooria Narayanan Krishnan Naidu', year: 2026, consent: true, place: 'Bandar Putra, Kulai, Johor', people: [{ name: 'Sooria Narayanan Krishnan Naidu', photo: 'images/pooja-3.jpg' }, { name: 'Vally Nadaraja', photo: 'images/pooja-4.jpg' }], dedication: 'சூர்யா நாராயணன் கிருஷ்ணன் நாயுடு, வள்ளி நடராஜன்', fundId: 'f4' },
    { id: 'm30', name: 'A. Pachiappan Arimuthu Family', photo: 'images/gallery-2.jpg', kind: 'Family', member: 'A. Pachiappan Arimuthu', year: 2026, consent: true, place: 'Taman Puteri, Kluang, Johor', people: [{ name: 'A. Pachiappan Arimuthu', photo: 'images/pooja-6.jpg' }, { name: 'Anakeli Kannoo', photo: 'images/gallery-1.jpg' }], dedication: 'பச்சையப்பன் அரிமுத்து - அன்னக்கிளி கண்ணு', fundId: 'f4' },
    { id: 'm31', name: 'Kalidass Segamani Family', photo: 'images/hero-2.jpg', kind: 'Family', member: 'Kalidass Segamani', year: 2026, consent: true, place: 'Taman Suria, Kluang', people: [{ name: 'Kalidass Segamani', photo: 'images/gallery-3.jpg' }, { name: 'Rajaespri Munaindy', photo: 'images/hero-1.jpg' }], dedication: 'காளிதாஸ் சீகாமணி - ராஜேஸ்வரி முனியாண்டி', fundId: 'f4' },
    { id: 'm32', name: 'Mugunthan Subramaniam Family', photo: 'images/pooja-2.jpg', kind: 'Family', member: 'Mugunthan Subramaniam', year: 2026, consent: true, place: 'Sri Kluang, Kluang', people: [{ name: 'Mugunthan Subramaniam', photo: 'images/hero-3.jpg' }, { name: 'Mahalachumy Arumugam', photo: 'images/pooja-1.jpg' }], dedication: 'முகுந்தன் சுப்பிரமணியம் - மகாலெட்சுமி ஆறுமுகம்', fundId: 'f4' },
    { id: 'm33', name: 'Rakesh Vasudevan Family', photo: 'images/pooja-5.jpg', kind: 'Family', member: 'Rakesh Vasudevan', year: 2026, consent: true, place: 'Kuala Lumpur, Malaysia', people: [{ name: 'Rakesh Vasudevan', photo: 'images/pooja-3.jpg' }, { name: 'Kavitha Sinnapan', photo: 'images/pooja-4.jpg' }], dedication: 'ராகேஷ் வாசுதேவன் - கவிதா சின்னபன்', fundId: 'f4' },
    { id: 'm34', name: 'Saravanan Muniandy Family', photo: 'images/gallery-2.jpg', kind: 'Family', member: 'Saravanan Muniandy', year: 2026, consent: true, place: 'Semenyih, Selangor', people: [{ name: 'Saravanan Muniandy', photo: 'images/pooja-6.jpg' }, { name: 'Saraswati MK Raman', photo: 'images/gallery-1.jpg' }], fundId: 'f4' },
    { id: 'm35', name: 'Saravanan Nadaraja Family', photo: 'images/hero-2.jpg', kind: 'Family', member: 'Saravanan Nadaraja', year: 2026, consent: true, place: 'Johor, Malaysia', people: [{ name: 'Saravanan Nadaraja', photo: 'images/gallery-3.jpg' }, { name: 'Manoranjennie Sandiran', photo: 'images/hero-1.jpg' }], dedication: 'சரவணன் நடராஜன் - மனோரஞ்சினி சந்திரன்', fundId: 'f4' },
    { id: 'm36', name: 'Ashok Kumar Family', photo: 'images/pooja-2.jpg', kind: 'Family', member: 'Ashok Kumar', year: 2026, consent: true, place: 'Tamil Nadu, Malaysia', people: [{ name: 'Ashok Kumar', photo: 'images/hero-3.jpg' }, { name: 'Seri Vishnu Shankar', photo: 'images/pooja-1.jpg' }], dedication: 'அசோக் குமார், ஸ்ரீ விஷ்ணு சங்கர்', fundId: 'f4' },
    { id: 'm37', name: 'Haridass Chinnasamy Family', photo: 'images/pooja-5.jpg', kind: 'Family', member: 'Haridass Chinnasamy', year: 2026, consent: true, place: 'Kota Tinggi, Johor, Malaysia', people: [{ name: 'Haridass Chinnasamy', photo: 'images/pooja-3.jpg' }, { name: 'Anbarasi Krishnan', photo: 'images/pooja-4.jpg' }], dedication: 'ஹரிதாஸ் சின்னச்சாமி / அன்பரசி கிருஷ்ணன்', fundId: 'f1' },
  ]),
  trustees: [
    { id: 't1', name: 'ஸ்ரீஸ்ரீ. கி. ராஜ்சாமி', photo: 'images/founder.png', designation: 'Founder President · நிறுவனத் தலைவர்', year: 2024, bio: 'ஸ்ரீஸ்ரீ.கி.ராஜ்சாமி — founder president of the temple trust. Leads the daily poojas, festivals and annadhanam. Contact: 99424 21611, 80727 24070.', status: 'Approved' },
    { id: 't2', name: 'திரு. சதீஷ் குமார்', photo: 'images/hero-1.jpg', designation: 'Secretary · செயலாளர்', year: 2024, bio: 'Manages events and records.', status: 'Approved' },
    { id: 't3', name: 'திருமதி. மஞ்சுளா சதீஷ் குமார்', photo: 'images/hero-2.jpg', designation: 'Treasurer · பொருளாளர்', year: 2025, bio: 'Oversees funds and expenses.', status: 'Approved' },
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
