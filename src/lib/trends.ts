/** Any number the app knows about you, day by day. */
import type { AppData, DateKey } from './types';
import { addDays } from './dates';
import { MICROS } from './nutrients';
import { trackerDay } from './trackers';

export interface Metric {
  id: string;
  name: string;
  /** Averages for things you do daily, a total for training. */
  sum?: boolean;
}
export const METRICS: Metric[] = [
  { id: 'calories', name: 'Calories' },
  { id: 'protein', name: 'Protein' },
  { id: 'carbs', name: 'Carbs' },
  { id: 'fat', name: 'Fat' },
  { id: 'training', name: 'Training', sum: true },
  { id: 'burned', name: 'Burned', sum: true },
  { id: 'vitamins', name: 'All vitamins' },
  { id: 'meals', name: 'Meals' },
  ...MICROS.map(({ id, name }) => ({ id, name })),
];

export interface TrendDay {
  date: DateKey;
  value: number;
  /** Null when there is nothing to reach, like minutes of training */
  goal: number | null;
  hit: boolean;
  /** Something was logged, so a 0 is a real 0. */
  logged: boolean;
}
export interface Trend {
  days: TrendDay[];
  unit: string;
  sum: boolean;
  /** Daily average, or the total for training. Null with nothing logged. */
  figure: number | null;
  /** Against the same number of days before. Null when those are too empty to compare with. */
  change: number | null;
  hits: number;
  /** Days that count: logged, and finished */
  counted: number;
}

type Data = Pick<AppData, 'days' | 'settings'>;

function dayOf(id: string, { days, settings }: Data, date: DateKey): TrendDay & { unit: string } {
  const day = days[date];
  const logged = !!day && (day.food.length > 0 || !!day.activities?.length || (id === 'meals' && Object.values(day.checks).some(Boolean)));
  if (id === 'training' || id === 'burned') {
    const value = (day?.activities ?? []).reduce((n, a) => n + (id === 'training' ? a.minutes : a.calories), 0);
    return { date, value, goal: null, hit: value > 0, logged, unit: id === 'training' ? 'min' : 'cal' };
  }
  const { value, goal, hit, unit } = trackerDay(id, day, settings);
  return { date, value, goal, hit: logged && hit, logged: logged && (id === 'meals' || !!day?.food.length), unit };
}

/** The last `n` days up to today. Today is still going, so it stays out of the average unless it's all there is. */
export function trend(id: string, data: Data, today: DateKey, n: number): Trend {
  const sum = !!METRICS.find((m) => m.id === id)?.sum;
  const span = (end: DateKey) => Array.from({ length: n }, (_, i) => dayOf(id, data, addDays(end, i - n + 1)));
  const days = span(today);
  const figureOf = (list: TrendDay[]) => (list.length ? list.reduce((t, d) => t + d.value, 0) / (sum ? 1 : list.length) : null);
  const logged = days.filter((d) => d.logged);
  const done = logged.filter((d) => d.date !== today);
  const counted = sum || !done.length ? logged : done;
  const before = span(addDays(today, -n)).filter((d) => d.logged);
  const figure = figureOf(counted);
  return {
    days,
    unit: days[0].unit,
    sum,
    figure,
    change: figure !== null && counted.length >= 2 && before.length >= 2 ? figure - figureOf(before)! : null,
    hits: counted.filter((d) => d.hit).length,
    counted: counted.length,
  };
}
