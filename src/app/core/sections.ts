/** The sections of the home page under the banner, in their original order. `menu` is the label in the top menu. */
export const SECTIONS: readonly { id: string; label: string; menu?: string }[] = [
  { id: 'notices', label: 'News & Wishes list' },
  { id: 'trustees', label: 'Founder president' },
  { id: 'about', label: 'About the temple', menu: 'About' },
  { id: 'puja', label: 'Pooja rates and gallery', menu: 'Puja' },
  { id: 'donors', label: 'Donors', menu: 'Donors' },
  { id: 'wishes', label: 'Wishes' },
  { id: 'events', label: 'Events', menu: 'Events' },
  { id: 'news', label: 'News', menu: 'News' },
  { id: 'contact', label: 'Connect with us', menu: 'Contact' },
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
