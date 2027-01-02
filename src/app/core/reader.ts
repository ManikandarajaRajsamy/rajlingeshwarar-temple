import { api } from './api';

/** A random id kept in this browser. It says nothing about who is using it. */
export function readerId(): { id: string; kept: boolean } {
  const key = 'temple-reader';
  try {
    let id = localStorage.getItem(key);
    if (!id) localStorage.setItem(key, id = crypto.randomUUID());
    return { id, kept: true };
  } catch { return { id: crypto.randomUUID(), kept: false }; /* storage blocked: remembered for this page only */ }
}

export function storedName(): string { try { return localStorage.getItem('temple-name') ?? ''; } catch { return ''; } }
export function keepName(name: string): void { try { localStorage.setItem('temple-name', name); } catch { /* for this visit only */ } }

/** A name handed out by the server, as against one the visitor typed. */
export const isReadyName = (name: string) => /^அன்பர்\s*\d+$/.test(name);

/** Asks the server for this browser's numbered name, and counts the visit when it is one. */
export async function askName(id: string, visit: boolean): Promise<string> {
  return (await api<{ name: string }>('POST', '/public/reader', { reader: id, visit })).name;
}
