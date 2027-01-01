/**
 * Progress photos. They live in this browser's own database and nowhere else: nothing here talks to
 * Supabase or the AI, on purpose. People photograph their bodies, and some of them are under 18.
 */
import type { DateKey } from './types';
import { addDays, daysBetween, fromKey } from './dates';
import { uid } from './id';

export interface Look {
  id: string;
  /** Whose it is, for two people sharing a device */
  user: string;
  date: DateKey;
  /** Keeps photos from one day in the order they were taken */
  added: number;
  blob: Blob;
}

/** Long enough for a change you can see. */
export const PHOTO_EVERY = 28;

export const byDate = (a: Pick<Look, 'date' | 'added'>, b: Pick<Look, 'date' | 'added'>) => (a.date === b.date ? a.added - b.added : a.date < b.date ? -1 : 1);

/** When the next photo makes sense, or null before the first one. */
export function nextPhoto(looks: Pick<Look, 'date'>[]): DateKey | null {
  const last = looks.map((l) => l.date).sort().at(-1);
  return last ? addDays(last, PHOTO_EVERY) : null;
}

const many = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;

/** The time between two dates the way people say it: "5 days", "6 weeks", "6 months", "1 year". */
export function timeBetween(a: DateKey, b: DateKey): string {
  const [from, to] = a < b ? [a, b] : [b, a];
  const days = daysBetween(from, to);
  if (days < 14) return many(days, 'day');
  const [x, y] = [fromKey(from), fromKey(to)];
  const months = (y.getFullYear() - x.getFullYear()) * 12 + y.getMonth() - x.getMonth() - (y.getDate() < x.getDate() ? 1 : 0);
  if (months < 2) return many(Math.round(days / 7), 'week');
  return months % 12 === 0 || months >= 24 ? many(Math.floor(months / 12), 'year') : many(months, 'month');
}

/* ---------- The database on this device ---------- */

const STORE = 'looks';
const done = <T>(r: IDBRequest<T>) =>
  new Promise<T>((resolve, reject) => {
    r.onsuccess = () => resolve(r.result);
    r.onerror = () => reject(r.error);
  });

/** Runs one job on the photos, and only counts as done once it's really written. */
async function run<T>(mode: IDBTransactionMode, job: (s: IDBObjectStore) => Promise<T>): Promise<T> {
  const open = indexedDB.open('fuelframe-photos', 1);
  open.onupgradeneeded = () => open.result.createObjectStore(STORE, { keyPath: 'id' }).createIndex('user', 'user');
  const db = await done(open);
  try {
    const tx = db.transaction(STORE, mode);
    const written = new Promise<void>((resolve, reject) => {
      tx.oncomplete = () => resolve();
      tx.onabort = tx.onerror = () => reject(tx.error);
    });
    const [out] = await Promise.all([job(tx.objectStore(STORE)), written]);
    return out;
  } finally {
    db.close();
  }
}

export const listLooks = (user: string): Promise<Look[]> => run('readonly', async (s) => ((await done(s.index('user').getAll(user))) as Look[]).sort(byDate));

export async function putLook(look: Look): Promise<void> {
  await run('readwrite', (s) => done(s.put(look)));
  // Asks the browser not to clear this when the device runs low on space.
  void navigator.storage?.persist?.().catch(() => {});
}

/** From the shrunk copy, which has no location in it. */
export async function newLook(user: string, date: DateKey, dataUrl: string): Promise<Look> {
  return { id: uid(), user, date, added: Date.now(), blob: await (await fetch(dataUrl)).blob() };
}

export const removeLook = (id: string): Promise<unknown> => run('readwrite', (s) => done(s.delete(id)));

export const clearLooks = (user: string): Promise<unknown> =>
  run('readwrite', async (s) => {
    for (const id of await done(s.index('user').getAllKeys(user))) s.delete(id);
  });

/** Phones offer "Save Image" in their share menu. Computers just download. False if they closed the menu. */
export async function saveCopies(looks: Look[]): Promise<'shared' | 'downloaded' | false> {
  const files = looks.map((l, i) => new File([l.blob], `progress-${l.date}${looks.some((x, j) => j < i && x.date === l.date) ? `-${i + 1}` : ''}.jpg`, { type: 'image/jpeg' }));
  if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files })) {
    try {
      await navigator.share({ files });
      return 'shared';
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') return false;
      throw err;
    }
  }
  for (const f of files) {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(f);
    a.download = f.name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 10_000);
  }
  return 'downloaded';
}
