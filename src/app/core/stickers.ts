/** Pictures of the deities a visitor can send as a comment. The credits for each are in credits.json. */
/** src moves (a GIF made from the painting); still is the painting itself, for small icons and for readers who turn motion off. */
export interface Sticker { id: string; name: string; src: string; still: string; }
export interface God { key: string; name: string; stickers: Sticker[]; }

const god = (key: string, name: string, files: string[]): God =>
  ({ key, name, stickers: files.map((file, i) => ({ id: `${key}-${i + 1}`, name, src: `images/gods/${key}-${i + 1}.gif?v=2`, still: `images/${file}` })) });
const own = (key: string, count: number): string[] => Array.from({ length: count }, (_, i) => `gods/${key}-${i + 1}.jpg`);

export const GODS: God[] = [
  god('sivan', 'சிவன்', [...own('sivan', 3), 'pooja-3.jpg']),
  god('vinayagar', 'விநாயகர்', own('vinayagar', 3)),
  god('murugan', 'முருகன்', own('murugan', 3)),
  god('amman', 'அம்மன்', own('amman', 3)),
  god('perumal', 'பெருமாள்', own('perumal', 2)),
];

// a picture travels as a short code in the comment's own text
const ALL = new Map(GODS.flatMap(g => g.stickers).map(s => [s.id, s]));
export const stickerText = (s: Sticker): string => `[sticker:${s.id}]`;
export const stickerOf = (body: string): Sticker | undefined => ALL.get(/^\[sticker:([a-z]+-\d+)\]$/.exec(body)?.[1] ?? '');
