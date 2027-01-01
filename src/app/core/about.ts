import { Focus, SiteContent } from './models';
import { createSiteContent } from './site-defaults';

/** What the site was first set up with: three pictures that went round the cards, whatever each card said. */
const OLD_PICTURES = ['images/gallery-1.jpg', 'images/gallery-2.jpg', 'images/temple-front.jpg'];

/**
 * The "About the temple" pictures: the first is the main card's, then one for each highlight, in the same order.
 * Content still holding the first set-up shows the matching pictures instead.
 */
export function aboutPictures(about: SiteContent['about']): string[] {
  const defaults = createSiteContent().about;
  const untouched = about.images.join() === OLD_PICTURES.join() && about.checks.join() === defaults.checks.join();
  const images = untouched ? defaults.images : about.images;
  return [images[0] ?? '', ...about.checks.map((_, i) => images[i + 1] ?? '')];
}

/** Where the supplied pictures are best cut, until someone drags them. */
const SUPPLIED: Record<string, Partial<Focus>> = {
  'images/pooja-3.jpg': { y: 62 }, 'images/fund-annadhanam.jpg': { y: 82 }, 'images/fund-renovation.jpg': { y: 35 },
};

/** The part of each picture that shows, in the order of `aboutPictures`. */
export function aboutFocus(about: SiteContent['about']): Focus[] {
  return aboutPictures(about).map((src, i) => about.focus?.[i] ?? { x: 50, y: 50, zoom: 1, ...SUPPLIED[src] });
}
