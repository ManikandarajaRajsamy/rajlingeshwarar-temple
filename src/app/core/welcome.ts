import { Family, NewsArticle } from './models';
import { ta } from './tamil';
import { offsetIso, todayIso } from './utils';

/** Used when the family has no photo of its own. */
const WELCOME_PICTURE = 'images/welcome.jpg';
/** A new family is welcomed with a news article of its own. It stays in News and is left out of the notice list. */
export const welcomeId = (familyId: string) => `welcome-${familyId}`;
export const isWelcome = (articleId: string) => articleId.startsWith('welcome-');

/**
 * Only a family on the honour board is named in public, so the article is written when a new family is saved with it on,
 * or when it is switched on within a month of registering.
 */
export function wantsWelcome(f: Family, before: Family | undefined): boolean {
  if (f.kind !== 'Family' || !f.consent) return false;
  return !before || (!before.consent && !!f.registeredOn && f.registeredOn >= offsetIso(-30));
}

export function welcomeArticle(f: Family): NewsArticle {
  const name = f.nameTa || f.name, place = f.placeTa || f.place;
  const body = [
    `ஸ்ரீ ராஜ் மீனாம்பிகை உடனுறை ஸ்ரீ ராஜ் லிங்கேஸ்வரர் ஆலயக் குடும்பத்தில் ${name} இணைந்துள்ளதை ஆலய நிர்வாகம் மிகுந்த மகிழ்ச்சியுடன் தெரிவித்துக்கொள்கிறது.`,
    `${place ? `${place} ஊரைச் சேர்ந்த இக்குடும்பத்தினர்` : 'இக்குடும்பத்தினர்'} ஆலயத்துடன் இணைந்திருப்பது ஆலயத்திற்கும் அன்பர்களுக்கும் பெருமை சேர்க்கிறது.`,
    memberList(f),
    'ஆலயத்தில் நடைபெறும் நித்திய பூஜைகள், அபிஷேகங்கள், அன்னதானம் மற்றும் திருவிழாக்கள் அன்பர்களின் ஆதரவினாலேயே சிறப்பாக நடைபெறுகின்றன. இக்குடும்பத்தினரின் வருகை ஆலயப் பணிகளுக்கு மேலும் வலு சேர்க்கிறது. குடும்பத்தினர் அனைவரையும் ஆலயக் குடும்பத்தின் சார்பாக அன்புடன் வரவேற்கிறோம்.',
    'ஆலய நிகழ்வுகள், பூஜை விவரங்கள் மற்றும் செய்திகளை ஆலய இணையதளத்தில் அறிந்துகொள்ளலாம்.',
    'ஸ்ரீ ராஜ் லிங்கேஸ்வரர் அருளால் இக்குடும்பத்தினர் அனைவரும் உடல்நலம், மனநிறைவு, கல்வி, தொழில் என அனைத்திலும் சிறந்து, நீண்ட ஆயுளுடன் வளமாக வாழ ஆலயத்தின் சார்பாக மனதார வாழ்த்துகிறோம்.',
  ].filter(Boolean).join('\n\n');
  return {
    id: welcomeId(f.id), category: 'Temple News', date: todayIso(), author: 'ஆலய நிர்வாகம்',
    title: `ஆலயக் குடும்பத்தில் புதிய வரவு: ${name}`, body, image: f.photo || f.headPhoto || WELCOME_PICTURE,
    // the family's own position for its photo is the starting point; it can be moved again on the article
    ...(f.photo ? f.focus && { focus: f.focus } : f.headPhoto && f.headFocus && { focus: f.headFocus }),
  };
}

/** Everyone in the family, the head first. The head may also be one of the saved members, so is not named twice. */
function memberList(f: Family): string {
  const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();
  const head = f.member && !same(f.member, f.name) ? f.memberTa || f.member : '';
  const others = (f.people ?? []).filter(p => p.name.trim() && !(head && same(p.name, f.member)))
    .map(p => `• ${p.nameTa || p.name}${p.relation ? ` (${ta(p.relation.trim())})` : ''}`);
  const all = [head && `• ${head} (குடும்பத் தலைவர்)`, ...others].filter(Boolean);
  return all.length ? ['குடும்ப உறுப்பினர்கள்:', ...all].join('\n') : '';
}

/**
 * Follows a change to the family: only when something the article says has changed, so wording edited by hand under News
 * survives other changes to the record. Returns nothing when there is nothing to change.
 */
export function refreshedArticle(article: NewsArticle, before: Family, after: Family): NewsArticle | undefined {
  const was = welcomeArticle(before), now = welcomeArticle(after);
  const words = was.title !== now.title || was.body !== now.body, picture = was.image !== now.image;
  if (!words && !picture) return undefined;
  return { ...article, ...(words && { title: now.title, body: now.body }), ...(picture && { image: now.image, focus: now.focus }), updated: todayIso() };
}
