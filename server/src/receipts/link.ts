import { createHmac, timingSafeEqual } from 'node:crypto';
import { config } from '../config';

const sign = (receiptNo: string) => createHmac('sha256', config().jwtSecret).update(`receipt:${receiptNo}`).digest('base64url').slice(0, 20);

/** The short code in a donor's receipt link. */
export const linkToken = (receiptNo: string): string => `${Buffer.from(receiptNo).toString('base64url')}.${sign(receiptNo)}`;

export function readLinkToken(token: string): string | null {
  const [body, seal, extra] = token.split('.');
  if (!body || !seal || extra !== undefined || token.length > 200) return null;
  const receiptNo = Buffer.from(body, 'base64url').toString();
  const expected = sign(receiptNo);
  return seal.length === expected.length && timingSafeEqual(Buffer.from(seal), Buffer.from(expected)) ? receiptNo : null;
}
