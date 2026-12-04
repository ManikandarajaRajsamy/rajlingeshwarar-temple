import { SiteContent } from './models';

/** Starting wording of the public page. Everything here can be changed in Admin → Website → Page text. */
export const createSiteContent = (): SiteContent => ({
  about: {
    kickerTa: 'ஆலய வரலாறு', kicker: 'About the Temple', titleTa: 'அமைதியும் பக்தியும் நிறைந்த இடம்', title: 'A Place of Peace and Devotion',
    text: 'Daily poojas, festivals, annadhanam and community service.',
    checks: ['Daily poojas and festival abhishekam', 'Annadhanam for all devotees', 'Care of the temple by the community', 'Open to everyone'],
    images: ['images/gallery-1.jpg', 'images/gallery-2.jpg', 'images/temple-front.jpg'],
    button: 'Learn More',
  },
  services: {
    kickerTa: 'சேவைகள்', kicker: 'Service', titleTa: 'நாங்கள் எவ்வாறு உதவுகிறோம்', title: 'How We Can Help', text: '',
    cards: [
      { titleTa: 'ஆலயம் பற்றி', title: 'About Temple', target: 'about', text: 'A peaceful place where Hindu worship, tradition and community come together.' },
      { titleTa: 'எங்கள் அர்ச்சகர்கள்', title: 'Our Pandit', target: 'events', highlight: true, text: 'Experienced priests perform daily poojas, abhishekam and festival rituals.' },
      { titleTa: 'தரிசனம் & பூஜைகள்', title: 'Darshan & Poojas', target: 'events', text: 'See darshan timings and the pooja calendar.' },
    ],
  },
  donors: {
    kickerTa: 'நன்கொடையாளர்கள்', kicker: 'Honouring our donors', titleTa: 'எங்கள் நன்கொடையாளர்களுக்கு நன்றி', title: 'Our Donors',
    text: 'Thank you to the families and individuals who support the temple. Names are shown only with their permission. Amounts are never shown.',
  },
  trustees: {
    kickerTa: 'நிறுவனத் தலைவர்', kicker: 'Founder President', titleTa: 'எங்கள் நிறுவனத் தலைவர்', title: 'Our Founder President',
    text: 'Guiding the temple trust with devotion — from the daily poojas and festivals to annadhanam and the renovation of the temple.',
  },
  events: { kickerTa: 'நிகழ்வுகள்', kicker: 'Events', titleTa: 'இந்த மாத பூஜைகள் & நாட்காட்டி', title: "This Month's Poojas & Calendar", text: '' },
  puja: { kickerTa: 'பூஜை படங்கள்', kicker: 'Gallery', titleTa: 'பூஜை', title: 'Puja', text: '' },
  help: {
    kickerTa: 'உதவும் வழிகள்', kicker: 'Ways we can help', titleTa: 'உதவ தயாராக இருக்கிறோம்', title: 'Ready to Help', text: '',
    phoneNote: 'Call the temple office', newsletterLabel: 'Temple newsletter / enquiry',
  },
  news: { kickerTa: 'செய்திகள்', kicker: 'News', titleTa: 'செய்தித் தொகுப்பு', title: 'News Feed', text: '' },
  calendar: { titleTa: 'பூஜை நாட்காட்டி', title: 'Pooja Calendar', dailyNote: 'Kalasanthi 6:00 AM · Uchikala 12:00 PM · Sayaratchai 6:00 PM' },
  contact: {
    titleTa: 'எங்களுடன் இணையுங்கள்', title: 'Connect with us', button: 'Connect with us',
    festival: 'Maha Shivaratri', festivalWish: 'HAPPY', image: 'images/gallery-2.jpg',
  },
  footer: {
    copyright: '© 2026 Sri Raj Lingeshwarar Aalayam',
    socials: [
      { name: 'Facebook', short: 'f', url: '' }, { name: 'Instagram', short: 'ig', url: '' },
      { name: 'YouTube', short: 'yt', url: '' }, { name: 'WhatsApp', short: 'wa', url: '' },
    ],
  },
});
