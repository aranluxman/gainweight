import type { AppData, ChecklistId, DateKey, DayLog, FoodEntry, Settings, WeighIn } from './types';
import { addDays, daysBetween, weekDays, weekStart } from './dates';
import { STREAK_ITEMS } from './seed';

export const emptyDay = (): DayLog => ({ checks: {}, eggs: 0, food: [] });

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

/** Total eggs for the Monday–Sunday week containing `key`. */
export function weeklyEggs(days: Record<DateKey, DayLog>, key: DateKey): number {
  return weekDays(weekStart(key)).reduce((sum, d) => sum + (days[d]?.eggs ?? 0), 0);
}

/** Egg totals for the last `count` weeks, oldest first. */
export function eggHistory(days: Record<DateKey, DayLog>, today: DateKey, count: number) {
  const thisMonday = weekStart(today);
  return Array.from({ length: count }, (_, i) => {
    const monday = addDays(thisMonday, -7 * (count - 1 - i));
    return { weekOf: monday, total: weeklyEggs(days, monday) };
  });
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
 * 30% of calories from fat, the rest from carbs (sprinters run on carbs).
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
 * Worked out here, so your weight never leaves the phone.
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

/**
 * Coach's rule: if weight hasn't gone up in 2 weeks, eat more.
 * Compares the latest weigh-in against the most recent reading that is at
 * least 14 days older (the start weight counts as a reading). Returns false
 * when there isn't 2 weeks of data yet.
 */
export function isNotMoving(settings: Pick<Settings, 'startWeight' | 'startDate'>, weighIns: WeighIn[]): boolean {
  if (!weighIns.length) return false;
  const series = weightSeries(settings, weighIns);
  const latest = series[series.length - 1];
  let reference: WeightPoint | undefined;
  for (let i = series.length - 2; i >= 0; i--) {
    if (daysBetween(series[i].date, latest.date) >= 14) {
      reference = series[i];
      break;
    }
  }
  if (!reference) return false;
  return latest.weight <= reference.weight;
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

/** Goal line: start weight + weekly goal × weeks elapsed. */
export function goalWeightAt(settings: Pick<Settings, 'startWeight' | 'startDate' | 'weeklyGainGoal'>, date: DateKey): number {
  return round2(settings.startWeight + (settings.weeklyGainGoal * daysBetween(settings.startDate, date)) / 7);
}

export const round1 = (n: number) => Math.round(n * 10) / 10;
export const round2 = (n: number) => Math.round(n * 100) / 100;

/** Logging this many calories to a meal ticks its box for you. */
export const AUTO_TICK_CALORIES = 200;

/** Add food to a day: moves the egg counter and ticks the meal once it's a real meal. */
export function addEntry(day: DayLog, entry: FoodEntry): DayLog {
  const food = [...day.food, entry];
  const mealCalories = food.reduce((n, f) => n + (f.meal === entry.meal ? f.calories : 0), 0);
  return {
    ...day,
    food,
    eggs: Math.min(30, day.eggs + (entry.eggs ?? 0)),
    checks: mealCalories >= AUTO_TICK_CALORIES ? { ...day.checks, [entry.meal]: true } : day.checks,
  };
}

/** Take food off a day again. Ticks stay as they are: you may have eaten something you didn't log. */
export function removeEntry(day: DayLog, id: string): DayLog {
  const entry = day.food.find((f) => f.id === id);
  if (!entry) return day;
  return { ...day, food: day.food.filter((f) => f.id !== id), eggs: Math.max(0, day.eggs - (entry.eggs ?? 0)) };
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
