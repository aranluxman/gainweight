/** Strength tests: the most you can do in one go, by date. Kept inside each day's log, so they sync like food does. */
import type { DateKey, DayLog } from './types';

export const LIFTS = [
  { id: 'pushups', name: 'Push-ups', max: 1000 },
  { id: 'pullups', name: 'Pull-ups', max: 300 },
  { id: 'plank', name: 'Plank', max: 6 * 3600 },
] as const;
export type LiftId = (typeof LIFTS)[number]['id'];
/** Reps, or seconds for the plank */
export type Strength = Partial<Record<LiftId, number>>;

export interface Result {
  date: DateKey;
  value: number;
}

/** Every result for one exercise, oldest first. */
export function results(days: Record<DateKey, DayLog>, id: LiftId): Result[] {
  return Object.entries(days)
    .flatMap(([date, d]) => {
      const value = d.strength?.[id];
      return typeof value === 'number' ? [{ date, value }] : [];
    })
    .sort((a, b) => (a.date < b.date ? -1 : 1));
}

/** "32", or "5:00" for a plank */
export const showResult = (id: LiftId, value: number) => (id === 'plank' ? `${Math.floor(value / 60)}:${String(value % 60).padStart(2, '0')}` : value.toLocaleString('en-CA'));

export const showChange = (id: LiftId, change: number) => (change ? `${change > 0 ? '+' : '−'}${showResult(id, Math.abs(change))}` : 'Same');

/** A typed number, or null if it's empty or can't be right. */
export function readResult(id: LiftId, typed: string, minutes = ''): number | null {
  if (!typed.trim() && !minutes.trim()) return null;
  const n = Number(typed || 0) + Number(minutes || 0) * 60;
  return Number.isInteger(n) && n >= 0 && n <= LIFTS.find((l) => l.id === id)!.max && !(id === 'plank' && n === 0) ? n : null;
}
