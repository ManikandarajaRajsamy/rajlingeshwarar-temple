import { SiteContent, NoticeSettings } from './models';

/** Starting wording of the public page. Everything here can be changed in Admin → Website → Page text. */
export const NOTICE_DEFAULTS: NoticeSettings = { show: true, newsDays: 10, wishDays: 15, rows: 3 };

export const createSiteContent = (): SiteContent => ({
  about: {
    kickerTa: 'ஆலய வரலாறு', kicker: 'About the Temple', titleTa: 'அமைதியும் பக்தியும் நிறைந்த இடம்', title: 'A Place of Peace and Devotion',
    text: 'நித்திய பூஜைகள், திருவிழாக்கள், அன்னதானம் மற்றும் சமூக சேவை.',
    checks: ['நித்திய பூஜைகள் மற்றும் திருவிழா அபிஷேகம்', 'அனைத்து பக்தர்களுக்கும் அன்னதானம்', 'அறங்காவலர்களால் ஆலயப் பராமரிப்பு', 'தினசரி பூஜைகள்'],
    // the main card's picture, then one for each highlight
    images: ['images/gallery-1.jpg', 'images/pooja-3.jpg', 'images/fund-annadhanam.jpg', 'images/fund-renovation.jpg', 'images/gallery-2.jpg'],
    button: 'மேலும் அறிய',
  },
  services: {
    kickerTa: 'சேவைகள்', kicker: 'Service', titleTa: 'நாங்கள் எவ்வாறு உதவுகிறோம்', title: 'How We Can Help', text: '',
    cards: [
      { titleTa: 'ஆலயம் பற்றி', title: 'About Temple', target: 'about', text: 'வழிபாடும் பாரம்பரியமும் ஊர் ஒற்றுமையும் இணையும் அமைதியான இடம்.' },
      { titleTa: 'தரிசனம் & பூஜைகள்', title: 'Darshan & Poojas', target: 'puja', text: 'தரிசன நேரமும் பூஜை நாட்காட்டியும் காணுங்கள்.' },
    ],
  },
  donors: {
    kickerTa: 'நன்கொடையாளர்கள்', kicker: 'Honouring our donors', titleTa: 'எங்கள் நன்கொடையாளர்களுக்கு நன்றி', title: 'Our Donors',
    text: 'ஆலயத்திற்கு ஆதரவளிக்கும் குடும்பங்களுக்கும் அன்பர்களுக்கும் நன்றி. அவர்களின் அனுமதியுடன் மட்டுமே பெயர்கள் காட்டப்படுகின்றன. தொகை ஒருபோதும் காட்டப்படாது.',
  },
  wishes: {
    kickerTa: 'வாழ்த்துகள்', kicker: 'Blessings & Wishes', titleTa: 'பிறந்தநாள் & திருமண நாள் வாழ்த்துகள்', title: 'Birthday & Anniversary Wishes',
    text: 'எங்கள் நன்கொடையாளர்களுக்கு இனிய பிறந்தநாள் மற்றும் திருமண நாள் வாழ்த்துகள். ஸ்ரீ ராஜ் லிங்கேஸ்வரர் அனைவருக்கும் அருள் புரிவாராக.',
  },
  trustees: {
    kickerTa: 'நிறுவனத் தலைவர்', kicker: 'Founder President', titleTa: 'எங்கள் நிறுவனத் தலைவர்', title: 'Our Founder President',
    text: 'நித்திய பூஜைகள், திருவிழாக்கள், அன்னதானம் முதல் ஆலயத் திருப்பணி வரை, பக்தியுடன் ஆலய அறக்கட்டளையை வழிநடத்துகிறார்.',
  },
  events: { kickerTa: 'நிகழ்வுகள்', kicker: 'Events', titleTa: 'இந்த மாத பூஜைகள் & நாட்காட்டி', title: "This Month's Poojas & Calendar", text: '' },
  puja: { kickerTa: 'பூஜை', kicker: 'Puja', titleTa: 'பூஜைகள் & படங்கள்', title: 'Poojas & Gallery', text: '' },
  help: {
    kickerTa: 'உதவும் வழிகள்', kicker: 'Ways we can help', titleTa: 'உங்கள் ஆதரவே எங்கள் பலம்', title: 'Your support is our blessing', text: '',
    phoneNote: 'நன்கொடை அல்லது பூஜை முன்பதிவுக்கு அழைக்கவும்', newsletterLabel: 'ஆலயச் செய்தி மடல் / விசாரணை',
  },
  notices: { ...NOTICE_DEFAULTS },
  news: { kickerTa: 'செய்திகள்', kicker: 'News', titleTa: 'செய்தித் தொகுப்பு', title: 'News Feed', text: '' },
  calendar: { titleTa: 'பூஜை நாட்காட்டி', title: 'Pooja Calendar', dailyNote: 'காலசந்தி காலை 6:00 · உச்சிக்காலம் பகல் 12:00 · சாயரட்சை மாலை 6:00' },
  contact: {
    titleTa: 'நன்கொடையாளர்களே, எங்களுடன் இணையுங்கள்', title: 'Donors, connect with us', button: 'ஆலயத்திற்கு அனுப்பு',
    festival: 'Maha Shivaratri', festivalWish: 'HAPPY', image: 'images/gallery-2.jpg',
  },
  rates: {
    titleTa: 'முன்பதிவு செய்யும் பூஜைகள்', title: 'Pooja Rates', note: '05-12-2026 நிலவரப்படி கட்டணம். தொகை ரூபாயில் (₹).',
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
    copyright: '© 2026 ஸ்ரீ ராஜ் லிங்கேஸ்வரர் ஆலயம்',
    socials: [
      { name: 'Facebook', short: 'f', url: '' }, { name: 'Instagram', short: 'ig', url: '' },
      { name: 'YouTube', short: 'yt', url: '' }, { name: 'WhatsApp', short: 'wa', url: '' },
    ],
  },
});
