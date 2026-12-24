import type { AppData, ChecklistId, DateKey, DayLog, FoodEntry, Settings, WeighIn } from './types';
import { addDays, daysBetween, weekDays, weekStart } from './dates';
import { STREAK_ITEMS } from './seed';

export const emptyDay = (): DayLog => ({ checks: {}, food: [] });

/** The meal boxes that count towards a complete day, given which ones are switched on. */
export function requiredItems(settings: Pick<Settings, 'checklist'>): ChecklistId[] {
  const on = STREAK_ITEMS.filter((id) => settings.checklist[id]);
  return on.length ? on : STREAK_ITEMS;
}

export function isDayComplete(day: DayLog | undefined, required: ChecklistId[]): boolean {
  if (!day) return false;
  return required.every((id) => day.checks[id] === true);
}

/**
 * Consecutive complete days ending today. If today isn't complete yet,
 * the streak is still "alive" and counts back from yesterday.
 */
export function computeStreak(days: Record<DateKey, DayLog>, required: ChecklistId[], today: DateKey): number {
  let cursor = isDayComplete(days[today], required) ? today : addDays(today, -1);
  let count = 0;
  // Hard cap protects against pathological loops; 10 years of streak is plenty.
  while (count < 3650 && isDayComplete(days[cursor], required)) {
    count++;
    cursor = addDays(cursor, -1);
  }
  return count;
}

/** Longest run of complete days, ever. */
export function bestStreak(days: Record<DateKey, DayLog>, required: ChecklistId[]): number {
  const done = new Set(Object.keys(days).filter((k) => isDayComplete(days[k], required)));
  let best = 0;
  for (const k of done) {
    if (done.has(addDays(k, -1))) continue; // only count from the start of a run
    let n = 1;
    let cur = k;
    while (done.has((cur = addDays(cur, 1)))) n++;
    best = Math.max(best, n);
  }
  return best;
}

export function dayTotals(day: DayLog | undefined) {
  const food = day?.food ?? [];
  return {
    calories: food.reduce((s, e) => s + e.calories, 0),
    protein: food.reduce((s, e) => s + e.protein, 0),
    carbs: food.reduce((s, e) => s + (e.carbs ?? 0), 0),
    fat: food.reduce((s, e) => s + (e.fat ?? 0), 0),
  };
}

/**
 * Carb and fat targets that fit your calorie and protein goals:
 * 30% of calories from fat, the rest from carbs.
 */
export function macroGoals({ calorieGoal, proteinGoal }: Pick<Settings, 'calorieGoal' | 'proteinGoal'>) {
  const to5 = (n: number) => Math.round(n / 5) * 5;
  const fat = to5((calorieGoal * 0.3) / 9);
  const carbs = to5((calorieGoal - proteinGoal * 4 - fat * 9) / 4);
  return { protein: proteinGoal, carbs, fat };
}

/** Extra calories burned by training that day. */
export const burned = (day: DayLog | undefined) => (day?.activities ?? []).reduce((n, a) => n + a.calories, 0);

/** Train more, eat more: the day's calorie goal goes up by what you burned. */
export const dayGoal = (settings: Pick<Settings, 'calorieGoal'>, day: DayLog | undefined) => settings.calorieGoal + burned(day);

/**
 * Calories burned on top of just resting: (MET - 1) x kg x hours.
 * Worked out here, so your weight is never sent to the AI.
 */
export function caloriesBurned(met: number, minutes: number, pounds: number): number {
  return Math.min(1500, Math.max(0, Math.round((((met - 1) * pounds) / 2.2046) * (minutes / 60) / 5) * 5));
}

export interface WeightPoint {
  date: DateKey;
  weight: number;
}

/** Start point + weigh-ins, sorted by date. Weigh-ins before the start date are ignored. */
export function weightSeries(settings: Pick<Settings, 'startWeight' | 'startDate'>, weighIns: WeighIn[]): WeightPoint[] {
  const sorted = [...weighIns]
    .filter((w) => w.date >= settings.startDate)
    .sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0))
    .map(({ date, weight }) => ({ date, weight }));
  // A weigh-in on the start date replaces the configured start weight's point visually,
  // but the start weight stays the baseline for "gained".
  const first = sorted[0];
  if (first && first.date === settings.startDate) return sorted;
  return [{ date: settings.startDate, weight: settings.startWeight }, ...sorted];
}

export interface GainStats {
  start: number;
  current: number;
  gained: number;
  /** Fractional weeks between start date and the latest weigh-in. */
  weeks: number;
  /** lb per week, or null until at least one full week of data exists. */
  avgPerWeek: number | null;
}

export function gainStats(settings: Pick<Settings, 'startWeight' | 'startDate'>, weighIns: WeighIn[]): GainStats {
  const series = weightSeries(settings, weighIns);
  const last = series[series.length - 1];
  const start = settings.startWeight;
  const current = weighIns.length ? last.weight : start;
  const gained = round1(current - start);
  const weeks = weighIns.length ? daysBetween(settings.startDate, last.date) / 7 : 0;
  const avgPerWeek = weeks >= 1 ? round2((current - start) / weeks) : null;
  return { start, current, gained, weeks, avgPerWeek };
}

/** How far the latest weigh-in is from the last one at least 2 weeks older. Null without 2 weeks of data. */
export function twoWeekChange(settings: Pick<Settings, 'startWeight' | 'startDate'>, weighIns: WeighIn[]): number | null {
  if (!weighIns.length) return null;
  const series = weightSeries(settings, weighIns);
  const latest = series[series.length - 1];
  for (let i = series.length - 2; i >= 0; i--)
    if (daysBetween(series[i].date, latest.date) >= 14) return round1(latest.weight - series[i].weight);
  return null;
}

/** Days since the last weigh-in (or since starting, if none). */
export function daysSinceWeighIn(settings: Pick<Settings, 'startDate'>, weighIns: WeighIn[], today: DateKey): number {
  const last = weighIns.reduce<DateKey>((max, w) => (w.date > max ? w.date : max), settings.startDate);
  return daysBetween(last, today);
}

export type GridCell = { date: DateKey; state: 'done' | 'missed' | 'today' | 'future' | 'before' };

/** Week rows (Mon–Sun) for the consistency grid, newest week last. */
export function consistencyGrid(data: Pick<AppData, 'days' | 'settings'>, today: DateKey, weeks: number): GridCell[][] {
  const required = requiredItems(data.settings);
  const thisMonday = weekStart(today);
  return Array.from({ length: weeks }, (_, i) => {
    const monday = addDays(thisMonday, -7 * (weeks - 1 - i));
    return weekDays(monday).map((date): GridCell => {
      const done = isDayComplete(data.days[date], required);
      if (done) return { date, state: 'done' };
      if (date === today) return { date, state: 'today' };
      if (date > today) return { date, state: 'future' };
      if (date < data.settings.startDate) return { date, state: 'before' };
      return { date, state: 'missed' };
    });
  });
}

/** Goal line: start weight + weekly goal x weeks, flat once it reaches the goal weight. */
export function goalWeightAt(settings: Pick<Settings, 'startWeight' | 'startDate' | 'weeklyGoal' | 'goalWeight'>, date: DateKey): number {
  const { startWeight, weeklyGoal, goalWeight } = settings;
  const w = startWeight + (weeklyGoal * daysBetween(settings.startDate, date)) / 7;
  return round2(weeklyGoal > 0 ? Math.min(w, Math.max(goalWeight, startWeight)) : weeklyGoal < 0 ? Math.max(w, Math.min(goalWeight, startWeight)) : startWeight);
}

export const round1 = (n: number) => Math.round(n * 10) / 10;
export const round2 = (n: number) => Math.round(n * 100) / 100;

/** Logging this many calories to a meal ticks its box for you. */
export const AUTO_TICK_CALORIES = 200;

/** Add food to a day, and tick the meal once it's a real meal. */
export function addEntry(day: DayLog, entry: FoodEntry): DayLog {
  const food = [...day.food, entry];
  const mealCalories = food.reduce((n, f) => n + (f.meal === entry.meal ? f.calories : 0), 0);
  return {
    ...day,
    food,
    checks: mealCalories >= AUTO_TICK_CALORIES ? { ...day.checks, [entry.meal]: true } : day.checks,
  };
}

/** Take food off a day again. Ticks stay as they are: you may have eaten something you didn't log. */
export function removeEntry(day: DayLog, id: string): DayLog {
  return { ...day, food: day.food.filter((f) => f.id !== id) };
}

/** The last different things you logged, newest first. */
export function recentFoods(days: Record<DateKey, DayLog>, limit = 8): FoodEntry[] {
  const seen = new Map<string, FoodEntry>();
  for (const key of Object.keys(days).sort().reverse()) {
    for (const f of [...days[key].food].reverse()) {
      if (f.portion !== 'Meal prep' && !seen.has(f.name)) seen.set(f.name, f);
      if (seen.size >= limit) return [...seen.values()];
    }
  }
  return [...seen.values()];
}
