import { Donation, TempleProfile } from './models';

/** Sent with the receipt link on WhatsApp, in Tamil and English. *Stars* show as bold there; no emojis. */
export function receiptMessage(d: Donation, total: number, temple: TempleProfile, link: string, mobile: string): string {
  const ending = mobile.replace(/\D/g, '').slice(-4);
  const purpose = d.eventId || d.source === 'pooja'
    ? { ta: 'பூஜை முன்பதிவு', en: d.eventId ? d.pooja : 'Pooja booking' }
    : { ta: 'நன்கொடை', en: 'Donation' };
  const date = new Date(`${d.date}T00:00:00`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
  return [
    `*${temple.nameTa}*\nஓம் நமசிவாய`,
    `மதிப்பிற்குரிய *${d.donorName}* அவர்களுக்கு,\nபணிவான வணக்கம். தாங்கள் பக்தியுடன் வழங்கிய காணிக்கையை நன்றியுடன் பெற்றுக்கொண்டோம்.`,
    `Respected *${d.donorName}*,\nWith humble greetings, we gratefully acknowledge the offering you have made with devotion.`,
    `*ரசீது விவரம் / Receipt details*\nரசீது எண் / Receipt no: ${d.receiptNo}\nதொகை / Amount: *₹${total.toLocaleString('en-IN')}*\nவிவரம் / Towards: ${purpose.ta} / ${purpose.en}\nதேதி / Date: ${date}`,
    `*ரசீதைப் பதிவிறக்க / Download your receipt*`,
    link,
    `கோப்பைத் திறக்க, தங்களின் பதிவு செய்த கைபேசி எண்ணை உள்ளிடவும் (${ending} என முடியும் எண்).\nTo open the file, kindly enter your registered mobile number (ending ${ending}), without the country code.`,
    `ஸ்ரீ ராஜ் லிங்கேஸ்வரர் அருள் தங்களுக்கும் தங்கள் குடும்பத்திற்கும் என்றும் நிறைந்திருக்கட்டும்.\nMay Lord Raj Lingeshwarar bless you and your family always.`,
    `பணிவன்புடன் / With humble regards,\n${temple.nameEn}`,
  ].join('\n\n');
}
