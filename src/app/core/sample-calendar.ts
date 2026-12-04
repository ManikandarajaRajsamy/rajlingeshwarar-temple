import { PoojaEvent } from './models';
import { SEED_POOJAS } from './temple-seed';

const ROUTINE = 'Friday Ambal Abhishekam';

/** Turns the temple calendar seed (2026–2027 pooja schedule with panchangam notes) into events. */
export const createCalendarEvents = (_today = new Date(), sponsors: string[] = []): PoojaEvent[] => {
  let turn = 0;
  // Most special days have one sponsor; every third one is shared by two (DEMO).
  const sponsorsFor = (n: number): string[] => {
    const first = sponsors[n % sponsors.length];
    return n % 3 === 2 && sponsors.length > 1 ? [first, sponsors[(n + 1) % sponsors.length]] : [first];
  };
  return SEED_POOJAS.map(([date, title, titleTa, type, time, panchang], i) => {
    const special = title !== ROUTINE;
    return {
      id: `c${i + 1}`,
      // The type already says "Festival Pooja", so the title keeps only the festival name.
      title: title.replace(/^Festival Pooja - /, ''),
      titleTa: titleTa.replace(/^பண்டிகை பூஜை - /, ''),
      time,
      ...(panchang ? { panchang } : {}),
      date,
      type,
      status: 'Published' as const,
      description: `Starts ${time}.${panchang ? ` ${panchang}.` : ''}`,
      special,
      ...(special && sponsors.length ? { sponsorIds: sponsorsFor(turn++) } : {}),
    };
  });
};
