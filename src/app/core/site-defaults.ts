import { SiteContent, NoticeSettings } from './models';

/** Starting wording of the public page. Everything here can be changed in Admin → Website → Page text. */
export const NOTICE_DEFAULTS: NoticeSettings = { show: true, newsDays: 10, wishDays: 15, rows: 3 };

export const createSiteContent = (): SiteContent => ({
  about: {
    kickerTa: 'ஆலய வரலாறு', kicker: 'About the Temple', titleTa: 'அமைதியும் பக்தியும் நிறைந்த இடம்', title: 'A Place of Peace and Devotion',
    text: 'Daily poojas, festivals, annadhanam and community service.',
    checks: ['Daily poojas and festival abhishekam', 'Annadhanam for all devotees', 'Care of the temple by the community', 'Open to everyone'],
    // the main card's picture, then one for each highlight
    images: ['images/gallery-1.jpg', 'images/pooja-3.jpg', 'images/fund-annadhanam.jpg', 'images/fund-renovation.jpg', 'images/gallery-2.jpg'],
    button: 'Learn More',
  },
  services: {
    kickerTa: 'சேவைகள்', kicker: 'Service', titleTa: 'நாங்கள் எவ்வாறு உதவுகிறோம்', title: 'How We Can Help', text: '',
    cards: [
      { titleTa: 'ஆலயம் பற்றி', title: 'About Temple', target: 'about', text: 'A peaceful place where Hindu worship, tradition and community come together.' },
      { titleTa: 'தரிசனம் & பூஜைகள்', title: 'Darshan & Poojas', target: 'puja', text: 'See darshan timings and the pooja calendar.' },
    ],
  },
  donors: {
    kickerTa: 'நன்கொடையாளர்கள்', kicker: 'Honouring our donors', titleTa: 'எங்கள் நன்கொடையாளர்களுக்கு நன்றி', title: 'Our Donors',
    text: 'Thank you to the families and individuals who support the temple. Names are shown only with their permission. Amounts are never shown.',
  },
  wishes: {
    kickerTa: 'வாழ்த்துகள்', kicker: 'Blessings & Wishes', titleTa: 'பிறந்தநாள் & திருமண நாள் வாழ்த்துகள்', title: 'Birthday & Anniversary Wishes',
    text: 'The temple family wishes our donors a blessed birthday and a happy wedding anniversary. May Lord Raj Lingeshwarar bless you all.',
  },
  trustees: {
    kickerTa: 'நிறுவனத் தலைவர்', kicker: 'Founder President', titleTa: 'எங்கள் நிறுவனத் தலைவர்', title: 'Our Founder President',
    text: 'Guiding the temple trust with devotion — from the daily poojas and festivals to annadhanam and the renovation of the temple.',
  },
  events: { kickerTa: 'நிகழ்வுகள்', kicker: 'Events', titleTa: 'இந்த மாத பூஜைகள் & நாட்காட்டி', title: "This Month's Poojas & Calendar", text: '' },
  puja: { kickerTa: 'பூஜை', kicker: 'Puja', titleTa: 'பூஜை கட்டணம் & படங்கள்', title: 'Pooja Rates & Gallery', text: '' },
  help: {
    kickerTa: 'உதவும் வழிகள்', kicker: 'Ways we can help', titleTa: 'உங்கள் ஆதரவே எங்கள் பலம்', title: 'Your support is our blessing', text: '',
    phoneNote: 'Call to donate or book a pooja', newsletterLabel: 'Temple newsletter / enquiry',
  },
  notices: { ...NOTICE_DEFAULTS },
  news: { kickerTa: 'செய்திகள்', kicker: 'News', titleTa: 'செய்தித் தொகுப்பு', title: 'News Feed', text: '' },
  calendar: { titleTa: 'பூஜை நாட்காட்டி', title: 'Pooja Calendar', dailyNote: 'Kalasanthi 6:00 AM · Uchikala 12:00 PM · Sayaratchai 6:00 PM' },
  contact: {
    titleTa: 'நன்கொடையாளர்களே, எங்களுடன் இணையுங்கள்', title: 'Donors, connect with us', button: 'Send to the temple',
    festival: 'Maha Shivaratri', festivalWish: 'HAPPY', image: 'images/gallery-2.jpg',
  },
  rates: {
    titleTa: 'பூஜை கட்டணம்', title: 'Pooja Rates', note: 'Rates as of 5 Dec 2026. Prices in ₹.',
    items: [
      { nameTa: 'பிரதோஷ பூஜை', nameEn: 'Pradosham Pooja', price: 5000 },
      { nameTa: 'அன்னதானம்', nameEn: 'Annadhanam', price: 5000 },
      { nameTa: 'அமாவாசை பூஜை · ஸ்ரீ பிரத்யங்கிரா ஹோமம் · அன்னதான அபிஷேகம்', nameEn: 'Amavasai Pooja · Sri Prathyangira Homam · Annadhanam Abhishekam (together)', price: 10000 },
      { nameTa: 'பஞ்சமி பூஜை அபிஷேக ஆராதனை', nameEn: 'Panchami Pooja Abhishekam', price: 3000 },
      { nameTa: 'வராஹி அம்மன் அபிஷேகம்', nameEn: 'Varahi Amman Abhishekam', price: null },
      { nameTa: 'தேய்பிறை அஷ்டமி பைரவ பூஜை', nameEn: 'Theipirai Ashtami Bhairava Pooja', price: 3000 },
      { nameTa: '18 சித்தர்கள் பூஜை · அபிஷேக அலங்கார பூஜை', nameEn: '18 Siddhars Pooja · Abhishekam Alankara Pooja (together)', price: 5000 },
      { nameTa: 'சங்கடஹர சதுர்த்தி விநாயகர் பூஜை', nameEn: 'Sankatahara Chaturthi Vinayagar Pooja', price: 1000 },
      { nameTa: 'மாத கார்த்திகை பூஜை (முருகனுக்கு)', nameEn: 'Monthly Karthigai Pooja for Murugan', price: 1000 },
      { nameTa: 'கல்யாண நாள் பூஜை', nameEn: 'Wedding Anniversary Pooja', price: 2000 },
      { nameTa: 'பிறந்த நாள் பூஜை', nameEn: 'Birthday Pooja', price: 2000 },
      { nameTa: '1008 தீபங்கள் பூஜை', nameEn: '1008 Lamps Pooja', price: 10080 },
    ],
  },
  footer: {
    copyright: '© 2026 Sri Raj Lingeshwarar Aalayam',
    socials: [
      { name: 'Facebook', short: 'f', url: '' }, { name: 'Instagram', short: 'ig', url: '' },
      { name: 'YouTube', short: 'yt', url: '' }, { name: 'WhatsApp', short: 'wa', url: '' },
    ],
  },
});
