/** Two entries are the same donor when the mobile number matches, or both the donor name and the head's name do. The server applies the same rule. */
import type { Family } from './models';

type Named = Pick<Family, 'name' | 'member' | 'mobile'>;
export const mobileKey = (mobile?: string) => (mobile ?? '').replace(/\D/g, '').slice(-10);
export const nameKey = (f: Named) => [f.name, f.member || f.name].map(n => (n ?? '').replace(/\s+/g, ' ').trim().toLowerCase()).join('|');

export function sameDonor(a: Named, b: Named): boolean {
  const mobile = mobileKey(a.mobile);
  return (!!mobile && mobile === mobileKey(b.mobile)) || nameKey(a) === nameKey(b);
}
