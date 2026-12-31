import { AppState } from './models';

/**
 * Small IndexedDB layer (no library). Every list in AppState has its own object store,
 * one record per item, keyed by its position so the order is kept.
 * Everything else (settings, texts, counters) lives in the "meta" store.
 */
export const DB_NAME = 'templeDB';
const DB_VERSION = 1; // raise this when adding a store to LISTS
const META = 'meta';
const LISTS = [
  'hero', 'events', 'funds', 'donations', 'expenses', 'families',
  'trustees', 'gallery', 'news', 'enquiries', 'newsletter', 'audit',
] as const;

const isList = (key: string): boolean => (LISTS as readonly string[]).includes(key);

export function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      for (const name of [META, ...LISTS]) {
        if (!req.result.objectStoreNames.contains(name)) req.result.createObjectStore(name);
      }
    };
    req.onsuccess = () => {
      // let a newer version of the app (in another tab) upgrade the database
      req.result.onversionchange = () => req.result.close();
      resolve(req.result);
    };
    req.onerror = () => reject(req.error);
    req.onblocked = () => reject(new Error('Database is blocked by another tab'));
  });
}

function done(tx: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error);
  });
}

/** Reads the whole state, or null when the database is still empty. */
export async function readState(db: IDBDatabase): Promise<AppState | null> {
  const tx = db.transaction([META, ...LISTS], 'readonly');
  const metaKeys = tx.objectStore(META).getAllKeys();
  const metaValues = tx.objectStore(META).getAll();
  const lists = LISTS.map(name => [name, tx.objectStore(name).getAll()] as const);
  await done(tx);
  if (!metaKeys.result.length) return null;
  const state: Record<string, unknown> = {};
  metaKeys.result.forEach((key, i) => (state[String(key)] = metaValues.result[i]));
  for (const [name, req] of lists) state[name] = req.result;
  return state as unknown as AppState;
}

/** Writes, in one transaction, only the parts that differ from what was last saved. */
export async function writeState(db: IDBDatabase, state: AppState, previous: AppState | null): Promise<void> {
  const changed = (Object.keys(state) as (keyof AppState)[]).filter(k => !previous || state[k] !== previous[k]);
  if (!changed.length) return;
  const stores = [...new Set(changed.map(k => (isList(k) ? k : META)))];
  const tx = db.transaction(stores, 'readwrite');
  const finished = done(tx);
  for (const key of changed) {
    if (isList(key)) {
      const store = tx.objectStore(key);
      store.clear();
      (state[key] as unknown[]).forEach((item, i) => store.put(item, i));
    } else {
      tx.objectStore(META).put(state[key], key);
    }
  }
  await finished;
}
