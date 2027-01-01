/** The sections of the home page under the banner, in their original order. `menu` is the label in the top menu. */
export const SECTIONS: readonly { id: string; label: string; menu?: string }[] = [
  { id: 'notices', label: 'News & Wishes list' },
  { id: 'trustees', label: 'Founder president' },
  { id: 'about', label: 'About the temple', menu: 'ஆலயம்' },
  { id: 'puja', label: 'Pooja rates and gallery', menu: 'பூஜை' },
  { id: 'donors', label: 'Donors', menu: 'நன்கொடையாளர்' },
  { id: 'wishes', label: 'Wishes' },
  { id: 'events', label: 'Events', menu: 'நிகழ்வுகள்' },
  { id: 'news', label: 'News', menu: 'செய்திகள்' },
  { id: 'contact', label: 'Connect with us', menu: 'தொடர்பு' },
];

/** The saved order; a section it does not name (added later) keeps its place at the end. */
export function sectionOrder(saved?: string[]): string[] {
  const all = SECTIONS.map(s => s.id);
  const known = [...new Set((saved ?? []).filter(id => all.includes(id)))];
  // an order saved while the founder and the temple's story were one section keeps the founder just above it
  if (known.includes('about') && !known.includes('trustees')) known.splice(known.indexOf('about'), 0, 'trustees');
  // and one saved while the list was fixed under the banner keeps it there
  if (known.length && !known.includes('notices')) known.unshift('notices');
  return [...known, ...all.filter(id => !known.includes(id))];
}
