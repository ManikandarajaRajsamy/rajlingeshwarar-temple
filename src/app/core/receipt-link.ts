import { Donation } from './models';
import { parsePhone, waDigits } from './phone';

/**
 * Without a server, a receipt travels inside its own link, so the donor can open it on any phone.
 * Anyone with the link sees it. The downloaded PDF asks for the donor's mobile number; to keep the link
 * short the number rides along, only scrambled, so it guards a forwarded file and not a forwarded link.
 */
export function receiptLink(lines: Donation[], fundName: (id: string) => string, mobile: string): string {
  // a server keeps the receipt: the link carries only its signed code
  if (lines[0]?.linkToken) return `${location.origin}${location.pathname}#/r/s/${lines[0].linkToken}`;
  // the password is the number without its country code
  const password = waDigits(mobile).slice(parsePhone(mobile).country.dial.replace(/\D/g, '').length);
  const bytes = new TextEncoder().encode([BigInt(`1${password}`).toString(36), pack(lines, fundName)].join(GAP));
  const text = btoa(Array.from(bytes, b => String.fromCharCode(b)).join('')).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  return `${location.origin}${location.pathname}#/r/${text}`;
}

/** The receipt held in a link and the password for its PDF; no lines when the link is incomplete. */
export function readReceipt(link: string): { lines: Donation[]; password: string } {
  try {
    const bytes = Uint8Array.from(atob(link.replace(/-/g, '+').replace(/_/g, '/')), ch => ch.charCodeAt(0));
    const [code, ...rest] = new TextDecoder().decode(bytes).split(GAP);
    const password = [...code].reduce((n, ch) => n * 36n + BigInt(parseInt(ch, 36)), 0n).toString().slice(1);
    const lines = password ? unpack(rest.join(GAP)) : [];
    return { lines, password };
  } catch { return { lines: [], password: '' }; }
}

// ---- packing: the link is kept short by leaving out whatever can be worked out again ----
const GAP = '\u001f';
/** The temple's standing funds travel as one digit; a fund added later travels by name. */
const FUNDS = ['General', 'Annadhanam', 'Renovation', 'Pooja bookings', 'Event bookings'];
const SOURCES: Donation['source'][] = ['manual', 'pooja', 'web', 'seed'];
/**
 * Wording that turns up in most receipts travels as one character.
 * Links already sent depend on the order: only ever add to the end (30 entries at most).
 */
const PHRASES = [' Family', ' Pooja', ' pooja', 'Amavasai Pooja · Sri Prathyangira Homam · Annadhanam Abhishekam (together)', 'Pradosham Pooja', 'Annadhanam',
  'Panchami Pooja Abhishekam', 'Varahi Amman Abhishekam', 'Theipirai Ashtami Bhairava Pooja', 'Sankatahara Chaturthi Vinayagar Pooja', 'Monthly Karthigai Pooja for Murugan',
  'Wedding Anniversary Pooja', 'Birthday Pooja', 'Abhishekam', 'Special Pooja'];
const LONGEST_FIRST = PHRASES.map((text, i) => [text, String.fromCharCode(i + 1)]).sort((a, b) => b[0].length - a[0].length);
const squeeze = (v: string) => LONGEST_FIRST.reduce((out, [text, mark]) => out.split(text).join(mark), v);
const expand = (v: string) => v.replace(/[\u0001-\u001e]/g, mark => PHRASES[mark.charCodeAt(0) - 1] ?? '');

/** A date as days since 2020, in base 36: three characters. */
const DAY = 86_400_000, START = Date.UTC(2020, 0, 1);
const shortDay = (iso: string) => ((Date.parse(iso) - START) / DAY).toString(36);
const longDay = (v: string) => /^[0-9a-z]{1,4}$/.test(v) ? new Date(START + parseInt(v, 36) * DAY).toISOString().slice(0, 10) : '';

function pack(lines: Donation[], fundName: (id: string) => string): string {
  const r = lines[0];
  // "RC-2026-0016" dated 2026 travels as "0016"
  const no = (r.receiptNo ?? '').replace(`RC-${r.date.slice(0, 4)}-`, '~');
  return [
    no, shortDay(r.date), squeeze(r.donorName), r.family === r.donorName ? '=' : squeeze(r.family),
    r.method === 'Cash' ? '' : r.method, r.reference === '—' ? '' : r.reference, SOURCES.indexOf(r.source) || '', r.eventId ? 1 : '',
    ...lines.flatMap(l => {
      const name = fundName(l.fundId), at = FUNDS.indexOf(name);
      return [at < 0 ? name : at, l.amount.toString(36), squeeze(l.pooja ?? ''), l.poojaDate ? shortDay(l.poojaDate) : ''];
    }),
  ].join(GAP);
}

function unpack(packed: string): Donation[] {
  const [no, day, donor, family, method, reference, source, event, ...items] = packed.split(GAP);
  const date = longDay(day ?? '');
  if (!date || !items.length || items.length % 4) return [];
  const donorName = expand(donor);
  return Array.from({ length: items.length / 4 }, (_, n): Donation => {
    const [fund, amount, pooja, poojaDay] = items.slice(n * 4, n * 4 + 4);
    return {
      id: `l${n}`, receiptNo: no.replace('~', `RC-${date.slice(0, 4)}-`), date, donorName, family: family === '=' ? donorName : expand(family), mobile: '', fundId: '',
      fundName: /^\d$/.test(fund) ? FUNDS[+fund] : fund, amount: parseInt(amount, 36), method: (method || 'Cash') as Donation['method'],
      reference: reference || '—', status: 'Registered', source: SOURCES[+source] ?? 'manual', ...(event ? { eventId: 'link' } : {}),
      ...(pooja ? { pooja: expand(pooja) } : {}), ...(poojaDay ? { poojaDate: longDay(poojaDay) } : {}),
    };
  });
}
