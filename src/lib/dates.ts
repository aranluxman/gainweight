import type { DateKey } from './types';

const pad = (n: number) => String(n).padStart(2, '0');

export function toKey(d: Date): DateKey {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/** Parse a DateKey as local midnight (avoids the UTC shift of new Date('YYYY-MM-DD')). */
export function fromKey(key: DateKey): Date {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, m - 1, d);
}

export function addDays(key: DateKey, n: number): DateKey {
  const d = fromKey(key);
  d.setDate(d.getDate() + n);
  return toKey(d);
}

/** Whole days from a to b (b - a). DST-safe because both are local midnights rounded. */
export function daysBetween(a: DateKey, b: DateKey): number {
  return Math.round((fromKey(b).getTime() - fromKey(a).getTime()) / 86_400_000);
}

/** Monday of the week containing key. */
export function weekStart(key: DateKey): DateKey {
  const day = fromKey(key).getDay(); // 0 Sun .. 6 Sat
  const offset = day === 0 ? -6 : 1 - day;
  return addDays(key, offset);
}

export function weekDays(mondayKey: DateKey): DateKey[] {
  return Array.from({ length: 7 }, (_, i) => addDays(mondayKey, i));
}

export function todayKey(): DateKey {
  return toKey(new Date());
}

export function formatLong(key: DateKey): string {
  return fromKey(key).toLocaleDateString('en-CA', { weekday: 'long', month: 'short', day: 'numeric' });
}

/** With the year, for dates that can be a long time ago. */
export function formatFull(key: DateKey): string {
  return fromKey(key).toLocaleDateString('en-CA', { month: 'short', day: 'numeric', year: 'numeric' });
}

export function formatShort(key: DateKey): string {
  return fromKey(key).toLocaleDateString('en-CA', { month: 'short', day: 'numeric' });
}
